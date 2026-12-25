CREATE DATABASE IF NOT EXISTS db_kuliahbot_demo
CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE db_kuliahbot_demo;

CREATE TABLE semester (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nama_semester VARCHAR(100) NOT NULL,
    tanggal_mulai DATE NOT NULL,
    tanggal_selesai DATE NOT NULL,
    status ENUM('Persiapan','Aktif','Selesai') NOT NULL DEFAULT 'Persiapan'
);

CREATE TABLE grup (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nama_grup VARCHAR(150) NOT NULL,
    group_jid VARCHAR(100) NOT NULL UNIQUE,
    aktif BOOLEAN NOT NULL DEFAULT TRUE,
    jenis_grup ENUM('Mata Kuliah','Kelas') DEFAULT NULL
);

CREATE TABLE owners (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nama VARCHAR(150) NOT NULL,
    nomor_wa VARCHAR(20) NOT NULL UNIQUE,
    aktif BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE dosen (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nama VARCHAR(150) NOT NULL,
    nomor_wa VARCHAR(20) NOT NULL UNIQUE,
    aktif BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE ketua_kelas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    grup_id INT NOT NULL,
    nama VARCHAR(150) NOT NULL,
    nomor_wa VARCHAR(20) NOT NULL,
    aktif BOOLEAN NOT NULL DEFAULT TRUE,
    FOREIGN KEY (grup_id) REFERENCES grup(id),
    UNIQUE KEY uq_ketua_grup_nomor (grup_id, nomor_wa)
);

CREATE TABLE grup_semester (
    id INT AUTO_INCREMENT PRIMARY KEY,
    grup_id INT NOT NULL,
    semester_id INT NOT NULL,
    nama_mk VARCHAR(150) NOT NULL,
    aktif BOOLEAN NOT NULL DEFAULT TRUE,
    jam_konfirmasi TIME DEFAULT NULL,
    FOREIGN KEY (grup_id) REFERENCES grup(id),
    FOREIGN KEY (semester_id) REFERENCES semester(id),
    UNIQUE KEY uq_grup_semester (grup_id, semester_id)
);

CREATE TABLE relasi_grup_kelas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    grup_semester_id INT NOT NULL,
    grup_kelas_id INT NOT NULL,
    FOREIGN KEY (grup_semester_id) REFERENCES grup_semester(id),
    FOREIGN KEY (grup_kelas_id) REFERENCES grup(id),
    UNIQUE KEY uq_relasi_grup_kelas (grup_semester_id, grup_kelas_id)
);

CREATE TABLE pengampu_mk (
    id INT AUTO_INCREMENT PRIMARY KEY,
    grup_semester_id INT NOT NULL,
    dosen_id INT NOT NULL,
    kata_kunci_konfirmasi VARCHAR(100) DEFAULT NULL,
    FOREIGN KEY (grup_semester_id) REFERENCES grup_semester(id),
    FOREIGN KEY (dosen_id) REFERENCES dosen(id),
    UNIQUE KEY uq_pengampu_grup_semester (grup_semester_id)
);

CREATE TABLE jadwal_kuliah (
    id INT AUTO_INCREMENT PRIMARY KEY,
    grup_semester_id INT NOT NULL,
    hari ENUM('Senin','Selasa','Rabu','Kamis','Jumat') NOT NULL,
    jam_mulai TIME NOT NULL,
    jam_selesai TIME NOT NULL,
    ruangan VARCHAR(100) DEFAULT NULL,
    aktif BOOLEAN NOT NULL DEFAULT TRUE,
    FOREIGN KEY (grup_semester_id) REFERENCES grup_semester(id)
);

CREATE TABLE pertemuan (
    id INT AUTO_INCREMENT PRIMARY KEY,
    jadwal_id INT NOT NULL,
    tanggal DATE NOT NULL,
    status ENUM(
        'Menunggu Konfirmasi',
        'Dikonfirmasi',
        'Dibatalkan',
        'Dijadwalkan Ulang'
    ) NOT NULL DEFAULT 'Menunggu Konfirmasi',
    waktu_konfirmasi DATETIME DEFAULT NULL,
    FOREIGN KEY (jadwal_id) REFERENCES jadwal_kuliah(id),
    UNIQUE KEY uq_jadwal_tanggal (jadwal_id, tanggal)
);

