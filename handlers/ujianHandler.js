import {
    tambahUjian,
    lihatUjian,
    detailUjian,
    ubahUjian,
    hapusUjian
} from '../services/ujianService.js';

function punyaAkses(role) {
    return ['Owner', 'Ketua Kelas'].includes(role?.role);
}

function formatTanggal(tanggal) {
    if (!tanggal) return '-';
    return String(tanggal).slice(0, 10);
}

function parseDataUjian(teks) {
    const bagian = teks.trim().split(/\s+/);

    if (bagian.length < 5) return null;

    const grupSemesterId = Number(bagian[1]);
    const jenisUjian = bagian[2]?.toUpperCase();
    const tanggal = bagian[3];
    const jam = bagian[4];

    if (!Number.isInteger(grupSemesterId) || grupSemesterId <= 0) {
        return null;
    }

    if (!['UTS', 'UAS'].includes(jenisUjian)) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return null;
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(jam)) return null;

    return {
        grupSemesterId,
        jenisUjian,
        tanggal,
        jam,
        tambahan: bagian.slice(5).join(' ')
    };
}

async function balas(sock, msg, text) {
    await sock.sendMessage(msg.key.remoteJid, {
        text
    }, {
        quoted: msg
    });
}

export async function handleTambahUjian(sock, msg, role, isi) {
    if (!punyaAkses(role)) {
        return balas(sock, msg, '⛔ Kamu tidak memiliki akses untuk menambahkan ujian.');
    }

    const data = parseDataUjian(isi);

    if (!data) {
        return balas(sock, msg,
            '⚠️ *FORMAT PERINTAH SALAH*\n\n' +
            '.tambahujian ID_GRUP_SEMESTER UTS/UAS YYYY-MM-DD HH:MM [Ruangan] [Catatan]\n\n' +
            'Contoh:\n' +
            '.tambahujian 1 UTS 2027-01-15 09:00 Ruang A201 Bawa KTM'
        );
    }

    const kata = data.tambahan.split(/\s+/);
    const ruangan = kata.length ? kata.shift() : null;
    const catatan = kata.join(' ') || null;

    const hasil = await tambahUjian(
        data.grupSemesterId,
        data.jenisUjian,
        data.tanggal,
        data.jam,
        ruangan,
        catatan,
        role
    );

    if (hasil.grupTidakValid) {
        return balas(sock, msg,
            '❌ Grup mata kuliah tidak ditemukan, tidak aktif, atau kamu tidak memiliki akses.'
        );
    }

    if (hasil.tanggalLewat) {
        return balas(sock, msg,
            '⚠️ Jadwal ujian harus berada di masa mendatang.'
        );
    }

    if (!hasil.sukses) {
        return balas(sock, msg, '❌ Gagal menambahkan ujian. Silakan coba lagi.');
    }

    return balas(sock, msg,
        '✅ *UJIAN BERHASIL DITAMBAHKAN!*\n\n' +
        `🆔 ID: ${hasil.id}\n` +
        `📚 Mata Kuliah: ${hasil.namaMK}\n` +
        `🏫 Grup: ${hasil.namaGrupMK}\n` +
        `📝 Jenis: ${data.jenisUjian}\n` +
        `📅 Tanggal: ${data.tanggal}\n` +
        `⏰ Jam: ${data.jam} WIB\n` +
        `📍 Ruangan: ${ruangan || '-'}\n` +
        `📄 Catatan: ${catatan || '-'}\n\n` +
        '🔔 Pengingat H-3 dan H-1 akan dijadwalkan jika waktunya masih memungkinkan.'
    );
}

export async function handleDaftarUjian(sock, msg, role) {
    if (!punyaAkses(role)) {
        return balas(sock, msg, '⛔ Kamu tidak memiliki akses untuk melihat daftar ujian.');
    }

    const hasil = await lihatUjian(role);

    if (!hasil.sukses) {
        return balas(sock, msg, '❌ Gagal mengambil daftar ujian.');
    }

    if (!hasil.daftar.length) {
        return balas(sock, msg, '📭 Belum ada ujian yang terdaftar.');
    }

    let pesan = '📚 *DAFTAR UJIAN*\n\n';

    for (const ujian of hasil.daftar) {
        pesan +=
            `🆔 ID: ${ujian.id}\n` +
            `📝 ${ujian.jenis_ujian}\n` +
            `📖 Mata Kuliah: ${ujian.nama_mk}\n` +
            `🏫 Grup Kelas: ${ujian.nama_grup_kelas}\n` +
            `📅 Tanggal: ${formatTanggal(ujian.tanggal)}\n` +
            `⏰ Jam: ${ujian.jam}\n` +
            `📍 Ruangan: ${ujian.ruangan || '-'}\n\n`;
    }

    return balas(sock, msg, pesan.trim());
}

