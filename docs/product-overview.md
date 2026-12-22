# Product Overview — PORTOFOLIO

**Created:** 2026-12-21  
**Status:** Active (M0–M3 Done)

## 1. Vision & Purpose
**PORTOFOLIO** is a dark interactive personal portfolio SPA for **Dewa Putu Putra Adnyana** (Telecommunications Engineering student at Telkom University). It showcases hands-on work in Computer Networks, Linux Server Infrastructure, SDN/QoS, Cybersecurity, and Web Development with tactile 3D/motion/audio interactions while keeping all content and persistence cleanly modularized for future Supabase integration.

## 2. Target Users & Roles
| Role | Description | Primary Workflows |
| :--- | :--- | :--- |
| `Visitor (Public)` | Recruiters, lecturers, peers, and collaborators | Explore Hero/3D Lanyard, About, Education/Experience timeline & 3D Glass Folder, Spotify embed, 4-tab Portfolio (`projects`, `certificates`, `achievements`, `tech`), Project Detail pages (`/project/:slug`), submit contact messages, and post/like guestbook comments |
| `Owner / Admin (Dewa)` | Portfolio owner and maintainer | Curate profile, experience, projects, certificates, and achievements in `src/data/*.ts`; planned `M5` admin moderation of guestbook comments & contact inbox via Supabase |

## 3. Core Scope (In-Scope)
- [x] **M0:** Core Portfolio SPA, Design System (`DESIGN.md`), 3D/Motion/Audio UX, `localStorage` persistence service (`storageService.ts`), & VibeCode Gate Harness.
- [x] **M1:** 3-Column About Me Cutout & Crosshair Iron Man Reveal (`profile-nobg.png` / `ironman-suit.png`).
- [x] **M2:** Realistic 3D Lanyard UI, Pendulum Physics & Scannable QR.
- [x] **M3:** Motion & Choreography (Preloader Curtain, GSAP ScrollTrigger, GlassFolder 3D, Micro-Interactions & Desktop Parallax).
- [ ] **M4:** Content & Media Finalization (live/repo URLs, certificates, achievements).
- [ ] **M5:** Supabase Persistence & RLS Moderation (migrate `src/services/storageService.ts` from `localStorage` to Supabase PostgreSQL + Storage + RLS).

## 4. Non-Goals (Out of Scope for V1)
- Multi-user CMS or full blogging/article publishing engine.
- Visitor authentication / user account registration.
- E-commerce, invoicing, or payment flows.
