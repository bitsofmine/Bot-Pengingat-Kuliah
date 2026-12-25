import { setDosen } from '../services/dosenService.js';

export async function handleSetDosen(sock, msg, role, isi) {
    const chatJid = msg.key.remoteJid;

    if (role.role !== 'Owner') {
        await sock.sendMessage(chatJid, {
            text: 'Maaf, hanya Owner yang dapat mendaftarkan Dosen.'
        });
        return;
    }

    const bagian = isi.trim().split(/\s+/);

    if (bagian.length < 3) {
        await sock.sendMessage(chatJid, {
            text: 'Format perintah:\n.setdosen 628xxxxxxxxxx Nama Dosen'
        });
        return;
    }

    const nomorWA = bagian[1].replace(/\D/g, '');
    const nama = bagian.slice(2).join(' ');

    if (!/^62\d{8,13}$/.test(nomorWA)) {
        await sock.sendMessage(chatJid, {
            text: 'Nomor WhatsApp tidak valid. Gunakan format 62xxxxxxxxxx.'
        });
        return;
    }

    const hasil = await setDosen(nama, nomorWA);

    if (hasil.duplikat) {
        await sock.sendMessage(chatJid, {
            text: `Nomor ${nomorWA} sudah terdaftar sebagai Dosen.`
        });
        return;
    }

    if (!hasil.sukses) {
        await sock.sendMessage(chatJid, {
            text: 'Gagal mendaftarkan Dosen. Silakan coba lagi.'
        });
        return;
    }

    await sock.sendMessage(chatJid, {
        text:
            '✅ *DOSEN BERHASIL DIDAFTARKAN!*\n\n' +
            `Nama: ${nama}\n` +
            `Nomor WA: ${nomorWA}\n\n` +
            'Selanjutnya Dosen dapat dihubungkan dengan mata kuliah.'
    });
}
