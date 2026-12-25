import db from '../config/database.js';

// Membuat semester baru
export async function buatSemester(nama, tanggalMulai, tanggalSelesai) {
    try {
        const [cek] = await db.execute(
            `SELECT id
             FROM semester
             WHERE LOWER(nama_semester) = LOWER(?)
             LIMIT 1`,
            [nama]
        );

        if (cek.length > 0) {
            return { sukses: false, duplikat: true };
        }

        const [hasil] = await db.execute(
            `INSERT INTO semester
             (nama_semester, tanggal_mulai, tanggal_selesai, status)
             VALUES (?, ?, ?, 'Persiapan')`,
            [nama, tanggalMulai, tanggalSelesai]
        );

        return {
            sukses: true,
            id: hasil.insertId
        };

    } catch (error) {
        console.error('Gagal membuat semester:', error.message);
        return { sukses: false };
    }
}
