import db from '../config/database.js';

const JENIS_PENGINGAT = [
    { jenis: 'H-7', hari: 7 },
    { jenis: 'H-3', hari: 3 },
    { jenis: 'H-1', hari: 1 }
];

function grupKetua(role) {
    return [...new Set((role?.grup_ids || []).map(Number))];
}

async function cekAksesGrupSemester(grupSemesterId, role) {
    if (role?.role === 'Owner') {
        const [data] = await db.execute(
            `SELECT gs.id, gs.nama_mk, g.nama_grup AS nama_grup_mk
             FROM grup_semester gs
             JOIN grup g ON g.id = gs.grup_id
             WHERE gs.id = ?
               AND gs.aktif = TRUE
               AND g.aktif = TRUE
               AND g.jenis_grup = 'Mata Kuliah'
               AND EXISTS (
                   SELECT 1
                   FROM relasi_grup_kelas r
                   JOIN grup gc ON gc.id = r.grup_kelas_id
                   WHERE r.grup_semester_id = gs.id
                     AND gc.aktif = TRUE
                     AND gc.jenis_grup = 'Kelas'
               )
             LIMIT 1`,
            [grupSemesterId]
        );

        return data[0] || null;
    }

    if (role?.role !== 'Ketua Kelas') return null;

    const grupIds = grupKetua(role);
    if (grupIds.length === 0) return null;

    const placeholder = grupIds.map(() => '?').join(', ');

    const [data] = await db.execute(
        `SELECT
            gs.id,
            gs.nama_mk,
            g.nama_grup AS nama_grup_mk
         FROM grup_semester gs
         JOIN grup g ON g.id = gs.grup_id
         JOIN relasi_grup_kelas r ON r.grup_semester_id = gs.id
         JOIN grup gc ON gc.id = r.grup_kelas_id
         WHERE gs.id = ?
           AND gs.aktif = TRUE
           AND g.aktif = TRUE
           AND g.jenis_grup = 'Mata Kuliah'
           AND gc.aktif = TRUE
           AND gc.jenis_grup = 'Kelas'
           AND gc.id IN (${placeholder})
         LIMIT 1`,
        [grupSemesterId, ...grupIds]
    );

    return data[0] || null;
}

async function cekAksesTugas(tugasId, role) {
    const [data] = await db.execute(
        `SELECT
            t.id,
            t.grup_semester_id,
            t.nama_tugas,
            t.deskripsi,
            DATE_FORMAT(t.deadline, '%Y-%m-%d') AS deadline,
            TIME_FORMAT(t.jam_deadline, '%H:%i') AS jam_deadline,
            gs.nama_mk,
            g.nama_grup AS nama_grup_mk
         FROM tugas t
         JOIN grup_semester gs ON gs.id = t.grup_semester_id
         JOIN grup g ON g.id = gs.grup_id
         WHERE t.id = ?
         LIMIT 1`,
        [tugasId]
    );

    if (!data.length) {
        return { data: null, akses: false };
    }

    const tugas = data[0];

    const grup = await cekAksesGrupSemester(
        tugas.grup_semester_id,
        role
    );

    return {
        data: tugas,
        akses: Boolean(grup)
    };
}

async function buatPengingat(tugasId, deadline) {
    for (const item of JENIS_PENGINGAT) {
        await db.execute(
            `INSERT IGNORE INTO pengingat_tugas
                (tugas_id, jenis, waktu_kirim, status)
             SELECT
                ?,
                ?,
                DATE_SUB(CONCAT(?, ' 19:00:00'), INTERVAL ? DAY),
                'Menunggu'
             WHERE DATE_SUB(CONCAT(?, ' 19:00:00'), INTERVAL ? DAY) > NOW()`,
            [
                tugasId,
                item.jenis,
                deadline,
                item.hari,
                deadline,
                item.hari
            ]
        );
    }
}

export async function tambahTugas(
    grupSemesterId,
    namaTugas,
    deskripsi,
    deadline,
    jamDeadline,
    role
) {
    const koneksi = await db.getConnection();

    try {
        const grup = await cekAksesGrupSemester(
            grupSemesterId,
            role
        );

        if (!grup) {
            return { sukses: false, grupTidakValid: true };
        }

        const [waktu] = await koneksi.execute(
            `SELECT
                TIMESTAMP(?, ?) > NOW() AS masihMendatang`,
            [deadline, jamDeadline]
        );

        if (!waktu[0].masihMendatang) {
            return { sukses: false, deadlineLewat: true };
        }

        await koneksi.beginTransaction();

        const [hasil] = await koneksi.execute(
            `INSERT INTO tugas
                (grup_semester_id, nama_tugas, deskripsi, deadline, jam_deadline)
             VALUES (?, ?, ?, ?, ?)`,
            [
                grupSemesterId,
                namaTugas,
                deskripsi || null,
                deadline,
                jamDeadline
            ]
        );

        const tugasId = hasil.insertId;

        for (const item of JENIS_PENGINGAT) {
            await koneksi.execute(
                `INSERT IGNORE INTO pengingat_tugas
                    (tugas_id, jenis, waktu_kirim, status)
                 SELECT
                    ?,
                    ?,
                    DATE_SUB(CONCAT(?, ' 19:00:00'), INTERVAL ? DAY),
                    'Menunggu'
                 WHERE DATE_SUB(CONCAT(?, ' 19:00:00'), INTERVAL ? DAY) > NOW()`,
                [
                    tugasId,
                    item.jenis,
                    deadline,
                    item.hari,
                    deadline,
                    item.hari
                ]
            );
        }

        await koneksi.commit();

        return {
            sukses: true,
            id: tugasId,
            namaMK: grup.nama_mk,
            namaGrupMK: grup.nama_grup_mk
        };

    } catch (error) {
        await koneksi.rollback();
        console.error('Gagal menambahkan tugas:', error);
        return { sukses: false };

    } finally {
        koneksi.release();
    }
}

