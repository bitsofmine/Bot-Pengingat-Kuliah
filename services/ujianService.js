import db from '../config/database.js';

const JENIS_PENGINGAT = [
    { jenis: 'H-3', hari: 3 },
    { jenis: 'H-1', hari: 1 }
];

function grupKetua(role) {
    return [...new Set((role?.grup_ids || []).map(Number))];
}

async function cekAksesGrupSemester(grupSemesterId, role) {
    if (role?.role !== 'Owner' && role?.role !== 'Ketua Kelas') {
        return null;
    }

    let sql = `
        SELECT gs.id, gs.nama_mk, g.nama_grup AS nama_grup_mk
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
    `;

    const parameter = [grupSemesterId];

    if (role.role === 'Ketua Kelas') {
        const grupIds = grupKetua(role);
        if (!grupIds.length) return null;

        sql += ` AND gc.id IN (${grupIds.map(() => '?').join(',')})`;
        parameter.push(...grupIds);
    }

    sql += ' LIMIT 1';

    const [data] = await db.execute(sql, parameter);
    return data[0] || null;
}

async function cekAksesUjian(ujianId, role) {
    const [data] = await db.execute(`
        SELECT
            u.id,
            u.grup_semester_id,
            u.jenis_ujian,
            DATE_FORMAT(u.tanggal, '%Y-%m-%d') AS tanggal,
            TIME_FORMAT(u.jam, '%H:%i') AS jam,
            u.ruangan,
            u.catatan,
            gs.nama_mk,
            g.nama_grup AS nama_grup_mk
        FROM ujian u
        JOIN grup_semester gs ON gs.id = u.grup_semester_id
        JOIN grup g ON g.id = gs.grup_id
        WHERE u.id = ?
        LIMIT 1
    `, [ujianId]);

    if (!data.length) {
        return { data: null, akses: false };
    }

    const ujian = data[0];
    const grup = await cekAksesGrupSemester(
        ujian.grup_semester_id,
        role
    );

    return { data: ujian, akses: Boolean(grup) };
}

async function buatPengingat(koneksi, ujianId, tanggal) {
    for (const item of JENIS_PENGINGAT) {
        await koneksi.execute(`
            INSERT IGNORE INTO pengingat_ujian
                (ujian_id, jenis, waktu_kirim, status)
            SELECT ?, ?,
                DATE_SUB(CONCAT(?, ' 19:00:00'), INTERVAL ? DAY),
                'Menunggu'
            WHERE DATE_SUB(CONCAT(?, ' 19:00:00'), INTERVAL ? DAY) > NOW()
        `, [
            ujianId, item.jenis, tanggal, item.hari,
            tanggal, item.hari
        ]);
    }
}

export async function tambahUjian(
    grupSemesterId,
    jenisUjian,
    tanggal,
    jam,
    ruangan,
    catatan,
    role
) {
    const grup = await cekAksesGrupSemester(grupSemesterId, role);

    if (!grup) {
        return { sukses: false, grupTidakValid: true };
    }

    const koneksi = await db.getConnection();
    let transaksi = false;

    try {
        const [waktu] = await koneksi.execute(
            `SELECT TIMESTAMP(?, ?) > NOW() AS masihMendatang`,
            [tanggal, jam]
        );

        if (!waktu[0].masihMendatang) {
            return { sukses: false, tanggalLewat: true };
        }

        await koneksi.beginTransaction();
        transaksi = true;

        const [hasil] = await koneksi.execute(`
            INSERT INTO ujian
                (grup_semester_id, jenis_ujian, tanggal, jam, ruangan, catatan)
            VALUES (?, ?, ?, ?, ?, ?)
        `, [
            grupSemesterId,
            jenisUjian,
            tanggal,
            jam,
            ruangan || null,
            catatan || null
        ]);

        await buatPengingat(koneksi, hasil.insertId, tanggal);
        await koneksi.commit();
        transaksi = false;

        return {
            sukses: true,
            id: hasil.insertId,
            namaMK: grup.nama_mk,
            namaGrupMK: grup.nama_grup_mk
        };
    } catch (error) {
        if (transaksi) await koneksi.rollback();
        console.error('Gagal menambahkan ujian:', error);
        return { sukses: false };
    } finally {
        koneksi.release();
    }
}

