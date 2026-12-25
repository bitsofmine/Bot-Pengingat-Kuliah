import {
    tambahGrup,
    daftarGrup
} from '../services/groupService.js';

// Mendaftarkan grup melalui grup WhatsApp
export async function handleDaftarGrup(sock, msg, role) {
    const groupJid = msg.key.remoteJid;

    if (!groupJid?.endsWith('@g.us')) {
        await sock.sendMessage(groupJid, {
            text: 'Perintah ini hanya bisa digunakan di grup WhatsApp.'
        });
        return;
    }

    if (role.role !== 'Owner') {
        await sock.sendMessage(groupJid, {
            text: 'Maaf, hanya Owner yang dapat mendaftarkan grup.'
        });
        return;
    }

    try {
        const metadata = await sock.groupMetadata(groupJid);
        const hasil = await tambahGrup(metadata.subject, groupJid);

        if (hasil.duplikat) {
            await sock.sendMessage(groupJid, {
                text: 'ℹ️ Grup ini sudah terdaftar di KULIAHBOT.'
            });
            return;
        }

        if (!hasil.sukses) {
            await sock.sendMessage(groupJid, {
                text: 'Gagal mendaftarkan grup. Silakan coba lagi.'
            });
            return;
        }

        await sock.sendMessage(groupJid, {
            text:
                (hasil.diaktifkanKembali ? '✅ *GRUP DIAKTIFKAN KEMBALI!*\n\n' : '✅ *GRUP BERHASIL DIDAFTARKAN!*\n\n') +
                `Nama Grup: ${metadata.subject}\n` +
                `ID Grup: ${groupJid}\n\n` +
                'Grup sudah tercatat di database KULIAHBOT.'
        });

    } catch (error) {
        console.error('Gagal mengambil metadata grup:', error.message);

        await sock.sendMessage(groupJid, {
            text: 'Gagal mengambil informasi grup WhatsApp.'
        });
    }
}

// Melihat daftar grup melalui Private Chat
export async function handleLihatGrup(sock, msg, role) {
    const chatJid = msg.key.remoteJid;

    if (chatJid.endsWith('@g.us')) {
        await sock.sendMessage(chatJid, {
            text: 'Perintah .listgrup hanya bisa digunakan melalui Private Chat.'
        });
        return;
    }

    if (role.role !== 'Owner') {
        await sock.sendMessage(chatJid, {
            text: 'Maaf, hanya Owner yang dapat melihat daftar grup.'
        });
        return;
    }

    const grup = await daftarGrup();

    if (grup.length === 0) {
        await sock.sendMessage(chatJid, {
            text: 'Belum ada grup aktif yang terdaftar.'
        });
        return;
    }

    let pesan = '📋 *DAFTAR GRUP KULIAHBOT*\n\n';

    grup.forEach((item, index) => {
        pesan +=
            `*${index + 1}. ${item.nama_grup}*\n` +
            `ID Grup: ${item.id}\n` +
            `Jenis: ${item.jenis_grup}\n` +
            `WhatsApp ID: ${item.group_jid}\n\n`;
    });

    pesan += `Total grup aktif: ${grup.length}`;

    await sock.sendMessage(chatJid, {
        text: pesan
    });
}
