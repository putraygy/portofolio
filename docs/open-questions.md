# Open Questions — PORTOFOLIO

List unresolved product, content, or technical questions here. Resolve them and move the final choice into `docs/decisions.md` before coding the affected milestone.

## Open
- [ ] **OQ-001:** URL GitHub profil di `src/data/profile.ts` sudah terpasang ke `https://github.com/putraygy` (`@putraygy`) dan `liveUrl` sudah terpasang ke `https://suryagrafika.netlify.app/`; tinggal `repoUrl` pada proyek `ud-surya-grafika-company-profile` di `src/data/portfolio.ts` yang masih placeholder (`#`).
- [ ] **OQ-002:** Array `certificates` di `src/data/portfolio.ts` sudah berisi 3 sertifikat (`Overview of AI`, `CCNA: Introduction to Networks`, `MikroTik Certified Network Associate (MTCNA)`) dengan aset di `public/assets/certificates/`. Array `achievements` saat ini masih kosong (`[]`) menunggu aset dan data penghargaan untuk `M4` (`portraitMain` / `portraitAlt` sudah diperbarui ke `/assets/profile-nobg.png` & `/assets/ironman-suit.png`).
## Resolved
- [x] **OQ-003 (Resolved 2026-12-22 -> ADR-005):** Supabase Cloud project `portofolio` (`ap-southeast-1`, Free plan) dipakai untuk `M5`, moderasi MVP melalui Supabase Studio Dashboard (`M5e` `/admin` dilewati), dan anti-spam awal memakai `CHECK` constraint DB + hidden honeypot field.
