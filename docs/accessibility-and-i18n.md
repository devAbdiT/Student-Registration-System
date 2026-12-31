# Accessibility (WCAG 2.2 AA), i18n & Mobile Notes (Phase P11)

## Internationalization (English, Amharic, Afaan Oromo)
- Translation catalogs:
  - `src/lib/i18n/messages/en.json` (source of truth)
  - `src/lib/i18n/messages/am.json` (**starter draft — please review native Amharic wording**)
  - `src/lib/i18n/messages/om.json` (**starter draft — please review native Afaan Oromo wording**)
- Automatic fallback to English if any key is missing (`src/lib/i18n/index.ts`).
- `LanguageSwitcher` component (`src/components/shared/language-switcher.tsx`) stores the selected locale in a `jit_locale` cookie (`SameSite=Lax`).
- **Ethiopian time & calendar:** `formatDateWithEthiopianOption()` (`src/lib/services/ethiopian-calendar.ts`) uses the built-in `Intl.DateTimeFormat` API (`Africa/Addis_Ababa`, `calendar: "ethiopic"`) with **zero extra JavaScript dependencies**.

## WCAG 2.2 AA Review — Issues Checked & Fixed
| Area | Status / Fix |
| --- | --- |
| Keyboard navigation | Skip link (`Skip to main content`) in `src/app/layout.tsx`; visible `2px` focus outline on `:focus-visible` in `src/app/globals.css`. |
| Color contrast (>= 4.5:1) | Automated Vitest check (`src/lib/services/__tests__/i18n-a11y.test.ts`) verifies primary (`#0f2a4a`), accent (`#0369a1`), error (`#b91c1c`), success (`#15803d`), and muted text (`#475569`) against white. |
| Motion sensitivity | Added `@media (prefers-reduced-motion: reduce)` in `src/app/globals.css`. |
| Form labels & screen readers | Verified explicit `<label>`, `aria-label`, and `role="alert"` on new forms (language switcher, 2FA banner, preferences). |
| Print layout | Added `@media print` rules in `src/app/globals.css` hiding nav/sidebar/buttons and rendering crisp full-width bordered tables for timetables and reports. |

## Low-Bandwidth & Installable Web App (PWA)
- `public/manifest.json` + `viewport.themeColor: "#0f2a4a"` make the app installable on mobile phones.
- `public/sw.js` caches **only** `/manifest.json` and immutable `/_next/static/*` assets — it **explicitly bypasses** `/api/*`, `/dashboard/*`, and `/verify/*` so private student data is never cached.
- All data tables wrap in `overflow-x-auto` for clean phone/tablet scrolling.
