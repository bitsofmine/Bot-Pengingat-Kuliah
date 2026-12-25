import db from '../config/database.js';
import { cekOwner } from './ownerService.js';

export async function cekRole(nomorWA, groupJid = null) {
    try {
        if (!nomorWA) {
            return { role: 'Pengguna' };
        }

        const nomor = nomorWA.replace(/\D/g, '');

        // 1. Periksa Owner
        const owner = await cekOwner(nomor);

        if (owner) {
            return {
                role: 'Owner',
                id: owner.id,
                nama: owner.nama,
                nomor_wa: owner.nomor_wa
            };
        }

        // 2. Periksa Ketua Kelas
        // Jika dari grup, hanya periksa grup tersebut.
        // Jika dari chat pribadi, ambil semua grup aktif miliknya.
        const parameterKetua = [nomor];

        let kondisiGrup = '';

        if (groupJid) {
            kondisiGrup = 'AND g.group_jid = ?';
            parameterKetua.push(groupJid);
        }

        const [ketua] = await db.execute(
            `SELECT
                kk.id,
                kk.nama,
                kk.nomor_wa,
                g.id AS grup_id,
                g.nama_grup,
                g.group_jid
             FROM ketua_kelas kk
             JOIN grup g ON g.id = kk.grup_id
             WHERE kk.nomor_wa = ?
               AND kk.aktif = TRUE
               AND g.aktif = TRUE
               AND g.jenis_grup = 'Kelas'
               ${kondisiGrup}
             ORDER BY g.id`,
            parameterKetua
        );

        if (ketua.length > 0) {
            return {
                role: 'Ketua Kelas',
                id: ketua[0].id,
                nama: ketua[0].nama,
                nomor_wa: ketua[0].nomor_wa,

                // Tetap tersedia untuk kompatibilitas kode lama
                grup_id: ketua.length === 1
                    ? ketua[0].grup_id
                    : null,

                nama_grup: ketua.length === 1
                    ? ketua[0].nama_grup
                    : null,

                // Seluruh grup Kelas yang menjadi tanggung jawabnya
                grup_ids: ketua.map(item => item.grup_id),

                daftar_grup: ketua.map(item => ({
                    grup_id: item.grup_id,
                    nama_grup: item.nama_grup,
                    group_jid: item.group_jid
                }))
            };
        }

        // 3. Periksa Dosen berdasarkan grup Mata Kuliah
        if (!groupJid) {
            return { role: 'Pengguna' };
        }

        const [dosen] = await db.execute(
            `SELECT
                d.id,
                d.nama,
                d.nomor_wa,
                g.id AS grup_id,
                g.nama_grup,
                gs.id AS grup_semester_id,
                gs.nama_mk
             FROM dosen d
             JOIN pengampu_mk pm
                ON pm.dosen_id = d.id
             JOIN grup_semester gs
                ON gs.id = pm.grup_semester_id
             JOIN grup g
                ON g.id = gs.grup_id
             WHERE d.nomor_wa = ?
               AND g.group_jid = ?
               AND d.aktif = TRUE
               AND gs.aktif = TRUE
               AND g.aktif = TRUE
               AND g.jenis_grup = 'Mata Kuliah'
             LIMIT 1`,
            [nomor, groupJid]
        );

        if (dosen.length > 0) {
            return {
                role: 'Dosen',
                id: dosen[0].id,
                nama: dosen[0].nama,
                nomor_wa: dosen[0].nomor_wa,
                grup_id: dosen[0].grup_id,
                nama_grup: dosen[0].nama_grup,
                grup_semester_id: dosen[0].grup_semester_id,
                nama_mk: dosen[0].nama_mk
            };
        }

        return { role: 'Pengguna' };

    } catch (error) {
        console.error('Gagal memeriksa role:', error.message);

        return { role: 'Tidak Diketahui' };
    }
}
