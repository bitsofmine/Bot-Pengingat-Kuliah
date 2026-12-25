import db from '../config/database.js';

export async function tambahHariLibur(
    semesterId,
    grupId,
    namaLibur,
    tanggalMulai,
    tanggalSelesai
) {
    try {
        const [semester] = await db.execute(
            `SELECT id, nama_semester,
                    DATE_FORMAT(tanggal_mulai, '%Y-%m-%d') AS tanggal_mulai,
                    DATE_FORMAT(tanggal_selesai, '%Y-%m-%d') AS tanggal_selesai
             FROM semester WHERE id = ?`,
            [semesterId]
        );

        if (!semester.length) {
            return { sukses: false, semesterTidakDitemukan: true };
        }

        const dataSemester = semester[0];

        if (
            tanggalMulai < dataSemester.tanggal_mulai ||
            tanggalSelesai > dataSemester.tanggal_selesai
        ) {
            return { sukses: false, diLuarSemester: true };
        }

        let namaGrup = 'Semua Grup Kelas';

        if (grupId !== null) {
            const [grup] = await db.execute(
                `SELECT id, nama_grup
                 FROM grup
                 WHERE id = ?
                   AND aktif = TRUE
                   AND jenis_grup = 'Kelas'
                   AND EXISTS (
                       SELECT 1
                       FROM relasi_grup_kelas r
                       JOIN grup_semester gs ON gs.id = r.grup_semester_id
                       WHERE r.grup_kelas_id = grup.id
                         AND gs.semester_id = ?
                         AND gs.aktif = TRUE
                   )`,
                [grupId, semesterId]
            );

            if (!grup.length) {
                return { sukses: false, grupTidakValid: true };
            }

            namaGrup = grup[0].nama_grup;
        }

        const [duplikat] = await db.execute(
            `SELECT id FROM hari_libur
             WHERE semester_id = ?
               AND grup_id <=> ?
               AND tanggal_mulai <= ?
               AND tanggal_selesai >= ?
             LIMIT 1`,
            [semesterId, grupId, tanggalSelesai, tanggalMulai]
        );

        if (duplikat.length) {
            return { sukses: false, jadwalBertabrakan: true };
        }

        const [hasil] = await db.execute(
            `INSERT INTO hari_libur
             (semester_id, grup_id, nama_libur, tanggal_mulai, tanggal_selesai)
             VALUES (?, ?, ?, ?, ?)`,
            [semesterId, grupId, namaLibur, tanggalMulai, tanggalSelesai]
        );

        return {
            sukses: true,
            id: hasil.insertId,
            namaSemester: dataSemester.nama_semester,
            namaGrup
        };

    } catch (error) {
        console.error('Gagal menambahkan hari libur:', error);
        return { sukses: false };
    }
}

export async function lihatHariLibur(role) {
    try {
        let sql = `
            SELECT
                hl.id,
                hl.nama_libur,
                s.nama_semester,
                hl.grup_id,
                g.nama_grup,
                DATE_FORMAT(hl.tanggal_mulai, '%Y-%m-%d') AS tanggal_mulai,
                DATE_FORMAT(hl.tanggal_selesai, '%Y-%m-%d') AS tanggal_selesai
            FROM hari_libur hl
            JOIN semester s ON s.id = hl.semester_id
            LEFT JOIN grup g ON g.id = hl.grup_id
        `;

        let parameter = [];

        if (role?.role === 'Ketua Kelas') {
            const grupIds = [...new Set((role.grup_ids || []).map(Number))];

            if (grupIds.length === 0) {
                return { sukses: true, daftar: [] };
            }

            const placeholder = grupIds.map(() => '?').join(', ');

            sql += ` WHERE hl.grup_id IS NULL
                     OR hl.grup_id IN (${placeholder})`;

            parameter = grupIds;
        }

        sql += ` ORDER BY hl.tanggal_mulai ASC, hl.id ASC`;

        const [daftar] = await db.execute(sql, parameter);

        return { sukses: true, daftar };

    } catch (error) {
        console.error('Gagal melihat hari libur:', error);
        return { sukses: false, daftar: [] };
    }
}

export async function ubahHariLibur(
    id,
    namaLibur,
    tanggalMulai,
    tanggalSelesai,
    role
) {
    try {
        const [data] = await db.execute(
            `SELECT
                hl.id,
                hl.semester_id,
                hl.grup_id,
                DATE_FORMAT(s.tanggal_mulai, '%Y-%m-%d') AS semester_mulai,
                DATE_FORMAT(s.tanggal_selesai, '%Y-%m-%d') AS semester_selesai
             FROM hari_libur hl
             JOIN semester s ON s.id = hl.semester_id
             WHERE hl.id = ?`,
            [id]
        );

        if (data.length === 0) {
            return { sukses: false, tidakDitemukan: true };
        }

        const libur = data[0];

        if (role?.role === 'Ketua Kelas') {
            const grupIds = (role.grup_ids || []).map(Number);

            if (
                libur.grup_id === null ||
                !grupIds.includes(Number(libur.grup_id))
            ) {
                return { sukses: false, aksesDitolak: true };
            }
        }

        if (
            tanggalMulai < libur.semester_mulai ||
            tanggalSelesai > libur.semester_selesai
        ) {
            return { sukses: false, diLuarSemester: true };
        }

        const [duplikat] = await db.execute(
            `SELECT id
             FROM hari_libur
             WHERE semester_id = ?
               AND grup_id <=> ?
               AND id != ?
               AND tanggal_mulai <= ?
               AND tanggal_selesai >= ?
             LIMIT 1`,
            [
                libur.semester_id,
                libur.grup_id,
                id,
                tanggalSelesai,
                tanggalMulai
            ]
        );

        if (duplikat.length > 0) {
            return { sukses: false, jadwalBertabrakan: true };
        }

        const [hasil] = await db.execute(
            `UPDATE hari_libur
             SET nama_libur = ?,
                 tanggal_mulai = ?,
                 tanggal_selesai = ?
             WHERE id = ?`,
            [namaLibur, tanggalMulai, tanggalSelesai, id]
        );

        return {
            sukses: true,
            berubah: hasil.affectedRows > 0
        };

    } catch (error) {
        console.error('Gagal mengubah hari libur:', error);
        return { sukses: false };
    }
}

export async function hapusHariLibur(id, role) {
    try {
        const [data] = await db.execute(
            `SELECT id, grup_id
             FROM hari_libur
             WHERE id = ?`,
            [id]
        );

        if (data.length === 0) {
            return { sukses: false, tidakDitemukan: true };
        }

        const libur = data[0];

        if (role?.role === 'Ketua Kelas') {
            const grupIds = (role.grup_ids || []).map(Number);

            if (
                libur.grup_id === null ||
                !grupIds.includes(Number(libur.grup_id))
            ) {
                return { sukses: false, aksesDitolak: true };
            }
        }

        const [hasil] = await db.execute(
            `DELETE FROM hari_libur WHERE id = ?`,
            [id]
        );

        return {
            sukses: hasil.affectedRows === 1
        };

    } catch (error) {
        console.error('Gagal menghapus hari libur:', error);
        return { sukses: false };
    }
}
