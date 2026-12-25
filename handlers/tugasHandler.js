import {
    tambahTugas,
    lihatTugas,
    detailTugas,
    ubahTugas,
    hapusTugas
} from '../services/tugasService.js';

function validTanggal(tanggal) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return false;

    const date = new Date(`${tanggal}T00:00:00Z`);

    return !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === tanggal;
}

function validJam(jam) {
    return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(jam);
}

function punyaAkses(role) {
    return ['Owner', 'Ketua Kelas'].includes(role?.role);
}

async function kirim(sock, chatJid, text) {
    await sock.sendMessage(chatJid, { text });
}

export async function handleTambahTugas(sock, msg, role, isi) {
    const chatJid = msg.key.remoteJid;

    if (!punyaAkses(role)) {
        return kirim(sock, chatJid,
            '❌ Hanya Owner dan Ketua Kelas yang dapat menambahkan tugas.');
    }

    const bagian = isi.trim().split(/\s+/);

    if (bagian.length < 5) {
        return kirim(sock, chatJid,
            'Format perintah:\n' +
            '.tambahtugas ID_GRUP_SEMESTER Nama_Tugas YYYY-MM-DD HH:MM\n\n' +
            'Contoh:\n' +
            '.tambahtugas 1 Makalah Statistika 2026-12-26 23:59');
    }

    const grupSemesterId = Number(bagian[1]);
    const deadline = bagian.at(-2);
    const jamDeadline = bagian.at(-1);
    const namaTugas = bagian.slice(2, -2).join(' ');

    if (!Number.isInteger(grupSemesterId) || grupSemesterId <= 0) {
        return kirim(sock, chatJid, '❌ ID grup mata kuliah tidak valid.');
    }

    if (!validTanggal(deadline) || !validJam(jamDeadline)) {
        return kirim(sock, chatJid,
            '❌ Format deadline tidak valid.\nGunakan YYYY-MM-DD HH:MM.');
    }

    if (!namaTugas || namaTugas.length > 150) {
        return kirim(sock, chatJid,
            '❌ Nama tugas wajib diisi, maksimal 150 karakter.');
    }

    const hasil = await tambahTugas(
        grupSemesterId,
        namaTugas,
        null,
        deadline,
        `${jamDeadline}:00`,
        role
    );

    if (hasil.grupTidakValid) {
        return kirim(sock, chatJid,
            '❌ Grup mata kuliah tidak valid, tidak aktif, atau belum terhubung dengan grup kelas.');
    }

    if (hasil.deadlineLewat) {
        return kirim(sock, chatJid,
            '❌ Deadline harus lebih besar dari waktu sekarang.');
    }

    if (!hasil.sukses) {
        return kirim(sock, chatJid,
            '❌ Gagal menambahkan tugas. Periksa log server.');
    }

    await kirim(sock, chatJid,
        '✅ *TUGAS BERHASIL DITAMBAHKAN!*\n\n' +
        `🆔 ID: ${hasil.id}\n` +
        `📚 Mata Kuliah: ${hasil.namaMK}\n` +
        `🏫 Grup: ${hasil.namaGrupMK}\n` +
        `📝 Tugas: ${namaTugas}\n` +
        `📅 Deadline: ${deadline}\n` +
        `⏰ Jam: ${jamDeadline}\n\n` +
        '🔔 Pengingat otomatis akan dijadwalkan sesuai sisa waktu deadline.');
}

export async function handleDaftarTugas(sock, msg, role) {
    const chatJid = msg.key.remoteJid;

    if (!punyaAkses(role)) {
        return kirim(sock, chatJid,
            '❌ Hanya Owner dan Ketua Kelas yang dapat melihat daftar tugas.');
    }

    const hasil = await lihatTugas(role);

    if (!hasil.sukses) {
        return kirim(sock, chatJid, '❌ Gagal mengambil daftar tugas.');
    }

    if (hasil.daftar.length === 0) {
        return kirim(sock, chatJid, '📭 Belum ada tugas yang terdaftar.');
    }

    let pesan = '📚 *DAFTAR TUGAS*\n\n';

    for (const tugas of hasil.daftar) {
        pesan +=
            `🆔 ID: ${tugas.id}\n` +
            `📌 ${tugas.nama_tugas}\n` +
            `📖 Mata Kuliah: ${tugas.nama_mk}\n` +
            `🏫 Grup Kelas: ${tugas.nama_grup_kelas}\n` +
            `📅 Deadline: ${tugas.deadline} ${tugas.jam_deadline}\n\n`;
    }

    await kirim(sock, chatJid, pesan.trim());
}

