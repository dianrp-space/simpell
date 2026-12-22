# Changelog

Catatan perubahan yang dikerjakan pada kode SIMPELL ini. Belum ada tag versi baru. Dasarnya tetap rilis `1.0.0` yang sudah ada.

## 2026-12-22

### Zona waktu

- Aplikasi sekarang memakai zona waktu WIB (`Asia/Jakarta`, GMT+7) secara default meskipun zona waktu OS server memakai GMT+8. Default ini bisa diubah lewat variabel `TZ` di `.env`, sedangkan koneksi database tetap memakai `+07:00`.

### Data Spliter

- Setiap node root (OLT/root lain) sekarang punya canvas topologi sendiri dan dapat dipilih lewat tab root di atas kanvas. Tiap canvas menyimpan posisi pan/zoom-nya masing-masing.
- Kanvas bisa digeser bebas dengan drag dari area kosong, dan kontrol zoom (zoom in, zoom out, fit) dipindahkan ke pojok kanan atas kanvas.
- Kartu node bisa digeser satu per satu untuk mengatur ulang posisi topologi; garis koneksi dan label port ikut menyesuaikan. Posisi manual tersimpan di browser per arah diagram dan bisa dikembalikan lewat tombol Reset Posisi.
- Tersedia pilihan arah tampilan diagram Vertikal (atas ke bawah, default) atau Horizontal (kiri ke kanan). Pilihan arah tersimpan di browser dan diterapkan ke semua tab root.
- Pencarian/filter menampilkan jumlah node cocok per tab root dan otomatis membuka root yang memiliki hasil bila root aktif tidak cocok. Tombol Buka Semua/Ringkas berlaku untuk root aktif.

### Data Core Project

- Setelah menyimpan/edit data (termasuk edit sel di bagian bawah tabel Sector maupun kembali dari halaman edit core/sector), posisi scroll halaman dan tabel tetap dipertahankan sehingga tidak melompat ke atas lagi.
- Jumlah Tube di Data Core Project sekarang bisa diatur per tube dengan tujuan/label serta tray/keterangan sendiri (mis. Tube 1–4 → SAMBAU, Tube 5–8 → HH NDP) saat membuat maupun mengedit Sector.
- Label tujuan dan keterangan per tube tampil di halaman detail Sector (desktop dan mobile) serta ikut diekspor ke Excel. Perubahan nama/jumlah/hapus Sector otomatis menjaga atau membersihkan metadata tube terkait.
- Nama kolom tambahan sekarang bisa diedit lewat tombol **Edit** atau dengan mengklik nama kolom di header tanpa harus menghapusnya. Di tampilan mobile tersedia daftar **Kelola Kolom Tambahan**. Isi data di kolom tersebut tetap tersimpan, dengan validasi nama kosong, duplikat, dan batas panjang yang sama seperti saat menambah kolom.

### Core Lamda

- Ubah nama Segment Names (judul kolom tabel Core Lamda) sekarang memakai validasi yang sama: nama kosong atau duplikat ditolak, spasi berlebih dirapikan, dan nama dibatasi 255 karakter.

## 2026-12-21

### Data Spliter

- Modul Data Spliter diganti total menjadi diagram pohon (org chart) dari OLT di atas, turun ke ODC/Splitter, ODP induk, ODP anak, sampai pelanggan. Tabel lama dan data spliter per port dihapus.
- Setiap node bisa punya induk bebas tanpa batas kedalaman, dengan tipe OLT, ODC, ODP, Splitter, Pelanggan, atau Lainnya. Nomor port pada induk dan kapasitas port splitter divalidasi agar tidak bentrok atau melebihi kapasitas.
- Node bisa dihubungkan ke Data ODP dan Data Customer yang sudah ada, atau memakai nama teks bebas. Jika nama dikosongkan, nama otomatis mengikuti data yang dipilih.
- Diagram mendukung pencarian, filter tipe, buka/ringkas cabang, zoom, geser kanvas, layar penuh, serta panel detail node berisi posisi topologi, relasi data, detail teknis, tombol edit, tambah anak, dan hapus beserta cabangnya.
- Warna garis koneksi dan label port mengikuti urutan warna optik standar (biru, oranye, hijau, dan seterusnya).
- Kolom Data ODP dan Data Customer di form node bisa diketik untuk mencari pilihan. Data ODP juga bisa diketik manual sebagai teks bebas lewat Nama Node, sedangkan Data Customer bisa dicari berdasarkan nama atau nomor jaringan.