export async function handleDetailUjian(sock, msg, role, isi) {
    if (!punyaAkses(role)) {
        return balas(sock, msg, '⛔ Kamu tidak memiliki akses untuk melihat detail ujian.');
    }

    const bagian = isi.trim().split(/\s+/);
    const id = Number(bagian[1]);

    if (!Number.isInteger(id) || id <= 0) {
        return balas(sock, msg, '⚠️ Format: .detailujian ID');
    }

    const hasil = await detailUjian(id, role);

    if (hasil.tidakDitemukan) {
        return balas(sock, msg, '❌ Data ujian tidak ditemukan.');
    }

    if (hasil.aksesDitolak) {
        return balas(sock, msg, '⛔ Kamu tidak memiliki akses ke ujian ini.');
    }

    if (!hasil.sukses) {
        return balas(sock, msg, '❌ Gagal mengambil detail ujian.');
    }

    const ujian = hasil.ujian;

    let pesan =
        '📋 *DETAIL UJIAN*\n\n' +
        `🆔 ID: ${ujian.id}\n` +
        `📝 Jenis: ${ujian.jenis_ujian}\n` +
        `📚 Mata Kuliah: ${ujian.nama_mk}\n` +
        `🏫 Grup: ${ujian.nama_grup_mk}\n` +
        `📅 Tanggal: ${ujian.tanggal}\n` +
        `⏰ Jam: ${ujian.jam}\n` +
        `📍 Ruangan: ${ujian.ruangan || '-'}\n` +
        `📄 Catatan: ${ujian.catatan || '-'}\n\n` +
        '*JADWAL PENGINGAT*\n';

    if (!hasil.pengingat.length) {
        pesan += 'Belum ada pengingat yang dijadwalkan.';
    } else {
        for (const item of hasil.pengingat) {
            pesan +=
                `${item.jenis}: ${item.waktu_kirim} WIB — ${item.status}\n`;
        }
    }

    return balas(sock, msg, pesan.trim());
}

export async function handleEditUjian(sock, msg, role, isi) {
    if (!punyaAkses(role)) {
        return balas(sock, msg, '⛔ Kamu tidak memiliki akses untuk mengubah ujian.');
    }

    const bagian = isi.trim().split(/\s+/);

    if (bagian.length < 6) {
        return balas(sock, msg,
            '⚠️ *FORMAT SALAH*\n\n' +
            '.editujian ID UTS/UAS YYYY-MM-DD HH:MM [Ruangan] [Catatan]'
        );
    }

    const id = Number(bagian[1]);
    const jenisUjian = bagian[2]?.toUpperCase();
    const tanggal = bagian[3];
    const jam = bagian[4];

    if (!Number.isInteger(id) || id <= 0 ||
        !['UTS', 'UAS'].includes(jenisUjian) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(tanggal) ||
        !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(jam)) {
        return balas(sock, msg,
            '⚠️ Format salah. Contoh:\n.editujian 1 UAS 2027-06-15 09:00 Ruang A201 Bawa KTM'
        );
    }

    const kata = bagian.slice(5);
    const ruangan = kata.length ? kata.shift() : null;
    const catatan = kata.join(' ') || null;

    const hasil = await ubahUjian(
        id,
        jenisUjian,
        tanggal,
        jam,
        ruangan,
        catatan,
        role
    );

    if (hasil.tidakDitemukan) {
        return balas(sock, msg, '❌ Data ujian tidak ditemukan.');
    }

    if (hasil.aksesDitolak) {
        return balas(sock, msg, '⛔ Kamu tidak memiliki akses ke ujian ini.');
    }

    if (hasil.tanggalLewat) {
        return balas(sock, msg, '⚠️ Jadwal ujian harus berada di masa mendatang.');
    }

    if (!hasil.sukses) {
        return balas(sock, msg, '❌ Gagal mengubah ujian.');
    }

    return balas(sock, msg,
        '✅ *UJIAN BERHASIL DIUBAH!*\n\n' +
        `🆔 ID: ${id}\n` +
        `📝 Jenis: ${jenisUjian}\n` +
        `📅 Tanggal: ${tanggal}\n` +
        `⏰ Jam: ${jam} WIB\n\n` +
        '🔔 Jadwal pengingat yang belum terkirim telah dihitung ulang.'
    );
}

export async function handleHapusUjian(sock, msg, role, isi) {
    if (!punyaAkses(role)) {
        return balas(sock, msg, '⛔ Kamu tidak memiliki akses untuk menghapus ujian.');
    }

    const bagian = isi.trim().split(/\s+/);
    const id = Number(bagian[1]);

    if (!Number.isInteger(id) || id <= 0) {
        return balas(sock, msg, '⚠️ Format: .hapusujian ID');
    }

    const hasil = await hapusUjian(id, role);

    if (hasil.tidakDitemukan) {
        return balas(sock, msg, '❌ Data ujian tidak ditemukan.');
    }

    if (hasil.aksesDitolak) {
        return balas(sock, msg, '⛔ Kamu tidak memiliki akses ke ujian ini.');
    }

    if (!hasil.sukses) {
        return balas(sock, msg, '❌ Gagal menghapus ujian.');
    }

    return balas(sock, msg,
        `✅ Ujian dengan ID ${id} berhasil dihapus beserta jadwal pengingatnya.`
    );
}
