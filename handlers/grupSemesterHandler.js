import {
    setGrupMataKuliah,
    ubahJamKonfirmasi,
    lihatJamKonfirmasi
} from '../services/grupSemesterService.js';

export async function handleSetGrupMK(sock, msg, role, isi) {
    const chatJid = msg.key.remoteJid;

    if (role.role !== 'Owner') {
        await sock.sendMessage(chatJid, {
            text: '❌ Perintah ini hanya dapat digunakan oleh Owner.'
        });
        return;
    }

    if (chatJid.endsWith('@g.us')) {
        await sock.sendMessage(chatJid, {
            text: '❌ Jalankan perintah ini melalui chat pribadi bot.'
        });
        return;
    }

    const bagian = isi.trim().split(/\s+/);

    if (bagian.length < 5) {
        await sock.sendMessage(chatJid, {
            text:
                'Format perintah:\n' +
                '.setgrupmk ID_GRUP ID_SEMESTER NAMA_MK ID_GRUP_KELAS\n\n' +
                'Contoh:\n' +
                '.setgrupmk 4 1 Mata_Kuliah_Uji_Coba 1'
        });
        return;
    }

    const grupId = Number(bagian[1]);
    const semesterId = Number(bagian[2]);
    const grupKelasId = Number(bagian[bagian.length - 1]);
    const namaMk = bagian.slice(3, -1).join(' ').replace(/_/g, ' ');

    if (
        !Number.isSafeInteger(grupId) || grupId < 1 ||
        !Number.isSafeInteger(semesterId) || semesterId < 1 ||
        !Number.isSafeInteger(grupKelasId) || grupKelasId < 1 ||
        !namaMk
    ) {
        await sock.sendMessage(chatJid, {
            text: '❌ Format ID atau nama Mata Kuliah tidak valid.'
        });
        return;
    }

    const hasil = await setGrupMataKuliah(
        grupId,
        semesterId,
        namaMk,
        grupKelasId
    );

    let pesan;

    if (hasil.sukses) {
        pesan =
            '✅ GRUP MATA KULIAH BERHASIL DIDAFTARKAN\n\n' +
            `Mata Kuliah: ${hasil.namaMk}\n` +
            `ID Grup Semester: ${hasil.grupSemesterId}\n` +
            `Grup WhatsApp: ${hasil.namaGrupMk}\n` +
            `Semester: ${hasil.namaSemester}\n` +
            `Grup Kelas Tujuan: ${hasil.namaGrupKelas}`;
    } else if (hasil.grupTidakDitemukan) {
        pesan = '❌ Grup tidak ditemukan atau tidak aktif.';
    } else if (hasil.grupMkTidakValid) {
        pesan = '❌ Grup sumber bukan grup bertipe Mata Kuliah.';
    } else if (hasil.grupKelasTidakValid) {
        pesan = '❌ Grup tujuan bukan grup bertipe Kelas.';
    } else if (hasil.grupSama) {
        pesan = '❌ Grup Mata Kuliah dan grup Kelas tidak boleh sama.';
    } else if (hasil.semesterTidakDitemukan) {
        pesan = '❌ Semester tidak ditemukan.';
    } else if (hasil.sudahTerdaftar) {
        pesan = '❌ Grup tersebut sudah terdaftar pada semester itu.';
    } else {
        pesan = '❌ Gagal mendaftarkan grup Mata Kuliah. Periksa log bot.';
    }

    await sock.sendMessage(chatJid, { text: pesan });
}


export async function handleSetJamKonfirmasi(sock, msg, role, isi) {
    const chatJid = msg.key.remoteJid;

    if (role.role !== 'Owner') {
        await sock.sendMessage(chatJid, {
            text: '❌ Perintah ini hanya dapat digunakan oleh Owner.'
        });
        return;
    }

    if (chatJid.endsWith('@g.us')) {
        await sock.sendMessage(chatJid, {
            text: '❌ Jalankan perintah ini melalui chat pribadi bot.'
        });
        return;
    }

    const bagian = isi.trim().split(/\s+/);

    if (bagian.length !== 3) {
        await sock.sendMessage(chatJid, {
            text:
                'Format perintah:\n' +
                '.setjamkonfirmasi ID_GRUP_SEMESTER HH:MM\n\n' +
                'Contoh:\n' +
                '.setjamkonfirmasi 1 19:00'
        });
        return;
    }

    const id = Number(bagian[1]);
    const jam = bagian[2];

    if (
        !Number.isSafeInteger(id) ||
        id < 1 ||
        !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(jam)
    ) {
        await sock.sendMessage(chatJid, {
            text: '❌ ID atau format jam tidak valid. Gunakan format HH:MM, misalnya 19:00.'
        });
        return;
    }

    const hasil = await ubahJamKonfirmasi(id, jam);

    let pesan;

    if (hasil.sukses) {
        pesan =
            '✅ JAM KONFIRMASI BERHASIL DIUBAH\n\n' +
            `Mata Kuliah: ${hasil.namaMk}\n` +
            `Grup WhatsApp: ${hasil.namaGrup}\n` +
            `Jam Konfirmasi H-1: ${hasil.jamKonfirmasi}`;
    } else if (hasil.tidakDitemukan) {
        pesan = '❌ Grup semester tidak ditemukan, tidak aktif, atau bukan grup Mata Kuliah.';
    } else {
        pesan = '❌ Gagal mengubah jam konfirmasi. Periksa log bot.';
    }

    await sock.sendMessage(chatJid, { text: pesan });
}

export async function handleDaftarJamKonfirmasi(sock, msg, role) {
    const chatJid = msg.key.remoteJid;

    if (role.role !== 'Owner') {
        await sock.sendMessage(chatJid, {
            text: '❌ Perintah ini hanya dapat digunakan oleh Owner.'
        });
        return;
    }

    if (chatJid.endsWith('@g.us')) {
        await sock.sendMessage(chatJid, {
            text: '❌ Jalankan perintah ini melalui chat pribadi bot.'
        });
        return;
    }

    const hasil = await lihatJamKonfirmasi();

    if (!hasil.sukses) {
        await sock.sendMessage(chatJid, {
            text: '❌ Gagal mengambil daftar jam konfirmasi.'
        });
        return;
    }

    if (hasil.data.length === 0) {
        await sock.sendMessage(chatJid, {
            text: 'Belum ada grup Mata Kuliah yang terdaftar.'
        });
        return;
    }

    let pesan = '⏰ DAFTAR JAM KONFIRMASI H-1\n';

    for (const item of hasil.data) {
        pesan +=
            '\n━━━━━━━━━━━━━━━━━━\n' +
            `ID: ${item.id}\n` +
            `Mata Kuliah: ${item.nama_mk}\n` +
            `Grup: ${item.nama_grup}\n` +
            `Semester: ${item.nama_semester}\n` +
            `Jam Konfirmasi: ${item.jam_konfirmasi}`;
    }

    await sock.sendMessage(chatJid, { text: pesan });
}
