# KULIAHBOT — Bot Pengingat Perkuliahan

KULIAHBOT merupakan aplikasi bot WhatsApp berbasis Node.js yang dirancang untuk membantu pengelolaan informasi akademik, jadwal perkuliahan, pengingat tugas, ujian, serta konfirmasi jadwal oleh dosen.

Proyek ini menggunakan WhatsApp sebagai media penyampaian informasi agar mahasiswa dapat memperoleh pengingat dan informasi akademik secara lebih praktis.

## Tujuan dan Penggunaan

**KULIAHBOT merupakan proyek yang dikembangkan untuk tujuan pembelajaran, edukasi, dan pengembangan keterampilan di bidang pemrograman, khususnya integrasi aplikasi dengan WhatsApp serta pengelolaan basis data.**

Proyek ini dirancang untuk membantu dan mempermudah mahasiswa dalam memperoleh informasi akademik, mengelola jadwal perkuliahan, menerima pengingat tugas dan ujian, serta mendukung komunikasi terkait konfirmasi jadwal perkuliahan.

**KULIAHBOT tidak ditujukan untuk aktivitas yang merugikan, mengganggu, menipu, melakukan spam, ataupun tindakan lain yang melanggar hukum dan ketentuan layanan platform.**

Pengguna diharapkan memanfaatkan proyek ini secara bertanggung jawab, sesuai tujuan pendidikan dan kebutuhan akademik.

## Fitur Utama

### 1. Pengelolaan Grup dan Mata Kuliah
- Pendaftaran dan pengelolaan grup WhatsApp.
- Pengaturan grup berdasarkan mata kuliah dan kelas.
- Pengelolaan semester akademik.
- Pengaturan ketua kelas dan dosen pengampu.
- Pengaturan jam konfirmasi dosen.

### 2. Pengelolaan Jadwal Perkuliahan
- Menambahkan dan mengelola jadwal mata kuliah.
- Melihat jadwal berdasarkan mata kuliah.
- Melihat jadwal hari ini dan besok.
- Melihat jadwal perkuliahan mingguan.
- Konfirmasi jadwal perkuliahan oleh dosen.

### 3. Pengingat Otomatis
- Pengingat jadwal kuliah H-1.
- Pengingat jadwal kuliah H-0.
- Pengingat tugas H-7, H-3, dan H-1.
- Pengingat UTS dan UAS H-3 dan H-1.

### 4. Pengelolaan Tugas dan Ujian
- Menambahkan dan melihat daftar tugas.
- Melihat detail tugas dan tenggat pengumpulan.
- Mengelola informasi UTS dan UAS.
- Melihat detail jadwal ujian.

### 5. Pengelolaan Hari Libur
- Pengelolaan kalender libur nasional.
- Pengaturan hari libur akademik.
- Pengaturan libur semester.
- Pengaturan akhir pekan.

## Teknologi yang Digunakan

| Teknologi | Kegunaan |
|---|---|
| Node.js | Runtime aplikasi |
| JavaScript | Bahasa pemrograman |
| Baileys | Integrasi WhatsApp |
| MySQL / MariaDB | Pengelolaan basis data |
| PM2 | Manajemen proses aplikasi |
| dotenv | Pengelolaan konfigurasi lingkungan |
| Moment.js | Pengelolaan tanggal dan waktu |

## Struktur Proyek

```text
kuliahbot/
├── config/
├── database/
│   ├── schema.sql
│   └── seed.sql
├── handlers/
├── services/
├── docs/
│   └── screenshots/
├── .env.example
├── .gitignore
├── index.js
├── package.json
└── package-lock.json
```

## Dokumentasi Tampilan

Screenshot berikut merupakan dokumentasi antarmuka dan hasil penggunaan perintah KULIAHBOT.

### Menu dan Panduan

![Menu Utama](docs/screenshots/menu1.png)

![Menu Lanjutan](docs/screenshots/menu2.png)