export async function lihatTugas(role) {
    try {
        let sql = `
            SELECT
                t.id,
                t.nama_tugas,
                t.deskripsi,
                DATE_FORMAT(t.deadline, '%Y-%m-%d') AS deadline,
                TIME_FORMAT(t.jam_deadline, '%H:%i') AS jam_deadline,
                gs.nama_mk,
                g.nama_grup AS nama_grup_mk,
                gc.nama_grup AS nama_grup_kelas
            FROM tugas t
            JOIN grup_semester gs ON gs.id = t.grup_semester_id
            JOIN grup g ON g.id = gs.grup_id
            JOIN relasi_grup_kelas r ON r.grup_semester_id = gs.id
            JOIN grup gc ON gc.id = r.grup_kelas_id
            WHERE gs.aktif = TRUE
              AND g.aktif = TRUE
              AND gc.aktif = TRUE
              AND gc.jenis_grup = 'Kelas'
        `;

        let parameter = [];

        if (role?.role === 'Ketua Kelas') {
            const grupIds = grupKetua(role);

            if (grupIds.length === 0) {
                return { sukses: true, daftar: [] };
            }

            const placeholder = grupIds.map(() => '?').join(', ');
            sql += ` AND gc.id IN (${placeholder})`;
            parameter = grupIds;

        } else if (role?.role !== 'Owner') {
            return { sukses: false, daftar: [] };
        }

        sql += ` ORDER BY t.deadline ASC, t.jam_deadline ASC`;

        const [daftar] = await db.execute(sql, parameter);

        return { sukses: true, daftar };

    } catch (error) {
        console.error('Gagal melihat daftar tugas:', error);
        return { sukses: false, daftar: [] };
    }
}

export async function detailTugas(id, role) {
    try {
        const hasil = await cekAksesTugas(id, role);

        if (!hasil.data) {
            return { sukses: false, tidakDitemukan: true };
        }

        if (!hasil.akses) {
            return { sukses: false, aksesDitolak: true };
        }

        const [pengingat] = await db.execute(
            `SELECT
                jenis,
                DATE_FORMAT(waktu_kirim, '%Y-%m-%d %H:%i') AS waktu_kirim,
                status
             FROM pengingat_tugas
             WHERE tugas_id = ?
             ORDER BY waktu_kirim ASC`,
            [id]
        );

        return {
            sukses: true,
            tugas: hasil.data,
            pengingat
        };

    } catch (error) {
        console.error('Gagal melihat detail tugas:', error);
        return { sukses: false };
    }
}

export async function ubahTugas(
    id,
    namaTugas,
    deskripsi,
    deadline,
    jamDeadline,
    role
) {
    const koneksi = await db.getConnection();

    try {
        const hasil = await cekAksesTugas(id, role);

        if (!hasil.data) {
            return { sukses: false, tidakDitemukan: true };
        }

        if (!hasil.akses) {
            return { sukses: false, aksesDitolak: true };
        }

        const [waktu] = await koneksi.execute(
            `SELECT TIMESTAMP(?, ?) > NOW() AS masihMendatang`,
            [deadline, jamDeadline]
        );

        if (!waktu[0].masihMendatang) {
            return { sukses: false, deadlineLewat: true };
        }

        await koneksi.beginTransaction();

        await koneksi.execute(
            `UPDATE tugas
             SET nama_tugas = ?,
                 deskripsi = ?,
                 deadline = ?,
                 jam_deadline = ?
             WHERE id = ?`,
            [namaTugas, deskripsi || null, deadline, jamDeadline, id]
        );

        await koneksi.execute(
            `DELETE FROM pengingat_tugas
             WHERE tugas_id = ?
               AND status = 'Menunggu'`,
            [id]
        );

        for (const item of JENIS_PENGINGAT) {
            await koneksi.execute(
                `INSERT IGNORE INTO pengingat_tugas
                    (tugas_id, jenis, waktu_kirim, status)
                 SELECT
                    ?,
                    ?,
                    DATE_SUB(CONCAT(?, ' 19:00:00'), INTERVAL ? DAY),
                    'Menunggu'
                 WHERE DATE_SUB(CONCAT(?, ' 19:00:00'), INTERVAL ? DAY) > NOW()`,
                [
                    id,
                    item.jenis,
                    deadline,
                    item.hari,
                    deadline,
                    item.hari
                ]
            );
        }

        await koneksi.commit();

        return { sukses: true };

    } catch (error) {
        await koneksi.rollback();
        console.error('Gagal mengubah tugas:', error);
        return { sukses: false };

    } finally {
        koneksi.release();
    }
}

export async function hapusTugas(id, role) {
    try {
        const hasil = await cekAksesTugas(id, role);

        if (!hasil.data) {
            return { sukses: false, tidakDitemukan: true };
        }

        if (!hasil.akses) {
            return { sukses: false, aksesDitolak: true };
        }

        const [hapus] = await db.execute(
            `DELETE FROM tugas WHERE id = ?`,
            [id]
        );

        return { sukses: hapus.affectedRows === 1 };

    } catch (error) {
        console.error('Gagal menghapus tugas:', error);
        return { sukses: false };
    }
}
