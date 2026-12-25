import makeWASocket, {
    useMultiFileAuthState,
    DisconnectReason
} from '@whiskeysockets/baileys';

import P from 'pino';
import { mulaiSchedulerPengingat } from './services/pengingatScheduler.js';
import { mulaiSchedulerPengingatTugas } from './services/pengingatTugasScheduler.js';
import { mulaiSchedulerPengingatUjian } from './services/pengingatUjianScheduler.js';
import { mulaiSchedulerKalender } from './services/kalenderNasionalService.js';
import { handleKonfirmasiDosen } from './handlers/konfirmasiDosenHandler.js';
import { handleMenu } from './handlers/menuHandler.js';
import { handlePanduan, handleBalasanPanduan } from './handlers/panduanHandler.js';
import { handleKonfirmasiManual } from './handlers/konfirmasiManualHandler.js';
import {
    handleTambahTugas,
    handleDaftarTugas,
    handleDetailTugas,
    handleEditTugas,
    handleHapusTugas
} from './handlers/tugasHandler.js';
import {
    handleTambahUjian,
    handleDaftarUjian,
    handleDetailUjian,
    handleEditUjian,
    handleHapusUjian
} from './handlers/ujianHandler.js';
import qrcode from 'qrcode-terminal';

import { cekRole } from './services/roleService.js';
import {
    handleDaftarGrup,
    handleLihatGrup
} from './handlers/groupHandler.js';
import { handleSetKetua } from './handlers/ketuaKelasHandler.js';
import { handleSetDosen } from './handlers/dosenHandler.js';
import { handleBuatSemester } from './handlers/semesterHandler.js';
import {
    handleSetAkhirPekan,
    handleLihatAkhirPekan,
    handleSetLiburSemester,
    handleDaftarLiburSemester,
    handleHapusLiburSemester
} from './handlers/pengaturanHariLiburHandler.js';
import {
    handleSetLibur,
    handleDaftarLibur,
    handleEditLibur,
    handleKonfirmasiEditLibur,
    handleBatalEditLibur,
    handleHapusLibur,
    handleKonfirmasiHapusLibur,
    handleBatalHapusLibur
} from './handlers/hariLiburHandler.js';
import { handleSetJenisGrup } from './handlers/groupTypeHandler.js';
import {
    handleSetGrupMK,
    handleSetJamKonfirmasi,
    handleDaftarJamKonfirmasi
} from './handlers/grupSemesterHandler.js';
import { handleSetPengampu } from './handlers/pengampuHandler.js';
import { handleSetKataKunciDosen } from './handlers/kataKunciDosenHandler.js';
import {
    handleSetJadwal,
    handleEditJadwal
} from './handlers/jadwalHandler.js';
import { handleLihatJadwal } from './handlers/jadwalLihatHandler.js';
import { handleJadwalPeriode } from './handlers/jadwalPeriodeHandler.js';
import {
    handleHapusJadwal,
    handleKonfirmasiHapusJadwal,
    handleBatalHapusJadwal
} from './handlers/hapusJadwalHandler.js';

