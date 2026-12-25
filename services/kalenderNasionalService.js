import db from '../config/database.js';

export async function sinkronKalenderNasional(tahun) {
    try {
        if (!Number.isInteger(Number(tahun)) || Number(tahun) < 2025) {
            return {
                sukses: false,
                pesan: 'Tahun kalender tidak valid.'
            };
        }

        const url = `https://indonesian-holidays.ahrulsyamil.com/holidays/${tahun}`;

        const response = await fetch(url, {
            signal: AbortSignal.timeout(20000)
        });

        if (!response.ok) {
            throw new Error(`API mengembalikan HTTP ${response.status}`);
        }

        const hasilAPI = await response.json();
        const daftarLibur = hasilAPI.data;

        if (!Array.isArray(daftarLibur) || daftarLibur.length === 0) {
            return {
                sukses: false,
                kosong: true,
                pesan: `API belum menyediakan data kalender tahun ${tahun}. Data lama tetap dipertahankan.`
            };
        }

        let berhasil = 0;

        for (const libur of daftarLibur) {
            if (!libur.date || !libur.name || !libur.type) {
                continue;
            }

            const jenis = {
                national_holiday: 'Nasional',
                joint_leave: 'Cuti Bersama'
            }[libur.type];

            if (!jenis || !String(libur.date).startsWith(`${tahun}-`)) {
                continue;
            }

            await db.execute(
                `INSERT INTO kalender_nasional
                    (tanggal, nama_libur, jenis, sumber)
                 VALUES (?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE
                    jenis = VALUES(jenis),
                    sumber = VALUES(sumber)`,
                [
                    libur.date,
                    libur.name,
                    jenis,
                    url
                ]
            );

            berhasil++;
        }

        return {
            sukses: true,
            tahun,
            jumlah: berhasil
        };

    } catch (error) {
        console.error(
            '[KALENDER NASIONAL] Sinkronisasi gagal:',
            error.message
        );

        return {
            sukses: false,
            pesan: error.message
        };
    }
}

let timerSinkronKalender = null;
let prosesSinkronKalender = false;

export function mulaiSchedulerKalender() {
    if (timerSinkronKalender) return;

    async function jalankanSinkronisasi() {
        if (prosesSinkronKalender) return;

        prosesSinkronKalender = true;

        try {
            const tahunSekarang = Number(
                new Intl.DateTimeFormat('en-US', {
                    timeZone: 'Asia/Jakarta',
                    year: 'numeric'
                }).format(new Date())
            );

            for (const tahun of [tahunSekarang, tahunSekarang + 1]) {
                const hasil = await sinkronKalenderNasional(tahun);

                console.log(
                    `[KALENDER NASIONAL] Tahun ${tahun}:`,
                    hasil.pesan || `${hasil.jumlah} data diproses.`
                );
            }
        } catch (error) {
            console.error('[KALENDER NASIONAL] Scheduler gagal:', error.message);
        } finally {
            prosesSinkronKalender = false;
        }
    }

    console.log('[KALENDER NASIONAL] Scheduler aktif.');

    jalankanSinkronisasi();

    timerSinkronKalender = setInterval(
        jalankanSinkronisasi,
        24 * 60 * 60 * 1000
    );
}
