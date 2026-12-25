const panduanPending = new Map();
const MASA_BERLAKU = 5 * 60 * 1000;

function buatKunci(chatJid, nomor) {
    return `${chatJid}:${String(nomor || '').replace(/\D/g, '')}`;
}

const panduan = {
    grup:
        '*PANDUAN GRUP DAN MATA KULIAH*\n\n' +
        '*1. Daftarkan grup WhatsApp*\n' +
        'Masukkan bot ke grup, lalu kirim .daftargrup dari dalam grup tersebut.\n' +
        'Catat ID Grup yang diberikan bot.\n\n' +
        '*2. Lihat daftar grup*\n' +
        '.listgrup (Private Chat)\n\n' +
        '*3. Atur Ketua Kelas*\n' +
        '.setketua ID_GRUP NOMOR_WA NAMA\n' +
        'Contoh: .setketua ID_GRUP 628xxxxxxxxxx NAMA_KETUA\n\n' +
        '*4. Daftarkan Dosen*\n' +
        '.setdosen NOMOR_WA NAMA_DOSEN\n' +
        'Contoh: .setdosen 628xxxxxxxxxx NAMA_DOSEN\n\n' +
        '*5. Buat semester*\n' +
        '.buatsemester NAMA_SEMESTER YYYY-MM-DD YYYY-MM-DD\n' +
        'Contoh: .buatsemester Ganjil_2026/2027 2026-09-01 2027-01-31\n\n' +
        '*6. Tentukan jenis grup*\n' +
        '.setjenisgrup ID_GRUP Kelas\n' +
        'atau .setjenisgrup ID_GRUP MataKuliah\n\n' +
        '*7. Hubungkan grup mata kuliah*\n' +
        '.setgrupmk ID_GRUP_MK ID_SEMESTER NAMA_MK ID_GRUP_KELAS\n' +
        'Contoh: .setgrupmk 4 1 Pemrograman_Web 1\n' +
        'ID_GRUP_MK adalah ID grup bertipe Mata Kuliah, sedangkan ID_GRUP_KELAS adalah ID grup bertipe Kelas.\n\n' +
        'Perintah pengaturan di atas dijalankan melalui Private Chat, kecuali .daftargrup yang dijalankan dari dalam grup WhatsApp.',

    jadwal:
        '*PANDUAN JADWAL PERKULIAHAN*\n\n' +
        '*1. Tambah jadwal*\n' +
        '.setjadwal ID_GRUP_SEMESTER HARI JAM_MULAI JAM_SELESAI [RUANGAN]\n' +
        'Contoh: .setjadwal 1 Senin 08:00 10:30 Lab_Komputer\n' +
        'Hari yang didukung Senin sampai Jumat. Format jam HH:MM.\n\n' +
        '*2. Lihat jadwal*\n' +
        'Private Chat: .jadwal ID_GRUP_SEMESTER\n' +
        'Grup mata kuliah: .jadwal\n\n' +
        '*3. Lihat jadwal periode tertentu*\n' +
        '.jadwalhariini\n.jadwalbesok\n.jadwalminggu\n\n' +
        '*4. Edit jadwal*\n' +
        '.editjadwal ID_JADWAL HARI JAM_MULAI JAM_SELESAI [RUANGAN]\n' +
        'Contoh: .editjadwal 1 Senin 09:00 11:30 Lab_Komputer\n\n' +
        '*5. Hapus jadwal*\n' +
        '.hapusjadwal ID_JADWAL\n' +
        'Setelah bot menampilkan detail, kirim .konfirmasihapusjadwal untuk melanjutkan atau .batalhapusjadwal untuk membatalkan. Konfirmasi berlaku 5 menit.\n\n' +
        'Pengelolaan jadwal tersedia untuk Owner dan Ketua Kelas sesuai hak akses.',

    tugas:
        '*PANDUAN PENGELOLAAN TUGAS*\n\n' +
        '*1. Tambah tugas*\n' +
        '.tambahtugas ID_GRUP_SEMESTER NAMA_TUGAS YYYY-MM-DD HH:MM\n' +
        'Contoh: .tambahtugas 1 Makalah Statistika 2027-01-10 23:59\n\n' +
        '*2. Lihat daftar tugas*\n' +
        '.daftartugas\n\n' +
        '*3. Lihat detail dan pengingat tugas*\n' +
        '.detailtugas ID_TUGAS\n\n' +
        '*4. Edit tugas*\n' +
        '.edittugas ID_TUGAS NAMA_TUGAS YYYY-MM-DD HH:MM\n' +
        'Contoh: .edittugas 1 Makalah Statistika Revisi 2027-01-12 23:59\n\n' +
        '*5. Hapus tugas*\n' +
        '.hapustugas ID_TUGAS\n\n' +
        'Pengingat otomatis H-7, H-3, dan H-1 pukul 19:00 WIB. Jika sisa waktu tidak memungkinkan untuk H-7 atau H-3, bot hanya membuat pengingat yang masih memungkinkan. Pengingat dikirim ke grup kelas yang terhubung dengan mata kuliah.',

    ujian:
        '*PANDUAN UTS DAN UAS*\n\n' +
        '*1. Tambah ujian*\n' +
        '.tambahujian ID_GRUP_SEMESTER UTS/UAS YYYY-MM-DD HH:MM [Ruangan] [Catatan]\n' +
        'Contoh: .tambahujian 1 UTS 2027-01-15 09:00 Ruang_A201 Bawa_KTM\n\n' +
        '*2. Lihat daftar ujian*\n' +
        '.daftarujian\n\n' +
        '*3. Lihat detail ujian*\n' +
        '.detailujian ID_UJIAN\n\n' +
        '*4. Edit ujian*\n' +
        '.editujian ID_UJIAN UTS/UAS YYYY-MM-DD HH:MM [Ruangan] [Catatan]\n' +
        'Contoh: .editujian 1 UAS 2027-06-15 09:00 Ruang_A201 Bawa_KTM\n\n' +
        '*5. Hapus ujian*\n' +
        '.hapusujian ID_UJIAN\n\n' +
        'Pengingat otomatis H-3 dan H-1 pukul 19:00 WIB jika waktunya masih tersedia. Pengingat dikirim ke grup kelas yang terhubung dengan mata kuliah.',

    liburOwner:
        '*PANDUAN HARI LIBUR — OWNER*\n\n' +
        '*1. Atur akhir pekan*\n' +
        '.setakhirpekan SABTU,MINGGU\n' +
        '.lihatakhirpekan\n\n' +
        '*2. Atur libur semester*\n' +
        '.setlibursemester NAMA TANGGAL_MULAI TANGGAL_SELESAI\n' +
        'Contoh: .setlibursemester Libur_Akhir_Tahun 2026-12-24 2027-01-02\n' +
        '.daftarlibursemester\n' +
        '.hapuslibursemester ID\n\n' +
        '*3. Tambah hari libur akademik*\n' +
        '.setlibur ID_SEMESTER SEMUA NAMA_LIBUR YYYY-MM-DD YYYY-MM-DD\n' +
        'atau .setlibur ID_SEMESTER ID_GRUP_KELAS NAMA_LIBUR YYYY-MM-DD YYYY-MM-DD\n' +
        'Contoh: .setlibur 1 SEMUA Libur_Nasional 2026-12-25 2026-12-25\n\n' +
        '*4. Lihat dan edit hari libur*\n' +
        '.daftarlibur\n' +
        '.editlibur ID_LIBUR NAMA_LIBUR YYYY-MM-DD YYYY-MM-DD\n' +
        'Setelah detail muncul, kirim .konfirmasieditlibur atau .bataleditlibur.\n\n' +
        '*5. Hapus hari libur*\n' +
        '.hapuslibur ID_LIBUR\n' +
        'Setelah detail muncul, kirim .konfirmasihapuslibur atau .batalhapuslibur.\n\n' +
        'Konfirmasi edit dan hapus berlaku 5 menit.',

    liburKetua:
        '*PANDUAN HARI LIBUR — KETUA KELAS*\n\n' +
        '*1. Lihat hari libur*\n' +
        '.daftarlibur\n\n' +
        '*2. Tambah hari libur untuk grup kelas sendiri*\n' +
        '.setlibur ID_SEMESTER ID_GRUP_KELAS NAMA_LIBUR YYYY-MM-DD YYYY-MM-DD\n' +
        'Contoh: .setlibur 1 2 Libur_Kegiatan_Kelas 2026-12-25 2026-12-25\n' +
        'Ketua Kelas hanya dapat mengelola grup kelas miliknya sendiri. Target SEMUA tidak tersedia untuk Ketua Kelas.\n\n' +
        '*3. Edit hari libur*\n' +
        '.editlibur ID_LIBUR NAMA_LIBUR YYYY-MM-DD YYYY-MM-DD\n' +
        'Konfirmasi dengan .konfirmasieditlibur atau batalkan dengan .bataleditlibur.\n\n' +
        '*4. Hapus hari libur*\n' +
        '.hapuslibur ID_LIBUR\n' +
        'Konfirmasi dengan .konfirmasihapuslibur atau batalkan dengan .batalhapuslibur.\n\n' +
        'Konfirmasi edit dan hapus berlaku 5 menit.'
};