### Data Core Project

- Baris baru yang diketik di Nama Sector sekarang ikut tersimpan dan tampil sebagai baris baru di tabel daftar Sector serta judul detail Sector. Spasi berlebih di tiap baris tetap dirapikan tanpa menghilangkan pemisah baris.

### Aset Kantor

- Menambahkan modul Aset Kantor di grup menu Manajemen dengan satu jenis pencatatan aset untuk semua barang kantor tanpa wajib nomor seri/register pusat. Kode aset dibuat otomatis dengan format `AK-0001`.
- Data aset memuat nama, kategori, jumlah, satuan, lokasi, kondisi, status, jadwal pengecekan, pemakai/peminjam terakhir, catatan, dan foto barang opsional.
- Halaman detail aset mencatat transaksi Peminjaman, Pemakaian, dan Pengembalian beserta riwayat pemakai/peminjam terakhir, serta pengecekan berkala (jumlah fisik, selisih, kondisi, petugas, catatan).
- Transaksi dan pengecekan yang sudah dicatat sekarang bisa diedit atau dihapus. Setiap perubahan menghitung ulang stok tersedia, status, pemakai terakhir, selisih pengecekan, serta pengecekan terakhir/kondisi aset.
- Halaman daftar Aset Kantor menampilkan ringkasan jumlah/status aset, penanda jatuh tempo pengecekan, filter per kolom, pengurutan lewat judul kolom, dan Download Excel yang mengikuti filter aktif.

### QC PSB & Project

- Pilihan Status di form tambah/edit sekarang berupa dropdown berisi Pending, Progress, Done, dan Cancelled, tidak perlu diketik manual.
- Tabel QC PSB & Project sekarang punya filter di setiap kolom, pengurutan lewat judul kolom, dan hasil filter/pengurutan ikut dipakai saat Download Excel.

### Pendingan GGN & PM

- Saat mengedit data, nomor jaringan customer yang sudah terpilih sekarang tetap tampil di form edit.
- Pola yang sama juga diperbaiki di form edit CPE, Akses M2M, VSAT Starlink, VSAT TDMA/SCPC, dan Akses 3rd Party agar nomor jaringan customer terpilih tetap tampil.

### Keterangan dan Rincian Multi-baris

- Kolom Keterangan di 3rd Party sekarang menampilkan baris baru sesuai isi field.
- Tampilan Keterangan dan Rincian di tabel serta halaman detail modul lain ikut diseragamkan memakai `formatText`, sehingga newline tampil sebagai baris baru dan teks tetap di-escape dengan aman. Ini mencakup Akses FO, OTB PHD, Pelanggan, dan Data Core.

## 2026-12-17

### VSAT TDMA / SCPC

- Modul VSAT TDMA/SCPC sekarang punya kolom SINYAL dan SN, lengkap dengan input di form tambah/edit, tampilan di halaman detail, kolom di tabel daftar, dan kolom di export Excel.
- Route halaman detail VSAT TDMA/SCPC diperbaiki agar terpasang normal di luar blok error.

### Aset FO

- Menu Aset FO ditampilkan kembali di grup Data FO Kepri, di posisi paling atas, dan dimasukkan ke katalog menu agar bisa diatur untuk akses Mitra.

### Data HH

- Halaman Data HH sekarang menampilkan peta lokasi Handhole seperti di Data ODP, lengkap dengan marker bernomor, popup nama dan Datek Core, tautan Google Maps, tombol sembunyikan/tampilkan, dan mode fullscreen. Titik hanya muncul untuk data yang punya latitude dan longitude; jika data ada tetapi belum ada koordinat, tampil pemberitahuan.

## 2026-12-16

### Akses Network

