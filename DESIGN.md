---
name: Firdaus Care
description: Karcis Antrean. Every registration is a thermal queue slip lying on a cool counter, inked near-black, headed in Firdaus navy, marked in coral only when it is your turn.
colors:
  meja: "#E6EAF0"
  kertas: "#FFFFFF"
  layar: "#F6F7FA"
  tinta: "#111827"
  tinta-2: "#3F4859"
  tinta-3: "#5D6676"
  navy: "#1C3968"
  navy-hover: "#24477F"
  navy-900: "#0F1F3D"
  navy-wadah: "#D6DEEE"
  navy-wadah-hover: "#C9D4E9"
  navy-tipis: "#EEF2F8"
  koral: "#F37A74"
  koral-tua: "#B8433C"
  merah: "#B3261E"
  garis: "#D3D9E2"
  titik: "#B9C1CE"
  outline: "#7D8AA0"
  outline-chip: "#A9B2C1"
  navbar: "#ECEFF4"
  batal: "#ECEEF2"
  nonaktif: "#E1E4EA"
  nonaktif-teks: "#8A919D"
  snackbar: "#2B313C"
  demo-amber: "#FFE7B0"
  demo-amber-teks: "#7A4B00"
typography:
  display:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "57px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  headline:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: 1.55
  label:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 800
    lineHeight: 1.3
    letterSpacing: "0.14em"
  kop:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 800
    letterSpacing: "0.2em"
  button:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 700
    letterSpacing: "0.01em"
rounded:
  penanda: "4px"
  field: "6px"
  chip: "8px"
  tile: "12px"
  list: "16px"
  pill: "24px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  gutter: "16px"
components:
  button-filled:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.kertas}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "48px"
  button-filled-hover:
    backgroundColor: "{colors.navy-hover}"
  button-tonal:
    backgroundColor: "{colors.navy-wadah}"
    textColor: "{colors.navy-900}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "48px"
  button-tonal-hover:
    backgroundColor: "{colors.navy-wadah-hover}"
  button-outlined:
    textColor: "{colors.navy}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "48px"
  button-text:
    textColor: "{colors.navy}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0 12px"
    height: "48px"
  button-disabled:
    backgroundColor: "{colors.nonaktif}"
    textColor: "{colors.nonaktif-teks}"
    rounded: "{rounded.pill}"
    height: "48px"
  chip:
    backgroundColor: "{colors.kertas}"
    textColor: "{colors.tinta-2}"
    rounded: "{rounded.chip}"
    padding: "0 12px"
    height: "32px"
  chip-selected:
    backgroundColor: "{colors.navy-wadah}"
    textColor: "{colors.navy-900}"
    rounded: "{rounded.chip}"
    height: "32px"
  status-terjadwal:
    backgroundColor: "{colors.navy-tipis}"
    textColor: "{colors.navy}"
    rounded: "{rounded.chip}"
  status-checkin:
    backgroundColor: "{colors.navy-wadah}"
    textColor: "{colors.navy-900}"
    rounded: "{rounded.chip}"
  status-dipanggil:
    backgroundColor: "{colors.koral}"
    textColor: "{colors.navy-900}"
    rounded: "{rounded.chip}"
  status-selesai:
    backgroundColor: "{colors.kertas}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.chip}"
  status-batal:
    backgroundColor: "{colors.batal}"
    textColor: "{colors.tinta-3}"
    rounded: "{rounded.chip}"
  penanda:
    backgroundColor: "{colors.koral}"
    textColor: "{colors.navy-900}"
    rounded: "{rounded.penanda}"
    padding: "6px 12px"
  karcis:
    backgroundColor: "{colors.kertas}"
    textColor: "{colors.tinta}"
    padding: "22px 20px 26px"
  potongan:
    backgroundColor: "{colors.kertas}"
    textColor: "{colors.tinta}"
    padding: "12px 16px 12px 24px"
  potongan-dipilih:
    backgroundColor: "{colors.navy-wadah}"
  text-field:
    backgroundColor: "{colors.kertas}"
    textColor: "{colors.tinta}"
    typography: "{typography.body}"
    rounded: "{rounded.field}"
    padding: "0 16px"
    height: "56px"
  navigation-bar:
    backgroundColor: "{colors.navbar}"
    textColor: "{colors.tinta-2}"
    height: "80px"
  navigation-indicator:
    backgroundColor: "{colors.navy-wadah}"
    textColor: "{colors.navy-900}"
    rounded: "{rounded.list}"
    size: "64px 32px"
  top-app-bar:
    textColor: "{colors.navy-900}"
    typography: "{typography.title}"
    height: "64px"
  list:
    backgroundColor: "{colors.kertas}"
    rounded: "{rounded.list}"
  snackbar:
    backgroundColor: "{colors.snackbar}"
    textColor: "#F2F4F8"
    rounded: "{rounded.field}"
    padding: "0 8px 0 16px"
    height: "48px"
  demo-badge:
    backgroundColor: "{colors.demo-amber}"
    textColor: "{colors.demo-amber-teks}"
    rounded: "{rounded.field}"
    padding: "3px 8px"
