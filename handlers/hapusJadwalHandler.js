import {
    hapusJadwal,
    konfirmasiHapusJadwal
} from '../services/jadwalService.js';

const penghapusanPending = new Map();

function ambilNomor(msg) {
    const isGrup = msg.key.remoteJid.endsWith('@g.us');

    const jid = isGrup
        ? (msg.key.participantAlt || msg.key.participant)
        : (msg.key.remoteJidAlt || msg.key.remoteJid);

    return (jid || '').replace(/\D/g, '');
}

function buatKunci(chatJid, nomor) {
    return `${chatJid}:${nomor}`;
}

// Meminta penghapusan jadwal
export async function handleHapusJadwal(sock, msg, role, isi) {
    const chatJid = msg.key.remoteJid;
    const nomor = ambilNomor(msg);

    if (!['Owner', 'Ketua Kelas'].includes(role.role)) {
        await sock.sendMessage(chatJid, {
            text: '❌ Hanya Owner dan Ketua Kelas yang boleh menghapus jadwal.'
        });
        return;
    }

    const bagian = isi.trim().split(/\s+/);

    if (bagian.length !== 2) {
        await sock.sendMessage(chatJid, {
            text: 'Format:\n.hapusjadwal ID_JADWAL\n\nContoh:\n.hapusjadwal 1'
        });
        return;
    }

    const jadwalId = Number(bagian[1]);

    if (!Number.isSafeInteger(jadwalId) || jadwalId < 1) {
        await sock.sendMessage(chatJid, {
            text: '❌ ID Jadwal tidak valid.'
        });
        return;
    }

    const hasil = await hapusJadwal(jadwalId, role);

    if (!hasil.sukses) {
        let pesan = '❌ Gagal memeriksa jadwal.';

        if (hasil.aksesDitolak) {
            pesan = '❌ Kamu tidak memiliki akses untuk menghapus jadwal ini.';
        } else if (hasil.jadwalTidakDitemukan) {
            pesan = '❌ Jadwal tidak ditemukan.';
        }

        await sock.sendMessage(chatJid, { text: pesan });
        return;
    }

    const jadwal = hasil.jadwal;
    const kunci = buatKunci(chatJid, nomor);

    penghapusanPending.set(kunci, {
        jadwalId,
        expiresAt: Date.now() + 5 * 60 * 1000
    });

    const mulai = String(jadwal.jamMulai).slice(0, 5);
    const selesai = String(jadwal.jamSelesai).slice(0, 5);

    await sock.sendMessage(chatJid, {
        text:
            '⚠️ KONFIRMASI HAPUS JADWAL\n\n' +
            `Mata Kuliah: ${jadwal.namaMk}\n` +
            `Grup: ${jadwal.namaGrup}\n` +
            `Hari: ${jadwal.hari}\n` +
            `Waktu: ${mulai} - ${selesai}\n` +
            `Ruangan: ${jadwal.ruangan || '-'}\n` +
            `ID Jadwal: ${jadwal.id}\n\n` +
            'Yakin ingin menghapus jadwal ini?\n\n' +
            'Ketik .konfirmasihapusjadwal untuk melanjutkan.\n' +
            'Ketik .batalhapusjadwal untuk membatalkan.\n\n' +
            '⏳ Konfirmasi berlaku selama 5 menit.'
    });
}

// Mengonfirmasi penghapusan
export async function handleKonfirmasiHapusJadwal(sock, msg, role) {
    const chatJid = msg.key.remoteJid;
    const nomor = ambilNomor(msg);
    const kunci = buatKunci(chatJid, nomor);

    if (!['Owner', 'Ketua Kelas'].includes(role.role)) {
        await sock.sendMessage(chatJid, {
            text: '❌ Kamu tidak memiliki akses.'
        });
        return;
    }

    const pending = penghapusanPending.get(kunci);

    if (!pending) {
        await sock.sendMessage(chatJid, {
            text: '❌ Tidak ada permintaan penghapusan jadwal milikmu.'
        });
        return;
    }

    if (Date.now() > pending.expiresAt) {
        penghapusanPending.delete(kunci);

        await sock.sendMessage(chatJid, {
            text: '⌛ Waktu konfirmasi sudah habis. Silakan ulangi perintah .hapusjadwal.'
        });
        return;
    }

    const hasil = await konfirmasiHapusJadwal(
        pending.jadwalId,
        role
    );

    penghapusanPending.delete(kunci);

    let pesan;

    if (hasil.sukses) {
        pesan =
            '✅ JADWAL BERHASIL DIHAPUS\n\n' +
            `ID Jadwal: ${pending.jadwalId}`;
    } else if (hasil.aksesDitolak) {
        pesan = '❌ Kamu tidak memiliki akses untuk menghapus jadwal ini.';
    } else if (hasil.jadwalTidakDitemukan) {
        pesan = '❌ Jadwal tidak ditemukan atau sudah dihapus.';
    } else {
        pesan = '❌ Gagal menghapus jadwal. Periksa log bot.';
    }

    await sock.sendMessage(chatJid, { text: pesan });
}

// Membatalkan permintaan penghapusan
export async function handleBatalHapusJadwal(sock, msg) {
    const chatJid = msg.key.remoteJid;
    const nomor = ambilNomor(msg);
    const kunci = buatKunci(chatJid, nomor);

    if (!penghapusanPending.has(kunci)) {
        await sock.sendMessage(chatJid, {
            text: '❌ Tidak ada permintaan penghapusan jadwal milikmu.'
        });
        return;
    }

    penghapusanPending.delete(kunci);

    await sock.sendMessage(chatJid, {
        text: '✅ Permintaan penghapusan jadwal berhasil dibatalkan.'
    });
}