- Node dengan nama yang sama sekarang bisa dibuat terpisah di menu Akses FO, P2P/FO Core, Direct LAN, dan FO Xconnect. Duplikat hanya ditolak di menu yang sama, dan pemindahan node ke menu lain tetap memeriksa bentrok di menu tujuan.

### Patroli

- Menu Patroli tampil lagi di grup Manage Service FO Kepri, di posisi paling bawah.
- Tabel Patroli sekarang punya filter di setiap kolom, pengurutan lewat judul kolom, dan hasil filter ikut dipakai saat Download Excel.

## 2026-12-10

### Data MS FO

- Nomor jaringan yang sudah ada di Data Customer tetap diterima saat menambah Data MS FO, termasuk bila datanya mengandung spasi atau karakter tak terlihat di awal/akhir. Validasi tetap menolak nomor yang benar-benar belum terdaftar.

### Data ODC

- Isian nomor Tray di ODC Builder sekarang menerima teks, bukan hanya angka. Kolom Tray ikut disimpan sebagai teks, dan pengurutan, filter, serta penggantian nama Tray menyesuaikan.

## 2026-12-08

### Data ODC

- Label Sector, Tray, dan Tube di detail ODC ikut menempel di bawah judul tabel saat halaman digulir, jadi konteks posisi core tidak hilang.
- Tube diurutkan numerik sehingga Tube 1 tampil paling atas, lalu Tube 2, dan seterusnya.
- Tautan edit Tube memakai nomor tube yang benar, bukan teks `tubeNum`.
- Struktur ODC Builder tertutup saat halaman dibuka, dan bisa dibuka lewat tombol Tampilkan Builder.
- Tombol Edit di kepala halaman detail ODC tinggal satu.
- Kolom Sector, Tray, Tube, dan Core di tabel core dibuat lebih ringkas; kolom isi lainnya tetap lebar.
- Setiap kolom di tabel core punya kotak filter sendiri. Filter berjalan langsung tanpa memuat ulang halaman dan tetap menjaga baris Sector/Tray/Tube yang digabung.
- Warna core mengisi penuh sel kolom Core, menggantikan lingkaran kecil, supaya warna tiap baris core lebih mudah dibaca.

### Pending GGN & PM

- Setiap kolom di tabel Pendingan GGN & PM punya kotak filter sendiri. Status memakai pilihan, dan klik judul kolom mengurutkan data.
- Pencarian atas, Reset, dan unduhan Excel mengikuti filter yang sedang aktif.

### Pendingan MS FO Kepri

- Kolom Rincian di tabel ikut menampilkan baris baru, sama seperti kolom Keterangan, jadi rincian yang ditulis multi-baris tidak lagi digabung menjadi satu baris.

### Akses FO

- Kolom Keterangan di tabel port menampilkan baris baru sesuai isian, dan unduhan Excel-nya ikut membungkus teks multi-baris.

## 2026-11-30

### Peta

- Tombol Fullscreen ditambahkan di peta Data ODP, Data Core Remote, dan Data Core Trunk.
- Peta dapat diperbesar memenuhi layar dan ditutup lewat tombol Keluar atau tombol Esc.

### Tabel

- Pagination dihilangkan di semua tabel. Seluruh data langsung tampil saat halaman dibuka.
- Jumlah total tetap tertulis di bawah tabel.

### Record GGN & PM

- Setiap kolom punya kotak filter seperti Data Customer. Status memakai pilihan, dan klik judul kolom mengurutkan data.
- Pencarian atas, Reset, dan unduhan Excel mengikuti filter yang sedang aktif.
- Saat data diedit, nomor jaringan yang sudah dipilih menampilkan status customernya.

### Akses Network

- Bandwidth yang diisi di Akses FO, P2P, Direct LAN, FO Xconnect, dan 3rd Party ikut tersimpan ke Data Customer yang terhubung.
- Isian bandwidth yang dikosongkan tidak menghapus nilai yang sudah ada di Data Customer.
- Saat server mulai, customer yang bandwidthnya masih kosong diisi dari data akses terbaru.

### Pendingan MS FO Kepri

- Baris baru di kolom Keterangan tampil sebagai baris baru, tidak disambung menjadi satu baris.

