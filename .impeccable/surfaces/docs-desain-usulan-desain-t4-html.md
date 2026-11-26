---
version: 1
slug: "docs-desain-usulan-desain-t4-html"
primary_target: "docs/desain/usulan-desain-t4.html"
related_targets: []
---

# Surface: Usulan desain T4 · layanan penunjang (docs/desain/usulan-desain-t4.html)

Scope: static HTML design proposal for T4 "Penunjang" of Firdaus Care: patient flows for MCU (with simulated payment), radiologi & CT (referral upload, time slots, contrast prerequisite), laboratorium (self-request or referral, no time slot), hemodialisa (routine schedule, confirm, swap request) and rehab medik (session package); results in the patient account; staff surfaces for penunjang units (unit board, upload result, doctor validation). Mode: Read (the document) presenting Operate surfaces. World inherited from DESIGN.md ("Karcis Antrean").
Audience: the intern who approves before T4 coding; hospital management in the presentation.
Confirmed: all four patient flows shown in detail; two-step validation (unit staff uploads, responsible doctor validates, then patient notified); results shown as a value summary slip plus the full PDF.
Unresolved: real lab/radiology prices (only MCU prices come from rsfirdaus.com); which doctor validates per unit.

## Direction contract

THESIS: Every penunjang examination is one karcis that travels five dated stamps: Terdaftar, Diperiksa, Diunggah, Divalidasi dokter, Terbit di HP. The patient always knows where their result is; staff move the same karcis forward. It refuses the category default of a service icon grid plus a flat "Hasil Lab" PDF list.

OWN-WORLD: Inherited Karcis Antrean: counter gray #E6EAF0, white zigzag karcis, ink #111827 tabular numbers, navy #1C3968 actions, navy-900 #0F1F3D rail. New component: the jejak (stamp trail), round navy ink stamps rotated -10° with the time beside them, dashed connector, pending stamps as dashed outlines. Result slip: receipt table with value, reference range, and out-of-range values in red with the word "tinggi/rendah". Coral stays only for the TERDAFTAR registration stamp and "giliran Anda".

STORY: The reader sees a lab karcis mid-journey on the patient's phone, presses "Validasi & terbitkan" at the doctor's desk and watches the last two stamps land on the phone, then walks MCU with payment, radiologi & CT with referral and slot, lab, HD & rehab, the unit staff board and upload, and ends at the approval sheet.

FIRST VIEWPORT: Left: lockup, headline "Setiap hasil punya jejak.", two-sentence lead, status slip (struktur dipilih: Jejak hasil · validasi dua langkah · ringkasan + PDF). Right: the patient phone at real scale showing the Lab karcis with five stamps, three inked with times, the fourth pending. No primary action on a document; decisions sit at the end.

FORM: Jejak hasil, position 3 on my ordered surface list (dealt lead). seed:ef0f1f40ec41e204. Signature move: on the validation desk, "Validasi & terbitkan" stamps step 4 then step 5 on the phone (stamp lands with a short scale-down and ink), the result slip unlocks, and a WhatsApp notice slides in; static before-state by default, plays on click; reduced motion swaps instantly.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
