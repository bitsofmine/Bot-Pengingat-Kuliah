import db from '../config/database.js';

export async function setGrupMataKuliah(
    grupId,
    semesterId,
    namaMk,
    grupKelasId
) {
    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();

        // Pastikan grup Mata Kuliah dan grup Kelas aktif
        const [grup] = await conn.execute(
            `SELECT id, nama_grup, jenis_grup
             FROM grup
             WHERE id IN (?, ?) AND aktif = TRUE
             FOR UPDATE`,
            [grupId, grupKelasId]
        );

        const grupMk = grup.find(
            item => item.id === grupId
        );

        const grupKelas = grup.find(
            item => item.id === grupKelasId
        );

        if (!grupMk || !grupKelas) {
            await conn.rollback();
            return { sukses: false, grupTidakDitemukan: true };
        }

        if (grupMk.jenis_grup !== 'Mata Kuliah') {
            await conn.rollback();
            return { sukses: false, grupMkTidakValid: true };
        }

        if (grupKelas.jenis_grup !== 'Kelas') {
            await conn.rollback();
            return { sukses: false, grupKelasTidakValid: true };
        }

        if (grupId === grupKelasId) {
            await conn.rollback();
            return { sukses: false, grupSama: true };
        }

        // Pastikan semester tersedia
        const [semester] = await conn.execute(
            `SELECT id, nama_semester
             FROM semester
             WHERE id = ?`,
            [semesterId]
        );

        if (semester.length === 0) {
            await conn.rollback();
            return { sukses: false, semesterTidakDitemukan: true };
        }

        // Cek apakah grup sudah terdaftar pada semester tersebut
        const [cek] = await conn.execute(
            `SELECT id
             FROM grup_semester
             WHERE grup_id = ? AND semester_id = ?`,
            [grupId, semesterId]
        );

        if (cek.length > 0) {
            await conn.rollback();
            return { sukses: false, sudahTerdaftar: true };
        }

        // Simpan data Mata Kuliah ke semester
        const [hasilMk] = await conn.execute(
            `INSERT INTO grup_semester
             (grup_id, semester_id, nama_mk)
             VALUES (?, ?, ?)`,
            [grupId, semesterId, namaMk]
        );

        // Hubungkan Mata Kuliah dengan grup Kelas
        await conn.execute(
            `INSERT INTO relasi_grup_kelas
             (grup_semester_id, grup_kelas_id)
             VALUES (?, ?)`,
            [hasilMk.insertId, grupKelasId]
        );

        await conn.commit();

        return {
            sukses: true,
            grupSemesterId: hasilMk.insertId,
            namaMk,
            namaGrupMk: grupMk.nama_grup,
            namaGrupKelas: grupKelas.nama_grup,
            namaSemester: semester[0].nama_semester
        };

    } catch (error) {
        await conn.rollback();
        console.error('Gagal mendaftarkan grup Mata Kuliah:', error);
        return { sukses: false, error: true };

    } finally {
        conn.release();
    }
}


export async function ubahJamKonfirmasi(grupSemesterId, jamKonfirmasi) {
    try {
        const [data] = await db.execute(
            `SELECT gs.id, gs.nama_mk, g.nama_grup
             FROM grup_semester gs
             JOIN grup g ON g.id = gs.grup_id
             WHERE gs.id = ?
               AND gs.aktif = TRUE
               AND g.aktif = TRUE
               AND g.jenis_grup = 'Mata Kuliah'`,
            [grupSemesterId]
        );

        if (data.length === 0) {
            return { sukses: false, tidakDitemukan: true };
        }

        await db.execute(
            `UPDATE grup_semester
             SET jam_konfirmasi = ?
             WHERE id = ?`,
            [jamKonfirmasi, grupSemesterId]
        );

        return {
            sukses: true,
            namaMk: data[0].nama_mk,
            namaGrup: data[0].nama_grup,
            jamKonfirmasi
        };

    } catch (error) {
        console.error('Gagal mengubah jam konfirmasi:', error);
        return { sukses: false, error: true };
    }
}

export async function lihatJamKonfirmasi() {
    try {
        const [data] = await db.execute(
            `SELECT
                gs.id,
                gs.nama_mk,
                g.nama_grup,
                s.nama_semester,
                TIME_FORMAT(gs.jam_konfirmasi, '%H:%i') AS jam_konfirmasi
             FROM grup_semester gs
             JOIN grup g ON g.id = gs.grup_id
             JOIN semester s ON s.id = gs.semester_id
             WHERE gs.aktif = TRUE
               AND g.aktif = TRUE
             ORDER BY s.id DESC, gs.nama_mk ASC`
        );

        return { sukses: true, data };

    } catch (error) {
        console.error('Gagal melihat jam konfirmasi:', error);
        return { sukses: false, error: true };
    }
}
