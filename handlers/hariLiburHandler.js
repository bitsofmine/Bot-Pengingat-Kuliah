import {
    tambahHariLibur,
    lihatHariLibur,
    hapusHariLibur
} from '../services/hariLiburService.js';

export async function handleSetLibur(sock, msg, role, isi) {
    const chatJid = msg.key.remoteJid;

    if (!['Owner', 'Ketua Kelas'].includes(role?.role)) {
        await sock.sendMessage(chatJid, {
            text: '❌ Hanya Owner dan Ketua Kelas yang dapat menambahkan hari libur.'
        });
        return;
    }

    const bagian = isi.trim().split(/\s+/);

    if (bagian.length < 6) {
        await sock.sendMessage(chatJid, {
            text:
                'Format perintah:\n' +
                '.setlibur ID_SEMESTER SEMUA|ID_GRUP Nama_Libur YYYY-MM-DD YYYY-MM-DD\n\n' +
                'Contoh:\n' +
                '.setlibur 1 SEMUA Libur_Nasional 2026-12-25 2026-12-25'
        });
        return;
    }

    const semesterId = Number(bagian[1]);
    const targetGrup = bagian[2].toUpperCase();

    if (!Number.isInteger(semesterId) || semesterId <= 0) {
        await sock.sendMessage(chatJid, { text: '❌ ID semester tidak valid.' });
        return;
    }

    let grupId = null;

    if (targetGrup !== 'SEMUA') {
        grupId = Number(targetGrup);

        if (!Number.isInteger(grupId) || grupId <= 0) {
            await sock.sendMessage(chatJid, {
                text: '❌ Target harus SEMUA atau ID Grup Kelas.'
            });
            return;
        }
    }

    if (role.role === 'Ketua Kelas') {
        const grupIds = (role.grup_ids || []).map(Number);

        if (grupId === null || !grupIds.includes(grupId)) {
            await sock.sendMessage(chatJid, {
                text: '❌ Ketua Kelas hanya dapat mengelola hari libur grupnya sendiri.'
            });
            return;
        }
    }

    const namaLibur = bagian.slice(3, -2).join(' ').replace(/_/g, ' ');
    const tanggalMulai = bagian.at(-2);
    const tanggalSelesai = bagian.at(-1);

    const validTanggal = tanggal => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return false;
        const date = new Date(`${tanggal}T00:00:00Z`);
        return !Number.isNaN(date.getTime()) &&
            date.toISOString().slice(0, 10) === tanggal;
    };

    if (!validTanggal(tanggalMulai) || !validTanggal(tanggalSelesai)) {
        await sock.sendMessage(chatJid, {
            text: '❌ Format tanggal harus YYYY-MM-DD.'
        });
        return;
    }

    if (tanggalSelesai < tanggalMulai) {
        await sock.sendMessage(chatJid, {
            text: '❌ Tanggal selesai tidak boleh lebih awal.'
        });
        return;
    }

    if (!namaLibur || namaLibur.length > 150) {
        await sock.sendMessage(chatJid, {
            text: '❌ Nama hari libur wajib diisi, maksimal 150 karakter.'
        });
        return;
    }

    const hasil = await tambahHariLibur(
        semesterId,
        grupId,
        namaLibur,
        tanggalMulai,
        tanggalSelesai
    );

    if (hasil.semesterTidakDitemukan) {
        await sock.sendMessage(chatJid, { text: '❌ Semester tidak ditemukan.' });
        return;
    }

    if (hasil.diLuarSemester) {
        await sock.sendMessage(chatJid, {
            text: '❌ Tanggal berada di luar rentang semester.'
        });
        return;
    }

    if (hasil.grupTidakValid) {
        await sock.sendMessage(chatJid, {
            text: '❌ Grup Kelas tidak valid atau tidak terhubung dengan semester tersebut.'
        });
        return;
    }

    if (hasil.jadwalBertabrakan) {
        await sock.sendMessage(chatJid, {
            text: '❌ Hari libur dengan cakupan yang sama sudah terdaftar pada tanggal tersebut.'
        });
        return;
    }

    if (!hasil.sukses) {
        await sock.sendMessage(chatJid, {
            text: '❌ Gagal menambahkan hari libur. Periksa log server.'
        });
        return;
    }

    await sock.sendMessage(chatJid, {
        text:
            '✅ *HARI LIBUR BERHASIL DITAMBAHKAN!*\n\n' +
            `ID: ${hasil.id}\n` +
            `Nama: ${namaLibur}\n` +
            `Semester: ${hasil.namaSemester}\n` +
            `Cakupan: ${hasil.namaGrup}\n` +
            `Tanggal: ${tanggalMulai} sampai ${tanggalSelesai}`
    });
}

