import db from '../config/database.js';

export async function setPengampu(grupSemesterId, dosenId) {
    const conn = await db.getConnection();

    try {
        await conn.beginTransaction();

        // Pastikan Mata Kuliah terdaftar dan masih aktif
        const [grupSemester] = await conn.execute(
            `SELECT
                gs.id,
                gs.nama_mk,
                gs.aktif,
                g.nama_grup
             FROM grup_semester gs
             JOIN grup g ON g.id = gs.grup_id
             WHERE gs.id = ?
               AND gs.aktif = TRUE
               AND g.aktif = TRUE
               AND g.jenis_grup = 'Mata Kuliah'
             FOR UPDATE`,
            [grupSemesterId]
        );

        if (grupSemester.length === 0) {
            await conn.rollback();
            return { sukses: false, mataKuliahTidakDitemukan: true };
        }

        // Pastikan dosen terdaftar dan aktif
        const [dosen] = await conn.execute(
            `SELECT id, nama
             FROM dosen
             WHERE id = ? AND aktif = TRUE
             FOR UPDATE`,
            [dosenId]
        );

        if (dosen.length === 0) {
            await conn.rollback();
            return { sukses: false, dosenTidakDitemukan: true };
        }

        // Periksa apakah Mata Kuliah sudah memiliki dosen
        const [cek] = await conn.execute(
            `SELECT id
             FROM pengampu_mk
             WHERE grup_semester_id = ?`,
            [grupSemesterId]
        );

        if (cek.length > 0) {
            await conn.rollback();
            return { sukses: false, sudahMemilikiDosen: true };
        }

        await conn.execute(
            `INSERT INTO pengampu_mk
             (grup_semester_id, dosen_id)
             VALUES (?, ?)`,
            [grupSemesterId, dosenId]
        );

        await conn.commit();

        return {
            sukses: true,
            namaMk: grupSemester[0].nama_mk,
            namaGrup: grupSemester[0].nama_grup,
            namaDosen: dosen[0].nama
        };

    } catch (error) {
        await conn.rollback();
        console.error('Gagal menetapkan dosen pengampu:', error);
        return { sukses: false, error: true };

    } finally {
        conn.release();
    }
}

export async function setKataKunciDosen(grupSemesterId, kataKunci) {
    try {
        const [data] = await db.execute(
            `SELECT
                pm.id,
                gs.nama_mk,
                g.nama_grup,
                d.nama AS nama_dosen
             FROM pengampu_mk pm
             JOIN grup_semester gs ON gs.id = pm.grup_semester_id
             JOIN grup g ON g.id = gs.grup_id
             JOIN dosen d ON d.id = pm.dosen_id
             WHERE pm.grup_semester_id = ?
               AND gs.aktif = TRUE
               AND g.aktif = TRUE
               AND d.aktif = TRUE`,
            [grupSemesterId]
        );

        if (data.length === 0) {
            return { sukses: false, tidakDitemukan: true };
        }

        await db.execute(
            `UPDATE pengampu_mk
             SET kata_kunci_konfirmasi = ?
             WHERE grup_semester_id = ?`,
            [kataKunci.toUpperCase(), grupSemesterId]
        );

        return {
            sukses: true,
            namaMk: data[0].nama_mk,
            namaGrup: data[0].nama_grup,
            namaDosen: data[0].nama_dosen,
            kataKunci: kataKunci.toUpperCase()
        };

    } catch (error) {
        console.error('Gagal mengatur kata kunci dosen:', error);
        return { sukses: false, error: true };
    }
}
