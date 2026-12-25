import {
    aturAkhirPekan,
    lihatAkhirPekan,
    tambahLiburSemester,
    daftarLiburSemester,
    hapusLiburSemester
} from '../services/pengaturanHariLiburService.js';

function validTanggal(tanggal) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
        return false;
    }

    const date = new Date(`${tanggal}T00:00:00Z`);

    return !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === tanggal;
}

async function cekAkses(sock, msg, role, namaPerintah) {
    const chatJid = msg.key.remoteJid;

    if (role.role !== 'Owner') {
        await sock.sendMessage(chatJid, {
            text: 'Maaf, hanya Owner yang dapat menggunakan perintah ini.'
        });
        return false;
    }

    if (chatJid.endsWith('@g.us')) {
        await sock.sendMessage(chatJid, {
            text: `Perintah ${namaPerintah} hanya bisa digunakan melalui Private Chat.`
        });
        return false;
    }

    return true;
}

export async function handleSetAkhirPekan(sock, msg, role, isi) {
    const chatJid = msg.key.remoteJid;

    if (!await cekAkses(sock, msg, role, '.setakhirpekan')) return;

    const bagian = isi.trim().split(/\s+/);

    if (bagian.length !== 2) {
        await sock.sendMessage(chatJid, {
            text:
                'Format:\n' +
                '.setakhirpekan SABTU,MINGGU\n\n' +
                'Contoh:\n' +
                '.setakhirpekan MINGGU\n' +
                '.setakhirpekan SABTU,MINGGU\n' +
                '.setakhirpekan JUMAT,SABTU'
        });
        return;
    }

    const hari = bagian[1].split(',');
    const hasil = await aturAkhirPekan(hari);

    if (!hasil.sukses) {
        await sock.sendMessage(chatJid, {
            text: hasil.pesan || 'Gagal mengatur akhir pekan.'
        });
        return;
    }

    await sock.sendMessage(chatJid, {
        text:
            '✅ *PENGATURAN AKHIR PEKAN BERHASIL!*\n\n' +
            `Hari libur global: ${hasil.hari.join(', ')}\n\n` +
            'Pengaturan berlaku untuk seluruh grup dan semua semester.'
    });
}

export async function handleLihatAkhirPekan(sock, msg, role) {
    const chatJid = msg.key.remoteJid;

    if (!await cekAkses(sock, msg, role, '.lihatakhirpekan')) return;

    const hasil = await lihatAkhirPekan();

    await sock.sendMessage(chatJid, {
        text:
            '*PENGATURAN AKHIR PEKAN*\n\n' +
            `Hari libur global: ${hasil || 'Tidak ada'}`
    });
}

export async function handleSetLiburSemester(sock, msg, role, isi) {
    const chatJid = msg.key.remoteJid;

    if (!await cekAkses(sock, msg, role, '.setlibursemester')) return;

    const bagian = isi.trim().split(/\s+/);

    if (bagian.length !== 4) {
        await sock.sendMessage(chatJid, {
            text:
                'Format:\n' +
                '.setlibursemester Nama_Libur YYYY-MM-DD YYYY-MM-DD\n\n' +
                'Contoh:\n' +
                '.setlibursemester Libur_Antarsemester 2027-01-01 2027-02-14'
        });
        return;
    }

    const nama = bagian[1].replace(/_/g, ' ');
    const mulai = bagian[2];
    const selesai = bagian[3];

    if (!nama || nama.length > 150) {
        await sock.sendMessage(chatJid, {
            text: 'Nama libur harus 1–150 karakter.'
        });
        return;
    }

    if (!validTanggal(mulai) || !validTanggal(selesai)) {
        await sock.sendMessage(chatJid, {
            text: 'Format tanggal tidak valid. Gunakan YYYY-MM-DD.'
        });
        return;
    }

    if (selesai < mulai) {
        await sock.sendMessage(chatJid, {
            text: 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.'
        });
        return;
    }

    const hasil = await tambahLiburSemester(nama, mulai, selesai);

    if (hasil.bentrok) {
        await sock.sendMessage(chatJid, {
            text: 'Tanggal libur bertabrakan dengan data libur semester lain.'
        });
        return;
    }

    if (!hasil.sukses) {
        await sock.sendMessage(chatJid, {
            text: 'Gagal menambahkan libur semester.'
        });
        return;
    }

    await sock.sendMessage(chatJid, {
        text:
            '✅ *LIBUR SEMESTER BERHASIL DITAMBAHKAN!*\n\n' +
            `ID: ${hasil.id}\n` +
            `Nama: ${nama}\n` +
            `Mulai: ${mulai}\n` +
            `Selesai: ${selesai}\n` +
            'Cakupan: Seluruh grup'
    });
}

export async function handleDaftarLiburSemester(sock, msg, role) {
    const chatJid = msg.key.remoteJid;

    if (!await cekAkses(sock, msg, role, '.daftarlibursemester')) return;

    const daftar = await daftarLiburSemester();

    if (daftar.length === 0) {
        await sock.sendMessage(chatJid, {
            text: 'Belum ada data libur semester.'
        });
        return;
    }

    let pesan = '*DAFTAR LIBUR SEMESTER*\n';

    for (const data of daftar) {
        const mulai = String(data.tanggal_mulai).slice(0, 10);
        const selesai = String(data.tanggal_selesai).slice(0, 10);

        pesan +=
            `\nID: ${data.id}\n` +
            `Nama: ${data.nama_libur}\n` +
            `Mulai: ${mulai}\n` +
            `Selesai: ${selesai}\n`;
    }

    await sock.sendMessage(chatJid, { text: pesan });
}

export async function handleHapusLiburSemester(sock, msg, role, isi) {
    const chatJid = msg.key.remoteJid;

    if (!await cekAkses(sock, msg, role, '.hapuslibursemester')) return;

    const bagian = isi.trim().split(/\s+/);

    if (bagian.length !== 2 || !/^\d+$/.test(bagian[1])) {
        await sock.sendMessage(chatJid, {
            text: 'Format:\n.hapuslibursemester ID\n\nContoh:\n.hapuslibursemester 1'
        });
        return;
    }

    const hasil = await hapusLiburSemester(Number(bagian[1]));

    await sock.sendMessage(chatJid, {
        text: hasil.sukses
            ? '✅ Data libur semester berhasil dihapus.'
            : 'Data libur semester tidak ditemukan atau gagal dihapus.'
    });
}