CREATE TABLE pengingat_kuliah (
    id INT AUTO_INCREMENT PRIMARY KEY,
    pertemuan_id INT NOT NULL,
    jenis VARCHAR(20) NOT NULL,
    status ENUM('Menunggu','Terkirim','Dilewati','Gagal')
        NOT NULL DEFAULT 'Menunggu',
    waktu_kirim DATETIME NOT NULL,
    terkirim_pada DATETIME DEFAULT NULL,
    FOREIGN KEY (pertemuan_id) REFERENCES pertemuan(id),
    UNIQUE KEY uq_pengingat_kuliah (pertemuan_id, jenis)
);

CREATE TABLE tugas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    grup_semester_id INT NOT NULL,
    nama_tugas VARCHAR(200) NOT NULL,
    deskripsi TEXT DEFAULT NULL,
    deadline DATE NOT NULL,
    jam_deadline TIME DEFAULT NULL,
    FOREIGN KEY (grup_semester_id) REFERENCES grup_semester(id)
);

CREATE TABLE pengingat_tugas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tugas_id INT NOT NULL,
    jenis VARCHAR(20) NOT NULL,
    waktu_kirim DATETIME NOT NULL,
    status ENUM('Menunggu','Terkirim','Dilewati','Gagal')
        NOT NULL DEFAULT 'Menunggu',
    terkirim_pada DATETIME DEFAULT NULL,
    FOREIGN KEY (tugas_id) REFERENCES tugas(id),
    UNIQUE KEY uq_pengingat_tugas (tugas_id, jenis)
);

CREATE TABLE ujian (
    id INT AUTO_INCREMENT PRIMARY KEY,
    grup_semester_id INT NOT NULL,
    jenis_ujian VARCHAR(50) NOT NULL,
    tanggal DATE NOT NULL,
    jam TIME DEFAULT NULL,
    ruangan VARCHAR(100) DEFAULT NULL,
    catatan TEXT DEFAULT NULL,
    FOREIGN KEY (grup_semester_id) REFERENCES grup_semester(id)
);

CREATE TABLE pengingat_ujian (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ujian_id INT NOT NULL,
    jenis VARCHAR(20) NOT NULL,
    waktu_kirim DATETIME NOT NULL,
    status ENUM('Menunggu','Terkirim','Dilewati','Gagal')
        NOT NULL DEFAULT 'Menunggu',
    terkirim_pada DATETIME DEFAULT NULL,
    FOREIGN KEY (ujian_id) REFERENCES ujian(id),
    UNIQUE KEY uq_pengingat_ujian (ujian_id, jenis)
);

CREATE TABLE hari_libur (
    id INT AUTO_INCREMENT PRIMARY KEY,
    semester_id INT NOT NULL,
    grup_id INT DEFAULT NULL,
    nama_libur VARCHAR(200) NOT NULL,
    tanggal_mulai DATE NOT NULL,
    tanggal_selesai DATE NOT NULL,
    FOREIGN KEY (semester_id) REFERENCES semester(id),
    FOREIGN KEY (grup_id) REFERENCES grup(id)
);

CREATE TABLE kalender_nasional (
    tanggal DATE PRIMARY KEY,
    nama_libur VARCHAR(200) NOT NULL,
    jenis ENUM('Nasional','Cuti Bersama') NOT NULL,
    sumber TEXT DEFAULT NULL
);

CREATE TABLE libur_semester (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nama_libur VARCHAR(200) NOT NULL,
    tanggal_mulai DATE NOT NULL,
    tanggal_selesai DATE NOT NULL
);

CREATE TABLE pengaturan (
    nama_pengaturan VARCHAR(100) PRIMARY KEY,
    nilai TEXT NOT NULL
);

CREATE TABLE activity_log (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    grup_id INT DEFAULT NULL,
    nomor_wa VARCHAR(20) DEFAULT NULL,
    nama_pengguna VARCHAR(150) DEFAULT NULL,
    role VARCHAR(50) NOT NULL,
    aktivitas VARCHAR(150) NOT NULL,
    detail TEXT DEFAULT NULL,
    data_sebelum JSON DEFAULT NULL,
    data_sesudah JSON DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (grup_id) REFERENCES grup(id) ON DELETE SET NULL,
    INDEX idx_activity_created (created_at)
);
