import db from '../config/database.js';

const ZONA_WAKTU = 'Asia/Jakarta';

const URUTAN_HARI = [
    'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'
];

function tanggalJakarta() {
    const bagian = new Intl.DateTimeFormat('en-CA', {
        timeZone: ZONA_WAKTU,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(new Date());

    const hasil = {};

    for (const item of bagian) {
        hasil[item.type] = item.value;
    }

    return new Date(Date.UTC(
        Number(hasil.year),
        Number(hasil.month) - 1,
        Number(hasil.day)
    ));
}

function tambahHari(tanggal, jumlah) {
    const hasil = new Date(tanggal);
    hasil.setUTCDate(hasil.getUTCDate() + jumlah);
    return hasil;
}

function namaHari(tanggal) {
    return [
        'Minggu', 'Senin', 'Selasa',
        'Rabu', 'Kamis', 'Jumat', 'Sabtu'
    ][tanggal.getUTCDay()];
}

export async function handleJadwalPeriode(
    sock,
    msg,
    role,
    isi
) {
    const chatJid = msg.key.remoteJid;
    const isGrup = chatJid.endsWith('@g.us');

    const cocok = isi.trim().match(
        /^\.(jadwalhariini|jadwalbesok|jadwalminggu)$/i
    );

    if (!cocok) {
        await sock.sendMessage(chatJid, {
            text:
                'Format perintah:\n' +
                '.jadwalhariini\n' +
                '.jadwalbesok\n' +
                '.jadwalminggu\n\n' +
                'Tidak perlu menyertakan ID Grup Kelas.'
        });
        return;
    }

    const perintah = '.' + cocok[1].toLowerCase();
    let grupKelasIds = [];

    // Jika perintah dijalankan di dalam grup
    if (isGrup) {
        const [grup] = await db.execute(
            `SELECT id
             FROM grup
             WHERE group_jid = ?
               AND aktif = TRUE
               AND jenis_grup = 'Kelas'`,
            [chatJid]
        );

        if (grup.length === 0) {
            await sock.sendMessage(chatJid, {
                text: '❌ Perintah ini hanya dapat digunakan di Grup Kelas.'
            });
            return;
        }

        grupKelasIds = [Number(grup[0].id)];

    } else {
        // Jika dijalankan melalui chat pribadi
        if (role?.role === 'Owner') {
            const [grup] = await db.execute(
                `SELECT id
                 FROM grup
                 WHERE aktif = TRUE
                   AND jenis_grup = 'Kelas'
                 ORDER BY nama_grup`
            );

            grupKelasIds = grup.map(item => Number(item.id));

        } else if (role?.role === 'Ketua Kelas') {
            grupKelasIds = [...new Set(
                (role.grup_ids || []).map(Number)
            )];

        } else {
            await sock.sendMessage(chatJid, {
                text: '❌ Hanya Owner dan Ketua Kelas yang dapat melihat jadwal melalui chat pribadi.'
            });
            return;
        }
    }

    if (grupKelasIds.length === 0) {
        await sock.sendMessage(chatJid, {
            text: '📭 Belum ada Grup Kelas yang dapat ditampilkan.'
        });
        return;
    }

    const hariIni = tanggalJakarta();
    let daftarHari = [];
    let judul = '';

    if (perintah === '.jadwalhariini') {
        daftarHari = [namaHari(hariIni)];
        judul = 'JADWAL HARI INI';

    } else if (perintah === '.jadwalbesok') {
        daftarHari = [namaHari(tambahHari(hariIni, 1))];
        judul = 'JADWAL BESOK';

    } else {
        daftarHari = URUTAN_HARI;
        judul = 'JADWAL MINGGU INI';
    }

    const hariValid = daftarHari.filter(
        hari => URUTAN_HARI.includes(hari)
    );

    if (hariValid.length === 0) {
        await sock.sendMessage(chatJid, {
            text: `📭 Tidak ada jadwal kuliah untuk ${judul.toLowerCase()}.`
        });
        return;
    }

    const placeholderGrup = grupKelasIds.map(() => '?').join(', ');
    const placeholderHari = hariValid.map(() => '?').join(', ');

    const [jadwal] = await db.execute(
        `SELECT
            gk.id AS grup_kelas_id,
            gk.nama_grup AS nama_grup_kelas,
            gs.nama_mk,
            g.nama_grup AS grup_mata_kuliah,
            jk.hari,
            jk.jam_mulai,
            jk.jam_selesai,
            jk.ruangan
         FROM relasi_grup_kelas r
         JOIN grup gk
            ON gk.id = r.grup_kelas_id
         JOIN grup_semester gs
            ON gs.id = r.grup_semester_id
         JOIN grup g
            ON g.id = gs.grup_id
         JOIN jadwal_kuliah jk
            ON jk.grup_semester_id = gs.id
         WHERE r.grup_kelas_id IN (${placeholderGrup})
           AND gk.aktif = TRUE
           AND gk.jenis_grup = 'Kelas'
           AND gs.aktif = TRUE
           AND g.aktif = TRUE
           AND g.jenis_grup = 'Mata Kuliah'
           AND jk.hari IN (${placeholderHari})
         ORDER BY
            FIELD(jk.hari, 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'),
            gk.nama_grup,
            jk.jam_mulai`,
        [...grupKelasIds, ...hariValid]
    );

    if (jadwal.length === 0) {
        await sock.sendMessage(chatJid, {
            text: `📭 BELUM ADA JADWAL\n\nPeriode: ${judul}`
        });
        return;
    }

    let pesan = `📚 ${judul}\n\n`;

    for (const hari of hariValid) {
        const dataHari = jadwal.filter(
            item => item.hari === hari
        );

        if (dataHari.length === 0) continue;

        pesan += `📅 ${hari}\n`;

        let grupTerakhir = null;

        for (const item of dataHari) {
            if (grupTerakhir !== item.nama_grup_kelas) {
                grupTerakhir = item.nama_grup_kelas;
                pesan += `\n🏫 Grup Kelas: ${grupTerakhir}\n`;
            }

            const mulai = String(item.jam_mulai).slice(0, 5);
            const selesai = String(item.jam_selesai).slice(0, 5);

            pesan +=
                `• ${item.nama_mk}\n` +
                `  Grup: ${item.grup_mata_kuliah}\n` +
                `  Waktu: ${mulai} - ${selesai}\n` +
                `  Ruangan: ${item.ruangan || '-'}\n\n`;
        }
    }

    await sock.sendMessage(chatJid, {
        text: pesan.trim()
    });
}
