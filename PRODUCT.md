# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

The patient app for Android follows native Android (Material) conventions. The patient web, admin web, kiosk, and TV display are web surfaces with their own branded look. Both come from one product and share brand color, terminology, and data. iOS is not built for the prototype.

## Stack

- Monorepo: pnpm + Turborepo, TypeScript everywhere.
- API: NestJS + Prisma + PostgreSQL. Built in T0–T1.
- Patient web, admin web, kiosk, and display: Next.js (App Router) + Tailwind + shadcn/ui.
- Android app: Expo (React Native) + Expo Router, distributed as an APK.
- Recorded in `docs/05-arsitektur-dan-stack.md`.

## Users

- **Patients of Firdaus Hospital, Jakarta Utara, of all ages, including the elderly.** They use the app to register for outpatient visits (18 specialist clinics, Poli Eksekutif, Sunday Clinic) and supporting services (lab, radiology/CT, hemodialysis, MCU, rehab) from home. On the visit day they use it to follow their queue.
- **Family members (account holders).** One account manages several patients: self, spouse, children, parents. Children and many elderly patients are registered by someone else.
- **Payers.** BPJS Kesehatan (national health insurance) is a major share of visits. BPJS patients need an active membership plus a valid referral (rujukan) or control letter (surat kontrol). The rest are general (cash) or private insurance patients.
- **Hospital staff.** Admission desk, clinic nurses who call the queue, supporting-unit staff, management, and IT. They use the admin web, the kiosk, and the TV display.
- **Presentation audience.** Hospital management, who will decide whether to approve the system for real integration.

## Product Purpose

Firdaus Care lets patients register, check in, and follow their queue without standing in line at the admission counter. Patients can:

- see real doctor schedules and remaining quota;
- get a booking code, QR, and queue number with an estimated time;
- check in at a kiosk;
- receive WhatsApp and push updates when the doctor is on leave, when their turn is near, and when results are ready.

The deliverable is a **prototype for a management presentation**. All integrations (SIMRS, BPJS VClaim and Antrean, SATUSEHAT, payment, WhatsApp) are simulated behind adapters, so they can be switched to the real ones after approval.

Proposed success measures:

- at least 50% of registrations online;
- at least 40% shorter admission waiting time;
- under 10% no-show;
- at least 95% BPJS task-ID compliance.

## Positioning

- One hospital-owned channel for all outpatient and supporting services.
- Wired to the hospital's own SIMRS and to the BPJS queue (Mobile JKN task IDs), with the live queue on the TV and the kiosk.
- Generic booking apps and Mobile JKN cannot show this hospital's real quotas, queue calls, and results in one place.

## Operating Context

- **Patients:**
  - use phones on mobile data, often outdoors or in a busy waiting room;
  - many are older or less tech-confident;
  - BPJS rules (referral validity of 90 days, control-letter dates, membership status) cause frequent rejections, which must be explained plainly.
- **Visit day:** scan QR at the kiosk, get a queue number, watch the TV display and the app until "Giliran Anda", see the doctor.
- **Demo setting:** laptop (admin), Android phone (patient app), TV or second screen (display + kiosk), shown live to management. Every screen carries a "MODE DEMO" marker.

## Capabilities and Constraints

- Built so far (API):
  - OTP login for patients; username/password login for staff;
  - family profiles and linking existing patients (NIK / No. RM / No. BPJS + date of birth);
  - session availability with JKN/non-JKN online quotas;
  - poli booking with BPJS validation, cancellation, and rescheduling;
  - notifications, and integration status.
- Business rules are in `docs/03-aturan-bisnis.md`:
  - registration opens H-30;
  - 1 booking per clinic per day; maximum 3 active bookings;
  - cancellation up to 2 hours before;
  - queue format `PDA-012`;
  - Poli Eksekutif and Sunday Clinic are not covered by BPJS.
- Patient-facing terms: "Daftar Berobat" (not "booking"), "Tiket", "Giliran Anda", "Kode booking".
- UI language is Indonesian.
- Open: final queue/kiosk hardware; exact room locations (placeholders for now).

## Brand Commitments

- Name: **Firdaus Care** (app), for **Firdaus Hospital** (PT Prisindo Mitra Utama).
- Hospital identity from rsfirdaus.com:
  - navy `#1C3968`, coral `#F37A74`;
  - font Manrope;
  - tagline "#melayanikebahagiaanmu".
- The user approved using the **official Firdaus Hospital logo** in the prototype (24 November 2026).

## Evidence on Hand

Real data from rsfirdaus.com, collected 24 November 2026 and stored in `apps/api/prisma/seed/data/`:

- 18 clinics, 49 doctors, and their weekly schedules, including Poli Eksekutif and Sunday Clinic;
- 6 MCU packages with real prices;
- 24 insurance partners.

Patient data is **entirely fictitious**. Lab, radiology, HD, and rehab prices are placeholders.

There are no testimonials, usage statistics, or ratings, and none may be invented.

## Product Principles

1. **Clarity for every age.** A first-time elderly user must be able to finish registration without help.
2. **The queue is the product on visit day.** Queue number, current call, and time estimate outrank everything else.
3. **Never a dead end.** Every rejection (inactive BPJS, full quota, expired referral) states the reason and offers the next step.
4. **Honest simulation.** The demo clearly marks what is simulated while showing that the system is ready to connect.

## Accessibility & Inclusion

- Minimum 16px body text in the patient app.
- Large touch targets (at least 48dp on Android).
- WCAG AA contrast, for elderly users and outdoor use.
- Plain Indonesian.
- Nothing may depend on color alone.
