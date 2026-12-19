# TASKORA — Personal Assignment Management System
*Make Every Task Count.*

TASKORA adalah aplikasi manajemen tugas dan tanggung jawab personal berbasis web (*Progressive Web App*) dengan penyimpanan lokal utama menggunakan **IndexedDB**, antarmuka **Teal Glassmorphism**, dukungan kerja **offline**, pengingat fleksibel per tugas, serta analitik produktivitas.

## Alur Kerja Utama
`Capture → Organize → Execute → Remind → Review`

## Fitur Utama
- **Dashboard:** Ringkasan statistik (*Total Tasks*, *In Progress*, *Due Today*, *Completed*), *Deadline Radar* (72 jam), *Overdue Tracker*, *Recent Assignments*, *Progress Overview*, *Completion History*, dan *Task Detail*.
- **Inbox & All Tasks:** *Quick Capture*, pencarian, filter kategori/prioritas/status, pengurutan, *edit/delete*, serta *subtasks*.
- **Calendar & Task Board:** Tampilan kalender bulanan dengan indikator *deadline* & *reminder*, serta papan status (*Inbox*, *To Do*, *In Progress*, *Submitted*, *Completed*).
- **PWA, Offline & Sync Queue:** Dapat diinstal sebagai PWA (`manifest.json` + `sw.js`), tetap bisa membaca/menulis ke IndexedDB saat *offline*, dan mencatat antrean sinkronisasi (`sync_queue`) untuk diproses saat *online* kembali.
- **Reminder System:** Pengingat fleksibel per tugas (tidak terkunci H-1), validasi agar tidak melewati *deadline*, pembatalan otomatis saat tugas `Completed`, notifikasi *In-App* & *Browser Notification*, serta kerangka *Web Push* di `server/push-scheduler.js`.
- **Analytics:** Metrik *Completed* vs *Submitted*, *Completion Rate*, grafik penyelesaian 7 hari terakhir, distribusi kategori & status, serta riwayat penyelesaian.
- **Settings & Backup:** Pengaturan *timezone* (`Asia/Jakarta`), profil, izin notifikasi, serta ekspor/impor *backup* JSON.

## Menjalankan Secara Lokal
Karena aplikasi menggunakan ES Modules (`<script type="module">`) dan `Service Worker`, jalankan lewat lokal HTTP server (bukan membuka `file://` langsung):

```bash
# Contoh menggunakan Python
python3 -m http.server 8080

# Atau menggunakan Node / npx serve
npx serve .