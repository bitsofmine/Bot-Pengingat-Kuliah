import db from '../config/database.js';
import { setKetuaKelas } from '../services/ketuaKelasService.js';

export async function handleSetKetua(sock, msg, role, isi) {
    const chatJid = msg.key.remoteJid;
    const isGrup = chatJid?.endsWith('@g.us');

    // Hanya Owner yang boleh mengatur Ketua Kelas
    if (role.role !== 'Owner') {
        await sock.sendMessage(chatJid, {
            text: 'Maaf, hanya Owner yang dapat mengatur Ketua Kelas.'
        });
        return;
    }

    const bagian = isi.trim().split(/\s+/);

    let grupId;
    let nomorWA;
    let nama;

    if (isGrup) {
        // Format grup: .setketua nomor nama
        if (bagian.length < 3) {
            await sock.sendMessage(chatJid, {
                text: 'Format perintah:\n.setketua 628xxxxxxxxxx Nama Ketua'
            });
            return;
        }

        const [grup] = await db.execute(
            `SELECT id, nama_grup, jenis_grup
             FROM grup
             WHERE group_jid = ? AND aktif = TRUE
             LIMIT 1`,
            [chatJid]
        );

        if (grup.length === 0) {
            await sock.sendMessage(chatJid, {
                text: 'Grup ini belum terdaftar. Gunakan .daftargrup terlebih dahulu.'
            });
            return;
        }

        grupId = grup[0].id;
        nomorWA = bagian[1].replace(/\D/g, '');
        nama = bagian.slice(2).join(' ');

    } else {
        // Format pribadi: .setketua id_grup nomor nama
        if (bagian.length < 4) {
            await sock.sendMessage(chatJid, {
                text:
                    'Format perintah Private Chat:\n' +
                    '.setketua ID_GRUP 628xxxxxxxxxx Nama Ketua\n\n' +
                    'Contoh:\n' +
                    '.setketua 1 628xxxxxxxxxx Nama Ketua'
            });
            return;
        }

        grupId = Number(bagian[1]);
        nomorWA = bagian[2].replace(/\D/g, '');
        nama = bagian.slice(3).join(' ');

        if (!Number.isInteger(grupId) || grupId < 1) {
            await sock.sendMessage(chatJid, {
                text: 'ID grup tidak valid.'
            });
            return;
        }
    }

    if (!/^62\d{8,13}$/.test(nomorWA)) {
        await sock.sendMessage(chatJid, {
            text: 'Nomor WhatsApp tidak valid. Gunakan format 62xxxxxxxxxx.'
        });
        return;
    }

    // Pastikan grup tujuan aktif
    const [grupTujuan] = await db.execute(
        `SELECT id, nama_grup, jenis_grup
         FROM grup
         WHERE id = ? AND aktif = TRUE
         LIMIT 1`,
        [grupId]
    );

    if (grupTujuan.length === 0) {
        await sock.sendMessage(chatJid, {
            text: 'Grup tujuan tidak ditemukan atau sudah tidak aktif.'
        });
        return;
    }

    // Ketua Kelas hanya boleh ditugaskan pada grup Kelas
    if (grupTujuan[0].jenis_grup !== 'Kelas') {
        await sock.sendMessage(chatJid, {
            text:
                `Grup ${grupTujuan[0].nama_grup} belum bisa menerima Ketua Kelas.\n\n` +
                `Jenis grup saat ini: ${grupTujuan[0].jenis_grup}\n` +
                'Pastikan Owner mengatur jenis grup menjadi Kelas terlebih dahulu.'
        });
        return;
    }

    const hasil = await setKetuaKelas(
        grupId,
        nama,
        nomorWA
    );

    if (hasil.duplikat) {
        await sock.sendMessage(chatJid, {
            text: `Nomor ${nomorWA} sudah terdaftar sebagai Ketua Kelas aktif di grup ${grupTujuan[0].nama_grup}.`
        });
        return;
    }

    if (!hasil.sukses) {
        await sock.sendMessage(chatJid, {
            text: 'Gagal menyimpan Ketua Kelas. Silakan coba lagi.'
        });
        return;
    }

    await sock.sendMessage(chatJid, {
        text:
            '✅ *KETUA KELAS BERHASIL DIDAFTARKAN!*\n\n' +
            `Grup: ${grupTujuan[0].nama_grup}\n` +
            `ID Grup: ${grupId}\n` +
            `Nama: ${nama}\n` +
            `Nomor WA: ${nomorWA}\n\n` +
            'Seluruh Ketua Kelas sebelumnya tetap aktif.'
    });
}