![Menu Panduan](docs/screenshots/menuPanduan.png)

### Pengelolaan Grup

![Daftar Grup](docs/screenshots/cmdDaftargrup.png)

![List Grup](docs/screenshots/cmdListGrup.png)

### Jadwal Perkuliahan

![Jadwal Mata Kuliah](docs/screenshots/jadwal1.png)

![Detail Jadwal](docs/screenshots/jadwal2.png)

![Jadwal Hari Ini](docs/screenshots/jadwalhariini.png)

![Jadwal Besok](docs/screenshots/jadwalbesok.png)

![Jadwal Mingguan](docs/screenshots/jadwalminggu.png)

### Tugas dan Ujian

![Daftar Tugas](docs/screenshots/daftartugas.png)

![Detail Tugas](docs/screenshots/detailtugas2.png)

![Detail Tugas Lanjutan](docs/screenshots/detailtugas3.png)

![Daftar Ujian](docs/screenshots/daftarujian.png)

![Detail Ujian](docs/screenshots/detailujian2.png)

![Detail Ujian Lanjutan](docs/screenshots/detailujian3.png)

### Hari Libur dan Konfirmasi

![Daftar Jam Konfirmasi](docs/screenshots/daftarjamkonfirmasi.png)

![Daftar Libur](docs/screenshots/daftarlibur.png)

![Daftar Libur Semester](docs/screenshots/daftarlibursemester.png)

![Pengaturan Akhir Pekan](docs/screenshots/lihatakhirpekan.png)

### Panduan Penggunaan

![Panduan Grup dan Mata Kuliah](docs/screenshots/Panduan1%28grup%26MK%29.png)

![Panduan Jadwal Kuliah](docs/screenshots/Panduan2%28jadwalKuliah%29.png)

![Panduan Pengelolaan Tugas](docs/screenshots/Panduan3%28kelolaTugas%29.png)

![Panduan UTS dan UAS](docs/screenshots/Panduan4%28UTS%26UAS%29.png)

![Panduan Hari Libur](docs/screenshots/Panduan5%28HriLibur%29.png)

## Persyaratan Sistem

Sebelum menjalankan aplikasi, pastikan perangkat sudah memiliki:

- Node.js dan npm.
- MySQL atau MariaDB.
- Git.
- Koneksi internet.
- Akun WhatsApp untuk proses koneksi bot.

## Instalasi

### 1. Clone Repository

```bash
git clone https://github.com/bitsofmine/Bot-Pengingat-Kuliah.git

cd Bot-Pengingat-Kuliah
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Konfigurasi Environment

Salin `.env.example` menjadi `.env`, kemudian sesuaikan konfigurasi database dan identitas pengirim.

```bash
cp .env.example .env
```

### 4. Siapkan Database

Buat database sesuai konfigurasi `.env`, kemudian impor struktur database:

```bash
mariadb -u root -p db_kuliahbot_demo < database/schema.sql
```

Untuk memasukkan data awal demonstrasi:

```bash
mariadb -u root -p db_kuliahbot_demo < database/seed.sql
```

### 5. Jalankan Aplikasi

```bash
npm start
```

Ikuti instruksi terminal untuk menghubungkan WhatsApp.

## Catatan Keamanan

- Jangan membagikan file `.env`.
- Jangan mengunggah kredensial atau sesi autentikasi WhatsApp.
- Gunakan data demonstrasi untuk keperluan pengujian.
- Lindungi nomor telepon dan informasi pribadi pengguna.
- Gunakan aplikasi secara bertanggung jawab dan sesuai ketentuan layanan WhatsApp.

## Lisensi dan Pengembangan

KULIAHBOT merupakan proyek pembelajaran dan pengembangan. Pengembangan lebih lanjut dapat dilakukan sesuai kebutuhan akademik, dengan tetap memperhatikan keamanan, privasi, dan ketentuan layanan platform yang digunakan.