function ambilKategori(role) {
    if (role === 'Owner') {
        return [
            ['Grup dan Mata Kuliah', panduan.grup],
            ['Jadwal Perkuliahan', panduan.jadwal],
            ['Pengelolaan Tugas', panduan.tugas],
            ['UTS dan UAS', panduan.ujian],
            ['Hari Libur', panduan.liburOwner]
        ];
    }

    return [
        ['Jadwal Perkuliahan', panduan.jadwal],
        ['Pengelolaan Tugas', panduan.tugas],
        ['UTS dan UAS', panduan.ujian],
        ['Hari Libur', panduan.liburKetua]
    ];
}

export async function handlePanduan(sock, msg, role, nomor) {
    const chatJid = msg.key.remoteJid;

    if (!['Owner', 'Ketua Kelas'].includes(role?.role)) {
        await sock.sendMessage(chatJid, {
            text: 'Panduan administrasi hanya tersedia untuk Owner dan Ketua Kelas.'
        }, { quoted: msg });
        return;
    }

    const kategori = ambilKategori(role.role);
    let teks = '*KULIAHBOT — PANDUAN PENGGUNAAN*\n\n';
    teks += 'Balas pesan ini dengan angka kategori yang ingin dipelajari:\n\n';

    kategori.forEach((item, index) => {
        teks += `${index + 1}. ${item[0]}\n`;
    });

    teks += '\nPanduan berlaku selama 5 menit.';
    const terkirim = await sock.sendMessage(chatJid, { text: teks }, { quoted: msg });

    panduanPending.set(buatKunci(chatJid, nomor), {
        messageId: terkirim?.key?.id,
        kategori,
        expiresAt: Date.now() + MASA_BERLAKU
    });
}

