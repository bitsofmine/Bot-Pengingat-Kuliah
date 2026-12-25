import db from '../config/database.js';

export async function cekOwner(nomorWA) {
    try {
        if (!nomorWA) return null;

        const nomor = nomorWA.replace(/\D/g, '');

        const [rows] = await db.execute(
            `SELECT id, nama, nomor_wa
             FROM owners
             WHERE nomor_wa = ?
             AND aktif = TRUE
             LIMIT 1`,
            [nomor]
        );

        return rows.length > 0 ? rows[0] : null;

    } catch (error) {
        console.error('Gagal memeriksa Owner:', error.message);
        return null;
    }
}