---

# Design System: Firdaus Care

## Overview

**Creative North Star: "Karcis Antrean"**

Every registration is a karcis: the thermal queue slip Indonesians tear from the antrean machine at hospitals, banks and kelurahan. One huge black number, a perforated tear, the code underneath, receipt lines below. Firdaus Care builds every patient surface from four things found at a queue counter: the counter (cool gray ground), the paper (white slips with torn zigzag edges), the ink (near-black, tabular numerals) and the marker (coral, used only when it is your turn). The hospital's navy carries the institution: the slip header line, the primary buttons, navigation.

The Android app keeps Material 3 structure (top app bar, navigation bar, filled and tonal buttons, chips, outlined text fields, snackbar) so it behaves like Android; the counter world enters only through color, type and the karcis. The patient web and the TV display speak the same language at larger scale: on the web the karcis fills in beside the form and is "printed" on confirmation; the TV shows the same numbers in the same face so a patient can match slip to screen. Density is low and legible for elderly users outdoors: 16px body floor, 48dp targets, WCAG AA.

The category default (a blue header over stacked rounded white cards and an icon-tile grid) is what this world refuses. Services appear as a Material list, not a tile grid.

**Key Characteristics:**
- White karcis with zigzag torn edges lying on a cool gray counter, no frame needed.
- Queue numbers in Manrope ExtraBold with tabular numerals, near-black ink, never shifting width.
- Receipt rows: label, dotted leader, value.
- Dashed perforation (sobek) separating the number from the details.
- Navy for every action; coral only as the "your turn" marker and the registration stamp.
- Material 3 structure, themed, never restyled into something Android users do not recognize.
- The karcis prints out of a slot: the one signature motion.

## Colors

A cool, paper-and-ink palette held by one institutional navy, with a single warm marker kept scarce.

### Primary
- **Firdaus Navy** (navy): the hospital header line on slips (kop), filled buttons, outlined/text button labels, links, focus ring, selected date chip, quota pips. White on navy reaches 11.9:1.
- **Deep Night Navy** (navy-900): headings, app bar titles, active navigation labels, text on tonal and coral surfaces, the web top bar, the TV ground, the backing behind the full logo.
- **Navy Container** (navy-wadah): Material secondary container. Tonal buttons, selected chips, the navigation-bar active pill, "Sudah check-in" status, the selected session stub.
- **Navy Wash** (navy-tipis): "Terjadwal" status, list-item icon wells, hover wash on outlined and text buttons.

### Secondary
- **Counter Coral** (koral): the marker. Fill of the "Sedang dipanggil" penanda and the "Giliran Anda" status chip, always with navy-900 text, never white.
- **Stamp Coral** (koral-tua): the round "TERDAFTAR" stamp ring and text on white paper (5.4:1), the only way coral appears as ink.

