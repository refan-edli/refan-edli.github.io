# AI Chess Companion — Ledger Perubahan 0–500

Aturan pencatatan: nomor hanya diberikan pada peningkatan yang sudah diterapkan pada kode. Item dapat berupa kemampuan baru atau pemeriksaan terpisah yang punya tujuan nyata. Baris rencana tidak dihitung. Halaman permainan catur utama tetap di luar cakupan perubahan.

## Batch 1 — Perubahan 1–100

### Kesehatan aplikasi dan diagnostik
1. Menambahkan kategori Settings khusus untuk kesehatan aplikasi.
2. Menambahkan pemeriksaan aplikasi satu tombol.
3. Menampilkan status proses pemeriksaan.
4. Mengunci tombol pemeriksaan selama proses berjalan agar tidak terpanggil berulang.
5. Menghitung jumlah entri penyimpanan lokal.
6. Memperkirakan ukuran data lokal.
7. Menangani kegagalan membaca penyimpanan tanpa menghentikan pemeriksaan.
8. Memeriksa apakah data JSON tersimpan dapat dibaca.
9. Memeriksa bentuk objek pada data JSON.
10. Memeriksa keberadaan angka level terbuka pada progres puzzle.
11. Memeriksa apakah daftar level selesai berbentuk array.
12. Memeriksa batas nomor level selesai 1–500.
13. Memeriksa nilai statistik pertandingan agar berupa angka nonnegatif.
14. Memeriksa elemen penting pada halaman menu.
15. Memuat bank puzzle untuk pemeriksaan integritas.
16. Memeriksa bahwa bank puzzle berbentuk daftar.
17. Memeriksa jumlah tepat 500 puzzle.
18. Memeriksa keunikan nomor level.
19. Mendeteksi nomor level ganda.
20. Mendeteksi nomor level yang hilang.
21. Memeriksa keunikan ID puzzle.
22. Mendeteksi ID puzzle ganda.
23. Memeriksa kelengkapan enam bagian FEN.
24. Memeriksa keberadaan daftar langkah puzzle.
25. Memeriksa tipe tantangan Mate in 1 atau Mate in 2.
26. Memeriksa jumlah langkah sesuai tipe mate.
27. Memeriksa format UCI pada langkah puzzle.
28. Memeriksa format UCI pada langkah setup.
29. Memeriksa bahwa rating puzzle berupa angka valid.
30. Memeriksa urutan rating bank puzzle.
31. Memeriksa bahwa daftar tema puzzle berbentuk array.
32. Menampilkan status registrasi service worker.
33. Mendeteksi apakah pembaruan service worker sedang menunggu.
34. Mengambil perkiraan kuota penyimpanan browser.
35. Mengambil perkiraan penggunaan penyimpanan browser.
36. Menghitung persentase penggunaan kuota jika tersedia.
37. Mencatat nama cache aplikasi yang terdaftar.
38. Memeriksa dukungan localStorage browser.
39. Memeriksa dukungan service worker browser.
40. Memeriksa dukungan clipboard browser.
41. Memeriksa dukungan Storage Estimate API.
42. Memeriksa dukungan Cache Storage.
43. Memeriksa dukungan Fetch API dan Blob.
44. Memeriksa ketersediaan manifest aplikasi.
45. Memeriksa ketersediaan ikon aplikasi.
46. Memeriksa ketersediaan berkas service worker.
47. Membuat laporan diagnostik berformat JSON.
48. Menyertakan waktu pemeriksaan dan versi aplikasi.
49. Menyertakan status koneksi perangkat.
50. Menyertakan bahasa browser dan ukuran layar.
51. Menyertakan durasi pemeriksaan.
52. Menambahkan fungsi salin laporan.
53. Menambahkan fungsi unduh laporan JSON.
54. Menampilkan status keberhasilan atau kegagalan salin laporan.
55. Menampilkan status keberhasilan atau kegagalan unduh laporan.
56. Menambahkan pemeriksaan pembaruan aplikasi manual.
57. Menangani browser yang tidak mendukung service worker.
58. Menangani kondisi service worker belum terdaftar.
59. Menampilkan kondisi pembaruan sedang dipasang atau menunggu.
60. Menangani kegagalan pemeriksaan pembaruan dengan pesan status.

### Pencarian dan pengelolaan Settings
61. Menambahkan kolom pencarian kategori Settings.
62. Membuat pencarian kategori tidak peka huruf besar-kecil.
63. Mencocokkan kata pencarian dengan isi kategori.
64. Menyembunyikan kategori yang tidak cocok.
65. Membuka kategori yang cocok secara otomatis.
66. Menampilkan jumlah kategori yang cocok.
67. Menambahkan tombol hapus pencarian Settings.
68. Menonaktifkan tombol hapus ketika kolom pencarian kosong.
69. Menggunakan status pencarian yang dapat dibaca teknologi bantu.
70. Memperbaiki selector CSS Pusat Bantuan setelah dipindah ke Settings.
71. Membatasi fungsi Buka Semua pada kategori yang sedang terlihat.
72. Membatasi fungsi Tutup Semua pada kategori yang sedang terlihat.
73. Menyimpan status buka/tutup kategori Settings.
74. Memulihkan status kategori Settings saat aplikasi dibuka kembali.
75. Menggunakan nama kategori sebagai kunci penyimpanan.
76. Menangani data preferensi kategori yang rusak dengan aman.
77. Menambahkan tombol Reset Susunan kategori.
78. Menghapus preferensi kategori saat susunan direset.
79. Menambahkan tombol pintas garis miring untuk fokus ke pencarian Settings.
80. Menambahkan tombol Escape untuk membersihkan pencarian Settings.
81. Memasukkan status kategori Settings ke dalam daftar cadangan data.
82. Memvalidasi JSON preferensi kategori ketika cadangan dipulihkan.

### Filter dan navigasi Puzzle
83. Menambahkan filter kesulitan berdasarkan rentang rating.
84. Menambahkan kategori kesulitan Dasar.
85. Menambahkan kategori kesulitan Menengah.
86. Menambahkan kategori kesulitan Sulit.
87. Menambahkan kategori kesulitan Ahli.
88. Memperluas pencarian agar dapat menemukan nomor level atau rating.
89. Menambahkan filter level terbuka yang belum selesai.
90. Menambahkan tombol tampil/sembunyikan rating pada kartu level.
91. Menyinkronkan status aksesibilitas tombol rating.
92. Menambahkan tombol lompat ke level terbuka yang belum selesai.
93. Menambahkan tombol lompat ke level acak yang terbuka.
94. Menampilkan jumlah level yang cocok dengan filter.
95. Menampilkan jumlah level selesai dan terbuka pada hasil filter.
96. Menampilkan rata-rata rating pada hasil filter.
97. Menampilkan rentang rating level yang sedang terlihat.
98. Menyimpan preferensi filter Puzzle.
99. Memulihkan preferensi filter Puzzle saat aplikasi dibuka kembali.
100. Memasukkan preferensi filter Puzzle ke dalam cadangan data.

## Status batch
- Perubahan terverifikasi: **100/100**
- Batch berikutnya: **101–200**
- Halaman catur utama: tidak diubah.
- Validasi: seluruh 11 skrip JavaScript inline lolos pemeriksaan sintaks; tidak ada ID HTML duplikat; markup area permainan sama dengan salinan backup sebelum batch; bank puzzle tetap berisi 500 level valid.
- Catatan: pemeriksaan kode bukan pengganti uji langsung pada iPhone.