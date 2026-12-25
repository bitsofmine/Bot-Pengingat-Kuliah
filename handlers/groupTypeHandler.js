import { ubahJenisGrup } from '../services/groupService.js';

export async function handleSetJenisGrup(sock, msg, role, isi) {
    const chatJid = msg.key.remoteJid;

    // Hanya Owner
    if (role.role !== 'Owner') {
        await sock.sendMessage(chatJid, {
            text: 'Maaf, hanya Owner yang dapat mengubah jenis grup.'
        });
        return;
    }

    // Hanya melalui Private Chat
    if (chatJid.endsWith('@g.us')) {
        await sock.sendMessage(chatJid, {
            text: 'Perintah .setjenisgrup hanya bisa digunakan melalui Private Chat.'
        });
        return;
    }

    const bagian = isi.trim().split(/\s+/);

    if (bagian.length !== 3) {
        await sock.sendMessage(chatJid, {
            text:
                'Format perintah:\n' +
                '.setjenisgrup ID_GRUP JENIS\n\n' +
                'Contoh:\n' +
                '.setjenisgrup 1 Kelas\n' +
                '.setjenisgrup 2 MataKuliah'
        });
        return;
    }

    const grupId = Number(bagian[1]);

    if (!Number.isSafeInteger(grupId) || grupId < 1) {
        await sock.sendMessage(chatJid, {
            text: 'ID grup tidak valid.'
        });
        return;
    }

    let jenisGrup;

    if (bagian[2].toLowerCase() === 'kelas') {
        jenisGrup = 'Kelas';
    } else if (bagian[2].toLowerCase() === 'matakuliah') {
        jenisGrup = 'Mata Kuliah';
    } else {
        await sock.sendMessage(chatJid, {
            text:
                'Jenis grup tidak valid.\n\n' +
                'Gunakan:\n' +
                'Kelas atau MataKuliah.'
        });
        return;
    }

    const hasil = await ubahJenisGrup(grupId, jenisGrup);

    if (hasil.tidakDitemukan) {
        await sock.sendMessage(chatJid, {
            text: 'Grup tidak ditemukan atau sudah tidak aktif.'
        });
        return;
    }

    if (hasil.memilikiSemester) {
        await sock.sendMessage(chatJid, {
            text:
                'Jenis grup tidak dapat diubah karena grup sudah memiliki konfigurasi semester.'
        });
        return;
    }

    if (hasil.memilikiKetua) {
        await sock.sendMessage(chatJid, {
            text:
                'Jenis grup tidak dapat diubah menjadi Mata Kuliah karena masih memiliki data Ketua Kelas.'
        });
        return;
    }

    if (!hasil.sukses) {
        await sock.sendMessage(chatJid, {
            text: 'Gagal mengubah jenis grup. Silakan periksa log server.'
        });
        return;
    }

    await sock.sendMessage(chatJid, {
        text:
            '✅ *JENIS GRUP BERHASIL DIUBAH!*\n\n' +
            `Nama Grup: ${hasil.nama_grup}\n` +
            `ID Grup: ${grupId}\n` +
            `Jenis Sebelumnya: ${hasil.jenis_sebelumnya}\n` +
            `Jenis Sekarang: ${hasil.jenis_baru}`
    });
}