### Neutral
- **Counter Gray** (meja): the ground of every patient surface and of the Tiket screen; slips sit on it.
- **Thermal White** (kertas): karcis, session stubs, lists, fields. Paper is reserved for things that are really slips or plain Material surfaces.
- **Screen Surface** (layar): default Android screen background behind lists and forms.
- **Thermal Ink** (tinta): numbers and primary text, 17:1 on paper.
- **Ink 2 / Ink 3** (tinta-2, tinta-3): secondary text, receipt labels, helper text.
- **Hairline** (garis) and **Leader Dot** (titik): dividers; the dotted leaders, dashed perforations and empty quota pips.
- **Outline** (outline, outline-chip): outlined button and field strokes; unselected chip stroke.
- **Nav Surface** (navbar): Material navigation bar.
- **Error Red** (merah): field error stroke and message, notification dot, "TIDAK AKTIF" values.
- **Demo Amber** (demo-amber with demo-amber-teks): the MODE DEMO badge only.

### Named Rules
**The Marker Rule.** Coral means "it is your turn" and nothing else: the "Sedang dipanggil" penanda, the "Giliran Anda" status, and the registration stamp. No coral buttons, icons, headings, links or decoration. Its rarity is the point.

**The Navy Action Rule.** Every button is navy. White on coral is only 2.7:1, unreadable for elderly patients in sunlight; coral never carries an action.

**The Never-Color-Alone Rule.** Every status color is paired with words ("Terjadwal", "Sudah check-in", "Giliran Anda", "Selesai", "Dibatalkan"); every quota dot row is paired with "Sisa 5 dari 7".

## Typography

**Display Font:** Manrope (variable 200 to 800, self-hosted woff2, with system-ui, sans-serif)
**Body Font:** Manrope
**Label/Mono Font:** Manrope with tabular numerals for every number, time and code

**Character:** One geometric-humanist face, the same as rsfirdaus.com, set heavy where it matters like a slip printer: ExtraBold numbers, tracked uppercase micro-labels, plain Medium body. Embedded in the app so it renders on weak signal; sizes follow Material 3 roles in sp and scale with the user's font setting.

### Hierarchy
- **Display** (800, 57sp, line-height 1, -0.02em, tabular): the queue number on the karcis (PDB-012). Scales by context: 44 to 54px inside app slips, 112px on the TV.
- **Headline** (800, 28sp, -0.02em): screen headings ("Pilih jadwal dokter"); 32px on the web.
- **Title** (700, 20sp, -0.01em): top app bar titles and section titles.
- **Body** (500, 16sp, line-height 1.55): all reading text and receipt rows; 16px is the floor in the patient app.
- **Label** (800, 12sp, uppercase, 0.14em): karcis field labels ("NOMOR ANTREAN", "KODE BOOKING"). 12px is the minimum for any text.
- **Kop** (800, 12sp, uppercase, 0.2em, navy): the hospital header line at the top of a slip.

### Named Rules
**The Tabular Ink Rule.** Queue numbers, booking codes, times and counts always use tabular numerals, so a number never shifts when it changes.

**The Printed Label Rule.** Uppercase tracked text exists only as a slip's own kop and field labels, never as a decorative line above a page heading.

## Layout

Android screens are 360dp wide with a 16dp gutter (20dp on the full-screen Tiket), content stacked in a column with 16dp gaps, a 64dp top app bar and an 80dp navigation bar with four destinations (Beranda, Karcis, Hasil, Akun). The primary action sits pinned at the bottom of the screen in a 16dp padded band, full width.

The spacing rhythm is 4 / 8 / 12 / 16 / 24. Slip interiors pad 18 to 26px, receipt rows sit 5px apart, the perforation bleeds edge to edge of the slip.

On the web the header is a 72px navy-900 bar with the full logo and text navigation; the active item carries a 3px white underline. Content runs in a two-column grid (form `1fr`, karcis `360px`, 40px gap) where the karcis fills in as the patient chooses. Session stubs tile two across. Below roughly 1080px the columns stack.

