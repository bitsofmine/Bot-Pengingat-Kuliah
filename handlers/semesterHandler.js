import { buatSemester } from '../services/semesterService.js';

export async function handleBuatSemester(sock, msg, role, isi) {
    const chatJid = msg.key.remoteJid;

    if (role.role !== 'Owner') {
        await sock.sendMessage(chatJid, {
            text: 'Maaf, hanya Owner yang dapat membuat semester.'
        });
        return;
    }

    if (chatJid.endsWith('@g.us')) {
        await sock.sendMessage(chatJid, {
            text: 'Perintah .buatsemester hanya bisa digunakan melalui Private Chat.'
        });
        return;
    }

    const bagian = isi.trim().split(/\s+/);

    if (bagian.length !== 4) {
        await sock.sendMessage(chatJid, {
            text:
                'Format perintah:\n' +
                '.buatsemester Nama_Semester YYYY-MM-DD YYYY-MM-DD\n\n' +
                'Contoh:\n' +
                '.buatsemester Ganjil_2026/2027 2026-09-01 2027-01-31'
        });
        return;
    }

    const nama = bagian[1].replace(/_/g, ' ');
    const tanggalMulai = bagian[2];
    const tanggalSelesai = bagian[3];

    const validTanggal = (tanggal) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
            return false;
        }

        const date = new Date(`${tanggal}T00:00:00Z`);

        return !Number.isNaN(date.getTime()) &&
            date.toISOString().slice(0, 10) === tanggal;
    };

    if (!validTanggal(tanggalMulai) || !validTanggal(tanggalSelesai)) {
        await sock.sendMessage(chatJid, {
            text: 'Format tanggal tidak valid. Gunakan YYYY-MM-DD.'
        });
        return;
    }

    if (tanggalSelesai < tanggalMulai) {
        await sock.sendMessage(chatJid, {
            text: 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.'
        });
        return;
    }

    if (nama.length > 50) {
        await sock.sendMessage(chatJid, {
            text: 'Nama semester maksimal 50 karakter.'
        });
        return;
    }

    const hasil = await buatSemester(
        nama,
        tanggalMulai,
        tanggalSelesai
    );

    if (hasil.duplikat) {
        await sock.sendMessage(chatJid, {
            text: `Semester "${nama}" sudah terdaftar.`
        });
        return;
    }

    if (!hasil.sukses) {
        await sock.sendMessage(chatJid, {
            text: 'Gagal membuat semester. Silakan periksa log server.'
        });
        return;
    }

    await sock.sendMessage(chatJid, {
        text:
            '✅ *SEMESTER BERHASIL DIBUAT!*\n\n' +
            `ID Semester: ${hasil.id}\n` +
            `Nama: ${nama}\n` +
            `Tanggal Mulai: ${tanggalMulai}\n` +
            `Tanggal Selesai: ${tanggalSelesai}\n` +
            'Status: Persiapan'
    });
}