## 2026-11-19

### Data Customer

- Kolom Customer di setiap tabel memakai lebar tetap. Ukuran tulisan tidak mengecil.
- Nama yang muat tetap satu baris. Nama yang kepanjangan turun ke baris di bawahnya.

### Tabel

- Teks di setiap kolom tabel tetap utuh. Yang tidak muat turun ke baris bawah, tidak terpotong.
- Simbol di kolom Aksi tetap kelihatan satu baris, mengikuti jumlah ikon detail, edit, dan hapus.

## 2026-11-17

### Role Mitra

- Akun Mitra yang menunya sudah dicentang bisa masuk ke Record GGN & PM, Data MS FO Kepri, Pendingan MS FO Kepri, dan Data PM MS FO Kepri.
- Klik SIMPELL di portal membuka menu pertama yang dicentang, tidak kembali ke portal.

### Pendingan MS FO Kepri

- Kolom PJ berada di sebelah kiri Keterangan. Urutan akhirnya Status, PJ, lalu Keterangan di kanan.
- Unduhan Excel memakai urutan kolom yang sama.

## 2026-11-16

### Data ODC

- Simpan di Struktur ODC Builder tetap di posisi gulir yang sama. Halaman dan tabel core tidak kembali ke atas.

### Role Mitra

- Akun role Mitra wajib punya nama mitra. Pilihan yang sudah ada adalah JOINTER dan TA, sama dengan PJ MS FO. Nama lain tetap bisa diketik.
- Menu tetap dipilih dengan centang. Untuk mitra, biasanya Record GGN & PM, Data MS FO Kepri, Pendingan MS FO Kepri, dan Data PM MS FO Kepri.
- Di menu itu, mitra hanya melihat baris yang PJ-nya sama dengan nama mitranya. Menu yang tidak dicentang tidak muncul.

## 2026-11-14

### Koordinat

- Isian koordinat menerima format desimal dan DMS. DMS diubah ke desimal saat disimpan.
- Contoh `1° 07' 15.6" N` menjadi `1.121`, dan `104° 03' 02.7" E` menjadi `104.05075`. Arah selatan atau barat, serta tanda minus, membuat nilai negatif.
- Isian kosong tetap disimpan sebagai kosong.
- Koordinat di Data Customer, Data MS FO Kepri, dan Radio Link memakai tautan Google Maps yang sama dengan Data ODP: ikon pin, lalu `https://www.google.com/maps?q=lintang,bujur`.
- Pasangan yang dipisah spasi, koma, atau titik koma ikut jadi tautan. Contoh `1.11591389 104.04957222`. Sel kosong tetap tanda minus.

### Data FO Kepri

- Grup Data FO Kepri punya menu Data Core Project, tepat setelah Data OTB.
- Bentuknya sama dengan Data OTB: central, sector, tube, dan core. Datanya tersimpan terpisah, jadi tidak bercampur dengan OTB.
- Dashboard dan ringkasan Excel menghitung jumlah sector Data Core Project.

### Data ODC

- Kolom status di detail Data ODC bisa dipilih: Active, Cut, Alokasi, Idle, None, dan Bad.
- Active hijau, Cut merah, Alokasi biru, Idle kuning, None abu-abu, dan Bad merah muda.
- Kartu di detail menghitung Capacity plus setiap status. Core penanda sector atau tray yang kosong tidak ikut dihitung.

### Dashboard

- Ucapan di dashboard mengikuti jam WIB: Selamat Pagi pukul 04.00–10.59, Selamat Siang pukul 11.00–14.59, Selamat Sore pukul 15.00–18.59, dan Selamat Malam pukul 19.00–03.59.

### 3rd Party

- Menu 3rd Party punya kolom Keterangan setelah Tgl Online.
- Keterangan bisa diisi di form tambah dan edit, lalu tampil di daftar, detail, detail customer, dan unduhan Excel.

### Data MS FO Kepri

