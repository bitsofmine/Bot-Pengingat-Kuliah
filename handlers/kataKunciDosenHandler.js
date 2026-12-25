import { setKataKunciDosen } from '../services/pengampuService.js';

export async function handleSetKataKunciDosen(sock, msg, role, isi) {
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
                '.setkuncidosen ID_GRUP_SEMESTER KATA_KUNCI\n\n' +
                'Contoh:\n' +
                '.setkuncidosen 1 SIAPKULIAH'
        });
        return;
    }

    const grupSemesterId = Number(bagian[1]);
    const kataKunci = bagian[2];

    if (
        !Number.isSafeInteger(grupSemesterId) ||
        grupSemesterId < 1 ||
        !/^[A-Za-z0-9_-]{3,100}$/.test(kataKunci)
    ) {
        await sock.sendMessage(chatJid, {
            text: '❌ ID atau kata kunci tidak valid. Gunakan 3–100 karakter berupa huruf, angka, _ atau -.'
        });
        return;
    }

    const hasil = await setKataKunciDosen(grupSemesterId, kataKunci);

    let pesan;

    if (hasil.sukses) {
        pesan =
            '✅ KATA KUNCI DOSEN BERHASIL DIATUR\n\n' +
            `Mata Kuliah: ${hasil.namaMk}\n` +
            `Grup: ${hasil.namaGrup}\n` +
            `Dosen: ${hasil.namaDosen}\n` +
            `Kata Kunci: ${hasil.kataKunci}`;
    } else if (hasil.tidakDitemukan) {
        pesan = '❌ Data pengampu tidak ditemukan atau tidak aktif.';
    } else {
        pesan = '❌ Gagal mengatur kata kunci dosen. Periksa log bot.';
    }

    await sock.sendMessage(chatJid, { text: pesan });
}