The TV is a 16:9 navy-900 field: the current call left (penanda, 112px number, room and doctor), the next numbers right as leader rows, a navy information band at the foot.

## Elevation & Depth

Depth comes from paper lying on a counter, not from cards floating. Slips carry a soft two-layer drop shadow that follows their torn silhouette; Material surfaces (lists) sit almost flat with a 1-2px ambient shadow; transient things (snackbar) lift more. There are no hard offset shadows.

### Shadow Vocabulary
- **Paper on counter** (`filter: drop-shadow(0 2px 2px rgba(15,31,61,.06)) drop-shadow(0 10px 18px rgba(15,31,61,.12))`): every karcis and session stub. A filter, not box-shadow, so it follows the zigzag edge.
- **List resting** (`box-shadow: 0 1px 2px rgba(15,31,61,.06)`): Material lists on the screen surface.
- **Button hover** (`box-shadow: 0 2px 6px rgba(15,31,61,.25)`): filled button on hover only.
- **Snackbar** (`box-shadow: 0 6px 14px rgba(15,31,61,.25)`): transient messages.

### Named Rules
**The Paper Rule.** A slip has no border and no radius; its edge is the tear. A closed (full) session stub loses its shadow and goes gray: it is no longer a slip you can take.

## Shapes

Two shape families meet. The paper family is square-cornered with torn edges: the karcis has 14px zigzag teeth top and bottom (top flat when it comes out of the printer slot), the session stub (potongan) has the same teeth on its left edge, and both are crossed by a 2px dashed perforation. The Material family uses the Material corner scale: 4px on the penanda, 6px on fields and snackbar, 8px on chips, 12px on date tiles and list icon wells, 16px on lists and the navigation pill, full pill (24px) on 48px buttons. Circles are reserved for the stamp and the quota pips (9px).

## Components

### Buttons
Material 3 buttons in navy, calm and unmistakable.
- **Shape:** full pill (24px radius), 48px tall, 24px side padding, 15px Bold.
- **Filled:** navy with white text; one per screen, usually pinned full width at the bottom.
- **Hover / Focus:** filled lightens to navy-hover with the hover shadow; tonal deepens to navy-wadah-hover; outlined and text gain the navy wash. Focus is a 3px navy outline at 3px offset. Transitions 0.2s on the standard ease.
- **Tonal:** navy container with navy-900 text for secondary actions ("Ubah jadwal").
- **Outlined:** transparent with a 1.5px outline stroke and navy text ("Pilih pasien lain").
- **Text:** navy text, 12px padding ("Batalkan", "Kembali ke beranda").
- **Disabled:** flat gray with gray text and a reason in the label ("Kuota penuh").

### Chips
- **Style:** 32px tall, 8px radius, 14px Bold; unselected is white with a 1px outline-chip stroke; selected is navy container with navy-900 text.
- **Status chips:** Terjadwal (navy wash), Sudah check-in (navy container), Giliran Anda (coral, navy-900 text), Selesai (white, outlined), Dibatalkan (gray). Always words, never a dot alone.
- **Date tiles:** 56 by 64px, 12px radius, weekday over a 20px number; selected is filled navy; unavailable days fade.

### Cards / Containers
- **Corner Style:** lists 16px; slips none (torn edge).
- **Background:** white on the screen surface or the counter.
- **Shadow Strategy:** see Elevation & Depth.
- **Internal Padding:** list items 8px 16px, min height 64px, 40px icon well with 12px radius, chevron at the end.

### Inputs / Fields
- **Style:** Material outlined field, 56px tall, 6px radius, 1.5px outline stroke, label notched into the top edge so it stays visible.
- **Focus:** 2.5px navy stroke, navy label.
- **Error:** 2.5px error-red stroke, red label, helper text that says how to fix it ("Tulis 4 angka tahun, mis. 1980").

