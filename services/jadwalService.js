import db from '../config/database.js';

export async function tambahJadwal(
    grupSemesterId,
    hari,
    jamMulai,
    jamSelesai,
    ruangan,
    role
) {
    try {
        // Hanya Owner dan Ketua Kelas yang boleh mengatur jadwal
        if (!['Owner', 'Ketua Kelas'].includes(role?.role)) {
            return { sukses: false, aksesDitolak: true };
        }

        // Pastikan Mata Kuliah dan grup kelas tujuan aktif
        const [grupSemester] = await db.execute(
            `SELECT
                gs.id,
                gs.nama_mk,
                g.nama_grup,
                r.grup_kelas_id
             FROM grup_semester gs
             JOIN grup g
                ON g.id = gs.grup_id
             JOIN relasi_grup_kelas r
                ON r.grup_semester_id = gs.id
             JOIN grup gk
                ON gk.id = r.grup_kelas_id
             WHERE gs.id = ?
               AND gs.aktif = TRUE
               AND g.aktif = TRUE
               AND g.jenis_grup = 'Mata Kuliah'
               AND gk.aktif = TRUE
               AND gk.jenis_grup = 'Kelas'`,
            [grupSemesterId]
        );

        if (grupSemester.length === 0) {
            return {
                sukses: false,
                mataKuliahTidakDitemukan: true
            };
        }

        // Ketua Kelas hanya boleh mengatur Mata Kuliah
        // yang terhubung dengan grup kelas miliknya
        if (role.role === 'Ketua Kelas') {
            const grupMilikKetua = (role.grup_ids || [])
                .map(Number);

            const bolehMengatur = grupSemester.some(
                item => grupMilikKetua.includes(
                    Number(item.grup_kelas_id)
                )
            );

            if (!bolehMengatur) {
                return { sukses: false, aksesDitolak: true };
            }
        }

        // Pastikan jam selesai lebih besar dari jam mulai
        if (jamSelesai <= jamMulai) {
            return { sukses: false, jamTidakValid: true };
        }

        const [hasil] = await db.execute(
            `INSERT INTO jadwal_kuliah
             (grup_semester_id, hari, jam_mulai, jam_selesai, ruangan)
             VALUES (?, ?, ?, ?, ?)`,
            [
                grupSemesterId,
                hari,
                jamMulai,
                jamSelesai,
                ruangan || null
            ]
        );

        return {
            sukses: true,
            jadwalId: hasil.insertId,
            namaMk: grupSemester[0].nama_mk,
            namaGrup: grupSemester[0].nama_grup,
            hari,
            jamMulai,
            jamSelesai,
            ruangan
        };

    } catch (error) {
        console.error('Gagal menambahkan jadwal:', error);
        return { sukses: false, error: true };
    }
}

// Mengambil jadwal berdasarkan Grup Semester
export async function lihatJadwal(grupSemesterId) {
    try {
        const [jadwal] = await db.execute(
            `SELECT
                gs.id AS grup_semester_id,
                gs.nama_mk,
                gs.semester_id,
                g.nama_grup,
                jk.id AS jadwal_id,
                jk.hari,
                jk.jam_mulai,
                jk.jam_selesai,
                jk.ruangan
             FROM grup_semester gs
             JOIN grup g
                ON g.id = gs.grup_id
             JOIN jadwal_kuliah jk
                ON jk.grup_semester_id = gs.id
             WHERE gs.id = ?
               AND gs.aktif = TRUE
               AND g.aktif = TRUE
               AND g.jenis_grup = 'Mata Kuliah'
             ORDER BY
                FIELD(
                    jk.hari,
                    'Senin',
                    'Selasa',
                    'Rabu',
                    'Kamis',
                    'Jumat'
                ),
                jk.jam_mulai`,
            [grupSemesterId]
        );

        return {
            sukses: true,
            jadwal
        };

    } catch (error) {
        console.error('Gagal mengambil jadwal:', error);
        return {
            sukses: false,
            error: true
        };
    }
}

