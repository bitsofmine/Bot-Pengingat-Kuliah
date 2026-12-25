import db from '../config/database.js';

let timerScheduler = null;
let sedangProses = false;
let socketAktif = null;

async function prosesPengingatTugas(sock) {
    if (sedangProses) return;

    sedangProses = true;

    try {
        await db.execute(`
            UPDATE pengingat_tugas pt
            JOIN tugas t ON t.id = pt.tugas_id
            SET pt.status = 'Dilewati'
            WHERE pt.status = 'Menunggu'
              AND TIMESTAMP(t.deadline, t.jam_deadline) <= NOW()
        `);

        const [daftar] = await db.execute(`
            SELECT
                pt.id AS pengingat_id,
                pt.tugas_id,
                pt.jenis,
                t.nama_tugas,
                DATE_FORMAT(t.deadline, '%Y-%m-%d') AS deadline,
                TIME_FORMAT(t.jam_deadline, '%H:%i') AS jam_deadline,
                gs.nama_mk,
                gc.nama_grup,
                gc.group_jid
            FROM pengingat_tugas pt
            JOIN tugas t ON t.id = pt.tugas_id
            JOIN grup_semester gs ON gs.id = t.grup_semester_id
            JOIN grup g ON g.id = gs.grup_id
            JOIN relasi_grup_kelas r ON r.grup_semester_id = gs.id
            JOIN grup gc ON gc.id = r.grup_kelas_id
            WHERE pt.status = 'Menunggu'
              AND pt.waktu_kirim <= NOW()
              AND TIMESTAMP(t.deadline, t.jam_deadline) > NOW()
              AND gs.aktif = TRUE
              AND g.aktif = TRUE
              AND gc.aktif = TRUE
              AND gc.jenis_grup = 'Kelas'
            ORDER BY pt.waktu_kirim ASC
            LIMIT 10
        `);

        for (const data of daftar) {
            const pesan =
                '📚 *PENGINGAT TUGAS KULIAH*\n\n' +
                `Assalamualaikum warahmatullahi wabarakatuh.\n\n` +
                `🔔 Pengingat ${data.jenis}\n\n` +
                `📖 Mata Kuliah: ${data.nama_mk}\n` +
                `📝 Tugas: ${data.nama_tugas}\n` +
                `📅 Deadline: ${String(data.deadline).slice(0, 10)}\n` +
                `⏰ Jam: ${data.jam_deadline} WIB\n` +
                `🏫 Kelas: ${data.nama_grup}\n\n` +
                'Jangan lupa menyelesaikan dan mengumpulkan tugas sebelum deadline.\n\n' +
                'Wassalamualaikum warahmatullahi wabarakatuh.';

            try {
                await sock.sendMessage(data.group_jid, {
                    text: pesan
                });

                await db.execute(`
                    UPDATE pengingat_tugas
                    SET status = 'Terkirim',
                        terkirim_pada = NOW()
                    WHERE id = ?
                      AND status = 'Menunggu'
                `, [data.pengingat_id]);

                console.log(
                    `[PENGINGAT TUGAS] Berhasil: ${data.nama_tugas} | ${data.jenis} | ${data.nama_grup}`
                );

            } catch (error) {
                await db.execute(`
                    UPDATE pengingat_tugas
                    SET status = 'Gagal'
                    WHERE id = ?
                      AND status = 'Menunggu'
                `, [data.pengingat_id]);

                console.error(
                    `[PENGINGAT TUGAS] Gagal mengirim ID ${data.pengingat_id}:`,
                    error.message
                );
            }
        }

    } catch (error) {
        console.error(
            '[PENGINGAT TUGAS] Kesalahan scheduler:',
            error.message
        );

    } finally {
        sedangProses = false;
    }
}

export function mulaiSchedulerPengingatTugas(sock) {
    socketAktif = sock;

    if (timerScheduler) {
        console.log('[PENGINGAT TUGAS] Scheduler sudah berjalan.');
        return;
    }

    console.log('[PENGINGAT TUGAS] Scheduler aktif.');

    prosesPengingatTugas(sock);

    timerScheduler = setInterval(() => {
        if (socketAktif) {
            prosesPengingatTugas(socketAktif);
        }
    }, 10000);
}
