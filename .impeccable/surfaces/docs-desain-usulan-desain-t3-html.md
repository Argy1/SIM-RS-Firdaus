---
version: 1
slug: "docs-desain-usulan-desain-t3-html"
primary_target: "docs/desain/usulan-desain-t3.html"
related_targets: []
---

# Surface: Usulan desain T3 · admin, kiosk, display (docs/desain/usulan-desain-t3.html)

Scope: static HTML design proposal for the staff surfaces of Firdaus Care: admin web (Antrean poli, Dashboard, Loket admisi, Jadwal & cuti), lobby check-in kiosk (K1–K4), waiting-room TV display (D1). Mode: Read (the document) presenting Operate surfaces. World inherited from DESIGN.md ("Karcis Antrean"); no new palette or type.
Audience: the intern who approves before T3 coding; hospital management in the presentation.
Confirmed: all four admin screens matter for the demo; admin must work on PC (≈1366×768) and tablet landscape; kiosk hardware undecided → portrait standing kiosk (1080×1920) assumed.
Unresolved: kiosk hardware; TV size per floor.

## Direction contract

THESIS: The staff desk is made of the same karcis the patient holds: the nurse works a board of patient stubs that travel Belum check-in → Menunggu → Dipanggil → Selesai, and one navy button calls the next number. It refuses the category default of a sidebar admin template with KPI tiles over a data table.

OWN-WORLD: Inherited Karcis Antrean: counter gray #E6EAF0 ground, white zigzag stubs, ink #111827 tabular numbers, navy #1C3968 actions, navy-900 #0F1F3D navigation rail and TV field, coral #F37A74 only for the "sedang dipanggil" marker and the called stub, Manrope throughout. Staff surfaces add a compact Material-style navigation rail (icon + label, navy-container pill) that works by mouse and touch.

STORY: The reader recognises the karcis from T2 on the kiosk, sees the nurse's board call the next patient and the TV follow, then the admission desk resolving a duplicate record, the leave flow notifying affected patients, the management day summary, and ends at the approval sheet.

FIRST VIEWPORT: Left: headline "Meja petugas dari karcis yang sama", two-sentence lead, status slip (struktur dipilih: Papan antrean karcis · PC & tablet · kiosk tegak). Right: the lobby kiosk at portrait scale showing check-in success with the printed karcis. Primary action: none on a document; the decisions sit at the end.

FORM: Papan antrean karcis, position 1 on my ordered surface list (dealt third; chosen by the user). seed:030733d03ee1b90a. Signature move: "Panggil berikutnya" moves the next stub from Menunggu into Dipanggil, the called number swaps in the header and on the TV; static before-state by default, plays on click; reduced motion swaps instantly.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
