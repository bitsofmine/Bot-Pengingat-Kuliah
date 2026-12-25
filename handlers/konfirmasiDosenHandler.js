import { konfirmasiPertemuanDosen } from '../services/konfirmasiDosenService.js';

export async function handleKonfirmasiDosen(sock, msg, hasilRole, isiPesan) {
    try {
        if (hasilRole.role !== 'Dosen') return;

        const grupJid = msg.key.remoteJid;
        const nomorWA = hasilRole.nomor_wa;

        const hasil = await konfirmasiPertemuanDosen(
            grupJid,
            nomorWA,
            isiPesan
        );

        if (!hasil.sukses) {
            if (hasil.alasan === 'kesalahan_database') {
                console.error('[KONFIRMASI DOSEN] Terjadi kesalahan database.');
            }
            return;
        }

        const tanggal = new Date(hasil.tanggal).toLocaleDateString(
            'id-ID',
            {
                timeZone: 'Asia/Jakarta',
                day: '2-digit',
                month: 'long',
                year: 'numeric'
            }
        );

        const pesanOwner =
`KONFIRMASI PERKULIAHAN

Dosen: ${hasil.namaDosen}
Mata Kuliah: ${hasil.namaMk}
Grup: ${hasil.namaGrup}
Tanggal: ${tanggal}
Status: Dikonfirmasi

Dosen telah mengonfirmasi perkuliahan melalui grup WhatsApp.`;

        for (const owner of hasil.owners) {
            const jidOwner = `${owner.nomor_wa}@s.whatsapp.net`;

            try {
                await sock.sendMessage(jidOwner, {
                    text: pesanOwner
                });
            } catch (error) {
                console.error(
                    `[KONFIRMASI DOSEN] Gagal mengirim notifikasi ke Owner ${owner.nama}:`,
                    error.message
                );
            }
        }

        console.log(
            `[KONFIRMASI DOSEN] ${hasil.namaDosen} mengonfirmasi ${hasil.namaMk}.`
        );

    } catch (error) {
        console.error('[KONFIRMASI DOSEN] Handler gagal:', error);
    }
}
