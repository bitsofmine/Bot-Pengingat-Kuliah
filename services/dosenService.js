import db from '../config/database.js';

export async function setDosen(nama, nomorWA) {
    try {
        // Cek apakah nomor Dosen sudah terdaftar
        const [cek] = await db.execute(
            `SELECT id
             FROM dosen
             WHERE nomor_wa = ?
             LIMIT 1`,
            [nomorWA]
        );

        if (cek.length > 0) {
            return {
                sukses: false,
                duplikat: true
            };
        }

        // Simpan Dosen baru
        const [hasil] = await db.execute(
            `INSERT INTO dosen
             (nama, nomor_wa, aktif)
             VALUES (?, ?, TRUE)`,
            [nama, nomorWA]
        );

        return {
            sukses: true,
            id: hasil.insertId
        };

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return {
                sukses: false,
                duplikat: true
            };
        }

        console.error('Gagal mendaftarkan Dosen:', error.message);
        return { sukses: false };
    }
}
