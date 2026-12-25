import db from '../config/database.js';

let timerScheduler = null;
let sedangProses = false;
let socketAktif = null;

async function prosesPengingatUjian(sock) {
    if (sedangProses) return;

    sedangProses = true;

    try {
        await db.execute(`
            UPDATE pengingat_ujian pu
            JOIN ujian u ON u.id = pu.ujian_id
            SET pu.status = 'Dilewati'
            WHERE pu.status = 'Menunggu'
              AND TIMESTAMP(u.tanggal, u.jam) <= NOW()
        `);

        const [daftar] = await db.execute(`
            SELECT
                pu.id AS pengingat_id,
                pu.ujian_id,
                pu.jenis,
                u.jenis_ujian,
                DATE_FORMAT(u.tanggal, '%Y-%m-%d') AS tanggal,
                TIME_FORMAT(u.jam, '%H:%i') AS jam,
                u.ruangan,
                u.catatan,
                gs.nama_mk,
                gc.nama_grup,
                gc.group_jid
            FROM pengingat_ujian pu
            JOIN ujian u ON u.id = pu.ujian_id
            JOIN grup_semester gs ON gs.id = u.grup_semester_id
            JOIN grup g ON g.id = gs.grup_id
            JOIN relasi_grup_kelas r ON r.grup_semester_id = gs.id
            JOIN grup gc ON gc.id = r.grup_kelas_id
            WHERE pu.status = 'Menunggu'
              AND pu.waktu_kirim <= NOW()
              AND TIMESTAMP(u.tanggal, u.jam) > NOW()
              AND gs.aktif = TRUE
              AND g.aktif = TRUE
              AND gc.aktif = TRUE
              AND gc.jenis_grup = 'Kelas'
            ORDER BY pu.waktu_kirim ASC
            LIMIT 10
        `);

        for (const data of daftar) {
            const pesan =
                '📚 *PENGINGAT UJIAN KULIAH*\n\n' +
                'Assalamualaikum warahmatullahi wabarakatuh.\n\n' +
                `🔔 Pengingat ${data.jenis}\n\n` +
                `📝 Jenis Ujian: ${data.jenis_ujian}\n` +
                `📖 Mata Kuliah: ${data.nama_mk}\n` +
                `📅 Tanggal: ${data.tanggal}\n` +
                `⏰ Jam: ${data.jam} WIB\n` +
                `📍 Ruangan: ${data.ruangan || '-'}\n` +
                `🏫 Kelas: ${data.nama_grup}\n` +
                (data.catatan ? `📄 Catatan: ${data.catatan}\n` : '') +
                '\nJangan lupa mempersiapkan diri dan hadir tepat waktu.\n\n' +
                'Wassalamualaikum warahmatullahi wabarakatuh.';

            try {
                await sock.sendMessage(data.group_jid, {
                    text: pesan
                });

                await db.execute(`
                    UPDATE pengingat_ujian
                    SET status = 'Terkirim',
                        terkirim_pada = NOW()
                    WHERE id = ?
                      AND status = 'Menunggu'
                `, [data.pengingat_id]);

                console.log(
                    `[PENGINGAT UJIAN] Berhasil: ${data.jenis_ujian} ${data.nama_mk} | ${data.jenis} | ${data.nama_grup}`
                );

            } catch (error) {
                await db.execute(`
                    UPDATE pengingat_ujian
                    SET status = 'Gagal'
                    WHERE id = ?
                      AND status = 'Menunggu'
                `, [data.pengingat_id]);

                console.error(
                    `[PENGINGAT UJIAN] Gagal mengirim ID ${data.pengingat_id}:`,
                    error.message
                );
            }
        }

    } catch (error) {
        console.error(
            '[PENGINGAT UJIAN] Kesalahan scheduler:',
            error.message
        );

    } finally {
        sedangProses = false;
    }
}

export function mulaiSchedulerPengingatUjian(sock) {
    socketAktif = sock;

    if (timerScheduler) {
        console.log('[PENGINGAT UJIAN] Scheduler sudah berjalan.');
        return;
    }

    console.log('[PENGINGAT UJIAN] Scheduler aktif.');

    prosesPengingatUjian(sock);

    timerScheduler = setInterval(() => {
        if (socketAktif) {
            prosesPengingatUjian(socketAktif);
        }
    }, 10000);
}
