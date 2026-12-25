import 'dotenv/config';
import db from '../config/database.js';
import { cekHariLibur } from './cekHariLiburService.js';

const namaPengirim = process.env.PENGIRIM_NAMA || 'Nama Pengirim';
const nimPengirim = process.env.PENGIRIM_NIM || 'NIM Pengirim';
const kelasPengirim = process.env.PENGIRIM_KELAS || 'Kelas Pengirim';

let timerScheduler = null;
let sedangProses = false;
let socketAktif = null;

async function prosesPengingat(sock) {
    if (sedangProses) return;

    sedangProses = true;

    try {
        const [daftarPengingat] = await db.query(`
            SELECT
                pg.id AS pengingat_id,
                pg.pertemuan_id,
                p.tanggal,
                gs.semester_id,
                g.id AS grup_id,
                gs.nama_mk,
                g.nama_grup,
                g.group_jid,
                jk.hari,
                jk.jam_mulai,
                jk.jam_selesai,
                jk.ruangan,
                d.nama AS nama_dosen
            FROM pengingat_kuliah pg
            JOIN pertemuan p
                ON p.id = pg.pertemuan_id
            JOIN jadwal_kuliah jk
                ON jk.id = p.jadwal_id
            JOIN grup_semester gs
                ON gs.id = jk.grup_semester_id
            JOIN grup g
                ON g.id = gs.grup_id
            JOIN semester s
                ON s.id = gs.semester_id
            LEFT JOIN pengampu_mk pm
                ON pm.grup_semester_id = gs.id
            LEFT JOIN dosen d
                ON d.id = pm.dosen_id
            WHERE pg.jenis = 'H-1'
              AND pg.status = 'Menunggu'
              AND pg.waktu_kirim <= NOW()
              AND p.status NOT IN ('Dibatalkan', 'Dijadwalkan Ulang')
              AND jk.aktif = 1
              AND gs.aktif = 1
              AND g.aktif = 1
              AND s.status = 'Aktif'
            ORDER BY pg.waktu_kirim ASC
            LIMIT 10
        `);

        for (const data of daftarPengingat) {
            let hasilCekLibur;

            try {
                hasilCekLibur = await cekHariLibur(
                    data.tanggal,
                    data.semester_id,
                    data.grup_id
                );
            } catch (error) {
                console.error(
                    `[PENGINGAT] Pemeriksaan libur gagal untuk ID ${data.pengingat_id}:`,
                    error.message
                );
                continue;
            }

            if (hasilCekLibur.libur) {
                await db.query(`
                    UPDATE pengingat_kuliah
                    SET status = 'Dilewati'
                    WHERE id = ?
                      AND status = 'Menunggu'
                `, [data.pengingat_id]);

                console.log(
                    `[PENGINGAT] Dilewati: ${data.nama_mk} - ${data.nama_grup} | ${hasilCekLibur.jenis}: ${hasilCekLibur.nama}`
                );

                continue;
            }

            const jamMulai = String(data.jam_mulai).slice(0, 5);
            const jamSelesai = String(data.jam_selesai).slice(0, 5);

            const pesan =
`Assalamualaikum warahmatullahi wabarakatuh, selamat sore Bu, maaf mengganggu waktu nya.

Nama: ${namaPengirim}
NIM  : ${nimPengirim}
Kelas: ${kelasPengirim}

Mohon maaf Bu sebelumnya, izin mau mengingatkan bahwasanya perkuliahan besok ${data.hari} jam ${jamMulai}-${jamSelesai} yang diampu sama Ibu ${data.nama_dosen || ''}, di ruangan ${data.ruangan || '-'}, mata kuliah ${data.nama_mk}. Atas perhatian dan waktu nya saya ucapkan terima kasih,

wassalamu'alaikum warahmatullahi wabarakatuh🙏🙏`;

            try {
                await sock.sendMessage(data.group_jid, {
                    text: pesan
                });

                await db.query(`
                    UPDATE pengingat_kuliah
                    SET status = 'Terkirim',
                        terkirim_pada = NOW()
                    WHERE id = ?
                      AND status = 'Menunggu'
                `, [data.pengingat_id]);

                console.log(
                    `[PENGINGAT] Berhasil dikirim: ${data.nama_mk} - ${data.nama_grup}`
                );

            } catch (error) {
                await db.query(`
                    UPDATE pengingat_kuliah
                    SET status = 'Gagal'
                    WHERE id = ?
                      AND status = 'Menunggu'
                `, [data.pengingat_id]);

                console.error(
                    `[PENGINGAT] Gagal mengirim ID ${data.pengingat_id}:`,
                    error.message
                );
            }
        }

    } catch (error) {
        console.error('[PENGINGAT] Kesalahan scheduler:', error.message);

    } finally {
        sedangProses = false;
    }
}

export function mulaiSchedulerPengingat(sock) {
    socketAktif = sock;

    if (timerScheduler) {
        console.log('[PENGINGAT] Scheduler sudah berjalan.');
        return;
    }

    console.log('[PENGINGAT] Scheduler aktif.');

    prosesPengingat(sock);

    timerScheduler = setInterval(() => {
        if (socketAktif) prosesPengingat(socketAktif);
    }, 10000);
}