export async function handleDaftarLibur(sock, msg, role) {
    const chatJid = msg.key.remoteJid;

    if (!['Owner', 'Ketua Kelas'].includes(role?.role)) {
        await sock.sendMessage(chatJid, {
            text: '❌ Hanya Owner dan Ketua Kelas yang dapat melihat daftar hari libur.'
        });
        return;
    }

    const hasil = await lihatHariLibur(role);

    if (!hasil.sukses) {
        await sock.sendMessage(chatJid, {
            text: '❌ Gagal mengambil daftar hari libur.'
        });
        return;
    }

    if (hasil.daftar.length === 0) {
        await sock.sendMessage(chatJid, {
            text: '📭 Belum ada data hari libur.'
        });
        return;
    }

    let pesan = '📚 *DAFTAR HARI LIBUR*\n\n';

    for (const item of hasil.daftar) {
        const cakupan = item.grup_id === null
            ? 'Semua Grup Kelas'
            : item.nama_grup;

        pesan +=
            `🆔 ID: ${item.id}\n` +
            `📌 ${item.nama_libur}\n` +
            `🎓 Semester: ${item.nama_semester}\n` +
            `🏫 Cakupan: ${cakupan}\n` +
            `📅 ${item.tanggal_mulai} s.d. ${item.tanggal_selesai}\n\n`;
    }

    await sock.sendMessage(chatJid, {
        text: pesan.trim()
    });
}

const editLiburPending = new Map();

function ambilNomorEditLibur(msg) {
    const nomorJid = msg.key.participantAlt ||
        msg.key.participant ||
        msg.key.remoteJidAlt ||
        msg.key.remoteJid;

    return (nomorJid || '').replace(/\D/g, '');
}

export async function handleEditLibur(sock, msg, role, isi) {
    const chatJid = msg.key.remoteJid;

    if (!['Owner', 'Ketua Kelas'].includes(role?.role)) {
        await sock.sendMessage(chatJid, {
            text: '❌ Hanya Owner dan Ketua Kelas yang dapat mengedit hari libur.'
        });
        return;
    }

    const bagian = isi.trim().split(/\s+/);

    if (bagian.length < 5) {
        await sock.sendMessage(chatJid, {
            text:
                'Format perintah:\n' +
                '.editlibur ID_LIBUR Nama_Libur YYYY-MM-DD YYYY-MM-DD\n\n' +
                'Contoh:\n' +
                '.editlibur 1 Libur_Akademik 2026-12-23 2026-12-25'
        });
        return;
    }

    const id = Number(bagian[1]);
    const namaLibur = bagian.slice(2, -2).join(' ').replace(/_/g, ' ');
    const tanggalMulai = bagian.at(-2);
    const tanggalSelesai = bagian.at(-1);

    if (!Number.isInteger(id) || id <= 0) {
        await sock.sendMessage(chatJid, {
            text: '❌ ID hari libur tidak valid.'
        });
        return;
    }

    if (!namaLibur || namaLibur.length > 150) {
        await sock.sendMessage(chatJid, {
            text: '❌ Nama hari libur wajib diisi, maksimal 150 karakter.'
        });
        return;
    }

    const validTanggal = tanggal => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return false;

        const date = new Date(`${tanggal}T00:00:00Z`);

        return !Number.isNaN(date.getTime()) &&
            date.toISOString().slice(0, 10) === tanggal;
    };

    if (!validTanggal(tanggalMulai) || !validTanggal(tanggalSelesai)) {
        await sock.sendMessage(chatJid, {
            text: '❌ Format tanggal harus YYYY-MM-DD.'
        });
        return;
    }

    if (tanggalSelesai < tanggalMulai) {
        await sock.sendMessage(chatJid, {
            text: '❌ Tanggal selesai tidak boleh lebih awal.'
        });
        return;
    }

    const { lihatHariLibur } = await import('../services/hariLiburService.js');
    const hasilDaftar = await lihatHariLibur(role);

    if (!hasilDaftar.sukses) {
        await sock.sendMessage(chatJid, {
            text: '❌ Gagal memeriksa data hari libur.'
        });
        return;
    }

    const data = hasilDaftar.daftar.find(item => Number(item.id) === id);

    if (!data) {
        await sock.sendMessage(chatJid, {
            text: '❌ Data tidak ditemukan atau kamu tidak memiliki akses.'
        });
        return;
    }

    const nomor = ambilNomorEditLibur(msg);
    const kunci = `${chatJid}:${nomor}`;

    editLiburPending.set(kunci, {
        id,
        namaLibur,
        tanggalMulai,
        tanggalSelesai,
        kedaluwarsa: Date.now() + 5 * 60 * 1000
    });

    await sock.sendMessage(chatJid, {
        text:
            '⚠️ *KONFIRMASI EDIT HARI LIBUR*\n\n' +
            `ID: ${id}\n` +
            `Nama lama: ${data.nama_libur}\n` +
            `Nama baru: ${namaLibur}\n` +
            `Semester: ${data.nama_semester}\n` +
            `Tanggal lama: ${data.tanggal_mulai} s.d. ${data.tanggal_selesai}\n` +
            `Tanggal baru: ${tanggalMulai} s.d. ${tanggalSelesai}\n\n` +
            'Ketik .konfirmasieditlibur untuk menyimpan perubahan.\n' +
            'Ketik .bataleditlibur untuk membatalkan.'
    });
}

