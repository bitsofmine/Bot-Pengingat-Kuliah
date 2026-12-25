import db from '../config/database.js';

export async function konfirmasiPertemuanDosen(grupJid, nomorWA, isiPesan) {
    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();

        const nomor = nomorWA.replace(/\D/g, '');
        const kataKunci = isiPesan.trim().toUpperCase();

        // Validasi dosen, grup, dan kata kunci
        const [pengampu] = await conn.execute(
            `SELECT
                pm.id,
                pm.kata_kunci_konfirmasi,
                d.nama AS nama_dosen,
                d.nomor_wa,
                gs.id AS grup_semester_id,
                gs.nama_mk,
                g.id AS grup_id,
                g.nama_grup
             FROM pengampu_mk pm
             JOIN dosen d ON d.id = pm.dosen_id
             JOIN grup_semester gs ON gs.id = pm.grup_semester_id
             JOIN grup g ON g.id = gs.grup_id
             JOIN semester s ON s.id = gs.semester_id
             WHERE d.nomor_wa = ?
               AND g.group_jid = ?
               AND d.aktif = TRUE
               AND gs.aktif = TRUE
               AND g.aktif = TRUE
               AND s.status = 'Aktif'
             LIMIT 1
             FOR UPDATE`,
            [nomor, grupJid]
        );

        if (pengampu.length === 0) {
            await conn.rollback();
            return { sukses: false, alasan: 'pengampu_tidak_valid' };
        }

        const dataDosen = pengampu[0];

        if (
            !dataDosen.kata_kunci_konfirmasi ||
            kataKunci !== dataDosen.kata_kunci_konfirmasi.trim().toUpperCase()
        ) {
            await conn.rollback();
            return { sukses: false, alasan: 'kata_kunci_salah' };
        }

        // Ambil pertemuan terdekat yang masih menunggu konfirmasi
        const [pertemuan] = await conn.execute(
            `SELECT
                p.id,
                p.tanggal,
                p.status
             FROM pertemuan p
             JOIN jadwal_kuliah jk ON jk.id = p.jadwal_id
             WHERE jk.grup_semester_id = ?
               AND p.tanggal >= CURDATE()
               AND p.status = 'Menunggu Konfirmasi'
               AND jk.aktif = TRUE
             ORDER BY p.tanggal ASC, jk.jam_mulai ASC
             LIMIT 1
             FOR UPDATE`,
            [dataDosen.grup_semester_id]
        );

        if (pertemuan.length === 0) {
            await conn.rollback();
            return { sukses: false, alasan: 'tidak_ada_pertemuan' };
        }

        const dataPertemuan = pertemuan[0];

        await conn.execute(
            `UPDATE pertemuan
             SET status = 'Dikonfirmasi',
                 waktu_konfirmasi = NOW()
             WHERE id = ?
               AND status = 'Menunggu Konfirmasi'`,
            [dataPertemuan.id]
        );

        await conn.execute(
            `INSERT INTO activity_log
                (grup_id, nomor_wa, nama_pengguna, role,
                 aktivitas, detail, data_sebelum, data_sesudah)
             VALUES (?, ?, ?, 'Dosen', ?, ?, ?, ?)`,
            [
                dataDosen.grup_id,
                nomor,
                dataDosen.nama_dosen,
                'Konfirmasi Perkuliahan',
                `Dosen mengonfirmasi ${dataDosen.nama_mk} tanggal ${dataPertemuan.tanggal}.`,
                JSON.stringify({ status: 'Menunggu Konfirmasi' }),
                JSON.stringify({ status: 'Dikonfirmasi' })
            ]
        );

        await conn.commit();

        const [owners] = await db.execute(
            `SELECT nama, nomor_wa
             FROM owners
             WHERE aktif = TRUE`
        );

        return {
            sukses: true,
            namaDosen: dataDosen.nama_dosen,
            namaMk: dataDosen.nama_mk,
            namaGrup: dataDosen.nama_grup,
            tanggal: dataPertemuan.tanggal,
            owners
        };

    } catch (error) {
        await conn.rollback();
        console.error('Gagal memproses konfirmasi dosen:', error);
        return { sukses: false, alasan: 'kesalahan_database' };

    } finally {
        conn.release();
    }
}