export async function lihatUjian(role) {
    try {
        let sql = `
            SELECT DISTINCT
                u.id,
                u.jenis_ujian,
                DATE_FORMAT(u.tanggal, '%Y-%m-%d') AS tanggal,
                TIME_FORMAT(u.jam, '%H:%i') AS jam,
                u.ruangan,
                gs.nama_mk,
                gc.nama_grup AS nama_grup_kelas
            FROM ujian u
            JOIN grup_semester gs ON gs.id = u.grup_semester_id
            JOIN grup g ON g.id = gs.grup_id
            JOIN relasi_grup_kelas r ON r.grup_semester_id = gs.id
            JOIN grup gc ON gc.id = r.grup_kelas_id
            WHERE gs.aktif = TRUE
              AND g.aktif = TRUE
              AND gc.aktif = TRUE
              AND gc.jenis_grup = 'Kelas'
        `;

        const parameter = [];

        if (role?.role === 'Ketua Kelas') {
            const grupIds = grupKetua(role);
            if (!grupIds.length) {
                return { sukses: true, daftar: [] };
            }

            sql += ` AND gc.id IN (${grupIds.map(() => '?').join(',')})`;
            parameter.push(...grupIds);
        } else if (role?.role !== 'Owner') {
            return { sukses: false, daftar: [] };
        }

        sql += ' ORDER BY u.tanggal ASC, u.jam ASC';

        const [daftar] = await db.execute(sql, parameter);
        return { sukses: true, daftar };
    } catch (error) {
        console.error('Gagal melihat daftar ujian:', error);
        return { sukses: false, daftar: [] };
    }
}

export async function detailUjian(id, role) {
    try {
        const hasil = await cekAksesUjian(id, role);

        if (!hasil.data) {
            return { sukses: false, tidakDitemukan: true };
        }

        if (!hasil.akses) {
            return { sukses: false, aksesDitolak: true };
        }

        const [pengingat] = await db.execute(`
            SELECT
                jenis,
                DATE_FORMAT(waktu_kirim, '%Y-%m-%d %H:%i') AS waktu_kirim,
                status
            FROM pengingat_ujian
            WHERE ujian_id = ?
            ORDER BY waktu_kirim ASC
        `, [id]);

        return {
            sukses: true,
            ujian: hasil.data,
            pengingat
        };
    } catch (error) {
        console.error('Gagal melihat detail ujian:', error);
        return { sukses: false };
    }
}

export async function ubahUjian(
    id,
    jenisUjian,
    tanggal,
    jam,
    ruangan,
    catatan,
    role
) {
    const hasil = await cekAksesUjian(id, role);

    if (!hasil.data) {
        return { sukses: false, tidakDitemukan: true };
    }

    if (!hasil.akses) {
        return { sukses: false, aksesDitolak: true };
    }

    const koneksi = await db.getConnection();
    let transaksi = false;

    try {
        const [waktu] = await koneksi.execute(
            `SELECT TIMESTAMP(?, ?) > NOW() AS masihMendatang`,
            [tanggal, jam]
        );

        if (!waktu[0].masihMendatang) {
            return { sukses: false, tanggalLewat: true };
        }

        await koneksi.beginTransaction();
        transaksi = true;

        await koneksi.execute(`
            UPDATE ujian
            SET jenis_ujian = ?,
                tanggal = ?,
                jam = ?,
                ruangan = ?,
                catatan = ?
            WHERE id = ?
        `, [
            jenisUjian,
            tanggal,
            jam,
            ruangan || null,
            catatan || null,
            id
        ]);

        await koneksi.execute(`
            DELETE FROM pengingat_ujian
            WHERE ujian_id = ?
              AND status = 'Menunggu'
        `, [id]);

        await buatPengingat(koneksi, id, tanggal);

        await koneksi.commit();
        transaksi = false;

        return { sukses: true };
    } catch (error) {
        if (transaksi) await koneksi.rollback();
        console.error('Gagal mengubah ujian:', error);
        return { sukses: false };
    } finally {
        koneksi.release();
    }
}

export async function hapusUjian(id, role) {
    try {
        const hasil = await cekAksesUjian(id, role);

        if (!hasil.data) {
            return { sukses: false, tidakDitemukan: true };
        }

        if (!hasil.akses) {
            return { sukses: false, aksesDitolak: true };
        }

        const [hapus] = await db.execute(
            'DELETE FROM ujian WHERE id = ?',
            [id]
        );

        return { sukses: hapus.affectedRows === 1 };
    } catch (error) {
        console.error('Gagal menghapus ujian:', error);
        return { sukses: false };
    }
}