### Navigation
- **Top app bar:** 64px, back arrow or the cropped logo mark (30px window) at the start, title in Title style navy-900, icon buttons 48px with an optional red notification dot.
- **Navigation bar:** 80px on the nav surface, four destinations, 22px stroke icons; the active item has a 64 by 32px navy-container pill and ExtraBold navy-900 label.
- **Web:** navy-900 bar, full logo, text links, white underline on the active link, MODE DEMO badge at the right.

### Karcis (signature)
The queue slip. White paper with zigzag torn edges and the paper shadow. From top: navy kop ("FIRDAUS HOSPITAL"), date, label "NOMOR ANTREAN", the display number, poli and doctor, an optional penanda, the dashed perforation bleeding edge to edge, then receipt rows. Used only for things that are really slips: the ticket, the registration summary, the BPJS check result, and the provisional karcis on the web (number greyed as "PDB-···" until confirmed).

### Receipt Row (baris)
Label in ink-3, a flexible 2px dotted leader in leader-dot gray, value in Bold ink, aligned on the baseline. On the TV the leader turns 25% white. Values that are times or codes use tabular numerals.

### Penanda (current-call marker)
A coral flag, 4px radius, 14px ExtraBold navy-900 text: "Sedang dipanggil PDB-009", or "Dipanggil PDB-009 · 3 lagi" on the patient's own slip. The only coral fill besides the Giliran Anda status.

### Cap (registration stamp)
A 104px round stamp in stamp coral: 3px ring plus an inner ring, "TERDAFTAR" with the date, rotated -12 degrees, multiply-blended onto the paper. Appears once, on the slip issued at registration success.

### Session Stub (potongan) and Quota Pips
Each doctor session is a torn-off stub: doctor and time as a receipt row, then a dashed line over the quota, shown as seven 9px pips (navy filled = seats left, hollow ring = taken) plus the words "Sisa 5 dari 7" or "Tinggal 1". Selected stub turns navy container with a small navy "Dipilih" tag; a full session stays visible, gray and shadowless, with the next-day suggestion ("Kuota online penuh · coba Kamis").

### Snackbar and Demo Badge
Snackbar: dark slate, 48px, 6px radius, one action in light navy. Demo badge: amber "MODE DEMO", 11px ExtraBold tracked, on every screen of the prototype.

### Motion: the printing karcis
The one signature move. On the screen that issues a slip, the karcis feeds down out of a dark printer slot: translateY from -101% to 0 over 2.2s on `cubic-bezier(.16,1,.3,1)`, clipped by the slot, then the stamp lands (0.5s, scale 1.6 to 1 on a slight overshoot). The slip renders already printed by default; the print plays on demand (replay), and under `prefers-reduced-motion` it never animates.

