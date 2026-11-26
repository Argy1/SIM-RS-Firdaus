---
version: 1
slug: "docs-desain-usulan-desain-t5-html"
primary_target: "docs/desain/usulan-desain-t5.html"
related_targets: []
---

# Surface: Usulan desain T5 · aplikasi Android (docs/desain/usulan-desain-t5.html)

Scope: static HTML design proposal for T5 "Aplikasi Android" of Firdaus Care: the Expo (React Native) Android patient app with all 31 patient screens native, a pinned ongoing queue notification on the lock screen, push for four event types (giliran, jadwal berubah/dokter cuti, hasil terbit, pengingat & tagihan), light and dark themes following the phone. Mode: Read (the document) presenting Operate surfaces. World inherited from DESIGN.md ("Karcis Antrean"), themed through Material 3 roles.
Audience: the intern who approves before T5 coding; hospital management in the presentation.
Confirmed: Expo as planned (not Flutter); all patient screens native; ongoing notification for the live queue; all four push types; dark theme follows system.
Unresolved: Firebase (FCM) account for push while the app is closed; whether the ongoing notification runs as a foreground service during the wait.

## Direction contract

THESIS: The app follows one patient day on a clock rail: pengingat 19.00 the evening before (Selasa), berangkat, check-in, "3 nomor lagi" pinned on the lock screen, giliran, jadwal berubah, hasil terbit. Each time stop shows the Android surface where that moment happens (lock screen, heads-up, app screen). It refuses the category default of a blue-header home with a service icon grid and a feature list of screenshots.

OWN-WORLD: Inherited Karcis Antrean: counter gray #E6EAF0, white zigzag karcis, ink #111827 tabular numbers, navy #1C3968 actions, navy-900 #0F1F3D lock screen and dark counter. New component: the rel jam (vertical clock rail, dashed spine, tabular times, past stops filled navy, current stop lifted on a white plate, giliran stop coral). Android notification rendered as Material surface with segmented queue progress. Dark theme: navy-night counter, dimmed paper karcis, navy-wadah filled buttons. Coral only for the call penanda, "Giliran Anda" and the registration stamp.

STORY: The reader scrubs the day on the rail and watches the phone change to each moment, reads the ongoing notification's states, the four push channels, the app's four destinations holding all 31 screens, the BPJS booking flow, light vs dark, the Material mapping, and ends at the approval sheet.

FIRST VIEWPORT: Left: lockup, headline "Satu hari bersama Firdaus Care.", two-sentence lead, status slip (Struktur, Platform Android · Expo · Material 3, 31 layar native, notifikasi menempel, tema ikut HP). Center: the rel jam with seven stops (19.00 Selasa, 07.10, 07.58 check-in, 09.25, 09.44 giliran, 09.47 hasil, 13.10 jadwal), 09.25 lit. Right: the phone at real scale showing the lock screen at 09.25 with the ongoing "3 nomor lagi · Anda PD-012" notification. No primary action; decisions sit at the end.

FORM: Satu hari kunjungan, position 7 on my ordered surface list (dealt lead). seed:170b761715ee284e. Signature move: the rel jam is a scrubber; choosing a stop (click, arrow keys, or "Putar hari") swaps the phone to that moment with a short shared-axis slide, and on the 09.25 stop the ongoing notification ticks PD-010, PD-011 toward "Giliran Anda"; reduced motion swaps instantly.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
