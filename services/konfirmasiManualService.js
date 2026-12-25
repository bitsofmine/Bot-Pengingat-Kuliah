import db from '../config/database.js';

export async function konfirmasiManual(idPertemuan, owner) {
    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();

        const [rows] = await conn.execute(
            `SELECT
                p.id,
                p.tanggal,
                p.status,
                DATE_FORMAT(p.tanggal, '%d/%m/%Y') AS tanggal_format,
                gs.nama_mk,
                g.id AS grup_id,
                g.nama_grup,
                g.group_jid
             FROM pertemuan p
             JOIN jadwal_kuliah jk ON jk.id = p.jadwal_id
             JOIN grup_semester gs ON gs.id = jk.grup_semester_id
             JOIN grup g ON g.id = gs.grup_id
             WHERE p.id = ?
             LIMIT 1
             FOR UPDATE`,
            [idPertemuan]
        );

        if (rows.length === 0) {
            await conn.rollback();
            return { sukses: false, alasan: 'tidak_ditemukan' };
        }

        const data = rows[0];

        if (data.status !== 'Menunggu Konfirmasi') {
            await conn.rollback();
            return {
                sukses: false,
                alasan: 'status_tidak_valid',
                status: data.status
            };
        }

        await conn.execute(
            `UPDATE pertemuan
             SET status = 'Dikonfirmasi',
                 waktu_konfirmasi = NOW()
             WHERE id = ?
               AND status = 'Menunggu Konfirmasi'`,
            [idPertemuan]
        );

        await conn.execute(
            `INSERT INTO activity_log
             (grup_id, nomor_wa, nama_pengguna, role, aktivitas,
              detail, data_sebelum, data_sesudah)
             VALUES (?, ?, ?, 'Owner', ?, ?, ?, ?)`,
            [
                data.grup_id,
                owner.nomor_wa,
                owner.nama,
                'Konfirmasi Manual Perkuliahan',
                `Owner mengonfirmasi secara manual ${data.nama_mk} tanggal ${data.tanggal_format}.`,
                JSON.stringify({ status: 'Menunggu Konfirmasi' }),
                JSON.stringify({ status: 'Dikonfirmasi' })
            ]
        );

        await conn.commit();

        return {
            sukses: true,
            ...data
        };

    } catch (error) {
        await conn.rollback();
        console.error('[KONFIRMASI MANUAL SERVICE]', error);
        return { sukses: false, alasan: 'kesalahan_database' };
    } finally {
        conn.release();
    }
}