// Mengubah jadwal kuliah
export async function ubahJadwal(
    jadwalId,
    hari,
    jamMulai,
    jamSelesai,
    ruangan,
    role
) {
    try {
        if (!['Owner', 'Ketua Kelas'].includes(role?.role)) {
            return { sukses: false, aksesDitolak: true };
        }

        const [data] = await db.execute(
            `SELECT
                jk.id,
                gs.nama_mk,
                g.nama_grup,
                r.grup_kelas_id
             FROM jadwal_kuliah jk
             JOIN grup_semester gs
                ON gs.id = jk.grup_semester_id
             JOIN grup g
                ON g.id = gs.grup_id
             JOIN relasi_grup_kelas r
                ON r.grup_semester_id = gs.id
             JOIN grup gk
                ON gk.id = r.grup_kelas_id
             WHERE jk.id = ?
               AND gs.aktif = TRUE
               AND g.aktif = TRUE
               AND g.jenis_grup = 'Mata Kuliah'
               AND gk.aktif = TRUE
               AND gk.jenis_grup = 'Kelas'`,
            [jadwalId]
        );

        if (data.length === 0) {
            return { sukses: false, jadwalTidakDitemukan: true };
        }

        if (role.role === 'Ketua Kelas') {
            const grupMilikKetua = (role.grup_ids || []).map(Number);

            if (!grupMilikKetua.includes(Number(data[0].grup_kelas_id))) {
                return { sukses: false, aksesDitolak: true };
            }
        }

        if (jamSelesai <= jamMulai) {
            return { sukses: false, jamTidakValid: true };
        }

        await db.execute(
            `UPDATE jadwal_kuliah
             SET hari = ?,
                 jam_mulai = ?,
                 jam_selesai = ?,
                 ruangan = ?
             WHERE id = ?`,
            [hari, jamMulai, jamSelesai, ruangan || null, jadwalId]
        );

        return {
            sukses: true,
            jadwalId,
            namaMk: data[0].nama_mk,
            namaGrup: data[0].nama_grup,
            hari,
            jamMulai,
            jamSelesai,
            ruangan
        };

    } catch (error) {
        console.error('Gagal mengubah jadwal:', error);
        return { sukses: false, error: true };
    }
}

// Menghapus jadwal kuliah
export async function hapusJadwal(jadwalId, role) {
    try {
        if (!['Owner', 'Ketua Kelas'].includes(role?.role)) {
            return { sukses: false, aksesDitolak: true };
        }

        const [data] = await db.execute(
            `SELECT
                jk.id,
                gs.nama_mk,
                g.nama_grup,
                r.grup_kelas_id,
                jk.hari,
                jk.jam_mulai,
                jk.jam_selesai,
                jk.ruangan
             FROM jadwal_kuliah jk
             JOIN grup_semester gs
                ON gs.id = jk.grup_semester_id
             JOIN grup g
                ON g.id = gs.grup_id
             JOIN relasi_grup_kelas r
                ON r.grup_semester_id = gs.id
             JOIN grup gk
                ON gk.id = r.grup_kelas_id
             WHERE jk.id = ?
               AND gs.aktif = TRUE
               AND g.aktif = TRUE
               AND g.jenis_grup = 'Mata Kuliah'
               AND gk.aktif = TRUE
               AND gk.jenis_grup = 'Kelas'`,
            [jadwalId]
        );

        if (data.length === 0) {
            return { sukses: false, jadwalTidakDitemukan: true };
        }

        const jadwal = data[0];

        if (role.role === 'Ketua Kelas') {
            const grupMilikKetua = (role.grup_ids || []).map(Number);

            if (!grupMilikKetua.includes(Number(jadwal.grup_kelas_id))) {
                return { sukses: false, aksesDitolak: true };
            }
        }

        return {
            sukses: true,
            jadwal: {
                id: jadwal.id,
                namaMk: jadwal.nama_mk,
                namaGrup: jadwal.nama_grup,
                hari: jadwal.hari,
                jamMulai: jadwal.jam_mulai,
                jamSelesai: jadwal.jam_selesai,
                ruangan: jadwal.ruangan
            }
        };

    } catch (error) {
        console.error('Gagal memeriksa jadwal:', error);
        return { sukses: false, error: true };
    }
}

// Konfirmasi penghapusan jadwal
export async function konfirmasiHapusJadwal(jadwalId, role) {
    try {
        if (!['Owner', 'Ketua Kelas'].includes(role?.role)) {
            return { sukses: false, aksesDitolak: true };
        }

        const [data] = await db.execute(
            `SELECT r.grup_kelas_id
             FROM jadwal_kuliah jk
             JOIN grup_semester gs
                ON gs.id = jk.grup_semester_id
             JOIN grup g
                ON g.id = gs.grup_id
             JOIN relasi_grup_kelas r
                ON r.grup_semester_id = gs.id
             JOIN grup gk
                ON gk.id = r.grup_kelas_id
             WHERE jk.id = ?
               AND gs.aktif = TRUE
               AND g.aktif = TRUE
               AND g.jenis_grup = 'Mata Kuliah'
               AND gk.aktif = TRUE
               AND gk.jenis_grup = 'Kelas'`,
            [jadwalId]
        );

        if (data.length === 0) {
            return { sukses: false, jadwalTidakDitemukan: true };
        }

        if (role.role === 'Ketua Kelas') {
            const grupMilikKetua = (role.grup_ids || []).map(Number);

            if (!grupMilikKetua.includes(Number(data[0].grup_kelas_id))) {
                return { sukses: false, aksesDitolak: true };
            }
        }

        const [hasil] = await db.execute(
            `DELETE FROM jadwal_kuliah WHERE id = ?`,
            [jadwalId]
        );

        return {
            sukses: hasil.affectedRows === 1,
            jadwalId
        };

    } catch (error) {
        console.error('Gagal menghapus jadwal:', error);
        return { sukses: false, error: true };
    }
}
