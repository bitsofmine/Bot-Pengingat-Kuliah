import { konfirmasiManual } from '../services/konfirmasiManualService.js';

export async function handleKonfirmasiManual(sock, msg, hasilRole, perintah) {
    if (hasilRole.role !== 'Owner') {
        await sock.sendMessage(msg.key.remoteJid, {
            text: 'Perintah ini hanya dapat digunakan oleh Owner.'
        });
        return;
    }

    if (msg.key.remoteJid.endsWith('@g.us')) {
        await sock.sendMessage(msg.key.remoteJid, {
            text: 'Perintah ini hanya dapat digunakan melalui chat pribadi bot.'
        });
        return;
    }

    const bagian = perintah.trim().split(/\s+/);

    if (bagian.length !== 2 || !/^\d+$/.test(bagian[1])) {
        await sock.sendMessage(msg.key.remoteJid, {
            text: 'Format perintah salah.\n\nContoh:\n.konfirmasimanual 1'
        });
        return;
    }

    const hasil = await konfirmasiManual(Number(bagian[1]), hasilRole);

    if (!hasil.sukses) {
        let pesan = 'Terjadi kesalahan saat memproses konfirmasi manual.';

        if (hasil.alasan === 'tidak_ditemukan') {
            pesan = 'ID pertemuan tidak ditemukan.';
        } else if (hasil.alasan === 'status_tidak_valid') {
            pesan = `Pertemuan ini tidak dapat dikonfirmasi karena statusnya sudah ${hasil.status}.`;
        }

        await sock.sendMessage(msg.key.remoteJid, { text: pesan });
        return;
    }

    const pesanGrup =
`KONFIRMASI PERKULIAHAN

Mata Kuliah: ${hasil.nama_mk}
Grup: ${hasil.nama_grup}
Tanggal: ${hasil.tanggal_format}
Status: Dikonfirmasi

Perkuliahan telah dikonfirmasi secara manual oleh Owner.`;

    try {
        await sock.sendMessage(hasil.group_jid, {
            text: pesanGrup
        });

        await sock.sendMessage(msg.key.remoteJid, {
            text: `Berhasil! Pertemuan ${hasil.nama_mk} tanggal ${hasil.tanggal_format} telah dikonfirmasi dan pemberitahuan dikirim ke grup ${hasil.nama_grup}.`
        });

        console.log(
            `[KONFIRMASI MANUAL] Owner mengonfirmasi ${hasil.nama_mk} - ${hasil.nama_grup}.`
        );

    } catch (error) {
        console.error('[KONFIRMASI MANUAL] Gagal mengirim pesan:', error);

        await sock.sendMessage(msg.key.remoteJid, {
            text: `Status pertemuan sudah Dikonfirmasi, tetapi pesan ke grup ${hasil.nama_grup} gagal dikirim.`
        });
    }
}
