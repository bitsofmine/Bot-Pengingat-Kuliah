import { setPengampu } from '../services/pengampuService.js';

export async function handleSetPengampu(sock, msg, role, isi) {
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
                '.setpengampu ID_GRUP_SEMESTER ID_DOSEN\n\n' +
                'Contoh:\n' +
                '.setpengampu 1 1'
        });
        return;
    }

    const grupSemesterId = Number(bagian[1]);
    const dosenId = Number(bagian[2]);

    if (
        !Number.isSafeInteger(grupSemesterId) || grupSemesterId < 1 ||
        !Number.isSafeInteger(dosenId) || dosenId < 1
    ) {
        await sock.sendMessage(chatJid, {
            text: '❌ ID Grup Semester atau ID Dosen tidak valid.'
        });
        return;
    }

    const hasil = await setPengampu(grupSemesterId, dosenId);

    let pesan;

    if (hasil.sukses) {
        pesan =
            '✅ DOSEN PENGAMPU BERHASIL DITETAPKAN\n\n' +
            `Mata Kuliah: ${hasil.namaMk}\n` +
            `Grup WhatsApp: ${hasil.namaGrup}\n` +
            `Dosen: ${hasil.namaDosen}`;
    } else if (hasil.mataKuliahTidakDitemukan) {
        pesan = '❌ Mata Kuliah tidak ditemukan atau tidak aktif.';
    } else if (hasil.dosenTidakDitemukan) {
        pesan = '❌ Dosen tidak ditemukan atau tidak aktif.';
    } else if (hasil.sudahMemilikiDosen) {
        pesan = '❌ Mata Kuliah ini sudah memiliki dosen pengampu.';
    } else {
        pesan = '❌ Gagal menetapkan dosen pengampu. Periksa log bot.';
    }

    await sock.sendMessage(chatJid, { text: pesan });
}
