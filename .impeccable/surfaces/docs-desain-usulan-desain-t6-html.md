---
version: 1
slug: "docs-desain-usulan-desain-t6-html"
primary_target: "docs/desain/usulan-desain-t6.html"
related_targets: []
---

# Surface: Usulan desain T6 · notifikasi, laporan, integrasi (docs/desain/usulan-desain-t6.html)

Scope: static HTML design proposal for T6 of Firdaus Care: scheduled reminders (H-1 19.00, 2 jam sebelum jadwal, batas bayar MCU, konfirmasi hadir HD) with an admin panel "Pengingat" and a demo "Kirim sekarang"; a new management "Laporan" page (kunjungan per poli/dokter/penjamin, waktu tunggu, no-show, sumber pendaftaran, survei; periods hari ini/7/30 hari; CSV + PDF); the upgraded "WA demo" inbox (phone-style conversation, filter per jenis, push log, templates); "Integrasi" with simulated outage + automatic retry, per-adapter call log, uji koneksi, and the scheduled-job list. Mode: Read (the document) presenting Operate surfaces. World inherited from DESIGN.md ("Karcis Antrean") and the T3 staff rail.
Audience: the intern who approves before T6 coding; hospital management in the 2-minute "Manajemen" demo segment.
Confirmed: laporan lengkap + unduh (30 days synthetic history); panel antrean kirim because the demo clock is fixed at 09.30; WA demo upgraded; integrasi gets outage simulation + retry, call log, and uji koneksi.
Unresolved: none blocking; real WhatsApp Business account and BPJS credentials stay out of scope (production).

## Direction contract

THESIS: T6 is the work the system does while the counter is closed. A 24-hour dial marks those hours (19.00 pengingat H-1, 00.05 jadwal & slot baru, 06.00 laporan kemarin siap, 07.00 pengingat 2 jam, 09.30 BPJS gangguan + kirim ulang, 09.41 pulih) and each hour opens the staff screen that handles it. It refuses the category default of a KPI-tile dashboard with a chart grid and a settings table.

OWN-WORLD: Inherited Karcis Antrean: counter gray #E6EAF0, white zigzag slips, ink #111827 tabular numbers, navy #1C3968 actions, navy-900 #0F1F3D staff rail and the dial's night half, merah #B3261E only for a failing adapter (always with words), demo amber for "data demo". New component: the jam 24 (circular dial, night arc shaded navy, work stops as navy dots, a failing stop ringed merah, the lit stop on a white center plate showing hour + day + task). Charts drawn as thermal-dot bars and plain navy columns; coral stays absent except the stamp vocabulary already in DESIGN.md.

STORY: The reader turns the dial through one night and morning and watches the admin screen change: Pengingat queue, scheduled jobs, the morning Laporan, the WA conversation, the BPJS outage and its recovery. Then each surface in detail (Laporan with print/CSV, Pengingat rules, WA demo, Integrasi log + uji koneksi), how it is built, and the approval sheet.

FIRST VIEWPORT: Left: lockup, headline "Yang dikerjakan sistem saat loket tutup.", two-sentence lead, status slip (Pengingat: panel antrean kirim · Laporan: 7 & 30 hari, CSV, PDF · WA demo: percakapan + log push · Integrasi: gangguan & kirim ulang). Center: the jam 24 dial with six stops; 19.00 Selasa lit. Right: the admin screen at PC proportions (navy rail + Pengingat page with tabs Akan dikirim / Terkirim / Gagal). No primary action; decisions sit at the end.

FORM: Saat loket tutup (jam 24), position 5 on my ordered surface list (dealt lead). seed:ff980b75c21c7c2b. Signature move: the dial is a scrubber; choosing a stop (click, arrow keys, or "Putar malam") rotates the hand to that hour and swaps the admin screen with a short cross-fade; on the 09.30 stop the BPJS row shows retry pips filling 1/3 → 2/3 → pulih. Reduced motion swaps instantly.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
