import db from '../config/database.js';
import { lihatJadwal } from '../services/jadwalService.js';

export async function handleLihatJadwal(sock, msg, role, isi) {
    const chatJid = msg.key.remoteJid;
    const isGrup = chatJid.endsWith('@g.us');

    const bagian = isi.trim().split(/\s+/);
    let grupSemesterId = null;

    // Menentukan target Grup Semester
    if (isGrup) {
        const [grup] = await db.execute(
            `SELECT id
             FROM grup
             WHERE group_jid = ?
               AND aktif = TRUE
               AND jenis_grup = 'Mata Kuliah'`,
            [chatJid]
        );

        if (grup.length === 0) {
            await sock.sendMessage(chatJid, {
                text: '❌ Grup ini belum terdaftar sebagai grup Mata Kuliah.'
            });
            return;
        }

        const [semester] = await db.execute(
            `SELECT id
             FROM grup_semester
             WHERE grup_id = ?
               AND aktif = TRUE
             ORDER BY id DESC
             LIMIT 1`,
            [grup[0].id]
        );

        if (semester.length === 0) {
            await sock.sendMessage(chatJid, {
                text: '❌ Grup ini belum memiliki data Mata Kuliah pada semester aktif.'
            });
            return;
        }

        grupSemesterId = semester[0].id;

    } else {
        // Chat pribadi wajib menyertakan ID Grup Semester
        if (bagian.length !== 2) {
            await sock.sendMessage(chatJid, {
                text:
                    'Format penggunaan:\n' +
                    '.jadwal ID_GRUP_SEMESTER\n\n' +
                    'Contoh:\n' +
                    '.jadwal 1'
            });
            return;
        }

        if (!['Owner', 'Ketua Kelas'].includes(role.role)) {
            await sock.sendMessage(chatJid, {
                text: '❌ Pengguna biasa hanya dapat melihat jadwal melalui grup Mata Kuliah.'
            });
            return;
        }

        grupSemesterId = Number(bagian[1]);

        if (!Number.isSafeInteger(grupSemesterId) || grupSemesterId < 1) {
            await sock.sendMessage(chatJid, {
                text: '❌ ID Grup Semester tidak valid.'
            });
            return;
        }
    }

    // Ketua Kelas hanya boleh melihat jadwal grup kelas miliknya
    if (role.role === 'Ketua Kelas') {
        const [relasi] = await db.execute(
            `SELECT r.grup_kelas_id
             FROM relasi_grup_kelas r
             JOIN grup_semester gs
                ON gs.id = r.grup_semester_id
             WHERE gs.id = ?
               AND gs.aktif = TRUE`,
            [grupSemesterId]
        );

        const grupMilikKetua = (role.grup_ids || []).map(Number);

        if (
            relasi.length === 0 ||
            !grupMilikKetua.includes(Number(relasi[0].grup_kelas_id))
        ) {
            await sock.sendMessage(chatJid, {
                text: '❌ Kamu tidak memiliki akses ke jadwal Mata Kuliah ini.'
            });
            return;
        }
    }

    const hasil = await lihatJadwal(grupSemesterId);

    if (!hasil.sukses) {
        await sock.sendMessage(chatJid, {
            text: '❌ Terjadi kesalahan saat mengambil jadwal.'
        });
        return;
    }

    if (hasil.jadwal.length === 0) {
        await sock.sendMessage(chatJid, {
            text: '📭 Belum ada jadwal kuliah yang tersimpan.'
        });
        return;
    }

    const data = hasil.jadwal;
    const pertama = data[0];

    const urutanHari = [
        'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'
    ];

    let pesan =
        '📚 JADWAL KULIAH\n\n' +
        `Mata Kuliah: ${pertama.nama_mk}\n` +
        `Grup: ${pertama.nama_grup}\n\n`;

    for (const hari of urutanHari) {
        const daftarHari = data.filter(item => item.hari === hari);

        if (daftarHari.length === 0) continue;

        pesan += `📅 ${hari}\n`;

        for (const item of daftarHari) {
            const mulai = String(item.jam_mulai).slice(0, 5);
            const selesai = String(item.jam_selesai).slice(0, 5);

            pesan +=
                `• ${mulai} - ${selesai}\n` +
                `  Ruangan: ${item.ruangan || '-'}\n`;
        }

        pesan += '\n';
    }

    await sock.sendMessage(chatJid, {
        text: pesan.trim()
    });
}
