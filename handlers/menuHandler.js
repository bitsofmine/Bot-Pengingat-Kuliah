export async function handleMenu(sock, msg, role) {
    const chatJid = msg.key.remoteJid;
    const jenisRole = role?.role;

    let teks = '';

    if (jenisRole === 'Owner') {
        teks =
            '*KULIAHBOT — MENU OWNER*\n\n' +

            '*1. Grup dan Semester*\n' +
            '.daftargrup\n' +
            '.listgrup\n' +
            '.setketua ID_GRUP NOMOR_WA NAMA\n' +
            '.setdosen NOMOR_WA NAMA_DOSEN\n' +
            '.buatsemester NAMA TANGGAL_MULAI TANGGAL_SELESAI\n' +
            '.setjenisgrup ID_GRUP JENIS\n' +
            '.setgrupmk ID_GRUP ID_SEMESTER NAMA_MK ID_GRUP_KELAS\n\n' +

            '*2. Jadwal Perkuliahan*\n' +
            '.setjadwal ID_GRUP_SEMESTER HARI JAM_MULAI JAM_SELESAI [RUANGAN]\n' +
            '.jadwal ID_GRUP_SEMESTER\n' +
            '.jadwalhariini\n' +
            '.jadwalbesok\n' +
            '.jadwalminggu\n' +
            '.editjadwal ID_JADWAL HARI JAM_MULAI JAM_SELESAI [RUANGAN]\n' +
            '.hapusjadwal ID_JADWAL\n' +
            '.konfirmasihapusjadwal\n' +
            '.batalhapusjadwal\n\n' +

            '*3. Dosen dan Konfirmasi*\n' +
            '.setpengampu ID_GRUP_SEMESTER ID_DOSEN\n' +
            '.setkuncidosen ID_GRUP_SEMESTER KATA_KUNCI\n' +
            '.setjamkonfirmasi ID_GRUP_SEMESTER HH:MM\n' +
            '.daftarjamkonfirmasi\n' +
            '.konfirmasimanual ID_PERTEMUAN\n\n' +

            '*4. Tugas*\n' +
            '.tambahtugas ID_GRUP_SEMESTER NAMA_TUGAS YYYY-MM-DD HH:MM\n' +
            '.daftartugas\n' +
            '.detailtugas ID\n' +
            '.edittugas ID NAMA_TUGAS YYYY-MM-DD HH:MM\n' +
            '.hapustugas ID\n\n' +

            '*5. Ujian*\n' +
            '.tambahujian ID_GRUP_SEMESTER UTS/UAS YYYY-MM-DD HH:MM [RUANGAN] [CATATAN]\n' +
            '.daftarujian\n' +
            '.detailujian ID\n' +
            '.editujian ID UTS/UAS YYYY-MM-DD HH:MM [RUANGAN] [CATATAN]\n' +
            '.hapusujian ID\n\n' +

            '*6. Hari Libur*\n' +
            '.setakhirpekan SABTU,MINGGU\n' +
            '.lihatakhirpekan\n' +
            '.setlibursemester NAMA TANGGAL_MULAI TANGGAL_SELESAI\n' +
            '.daftarlibursemester\n' +
            '.hapuslibursemester ID\n' +
            '.setlibur ID_SEMESTER SEMUA|ID_GRUP NAMA YYYY-MM-DD YYYY-MM-DD\n' +
            '.daftarlibur\n' +
            '.editlibur ID_LIBUR NAMA_LIBUR YYYY-MM-DD YYYY-MM-DD\n' +
            '.konfirmasieditlibur\n' +
            '.bataleditlibur\n' +
            '.hapuslibur ID_LIBUR\n' +
            '.konfirmasihapuslibur\n' +
            '.batalhapuslibur\n\n' +

            'Gunakan .panduan untuk melihat petunjuk penggunaan setiap fitur.';

    } else if (jenisRole === 'Ketua Kelas') {
        teks =
            '*KULIAHBOT — MENU KETUA KELAS*\n\n' +

            '*1. Jadwal Perkuliahan*\n' +
            '.jadwal ID_GRUP_SEMESTER (Private Chat)\n' +
            '.jadwal (di grup mata kuliah)\n' +
            '.jadwalhariini\n' +
            '.jadwalbesok\n' +
            '.jadwalminggu\n' +
            '.setjadwal ID_GRUP_SEMESTER HARI JAM_MULAI JAM_SELESAI [RUANGAN]\n' +
            '.editjadwal ID_JADWAL HARI JAM_MULAI JAM_SELESAI [RUANGAN]\n' +
            '.hapusjadwal ID_JADWAL\n' +
            '.konfirmasihapusjadwal\n' +
            '.batalhapusjadwal\n\n' +

            '*2. Tugas*\n' +
            '.tambahtugas ID_GRUP_SEMESTER NAMA_TUGAS YYYY-MM-DD HH:MM\n' +
            '.daftartugas\n' +
            '.detailtugas ID\n' +
            '.edittugas ID NAMA_TUGAS YYYY-MM-DD HH:MM\n' +
            '.hapustugas ID\n\n' +

            '*3. Ujian*\n' +
            '.tambahujian ID_GRUP_SEMESTER UTS/UAS YYYY-MM-DD HH:MM [RUANGAN] [CATATAN]\n' +
            '.daftarujian\n' +
            '.detailujian ID\n' +
            '.editujian ID UTS/UAS YYYY-MM-DD HH:MM [RUANGAN] [CATATAN]\n' +
            '.hapusujian ID\n\n' +

            '*4. Hari Libur*\n' +
            '.setlibur ID_SEMESTER ID_GRUP NAMA YYYY-MM-DD YYYY-MM-DD\n' +
            '.daftarlibur\n' +
            '.editlibur ID_LIBUR NAMA_LIBUR YYYY-MM-DD YYYY-MM-DD\n' +
            '.konfirmasieditlibur\n' +
            '.bataleditlibur\n' +
            '.hapuslibur ID_LIBUR\n' +
            '.konfirmasihapuslibur\n' +
            '.batalhapuslibur\n\n' +

            'Catatan: Pengelolaan jadwal, tugas, ujian, dan hari libur hanya berlaku untuk grup yang menjadi kewenanganmu.\n' +
            'Gunakan .panduan untuk melihat petunjuk penggunaan setiap fitur.';

    } else if (jenisRole === 'Dosen') {
        teks =
            '*KULIAHBOT — MENU DOSEN*\n\n' +
            'Untuk mengonfirmasi perkuliahan, kirim kata kunci konfirmasi yang telah diberikan oleh Owner ke grup WhatsApp mata kuliah yang sesuai.\n\n' +
            'Kata kunci harus dikirim melalui grup mata kuliah terkait.';

    } else {
        teks =
            '*KULIAHBOT*\n\n' +
            'Nomor WhatsApp kamu belum terdaftar sebagai Owner, Ketua Kelas, atau Dosen.\n' +
            'Silakan hubungi Owner untuk mendapatkan akses.';
    }

    await sock.sendMessage(chatJid, { text: teks }, { quoted: msg });
}