- Form Data MS FO Kepri mengikuti Data Customer untuk customer, service, bandwidth, akses, node, kota, lat long, status, dan keterangan.
- Kolom No., Kontak, Email, dan Alamat tidak lagi tampil di daftar, form, detail, dan unduhan Excel.
- Lat Long yang diketik di form tetap tersimpan. Kalau dikosongkan, nilainya diambil dari koordinat Data Customer.
- Mengetik nomor jaringan yang sudah ada langsung mengisi data itu dari Data Customer.
- Remote yang belum ada ditambahkan di Data Customer. Nomor yang belum terdaftar tidak bisa disimpan di Data MS FO Kepri, dan remote yang sama tidak bisa dimasukkan dua kali.
- PJ MS FO tetap khusus menu ini.

### Data Core Project

- Di detail sector, editor bisa menambah kolom sendiri, maksimal 12, lalu mengisi nilainya pada tiap core.
- Kolom itu hanya berlaku di sector tersebut dan tidak muncul di Data OTB. Menghapus kolom ikut menghapus isiannya.
- Nama sector tidak lagi dibatasi 50 karakter.

### Data Customer

- Daftar menampilkan kolom Koordinat setelah Kota. Kolom itu bisa diurutkan dan dicari.

## 2026-11-13

### Manage Service FO Kepri

- Data MS FO Kepri memakai kolom sheet DATA MS FO KEPRI: nomor, no jaringan, customer, service, bandwidth, akses, node, status, kota, lat long, PJ MS FO, dan keterangan.
- Pendingan MS FO Kepri memakai kolom sheet PENDINGAN MS FO KEPRI: tanggal, no tiket, no jaringan, customer, rincian, akses, PJ, status, dan keterangan.
- Kedua daftar bisa dicari, diurutkan, dan disaring per kolom. Tanda `-` mencari sel kosong.
- Saat tabel masih kosong, aplikasi mengimpor baris dari `SIMPELL.xlsx`. Sel `-` disimpan sebagai kosong.
- Data PM MS FO Kepri mengikuti blok di sheet: jenis, periode, target, nomor, tanggal, no tiket, no jaringan, customer, dan rincian. Slot target yang masih kosong ikut tersimpan.
- Kolom No. tidak lagi tampil di daftar, form, dan detail Data PM MS FO Kepri. Nomor yang sudah tersimpan tetap ada dan ikut ke unduhan Excel.
- Data PM MS FO Kepri punya kolom PJ tepat sebelum Aksi. Pilihan awalnya JOINTER dan TA. Nama PJ baru bisa diketik, lalu ikut tersimpan dan muncul lagi di pilihan berikutnya.
- Isian No Jaringan di Data PM MS FO Kepri bisa dicari dari nomor jaringan atau nama customer, sama seperti di Record Gangguan. Memilih hasil pencarian mengisi nama customer.
- Kolom PJ di Data MS FO Kepri dan Pendingan MS FO Kepri juga berada tepat sebelum Aksi. Isiannya memakai pilihan yang sama: JOINTER, TA, atau nama baru yang diketik.

### Data Spliter

- Menu Data Spliter menggantikan halaman kerangka. Isiannya mengikuti sheet DATA SPLITTER: lokasi, kartu, OLT, tray, core, no spliter, port, warna, deskripsi, destination, template, dan keterangan.
- Daftar menampilkan legenda warna inti optik. Port 1 sampai 12 memakai urutan biru, oranye, hijau, coklat, abu, putih, merah, hitam, kuning, ungu, pink, dan aqua.
- Warna bisa dipilih langsung di form. Mengisi nomor port 1 sampai 12 mengisi warna yang sesuai, dan pilihan itu masih bisa diganti.
- Saat tabel masih kosong, aplikasi mengimpor blok lokasi dari `SIMPELL.xlsx`. Baris judul, kartu, dan legend template tidak ikut disimpan.

### Data customer