export async function handleKonfirmasiEditLibur(sock, msg, role) {
    const chatJid = msg.key.remoteJid;
    const nomor = ambilNomorEditLibur(msg);
    const kunci = `${chatJid}:${nomor}`;
    const pending = editLiburPending.get(kunci);

    if (!pending) {
        await sock.sendMessage(chatJid, {
            text: '❌ Tidak ada perubahan hari libur yang menunggu konfirmasi.'
        });
        return;
    }

    if (pending.kedaluwarsa < Date.now()) {
        editLiburPending.delete(kunci);

        await sock.sendMessage(chatJid, {
            text: '⌛ Konfirmasi edit sudah kedaluwarsa. Silakan ulangi perintah.'
        });
        return;
    }

    const { ubahHariLibur } = await import('../services/hariLiburService.js');

    const hasil = await ubahHariLibur(
        pending.id,
        pending.namaLibur,
        pending.tanggalMulai,
        pending.tanggalSelesai,
        role
    );

    editLiburPending.delete(kunci);

    if (hasil.tidakDitemukan) {
        await sock.sendMessage(chatJid, {
            text: '❌ Data hari libur sudah tidak ditemukan.'
        });
        return;
    }

    if (hasil.aksesDitolak) {
        await sock.sendMessage(chatJid, {
            text: '❌ Kamu tidak memiliki akses untuk mengedit data ini.'
        });
        return;
    }

    if (hasil.diLuarSemester) {
        await sock.sendMessage(chatJid, {
            text: '❌ Tanggal berada di luar rentang semester.'
        });
        return;
    }

    if (hasil.jadwalBertabrakan) {
        await sock.sendMessage(chatJid, {
            text: '❌ Tanggal bertabrakan dengan hari libur lain pada cakupan yang sama.'
        });
        return;
    }

    if (!hasil.sukses) {
        await sock.sendMessage(chatJid, {
            text: '❌ Gagal mengubah hari libur.'
        });
        return;
    }

    await sock.sendMessage(chatJid, {
        text: `✅ Hari libur ID ${pending.id} berhasil diperbarui.`
    });
}

export async function handleBatalEditLibur(sock, msg) {
    const chatJid = msg.key.remoteJid;
    const nomor = ambilNomorEditLibur(msg);
    const kunci = `${chatJid}:${nomor}`;

    if (!editLiburPending.has(kunci)) {
        await sock.sendMessage(chatJid, {
            text: '❌ Tidak ada perubahan hari libur yang menunggu pembatalan.'
        });
        return;
    }

    editLiburPending.delete(kunci);

    await sock.sendMessage(chatJid, {
        text: '✅ Perubahan hari libur dibatalkan.'
    });
}


const hapusLiburPending = new Map();

