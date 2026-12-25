import db from '../config/database.js';

export async function setKetuaKelas(grupId, nama, nomorWA) {
    try {
        // Cek apakah nomor sudah terdaftar aktif di grup ini
        const [cek] = await db.execute(
            `SELECT id
             FROM ketua_kelas
             WHERE grup_id = ?
               AND nomor_wa = ?
               AND aktif = TRUE
             LIMIT 1`,
            [grupId, nomorWA]
        );

        if (cek.length > 0) {
            return {
                sukses: false,
                duplikat: true
            };
        }

        // Tambahkan Ketua Kelas baru tanpa menonaktifkan yang lama
        const [hasil] = await db.execute(
            `INSERT INTO ketua_kelas
             (grup_id, nama, nomor_wa, aktif)
             VALUES (?, ?, ?, TRUE)`,
            [grupId, nama, nomorWA]
        );

        return {
            sukses: true,
            id: hasil.insertId
        };

    } catch (error) {
        console.error('Gagal mengatur Ketua Kelas:', error.message);
        return { sukses: false };
    }
}