- Daftar Data Customer menampilkan kolom Bandwidth di antara Service dan Akses. Kolom itu bisa diurutkan dan disaring.
- Impor sheet DATA CUSTOMER menyimpan setiap baris. Dua customer boleh memakai nomor jaringan yang sama asal namanya berbeda.
- Nomor `2025494235` punya dua nama Pegadaian, jadi 952 baris di Excel masuk sebagai 952 customer.
- Impor ulang hanya memperbarui baris yang nomor jaringan dan namanya sama.
- Alamat, kontak, dan email yang sudah tersimpan tidak ditimpa oleh sheet itu.
- Judul kolom di daftar Data Customer bisa diklik untuk mengurutkan naik atau turun.
- Kotak filter di bawah judul kolom menyaring seluruh data, bukan hanya 25 baris yang sedang tampil.
- Kolom Status memakai pilihan Active, Inactive, dan Suspended. Tanda `-` mencari sel yang kosong.
- Reset menghapus pencarian, filter kolom, dan urutan.

### Record GGN & PM

- Kolom Status dipindah ke depan kolom Durasi Progres. Urutan unduhan Excel mengikuti daftar.

### CPE/SDWAN

- Halaman daftar tidak lagi error 500. Jumlah data di judul diambil dari total baris yang sedang ditampilkan.

### Header

- Header punya tombol Logout di samping tombol portal.
- Logout meminta konfirmasi, lalu langsung membuka halaman login.

### Dashboard

- Dashboard menampilkan tiga grafik Record GGN & PM untuk tahun yang dipilih: perbandingan batang GGN dan PM per bulan, tren garis GGN, dan tren garis PM.
- GGN berwarna merah dan PM berwarna hijau toska. Case yang mengandung PM masuk seri PM. Record lain dihitung sebagai GGN.
- Januari sampai Desember tetap tampil. Bulan tanpa tiket bernilai nol. Grafik PM memakai skala sendiri.
- Di layar desktop, ketiga grafik tampil dalam satu baris. Di layar yang lebih sempit, grafik tersusun ke bawah.
- Unduhan Excel dashboard memuat jumlah GGN dan PM per tahun dan per bulan.

### Koordinat

- Latitude, longitude, dan lat long boleh dikosongkan. Isian kosong disimpan sebagai kosong dan tidak lagi membuat simpan gagal.
- Form yang tercakup: Data HH, Data ODP, Data Closure, ODC, M2M/SOLTEM, Pending GGN, sector Data Core, Radio Link, Data Customer, dan Data MS FO.
- Tanggal yang dikosongkan pada form tersebut juga tidak menghalangi simpan.

### Manajemen

- Grup Manajemen punya menu Changelog. Halaman itu menampilkan catatan perubahan ini.

### Menu

- Judul grup menu memakai latar biru seperti banner Selamat Datang, supaya berbeda dari submenu.

### Nomor jaringan

- Isian nomor jaringan di Data MS FO Kepri, Pendingan MS FO Kepri, Data Core, dan QC PSB bisa dicari dari nomor jaringan atau nama customer.
- Memilih hasil pencarian mengisi nama customer. Di Data Core, hasil itu mengisi nama lokasi.
- Nomor yang tidak ada di Data Customer tetap bisa diketik dan disimpan.

### QC PSB & Project

- Nama customer berada tepat setelah nomor jaringan di form, daftar, detail, dan unduhan Excel.
- Nomor tiket tidak lagi tampil di form, daftar, detail, pencarian, dan unduhan Excel. Nomor yang sudah tersimpan tidak dihapus saat data diubah.

### Header

- Header dashboard punya tombol tema terang dan gelap. Pilihan itu tersimpan di peramban dan di akun.

### Pendingan GGN & PM

- Urutan kolom daftar dan unduhan Excel menjadi Tanggal, No Ticket, No Jaringan, Customer, Rincian, Akses, PJ, Status, dan Keterangan.

### Akses Network

- Di P2P/FO Core, Direct LAN, dan FO Xconnect, kolom SN Modem pada detail node, form port, dan unduhan Excel berjudul NODE. Isinya tetap data yang sama.
- Menu Akses FO tetap memakai judul SN Modem.

## 2026-11-12

### Menu sesuai workbook