export async function handleDetailTugas(sock, msg, role, isi) {
    const chatJid = msg.key.remoteJid;

    if (!punyaAkses(role)) {
        return kirim(sock, chatJid, '❌ Akses ditolak.');
    }

    const bagian = isi.trim().split(/\s+/);
    const id = Number(bagian[1]);

    if (bagian.length !== 2 || !Number.isInteger(id) || id <= 0) {
        return kirim(sock, chatJid,
            'Format: .detailtugas ID\nContoh: .detailtugas 1');
    }

    const hasil = await detailTugas(id, role);

    if (hasil.tidakDitemukan) {
        return kirim(sock, chatJid, '❌ Tugas tidak ditemukan.');
    }

    if (hasil.aksesDitolak) {
        return kirim(sock, chatJid, '❌ Kamu tidak memiliki akses ke tugas ini.');
    }

    if (!hasil.sukses) {
        return kirim(sock, chatJid, '❌ Gagal mengambil detail tugas.');
    }

    const tugas = hasil.tugas;

    let pesan =
        '📋 *DETAIL TUGAS*\n\n' +
        `🆔 ID: ${tugas.id}\n` +
        `📝 Nama: ${tugas.nama_tugas}\n` +
        `📚 Mata Kuliah: ${tugas.nama_mk}\n` +
        `🏫 Grup: ${tugas.nama_grup_mk}\n` +
        `📅 Deadline: ${tugas.deadline} ${tugas.jam_deadline}\n` +
        `📄 Deskripsi: ${tugas.deskripsi || '-'}\n\n` +
        '*JADWAL PENGINGAT*\n';

    if (hasil.pengingat.length === 0) {
        pesan += 'Tidak ada pengingat yang masih dapat dijadwalkan.\n';
    } else {
        for (const item of hasil.pengingat) {
            pesan +=
                `${item.jenis}: ${item.waktu_kirim} WIB — ${item.status}\n`;
        }
    }

    await kirim(sock, chatJid, pesan.trim());
}

export async function handleEditTugas(sock, msg, role, isi) {
    const chatJid = msg.key.remoteJid;

    if (!punyaAkses(role)) {
        return kirim(sock, chatJid, '❌ Akses ditolak.');
    }

    const bagian = isi.trim().split(/\s+/);

    if (bagian.length < 5) {
        return kirim(sock, chatJid,
            'Format:\n.edittugas ID Nama_Tugas YYYY-MM-DD HH:MM\n\n' +
            'Contoh:\n.edittugas 1 Makalah Statistika 2026-12-27 23:59');
    }

    const id = Number(bagian[1]);
    const deadline = bagian.at(-2);
    const jamDeadline = bagian.at(-1);
    const namaTugas = bagian.slice(2, -2).join(' ');

    if (!Number.isInteger(id) || id <= 0) {
        return kirim(sock, chatJid, '❌ ID tugas tidak valid.');
    }

    if (!validTanggal(deadline) || !validJam(jamDeadline)) {
        return kirim(sock, chatJid,
            '❌ Format deadline harus YYYY-MM-DD HH:MM.');
    }

    if (!namaTugas || namaTugas.length > 150) {
        return kirim(sock, chatJid, '❌ Nama tugas tidak valid.');
    }

    const hasil = await ubahTugas(
        id,
        namaTugas,
        null,
        deadline,
        `${jamDeadline}:00`,
        role
    );

    if (hasil.tidakDitemukan) {
        return kirim(sock, chatJid, '❌ Tugas tidak ditemukan.');
    }

    if (hasil.aksesDitolak) {
        return kirim(sock, chatJid, '❌ Kamu tidak memiliki akses ke tugas ini.');
    }

    if (hasil.deadlineLewat) {
        return kirim(sock, chatJid, '❌ Deadline harus berada di masa mendatang.');
    }

    if (!hasil.sukses) {
        return kirim(sock, chatJid, '❌ Gagal mengubah tugas.');
    }

    await kirim(sock, chatJid,
        '✅ *TUGAS BERHASIL DIUBAH!*\n\n' +
        `🆔 ID: ${id}\n` +
        `📝 Nama: ${namaTugas}\n` +
        `📅 Deadline: ${deadline} ${jamDeadline}\n\n` +
        '🔔 Jadwal pengingat yang belum terkirim telah dihitung ulang.');
}

export async function handleHapusTugas(sock, msg, role, isi) {
    const chatJid = msg.key.remoteJid;

    if (!punyaAkses(role)) {
        return kirim(sock, chatJid, '❌ Akses ditolak.');
    }

    const bagian = isi.trim().split(/\s+/);
    const id = Number(bagian[1]);

    if (bagian.length !== 2 || !Number.isInteger(id) || id <= 0) {
        return kirim(sock, chatJid,
            'Format: .hapustugas ID\nContoh: .hapustugas 1');
    }

    const hasil = await hapusTugas(id, role);

    if (hasil.tidakDitemukan) {
        return kirim(sock, chatJid, '❌ Tugas tidak ditemukan.');
    }

    if (hasil.aksesDitolak) {
        return kirim(sock, chatJid, '❌ Kamu tidak memiliki akses ke tugas ini.');
    }

    if (!hasil.sukses) {
        return kirim(sock, chatJid, '❌ Gagal menghapus tugas.');
    }

    await kirim(sock, chatJid,
        `✅ Tugas dengan ID ${id} berhasil dihapus beserta jadwal pengingatnya.`);
}