export async function handleBalasanPanduan(sock, msg, role, isi, nomor) {
    if (!['Owner', 'Ketua Kelas'].includes(role?.role)) return false;

    const chatJid = msg.key.remoteJid;
    const kunci = buatKunci(chatJid, nomor);
    const pending = panduanPending.get(kunci);

    if (!pending) return false;

    const stanzaId = msg.message?.extendedTextMessage?.contextInfo?.stanzaId;
    if (!stanzaId || stanzaId !== pending.messageId) return false;

    if (Date.now() > pending.expiresAt) {
        panduanPending.delete(kunci);
        await sock.sendMessage(chatJid, {
            text: 'Waktu memilih panduan sudah habis. Kirim .panduan untuk membuka kembali.'
        }, { quoted: msg });
        return true;
    }

    const pilihan = String(isi).trim();
    const nomorPilihan = Number(pilihan);

    if (!/^\d+$/.test(pilihan) ||
        nomorPilihan < 1 ||
        nomorPilihan > pending.kategori.length) {
        await sock.sendMessage(chatJid, {
            text: `Pilihan tidak tersedia. Balas dengan angka 1 sampai ${pending.kategori.length}.`
        }, { quoted: msg });
        return true;
    }

    panduanPending.delete(kunci);
    await sock.sendMessage(chatJid, {
        text: pending.kategori[nomorPilihan - 1][1]
    }, { quoted: msg });

    return true;
}