- Menu **QC PSB & Project** ditambah di Ticket & Monitoring.
- Grup Manage Service FO Kepri berisi Data MS FO Kepri, Pendingan MS FO Kepri, dan Data PM MS FO Kepri. Data PM MS FO Kepri masih menampilkan kolom dari sheet Excel.
- Akses Network menambah **FO Xconnect**. Nama Fiber Optic diganti menjadi **Akses FO**.
- Data FO Kepri disusun ulang: Data ODP, Data HH, Data Closure, Data OTB, dan Data ODC, ditambah Data Spliter, Data Core Remote, dan Data Core Trunk. Tiga menu terakhir masih kerangka kolom.
- Form dan daftar Data Customer memakai Service, Bandwidth, Akses, Node, Kota, Koordinat, dan Keterangan.

### Impor Excel

- Data Customer punya halaman **Import Excel**.
- Tombol **Impor SIMPELL.xlsx** membaca sheet DATA CUSTOMER di file workbook lokal.
- File `.xlsx` lain bisa diunggah asal punya sheet dan kolom yang sama.
- Berkas Excel tidak lagi ikut ke git. Salinan di komputer tetap dipakai aplikasi.

## 2026-11-10

### Tautan yang dibagikan

- Pratinjau tautan, termasuk saat dibagikan ke WhatsApp, menampilkan logo SIMPELL.

### Dependensi

- Paket diperbarui supaya `npm audit` tidak melaporkan kerentanan yang diketahui.

## 2026-11-09

### Menu akses

- Menu **AKSES FO / P2P** dipisah menjadi **AKSES FO**, **AKSES FO P2P**, dan **AKSES DIRECT LAN**.
- Ketiganya tetap satu tabel dan satu set isian. Pembeda ada di kolom `jenis` pada node: `FO`, `FO_P2P`, `DIRECT_LAN`.
- Form node punya pilihan Menu supaya node yang sudah ada bisa dipindah.
- Nama node tetap unik untuk seluruh menu.
- Menu **M2M/SOLTEMP** dipisah menjadi **M2M** dan **SOLTEM**.
- Keduanya tetap satu tabel dan satu set isian. Pembeda ada di kolom `layanan`.
- Data lama `SOLTEMP` tampil di SOLTEM. Menyimpan form menulis ulang nilainya menjadi `SOLTEM`.
- Layanan yang kosong tetap di daftar M2M.
- Kartu dashboard mengikuti pemisahan menu ini.

### Sesi

- Sesi disimpan di tabel MySQL `sessions`, bukan di memori proses.
- Cookie diperpanjang selama pengguna masih membuka aplikasi. Batasnya 12 jam sejak aktivitas terakhir.
- Halaman mengirim ping ke `/auth/ping` setiap 4 menit supaya sesi tidak putus saat tab dibiarkan terbuka.
- Cookie `secure` tetap mati supaya tetap jalan di belakang proxy HTTPS aaPanel.

### Akun mitra

- Akun mitra bisa diberi satu atau beberapa menu lewat User Management.
- Menu yang tidak dicentang hilang dari sidebar dan ditolak kalau URL-nya dibuka langsung.
- Mitra tetap viewer. Admin, manager, dan karyawan tetap melihat menu operasional.
- Mitra tanpa menu hanya melihat portal, tanpa tautan masuk ke data.

### Record GGN

- Daftar Record GGN bisa disaring berdasarkan status: Pending, Progress, Done, Cancelled.
- Filter yang sama ikut ke unduhan Excel.

### Paginasi

- Daftar memuat 25 baris per halaman, dengan nomor halaman di bawah tabel.
- Pencarian dan filter status ikut saat pindah halaman.
- Jumlah di judul halaman adalah total data.
- Unduh Excel tetap seluruh data yang cocok dengan filter.
- Halaman yang dipaginasi: Customer, Pending GGN, Record GGN, AKSES FO, AKSES FO P2P, AKSES DIRECT LAN, M2M, SOLTEM, VSAT Starlink, VSAT TDMA, 3rd Party, CPE, Radio Link, ODC, OTB, Core Lamda, Data Core, Data Closure, Data HH, Data ODP, Aset FO, Patroli, dan Log Aktivitas.

### Admin dan database

