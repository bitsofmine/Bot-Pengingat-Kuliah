import db from '../config/database.js';

export async function cekHariLibur(tanggal, semesterId, grupId) {
    try {
        // 1. Periksa kalender nasional dan cuti bersama
        const [nasional] = await db.execute(
            `SELECT nama_libur, jenis
             FROM kalender_nasional
             WHERE tanggal = ?
             LIMIT 1`,
            [tanggal]
        );

        if (nasional.length > 0) {
            return {
                libur: true,
                jenis: nasional[0].jenis,
                nama: nasional[0].nama_libur
            };
        }

        // 2. Periksa pengaturan akhir pekan global
        const [pengaturan] = await db.execute(
            `SELECT nilai
             FROM pengaturan
             WHERE nama_pengaturan = 'akhir_pekan_aktif'
             LIMIT 1`
        );

        const [hari] = await db.execute(
            `SELECT DAYOFWEEK(?) AS nomor_hari`,
            [tanggal]
        );

        const namaHari = {
            1: 'MINGGU',
            2: 'SENIN',
            3: 'SELASA',
            4: 'RABU',
            5: 'KAMIS',
            6: 'JUMAT',
            7: 'SABTU'
        };

        const akhirPekan = pengaturan[0]?.nilai
            ?.split(',')
            .map(item => item.trim().toUpperCase()) || [];

        if (akhirPekan.includes(namaHari[hari[0].nomor_hari])) {
            return {
                libur: true,
                jenis: 'Akhir Pekan',
                nama: namaHari[hari[0].nomor_hari]
            };
        }

        // 3. Periksa libur semester global
        const [semester] = await db.execute(
            `SELECT nama_libur
             FROM libur_semester
             WHERE ? BETWEEN tanggal_mulai AND tanggal_selesai
             LIMIT 1`,
            [tanggal]
        );

        if (semester.length > 0) {
            return {
                libur: true,
                jenis: 'Libur Semester',
                nama: semester[0].nama_libur
            };
        }

        // 4. Periksa libur akademik global atau khusus grup
        const [akademik] = await db.execute(
            `SELECT nama_libur
             FROM hari_libur
             WHERE semester_id = ?
               AND (grup_id IS NULL OR grup_id = ?)
               AND ? BETWEEN tanggal_mulai AND tanggal_selesai
             LIMIT 1`,
            [semesterId, grupId, tanggal]
        );

        if (akademik.length > 0) {
            return {
                libur: true,
                jenis: 'Libur Akademik',
                nama: akademik[0].nama_libur
            };
        }

        return {
            libur: false,
            jenis: null,
            nama: null
        };

    } catch (error) {
        console.error('[CEK LIBUR] Gagal memeriksa hari libur:', error.message);

        // Jika pemeriksaan gagal, jangan sampai pengingat terkirim
        throw error;
    }
}