async function mulaiBot() {
    const { state, saveCreds } = await useMultiFileAuthState('./auth');

    const sock = makeWASocket({
        auth: state,
        logger: P({ level: 'silent' }),
        browser: ['KULIAHBOT', 'Chrome', '1.0.0'],
        markOnlineOnConnect: false,
        syncFullHistory: false
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
            console.log('Silakan scan QR KULIAHBOT:');
            qrcode.generate(qr, { small: true });
        }

        if (connection === 'open') {
            console.log('================================');
            console.log('KULIAHBOT BERHASIL TERHUBUNG!');
            console.log('================================');
            mulaiSchedulerKalender();
            mulaiSchedulerPengingat(sock);
    mulaiSchedulerPengingatTugas(sock);
    mulaiSchedulerPengingatUjian(sock);
        }

        if (connection === 'close') {
            const statusCode = lastDisconnect?.error?.output?.statusCode;

            console.log('Koneksi terputus:', statusCode);

            if (statusCode !== DisconnectReason.loggedOut) {
                console.log('Mencoba menghubungkan ulang...');
                setTimeout(() => mulaiBot(), 3000);
            } else {
                console.log('Sesi logout. Perlu scan QR ulang.');
            }
        }
    });

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify') return;

        for (const msg of messages) {
            if (!msg.message) continue;
            if (msg.message.protocolMessage) continue;
            if (msg.key.fromMe) continue;

            const isGrup = msg.key.remoteJid?.endsWith('@g.us');

            const nomorWA = isGrup
                ? msg.key.participantAlt
                : msg.key.remoteJidAlt;

            const isi =
                msg.message.conversation ||
                msg.message.extendedTextMessage?.text ||
                '[Pesan non-teks]';

            let hasilRole = { role: 'Tidak Diketahui' };

            if (nomorWA?.endsWith('@s.whatsapp.net')) {
                hasilRole = await cekRole(
                    nomorWA.split('@')[0],
                    isGrup ? msg.key.remoteJid : null
                );
            }

            console.log('========== IDENTITAS PESAN ==========');
            console.log('Jenis:', isGrup ? 'Grup' : 'Pribadi');
            console.log('ID Chat:', msg.key.remoteJid);
            console.log('Nomor Pengirim:', nomorWA || 'Tidak tersedia');
            console.log('Nama WhatsApp:', msg.pushName || '-');
            console.log('Isi Pesan:', isi);
            console.log('Role:', hasilRole.role);

            if (hasilRole.nama) {
                console.log('Nama Terdaftar:', hasilRole.nama);
            }

            console.log('=====================================');

            const perintah = isi.trim();

            if (await handleBalasanPanduan(sock, msg, hasilRole, perintah, nomorWA)) {
                continue;
            }

            if (/^\.panduan$/i.test(perintah)) {
                await handlePanduan(sock, msg, hasilRole, nomorWA);
                continue;
            }

            if (/^\.menu$/i.test(perintah)) {
                await handleMenu(sock, msg, hasilRole);
                continue;
            }

            if (/^\.konfirmasimanual(?:\s|$)/i.test(perintah)) {
                await handleKonfirmasiManual(sock, msg, hasilRole, perintah);
                continue;
            }

            if (hasilRole.role === 'Dosen' && isGrup) {
                await handleKonfirmasiDosen(sock, msg, hasilRole, perintah);
            }

            if (/^\.tambahujian(?:\s|$)/i.test(perintah)) {
                await handleTambahUjian(sock, msg, hasilRole, perintah);

            } else if (/^\.daftarujian$/i.test(perintah)) {
                await handleDaftarUjian(sock, msg, hasilRole);

            } else if (/^\.detailujian(?:\s|$)/i.test(perintah)) {
                await handleDetailUjian(sock, msg, hasilRole, perintah);

            } else if (/^\.editujian(?:\s|$)/i.test(perintah)) {
                await handleEditUjian(sock, msg, hasilRole, perintah);

            } else if (/^\.hapusujian(?:\s|$)/i.test(perintah)) {
                await handleHapusUjian(sock, msg, hasilRole, perintah);

            } else if (/^\.tambahtugas(?:\s|$)/i.test(perintah)) {
                await handleTambahTugas(sock, msg, hasilRole, perintah);

            } else if (/^\.daftartugas$/i.test(perintah)) {
                await handleDaftarTugas(sock, msg, hasilRole);

            } else if (/^\.detailtugas(?:\s|$)/i.test(perintah)) {
                await handleDetailTugas(sock, msg, hasilRole, perintah);

            } else if (/^\.edittugas(?:\s|$)/i.test(perintah)) {
                await handleEditTugas(sock, msg, hasilRole, perintah);

            } else if (/^\.hapustugas(?:\s|$)/i.test(perintah)) {
                await handleHapusTugas(sock, msg, hasilRole, perintah);

            } else if (perintah.toLowerCase() === '.daftargrup') {
                await handleDaftarGrup(sock, msg, hasilRole);

            } else if (perintah.toLowerCase() === '.listgrup') {
                await handleLihatGrup(sock, msg, hasilRole);

            } else if (/^\.setketua(?:\s|$)/i.test(perintah)) {
                await handleSetKetua(sock, msg, hasilRole, perintah);

            } else if (/^\.setdosen(?:\s|$)/i.test(perintah)) {
                await handleSetDosen(sock, msg, hasilRole, perintah);

            } else if (/^\.buatsemester(?:\s|$)/i.test(perintah)) {
                await handleBuatSemester(sock, msg, hasilRole, perintah);
            }

            else if (/^\.setakhirpekan(?:\s|$)/i.test(perintah)) {
                await handleSetAkhirPekan(sock, msg, hasilRole, perintah);
            }

            else if (/^\.lihatakhirpekan$/i.test(perintah)) {
                await handleLihatAkhirPekan(sock, msg, hasilRole);
            }

            else if (/^\.setlibursemester(?:\s|$)/i.test(perintah)) {
                await handleSetLiburSemester(sock, msg, hasilRole, perintah);
            }

            else if (/^\.daftarlibursemester$/i.test(perintah)) {
                await handleDaftarLiburSemester(sock, msg, hasilRole);
            }

            else if (/^\.hapuslibursemester(?:\s|$)/i.test(perintah)) {
                await handleHapusLiburSemester(sock, msg, hasilRole, perintah);
            }

            else if (/^\.setlibur(?:\s|$)/i.test(perintah)) {
                await handleSetLibur(sock, msg, hasilRole, perintah);
            }

            else if (/^\.daftarlibur$/i.test(perintah)) {
                await handleDaftarLibur(sock, msg, hasilRole);
            }

            else if (/^\.konfirmasieditlibur$/i.test(perintah)) {
                await handleKonfirmasiEditLibur(sock, msg, hasilRole);

            } else if (/^\.bataleditlibur$/i.test(perintah)) {
                await handleBatalEditLibur(sock, msg);

            } else if (/^\.editlibur(?:\s|$)/i.test(perintah)) {
                await handleEditLibur(sock, msg, hasilRole, perintah);
            }

            else if (/^\.konfirmasihapuslibur$/i.test(perintah)) {
                await handleKonfirmasiHapusLibur(sock, msg, hasilRole);
            }

            else if (/^\.batalhapuslibur$/i.test(perintah)) {
                await handleBatalHapusLibur(sock, msg);
            }

            else if (/^\.hapuslibur(?:\s|$)/i.test(perintah)) {
                await handleHapusLibur(sock, msg, hasilRole, perintah);
            }

            else if (/^\.setjenisgrup(?:\s|$)/i.test(perintah)) {
                await handleSetJenisGrup(sock, msg, hasilRole, perintah);
            }

            else if (/^\.setgrupmk(?:\s|$)/i.test(perintah)) {
                await handleSetGrupMK(sock, msg, hasilRole, perintah);
            }

            else if (/^\.setjamkonfirmasi(?:\s|$)/i.test(perintah)) {
                await handleSetJamKonfirmasi(sock, msg, hasilRole, perintah);
            }

            else if (/^\.daftarjamkonfirmasi$/i.test(perintah)) {
                await handleDaftarJamKonfirmasi(sock, msg, hasilRole);
            }

            else if (/^\.jadwalhariini(?:\s|$)/i.test(perintah) ||
                     /^\.jadwalbesok(?:\s|$)/i.test(perintah) ||
                     /^\.jadwalminggu(?:\s|$)/i.test(perintah)) {
                await handleJadwalPeriode(sock, msg, hasilRole, perintah);
            }

            else if (/^\.jadwal(?:\s|$)/i.test(perintah)) {
                await handleLihatJadwal(sock, msg, hasilRole, perintah);
            }

            else if (/^\.hapusjadwal(?:\s|$)/i.test(perintah)) {
                await handleHapusJadwal(sock, msg, hasilRole, perintah);
            }

            else if (/^\.konfirmasihapusjadwal$/i.test(perintah)) {
                await handleKonfirmasiHapusJadwal(sock, msg, hasilRole);
            }

            else if (/^\.batalhapusjadwal$/i.test(perintah)) {
                await handleBatalHapusJadwal(sock, msg);
            }

            else if (/^\.editjadwal(?:\s|$)/i.test(perintah)) {
                await handleEditJadwal(sock, msg, hasilRole, perintah);
            }

            else if (/^\.setjadwal(?:\s|$)/i.test(perintah)) {
                await handleSetJadwal(sock, msg, hasilRole, perintah);
            }

            else if (/^\.setpengampu(?:\s|$)/i.test(perintah)) {
                await handleSetPengampu(sock, msg, hasilRole, perintah);
            }

            else if (/^\.setkuncidosen(?:\s|$)/i.test(perintah)) {
                await handleSetKataKunciDosen(sock, msg, hasilRole, perintah);
            }
        }
    });
}

mulaiBot();