export async function handleHapusLibur(sock, msg, role, isi) {
    const chatJid = msg.key.remoteJid;

    if (!['Owner', 'Ketua Kelas'].includes(role?.role)) {
        await sock.sendMessage(chatJid, {
            text: '❌ Hanya Owner dan Ketua Kelas yang dapat menghapus hari libur.'
        });
        return;
    }

    const bagian = isi.trim().split(/\s+/);
    const id = Number(bagian[1]);

    if (
        bagian.length !== 2 ||
        !Number.isInteger(id) ||
        id <= 0
    ) {
        await sock.sendMessage(chatJid, {
            text: 'Format perintah:\n.hapuslibur ID_LIBUR\n\nContoh:\n.hapuslibur 1'
        });
        return;
    }

    const hasil = await lihatHariLibur(role);

    if (!hasil.sukses) {
        await sock.sendMessage(chatJid, {
            text: '❌ Gagal memeriksa data hari libur.'
        });
        return;
    }

    const data = hasil.daftar.find(item => Number(item.id) === id);

    if (!data) {
        await sock.sendMessage(chatJid, {
            text: '❌ Data tidak ditemukan atau kamu tidak memiliki akses.'
        });
        return;
    }

    const nomor = ambilNomorEditLibur(msg);
    const kunci = `${chatJid}:${nomor}`;

    hapusLiburPending.set(kunci, {
        id,
        kedaluwarsa: Date.now() + 5 * 60 * 1000
    });

    await sock.sendMessage(chatJid, {
        text:
            '⚠️ *KONFIRMASI HAPUS HARI LIBUR*\n\n' +
            `ID: ${data.id}\n` +
            `Nama: ${data.nama_libur}\n` +
            `Semester: ${data.nama_semester}\n` +
            `Cakupan: ${data.grup_id === null ? 'Semua Grup Kelas' : data.nama_grup}\n` +
            `Tanggal: ${data.tanggal_mulai} s.d. ${data.tanggal_selesai}\n\n` +
            'Yakin ingin menghapus data ini?\n\n' +
            'Ketik .konfirmasihapuslibur untuk melanjutkan.\n' +
            'Ketik .batalhapuslibur untuk membatalkan.'
    });
}

export async function handleKonfirmasiHapusLibur(sock, msg, role) {
    const chatJid = msg.key.remoteJid;
    const nomor = ambilNomorEditLibur(msg);
    const kunci = `${chatJid}:${nomor}`;

    const pending = hapusLiburPending.get(kunci);

    if (!pending) {
        await sock.sendMessage(chatJid, {
            text: '❌ Tidak ada penghapusan hari libur yang menunggu konfirmasi.'
        });
        return;
    }

    if (pending.kedaluwarsa < Date.now()) {
        hapusLiburPending.delete(kunci);

        await sock.sendMessage(chatJid, {
            text: '⌛ Konfirmasi penghapusan sudah kedaluwarsa. Silakan ulangi perintah.'
        });
        return;
    }

    const hasil = await hapusHariLibur(pending.id, role);

    hapusLiburPending.delete(kunci);

    if (hasil.tidakDitemukan) {
        await sock.sendMessage(chatJid, {
            text: '❌ Data hari libur sudah tidak ditemukan.'
        });
        return;
    }

    if (hasil.aksesDitolak) {
        await sock.sendMessage(chatJid, {
            text: '❌ Kamu tidak memiliki akses untuk menghapus data ini.'
        });
        return;
    }

    if (!hasil.sukses) {
        await sock.sendMessage(chatJid, {
            text: '❌ Gagal menghapus hari libur.'
        });
        return;
    }

    await sock.sendMessage(chatJid, {
        text: `✅ Hari libur dengan ID ${pending.id} berhasil dihapus.`
    });
}

export async function handleBatalHapusLibur(sock, msg) {
    const chatJid = msg.key.remoteJid;
    const nomor = ambilNomorEditLibur(msg);
    const kunci = `${chatJid}:${nomor}`;

    if (!hapusLiburPending.has(kunci)) {
        await sock.sendMessage(chatJid, {
            text: '❌ Tidak ada penghapusan hari libur yang menunggu pembatalan.'
        });
        return;
    }

    hapusLiburPending.delete(kunci);

    await sock.sendMessage(chatJid, {
        text: '✅ Penghapusan hari libur dibatalkan.'
    });
}
