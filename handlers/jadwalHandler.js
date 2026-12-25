import {
    tambahJadwal,
    ubahJadwal
} from '../services/jadwalService.js';

const daftarHari = [
    'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'
];

const formatJam = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function handleSetJadwal(sock, msg, role, isi) {
    const chatJid = msg.key.remoteJid;

    if (!['Owner', 'Ketua Kelas'].includes(role.role)) {
        await sock.sendMessage(chatJid, {
            text: '❌ Perintah ini hanya untuk Owner dan Ketua Kelas.'
        });
        return;
    }

    const bagian = isi.trim().split(/\s+/);

    if (bagian.length < 5 || bagian.length > 6) {
        await sock.sendMessage(chatJid, {
            text:
                'Format:\n' +
                '.setjadwal ID_GRUP_SEMESTER HARI JAM_MULAI JAM_SELESAI [RUANGAN]\n\n' +
                'Contoh:\n' +
                '.setjadwal 1 Senin 08:00 10:30 Lab_Komputer'
        });
        return;
    }

    const grupSemesterId = Number(bagian[1]);
    const hari = bagian[2];
    const jamMulai = bagian[3];
    const jamSelesai = bagian[4];
    const ruangan = bagian[5]?.replace(/_/g, ' ') || null;

    if (!Number.isSafeInteger(grupSemesterId) || grupSemesterId < 1) {
        await sock.sendMessage(chatJid, {
            text: '❌ ID Grup Semester tidak valid.'
        });
        return;
    }

    if (!daftarHari.includes(hari)) {
        await sock.sendMessage(chatJid, {
            text: '❌ Hari harus Senin sampai Jumat.'
        });
        return;
    }

    if (!formatJam.test(jamMulai) || !formatJam.test(jamSelesai)) {
        await sock.sendMessage(chatJid, {
            text: '❌ Format jam harus HH:MM, contoh 08:00.'
        });
        return;
    }

    if (jamSelesai <= jamMulai) {
        await sock.sendMessage(chatJid, {
            text: '❌ Jam selesai harus lebih besar dari jam mulai.'
        });
        return;
    }

    const hasil = await tambahJadwal(
        grupSemesterId,
        hari,
        jamMulai,
        jamSelesai,
        ruangan,
        role
    );

    let pesan;

    if (hasil.sukses) {
        pesan =
            '✅ JADWAL KULIAH BERHASIL DITAMBAHKAN\n\n' +
            `Mata Kuliah: ${hasil.namaMk}\n` +
            `Grup WhatsApp: ${hasil.namaGrup}\n` +
            `Hari: ${hasil.hari}\n` +
            `Waktu: ${hasil.jamMulai} - ${hasil.jamSelesai}\n` +
            `Ruangan: ${hasil.ruangan || '-'}\n` +
            `ID Jadwal: ${hasil.jadwalId}`;
    } else if (hasil.aksesDitolak) {
        pesan = '❌ Kamu tidak memiliki akses untuk mengatur jadwal Mata Kuliah ini.';
    } else if (hasil.mataKuliahTidakDitemukan) {
        pesan = '❌ Mata Kuliah tidak ditemukan, tidak aktif, atau belum terhubung ke grup Kelas.';
    } else {
        pesan = '❌ Gagal menambahkan jadwal. Periksa log bot.';
    }

    await sock.sendMessage(chatJid, { text: pesan });
}

export async function handleEditJadwal(sock, msg, role, isi) {
    const chatJid = msg.key.remoteJid;

    if (!['Owner', 'Ketua Kelas'].includes(role.role)) {
        await sock.sendMessage(chatJid, {
            text: '❌ Perintah ini hanya untuk Owner dan Ketua Kelas.'
        });
        return;
    }

    const bagian = isi.trim().split(/\s+/);

    if (bagian.length < 5 || bagian.length > 6) {
        await sock.sendMessage(chatJid, {
            text:
                'Format:\n' +
                '.editjadwal ID_JADWAL HARI JAM_MULAI JAM_SELESAI [RUANGAN]\n\n' +
                'Contoh:\n' +
                '.editjadwal 1 Senin 09:00 11:30 Lab_Komputer'
        });
        return;
    }

    const jadwalId = Number(bagian[1]);
    const hari = bagian[2];
    const jamMulai = bagian[3];
    const jamSelesai = bagian[4];
    const ruangan = bagian[5]?.replace(/_/g, ' ') || null;

    if (!Number.isSafeInteger(jadwalId) || jadwalId < 1) {
        await sock.sendMessage(chatJid, {
            text: '❌ ID Jadwal tidak valid.'
        });
        return;
    }

    if (!daftarHari.includes(hari)) {
        await sock.sendMessage(chatJid, {
            text: '❌ Hari harus Senin sampai Jumat.'
        });
        return;
    }

    if (!formatJam.test(jamMulai) || !formatJam.test(jamSelesai)) {
        await sock.sendMessage(chatJid, {
            text: '❌ Format jam harus HH:MM, contoh 08:00.'
        });
        return;
    }

    if (jamSelesai <= jamMulai) {
        await sock.sendMessage(chatJid, {
            text: '❌ Jam selesai harus lebih besar dari jam mulai.'
        });
        return;
    }

    const hasil = await ubahJadwal(
        jadwalId,
        hari,
        jamMulai,
        jamSelesai,
        ruangan,
        role
    );

    let pesan;

    if (hasil.sukses) {
        pesan =
            '✅ JADWAL KULIAH BERHASIL DIUBAH\n\n' +
            `Mata Kuliah: ${hasil.namaMk}\n` +
            `Grup WhatsApp: ${hasil.namaGrup}\n` +
            `Hari: ${hasil.hari}\n` +
            `Waktu: ${hasil.jamMulai} - ${hasil.jamSelesai}\n` +
            `Ruangan: ${hasil.ruangan || '-'}\n` +
            `ID Jadwal: ${hasil.jadwalId}`;
    } else if (hasil.aksesDitolak) {
        pesan = '❌ Kamu tidak memiliki akses untuk mengubah jadwal ini.';
    } else if (hasil.jadwalTidakDitemukan) {
        pesan = '❌ Jadwal tidak ditemukan atau sudah tidak aktif.';
    } else {
        pesan = '❌ Gagal mengubah jadwal. Periksa log bot.';
    }

    await sock.sendMessage(chatJid, { text: pesan });
}