### Staff surfaces (apps/admin, T3)
The staff desk uses the same paper. Shared tokens and components live in `packages/ui` (`karcis.css`, `Karcis`, `Baris`, `Ikon`, `StatusChip`), so patient web and admin cannot drift.
- **Navigation rail:** 88px navy-900 column, cropped logo mark at the top, items as 22px icon in a 56 by 32px pill plus a 12px Bold label in rail text (#C9D3E6); the active item gets the navy-container pill and white label. WA demo and Integrasi sit at the bottom. Items are filtered by role (perawat, admisi, manajemen, IT, superadmin).
- **Top bar:** 24px ExtraBold navy-900 title, then the page's filters (poli chips with a "+N poli" chip that opens a list), then live status, MODE DEMO badge and the staff avatar menu at the right.
- **Patient stub (queue board):** a karcis torn on the left edge (14px zigzag), number in 20px ExtraBold tabular, dotted leader, time note ("tunggu 14 mnt", "dipanggil 09.22"), name, then a dashed line over payer, source and a small status chip. Called stubs take coral-tint (#FDE8E6); finished stubs go gray and shadowless. Clicking a stub opens its actions inline beneath it (filled navy for the main action, tonal for the rest), never a modal.
- **Queue board:** four lanes (Belum check-in, Menunggu dipanggil, Dipanggil & diperiksa, Selesai), two lanes below 1280px. Above them one white panel holds the doctor and session, the coral "Sedang dipanggil" penanda, the called number (40px, rises in when it changes), Panggil ulang (tonal) and the 56px "Panggil berikutnya · PDB-010" (filled). Keyboard shortcut N.
- **Panels:** white, 16px radius, hairline shadow; titles 16px ExtraBold navy-900 with a 13px ink-3 note on the right. Data tables use 12px ExtraBold ink-3 headers and tabular numerals.
- **Week grid:** 4px-gapped cells; regular sessions are navy-tint blocks, executive/Sunday blocks are white with an outline, leave is a gray 135° hatch.
- **Kiosk:** portrait, navy-900 header with logo, demo badge and clock; one decision per screen, 76px pill buttons, a 6-column on-screen keypad of the booking alphabet, the QR frame with corner brackets and a slow scan line. Success shows the karcis feeding out (the printing motion) and returns to idle after 12 seconds.
- **TV display:** navy-900 field. Left: penanda, the called number up to 220px white, room and poli, doctor in light navy. Right: receipt rows per poli with the called number and the next number in muted light navy. A navy ticker rotates three messages. A new call flashes the left half with a coral tint twice and is spoken twice in id-ID.

### Penunjang surfaces (T4)
Approved proposal: `docs/desain/usulan-desain-t4.html` ("Jejak hasil"). Shared parts live in `packages/ui` (`jejak.tsx`, `.cap-j`/`.jejak-mini` in `karcis.css`).
- **Jejak (stamp trail):** five rows on the karcis below a perforation: Terdaftar, Diperiksa (worded per unit: "Sampel diambil" for lab, "Foto diambil" for radiology, "Pemeriksaan selesai" for MCU), Hasil diunggah, Divalidasi dokter, Terbit di HP. An inked stamp is a 34px navy ring with the step number, tinted ground #E9EEF7, uneven stroke (2.5/3/2/2.5px), an inner hairline ring, an offset ghost ring (the double strike) and its own tilt (-8, -12, -9, -11, -7°), multiply-blended. The next step is a dashed navy ring on navy-tint with "menunggu"; later steps are dashed gray. Time sits at the right in tabular ExtraBold (time only for today, date + time otherwise); a dashed connector joins the rings. A stamp that lands while the karcis is open plays the stamp drop (0.45s, scale 1.7→1 on overshoot); reduced motion shows it instantly. Navy only: coral stays for "giliran Anda" and the TERDAFTAR registration stamp.
- **Jejak mini:** five 10px dots (navy = done, hollow ring = pending) beside a worded status chip (terjadwal, diproses, divalidasi, terbit) in the results list.
- **Result slip (struk hasil):** a karcis with kop "Struk hasil · LAB-0412", validated-by line, then receipt rows per value. An out-of-range value is red ExtraBold and always carries the word chip "tinggi"/"rendah" plus "normal <range>" under it (never color alone). Radiology slips carry the impression as body text instead of values. The PDF is a separate action ("Buka PDF lengkap") through a short-lived signed link.
- **Payment karcis (MCU):** amount in display numerals, deadline with a live mm:ss countdown, QRIS rendered as a real QR of the payment string or the VA number as a receipt row; "Saya sudah membayar" is tonal (demo only).
- **Unit board:** lanes Belum datang · Hadir · Diperiksa · Selesai for lab, MCU, HD and rehab; radiology uses a machine × 30-minute grid (rows Rontgen/USG/CT, blocks navy-tint scheduled, navy-container present, gray done, dashed empty). The right column is "Menunggu unggah hasil" and turns into the upload form (PDF drop zone, value rows with normal/tinggi/rendah, impression, validating doctor). HD adds shift chips and a "Permintaan tukar jadwal" panel.
- **Validation desk:** queue of stubs (number, upload time, name·age, "N di luar normal" red chip) beside a white panel with the values table, impression, PDF file row with Pratinjau, an optional doctor's note, the 56px "Validasi & terbitkan" and tonal "Kembalikan ke petugas" (asks for a reason inline).
- **Rehab session card:** a 4-column grid of 44px holes; done holes are pressed in (meja fill, inset shadow), the scheduled one is a navy ring on navy-tint, the rest dashed gray with "pilih".

### Android app (apps/mobile, T5)
Approved proposal: `docs/desain/usulan-desain-t5.html` ("Satu hari kunjungan"). Expo + React Native Paper (Material 3), themed through Material color roles; the karcis, stub, penanda, stamp and jejak are drawn in the app, not taken from Paper.
- **Structure:** four destinations in the navigation bar (Beranda "Hari ini", Karcis, Hasil, Akun). New registrations start from one extended FAB "Daftar berobat" (56dp, 16dp radius, navy) that opens a bottom sheet listing the six services as a Material list with a 40dp icon well and a one-line description. Never an icon-tile grid.
- **Hari ini:** the day's karcis as session stubs ordered by time (time ExtraBold tabular, dotted leader, unit; name; dashed line; place and status chip), then an info row, then "Berikutnya".
- **Material roles:** primary #1C3968 / dark #B7C8E9; on-primary #FFFFFF / dark #0F1F3D; secondary-container #D6DEEE / dark #2B3D5E (on #DCE4F3); surface (counter) #E6EAF0 / dark #0E1626; surface-container (paper, lists) #FFFFFF / dark #1C2739; on-surface #111827 / dark #E8EDF5; on-surface-variant #3F4859 / dark #B9C3D3; outline-variant #D3D9E2 / dark #2C3A51; kop #1C3968 / dark #A9BDE4; tertiary #F37A74 in both (call penanda, Giliran Anda, TERDAFTAR stamp only); error #B3261E / dark #F2B8B5. No dynamic (wallpaper) color: hospital colors stay fixed. Theme follows the system, with an override in Akun → Profil & pengaturan.
- **Dark karcis:** the counter turns night navy and the paper dims to #1C2739 with the same torn edge; the paper shadow deepens to black at 30% and 45%.
- **Type:** Manrope embedded, mapped onto the Material type scale in sp so it follows the phone's font size (verified at 130%).
- **Ongoing queue notification (channel "Antrean"):** after check-in the karcis becomes a pinned notification on the lock screen. Title "N nomor lagi · Anda PD-012", body "Sedang dipanggil PD-009 · poli, ruang", a 12-segment progress row (navy filled up to the called number, the patient's own slot an outlined pill), the left caption "Check-in HH.MM" and the right "± N mnt lagi", actions "Lihat karcis" and "Arah ke ruang". At 3 left it sounds once; at "Giliran Anda" it switches to a heads-up with the coral chip, sound plus two vibrations; after the visit it becomes dismissible ("Selesai dilayani") and stops itself.
- **Push channels:** Antrean (high, sound + vibrate, may bypass Do Not Disturb), Perubahan jadwal (high), Hasil pemeriksaan (default, soft), Pengingat & tagihan (default, soft; H-1 at 19.00). Every notification carries the next-step action button(s). Copy comes from the same templates as the WA simulation.
- **Rel jam (proposal device):** a vertical clock rail with a dashed spine, tabular times, past stops filled navy, the current stop lifted on a white plate and the giliran stop in coral. It is used in the proposal document only, not inside the app.

### Notifications, reports, integration (apps/admin, T6)
Proposal: `docs/desain/usulan-desain-t6.html` ("Saat loket tutup"). These pages sit in the T3 staff rail, which gains "Laporan" and "Pengingat"; "WA demo" and "Integrasi" stay at the bottom of the rail.
- **Status colors added for system state:**
  - hijau #1E6B3A on #E3F1E7 means "Normal / Terkirim / Pulih / target tercapai".
  - merah #B3261E on #FBE7E5 means "Gangguan / Gagal", with a merah row wash #FDF6F5.
  - Status colors always carry an icon and words, never color alone. They never replace navy actions, and coral never marks system state.
- **Pengingat:** tabs "Akan dikirim / Terkirim hari ini / Gagal" with counts.
  - Each message is a white row: time in ExtraBold tabular, then name · service, then the channel line, then a status chip.
  - Group headers are sentence case in 12px 800 tinta-3, never tracked caps.
  - "Kirim sekarang (demo)" is the one filled navy button. It turns to a batal ground with aria-disabled when the queue is empty.
- **Laporan:**
  - **Targets:** proyek targets are bullet bars, not KPI tiles. Each has a navy fill on a batal track, a navy-900 tick at the target, and a hijau check line in words.
  - **Daily visits:** plain navy columns with 4px top radius, and a gap for closed Sundays.
  - **Breakdowns:** per-poli bars drawn in thermal dots (radial navy dots at 6px pitch). Payer and source use solid navy bars, each block with its own sublabel.
  - **Satisfaction:** a filled navy star icon from the sprite, never a ★ glyph.
  - **Data flag:** every figure carries the DATA DEMO badge.
  - **Print:** the A4 print layout drops the rail and buttons.
- **WA demo:**
  - Three panes: patient list with type filters, conversation on chat ground #EFEAE2, and selected-message detail (template code, variables, push trace timeline).
  - Bubble headers are sentence case in tinta-3.
  - Read ticks are navy.
- **Integrasi:**
  - The adapter table has Mode (Simulasi), success/fail counts, average latency and status. Per-row actions are "Uji" (outlined) and "Log" (tonal).
  - Retry pips: three 18×6 bars, gagal merah / ok hijau / pending garis.
  - Log lines show time in ExtraBold tabular, then the call, then the HTTP code chip.
  - Request/response is shown on a navy-900 code block.
  - "Uji koneksi" results print on a karcis.
  - "Simulasikan gangguan" is a filled navy button limited to IT and superadmin.
- **Jam 24 (proposal device):**
  - A 24-hour dial with the night arc 21.00–06.00 in solid navy-900 and a white band for counter hours 07.00–16.00.
  - Work stops are white dots with a colored ring (navy, merah for an outage, hijau for recovery). The lit stop fills and the hand turns clockwise to it.
  - A white center plate shows the hour, the day and the task chip.
  - The lit hour in the list is a patient stub with a torn left edge.
  - It is used in the proposal document only.

## Do's and Don'ts

### Do:
- **Do** set every slip on the counter gray (#E6EAF0) and let the white paper and its shadow carry the edge.
- **Do** write queue numbers in Manrope 800 with tabular numerals in near-black ink.
- **Do** use the label, dotted leader, value row for any key/value detail on a slip.
- **Do** keep every button navy (filled, tonal, outlined or text), 48px tall, one filled button per screen.
- **Do** pair every status color with words and every quota pip row with a count.
- **Do** keep Material 3 structure on Android: top app bar, navigation bar, outlined fields, snackbar.
- **Do** show the full logo only on navy-900; in the app bar show only the cropped mark.
- **Do** keep every rejection on a slip followed by a next step and a navy action.
- **Do** carry the amber MODE DEMO badge on every prototype screen.

### Don't:
- **Don't** use coral for buttons, links, icons, headings or decoration; never put white text on coral (2.7:1).
- **Don't** give slips a border or rounded corners; the torn edge is the shape.
- **Don't** use the karcis for things that are not slips (menus, settings, marketing blocks).
- **Don't** build a blue header over stacked rounded white cards, or an icon-tile grid of services.
- **Don't** set text below 12px, or patient-app body text below 16px.
- **Don't** put uppercase tracked lines above headings as decoration.
- **Don't** use hard offset shadows; depth is paper on a counter.
- **Don't** let a closed session disappear; show it gray with the next option.