- Admin pertama bisa dibuat dari kode lewat `ADMIN_NAME`, `ADMIN_EMAIL`, dan `ADMIN_PASSWORD`.
- Admin itu tidak dibuat kalau database sudah punya pengguna dengan peran admin.
- Kredensial database di `config/database.js` dihapus. Aplikasi hanya membaca `.env` dan berhenti kalau `DB_NAME`, `DB_USER`, `DB_PASSWORD`, atau `DB_HOST` kosong.
- Contoh variabel ada di `.env.example`.
- Langkah pasang di VPS aaPanel ada di `DEPLOY-AAPANEL.md`.

### Edit menu mitra

- Kotak pilihan menu mitra ikut tampil di form ubah akun, tidak hanya saat buat akun baru.
- Menu yang sudah dipilih tetap tercentang.
- Form ubah akun dan reset password dipindah keluar dari tabel supaya daftar menunya tidak terpotong.

### Teks catatan dan notifikasi realtime

- Catatan, rincian, keterangan, dan deskripsi yang disimpan pengguna ditampilkan sebagai teks. Tag HTML di dalamnya tidak ikut dijalankan.
- Tombol ubah deskripsi di Core Lamda, ODC, dan OTB membaca isi kolom dari data tombol, bukan dari kode JavaScript di halaman.
- Socket.IO hanya mengirim notifikasi ke admin yang sedang login. Pengunjung lain tetap tersambung, tetapi tidak menerima event itu.
- Nama dan email di kartu toast ditulis sebagai teks.

### Lonceng notifikasi

- Admin punya ikon lonceng di kanan atas portal, header halaman SIMPELL, dan halaman User Management.
- Toast tetap muncul saat ada permintaan, lalu hilang sendiri. Isinya tetap ada di lonceng sampai dibaca.
- Lonceng menyimpan permintaan akun baru dan permintaan reset password di tabel `admin_notifications`.
- Permintaan yang sudah menunggu sebelum lonceng ini dipasang ikut masuk ke daftar.
- Angka merah menghitung yang belum dibaca. **Tandai dibaca** mengosongkan angka itu.
- Menekan satu baris membuka tab yang sesuai di User Management.
- Menyetujui akun atau reset password menandai notifikasinya sebagai sudah dibaca.

### Email

- Pengiriman email tidak lagi terkunci ke Gmail. Host, port, dan pengirim diisi lewat `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, dan `SMTP_FROM`.
- Login tetap jalan kalau SMTP dikosongkan. `EMAIL_USER` dan `EMAIL_PASS` yang lama tetap dibaca, dan host-nya jatuh ke Gmail kalau `SMTP_HOST` kosong.

### Backup dan restore

- Admin bisa mengunduh cadangan dari portal, menu **Backup & Restore**.
- Arsip `.tar.gz` berisi seluruh tabel database dan folder unggahan, termasuk foto profil.
- File `.env` tidak ikut. Di server baru, variabel itu diisi dulu, aplikasi dijalankan, lalu cadangan dipulihkan dari halaman yang sama.
- Pemulihan meminta ketikan `PULIHKAN` karena data yang sedang dipakai tertimpa.
- Perintah `npm run backup` menyimpan arsip yang sama di folder `backups/`. Folder itu tidak masuk git.

### Favicon

- Tab browser memakai logo SIMPELL. Latar hitam pada berkas logo dibuat transparan supaya bentuk birunya yang tampil.

### Sidebar dan profil

- Garis di bawah logo dan nama aplikasi di sidebar dihilangkan.
- Foto di sidebar dan di header bisa diklik. Keduanya membuka `/profile` untuk ganti foto dan data akun.

### Lebar kolom tabel

- Lebar kolom di daftar bisa ditarik seperti Excel. Tarik garis di tepi judul kolom untuk melebar atau menyempit.
- Garis antar kolom terlihat. Garis di judul kolom lebih tebal, lalu berubah biru saat kursor di atasnya atau sedang ditarik.
- Lebar awal mengikuti isi kolom, paling lebar 220px, supaya kolom pendek tidak merenggang.
- Lebar yang sudah diatur tersimpan di browser dan tetap dipakai saat halaman yang sama dibuka lagi.
- Teks yang tidak muat dipotong dengan elipsis. Kalau jumlah lebar kolom melebihi kartu, tabel tetap bisa digeser ke samping.
