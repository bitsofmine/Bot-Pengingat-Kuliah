import db from '../config/database.js';

export async function aturAkhirPekan(hari) {
    try {
        const daftarHari = ['SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU', 'MINGGU'];

        const hasil = [...new Set(hari.map(item => item.trim().toUpperCase()))];

        if (
            hasil.length === 0 ||
            hasil.some(item => !item || !daftarHari.includes(item))
        ) {
            return {
                sukses: false,
                pesan: 'Nama hari tidak valid. Gunakan SENIN sampai MINGGU.'
            };
        }

        await db.execute(
            `UPDATE pengaturan
             SET nilai = ?
             WHERE nama_pengaturan = 'akhir_pekan_aktif'`,
            [hasil.join(',')]
        );

        return { sukses: true, hari: hasil };

    } catch (error) {
        console.error('[LIBUR] Gagal mengatur akhir pekan:', error.message);
        return { sukses: false };
    }
}

export async function lihatAkhirPekan() {
    const [rows] = await db.execute(
        `SELECT nilai
         FROM pengaturan
         WHERE nama_pengaturan = 'akhir_pekan_aktif'
         LIMIT 1`
    );

    return rows[0]?.nilai || '';
}

export async function tambahLiburSemester(nama, mulai, selesai) {
    try {
        const [cek] = await db.execute(
            `SELECT id
             FROM libur_semester
             WHERE NOT (
                 tanggal_selesai < ? OR tanggal_mulai > ?
             )
             LIMIT 1`,
            [mulai, selesai]
        );

        if (cek.length > 0) {
            return { sukses: false, bentrok: true };
        }

        const [hasil] = await db.execute(
            `INSERT INTO libur_semester
             (nama_libur, tanggal_mulai, tanggal_selesai)
             VALUES (?, ?, ?)`,
            [nama, mulai, selesai]
        );

        return { sukses: true, id: hasil.insertId };

    } catch (error) {
        console.error('[LIBUR] Gagal menambahkan libur semester:', error.message);
        return { sukses: false };
    }
}

export async function daftarLiburSemester() {
    const [rows] = await db.execute(
        `SELECT
            id,
            nama_libur,
            DATE_FORMAT(tanggal_mulai, '%Y-%m-%d') AS tanggal_mulai,
            DATE_FORMAT(tanggal_selesai, '%Y-%m-%d') AS tanggal_selesai
         FROM libur_semester
         ORDER BY tanggal_mulai ASC`
    );

    return rows;
}

export async function hapusLiburSemester(id) {
    try {
        const [hasil] = await db.execute(
            `DELETE FROM libur_semester WHERE id = ?`,
            [id]
        );

        return { sukses: hasil.affectedRows > 0 };

    } catch (error) {
        console.error('[LIBUR] Gagal menghapus libur semester:', error.message);
        return { sukses: false };
    }
}
