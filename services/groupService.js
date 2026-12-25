import db from '../config/database.js';

// Mendaftarkan grup WhatsApp
export async function tambahGrup(namaGrup, groupJid) {
    try {
        // Periksa apakah grup sudah terdaftar
        const [cek] = await db.execute(
            `SELECT id, aktif
             FROM grup
             WHERE group_jid = ?
             LIMIT 1`,
            [groupJid]
        );

        if (cek.length > 0 && cek[0].aktif) {
            return {
                sukses: false,
                duplikat: true
            };
        }

        // Aktifkan kembali jika sebelumnya dinonaktifkan
        if (cek.length > 0) {
            await db.execute(
                `UPDATE grup
                 SET nama_grup = ?, aktif = TRUE
                 WHERE group_jid = ?`,
                [namaGrup, groupJid]
            );

            return {
                sukses: true,
                diaktifkanKembali: true,
                id: cek[0].id
            };
        }

        // Daftarkan grup baru
        const [hasil] = await db.execute(
            `INSERT INTO grup (nama_grup, group_jid, aktif)
             VALUES (?, ?, TRUE)`,
            [namaGrup, groupJid]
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

        console.error('Gagal menambahkan grup:', error.message);
        return { sukses: false };
    }
}

// Mengambil daftar grup aktif
export async function daftarGrup() {
    try {
        const [rows] = await db.execute(
            `SELECT id, nama_grup, jenis_grup, group_jid
             FROM grup
             WHERE aktif = TRUE
             ORDER BY nama_grup ASC`
        );

        return rows;

    } catch (error) {
        console.error('Gagal mengambil daftar grup:', error.message);
        return [];
    }
}

// Menonaktifkan grup
export async function nonaktifkanGrup(groupJid) {
    try {
        const [hasil] = await db.execute(
            `UPDATE grup
             SET aktif = FALSE
             WHERE group_jid = ?`,
            [groupJid]
        );

        return hasil.affectedRows > 0;

    } catch (error) {
        console.error('Gagal menonaktifkan grup:', error.message);
        return false;
    }
}

// Mengubah jenis grup
export async function ubahJenisGrup(grupId, jenisGrup) {
    const koneksi = await db.getConnection();

    try {
        await koneksi.beginTransaction();

        const [grup] = await koneksi.execute(
            `SELECT id, nama_grup, jenis_grup
             FROM grup
             WHERE id = ? AND aktif = TRUE
             FOR UPDATE`,
            [grupId]
        );

        if (grup.length === 0) {
            await koneksi.rollback();
            return { sukses: false, tidakDitemukan: true };
        }

        const [semester] = await koneksi.execute(
            `SELECT id
             FROM grup_semester
             WHERE grup_id = ?
             LIMIT 1`,
            [grupId]
        );

        if (semester.length > 0) {
            await koneksi.rollback();
            return { sukses: false, memilikiSemester: true };
        }

        if (jenisGrup === 'Mata Kuliah') {
            const [ketua] = await koneksi.execute(
                `SELECT id
                 FROM ketua_kelas
                 WHERE grup_id = ?
                 LIMIT 1`,
                [grupId]
            );

            if (ketua.length > 0) {
                await koneksi.rollback();
                return { sukses: false, memilikiKetua: true };
            }
        }

        await koneksi.execute(
            `UPDATE grup
             SET jenis_grup = ?
             WHERE id = ?`,
            [jenisGrup, grupId]
        );

        await koneksi.commit();

        return {
            sukses: true,
            nama_grup: grup[0].nama_grup,
            jenis_sebelumnya: grup[0].jenis_grup,
            jenis_baru: jenisGrup
        };

    } catch (error) {
        await koneksi.rollback();
        console.error('Gagal mengubah jenis grup:', error.message);
        return { sukses: false };
    } finally {
        koneksi.release();
    }
}
