# SKILLS_100_MASTER_PLAYBOOK.md — Top 100 GitHub Agent Skills Applied to Yiğit Narin · CB VIP Ankara
> Synthesized from `vercel-labs/skills`, `anthropics/skills`, `obra/superpowers`, `pbakaus/impeccable`, `emilkowalski/skills`, `Leonxlnx/taste-skill`, `VoltAgent/claude-code-skills`, `travisvn/awesome-claude-skills`, and `skills.sh` (with strict zero-untrusted-script security hygiene).

## Pillar 1 — Motion Engineering & Micro-Interactions (Skills 1–10)
1. `emilkowalski/emil-design-eng` · 2. `emilkowalski/sonner-toast-patterns` · 3. `emilkowalski/vaul-drawer-physics` · 4. `framer-motion-spring-curves` · 5. `gsap-scrolltrigger-craft` · 6. `compositor-only-animations` · 7. `reduced-motion-compliance` · 8. `scroll-progress-hairlines` · 9. `tactile-micro-press` · 10. `webgl-cinema-choreography`
- **Applied:** `static/css/nexa-craft-polish.css?v=2` (`cubic-bezier(0.23,1,0.32,1)`, `#nxaScrollProgress`, `.nxa-sonner-toast`), `static/js/nexa-craft-motion.js?v=2` (`window.nxaToast`), and 5-module IMAX V7 3D WebGL Earth intro (`nexa-intro-*.js`).

## Pillar 2 — Anti-AI-Slop, Typography & Design Tokens (Skills 11–20)
11. `pbakaus/impeccable` · 12. `impeccable/typeset` · 13. `impeccable/layout` · 14. `impeccable/colorize` · 15. `impeccable/critique` · 16. `impeccable/audit` · 17. `anthropics/frontend-design` · 18. `nextlevelbuilder/ui-ux-pro-max` · 19. `tailwindlabs/tailwind-v4-tokens` · 20. `shadcn/shadcn-ui-primitives`
- **Applied:** `DESIGN.md` token contract, 8px spacing scale, `text-wrap: balance/pretty`, `font-variant-numeric: tabular-nums`, Obsidian + Champagne Gold palette, and dark/light contrast parity across `site.html`, `alici_paneli.html`, and `projeler.html`.

## Pillar 3 — Art Direction & Multi-Viewport Browser QA (Skills 21–30)
21. `Leonxlnx/taste-skill` · 22. `taste/learn-taste` · 23. `taste/editorial-grid` · 24. `taste/squint-test` · 25. `taste/responsive-390px` · 26. `taste/1440px-desktop-qa` · 27. `taste/collision-detector` · 28. `taste/above-the-fold-lcp` · 29. `taste/real-photography-guard` · 30. `taste/dark-light-parity`
- **Applied:** Live Chromium multi-viewport verification (`1440×900` + `390×844`) fixing `#nxaQuickVipDock` collision, hero showcase truncation, AI search padding, and `/projeler` dark/light scrolled navbar contrast.

## Pillar 4 — Core Web Vitals & Frontend Performance (Skills 31–40)
31. `vercel-labs/react-best-practices` · 32. `core-web-vitals-lcp` · 33. `core-web-vitals-cls` · 34. `core-web-vitals-inp` · 35. `content-visibility-auto` · 36. `async-image-decoding` · 37. `lazy-image-loading` · 38. `gzip-dynamic-compression` · 39. `immutable-static-caching` · 40. `webgl-dpr-budgeting`
- **Applied:** `content-visibility: auto`, auto `decoding="async"` + `loading="lazy"`, `PerformanceObserver` (`window.__NXA_VITALS__`), GZIP + `Vary: Accept-Encoding`, `Cache-Control: public, max-age=604800, immutable` on `?v=` assets & 3D textures.

## Pillar 5 — PWA, Offline Resilience & Native Feel (Skills 41–50)
41. `pwa-manifest-expert` · 42. `service-worker-swr` · 43. `offline-static-shell` · 44. `mobile-safe-area-insets` · 45. `ios-16px-zoom-guard` · 46. `touch-target-44px` · 47. `mobile-bottom-nav-ergonomics` · 48. `installable-web-app` · 49. `theme-color-sync` · 50. `zero-overflow-x-guard`
- **Applied:** `static/manifest.json`, `static/sw.js` (stale-while-revalidate static cache), `<link rel="manifest">` on `site.html` & `alici_paneli.html`, `42px+` mobile touch targets, `overflow-x: clip`.

## Pillar 6 — Accessibility (WCAG 2.1 AA) & Inclusive UX (Skills 51–60)
51. `vercel-labs/web-design-guidelines` · 52. `wcag-aa-contrast-audit` · 53. `skip-to-content-link` · 54. `aria-live-polite-toasts` · 55. `keyboard-focus-visible` · 56. `keyboard-slash-search` · 57. `escape-modal-dismiss` · 58. `prefers-contrast-more` · 59. `semantic-landmarks` · 60. `screen-reader-labels`
- **Applied:** Auto-injected `.nxa-skip-link` (`İçeriğe Atla`), `aria-live="polite"` Sonner stack, `/` keyboard search shortcut, `:focus-visible` gold ring, `prefers-contrast: more`.

## Pillar 7 — Security, OWASP Hardening & Supply-Chain Safety (Skills 61–70)
61. `trailofbits/static-analysis` · 62. `owasp-top-10-audit` · 63. `security-headers-hardening` · 64. `permissions-policy-lock` · 65. `noopener-noreferrer-guard` · 66. `xss-html-escaping` · 67. `sql-parameterized-queries` · 68. `secret-masking-policy` · 69. `supply-chain-skill-vetting` · 70. `rate-limit-protection`
- **Applied:** `Permissions-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` in `app.py`, auto `rel="noopener noreferrer"` in `nexa-craft-motion.js`, parameterized SQLite in `nexa_buyer_matcher.py`, masked Telegram tokens.

## Pillar 8 — Observability, SRE & API Engineering (Skills 71–80)
71. `sre-healthz-readiness` · 72. `real-user-vitals-observer` · 73. `structured-json-api` · 74. `graceful-fallback-design` · 75. `sqlite-wal-tuning` · 76. `notification-deduplication` · 77. `background-job-streaming` · 78. `idempotent-webhook-dispatch` · 79. `circuit-breaker-resilience` · 80. `api-error-envelope`
- **Applied:** `GET /api/healthz` readiness probe, `window.__NXA_VITALS__`, SQLite WAL mode + `UNIQUE(buyer_id, listing_id)` Telegram deduplication, graceful WebGL post-FX fallback.

## Pillar 9 — SEO, GEO (AI Search) & Conversion Optimization (Skills 81–90)
81. `claude-seo-audit` · 82. `geo-ai-search-llms-txt` · 83. `json-ld-schema-markup` · 84. `opengraph-whatsapp-cards` · 85. `page-cro-friction-removal` · 86. `personalized-url-greeting` · 87. `instant-match-feedback` · 88. `copywriting-luxury-tone` · 89. `social-proof-authority` · 90. `whatsapp-crm-funnel`
- **Applied:** JSON-LD `RealEstateAgent`/`Service` on `alici_paneli.html`, WhatsApp OpenGraph preview cards, `?ad=...` personalized VIP greeting, 4-step 45-second Buyer Portal + instant CB VIP match scoring + CRM WhatsApp link generator.

## Pillar 10 — Superpowers TDD, Multi-Agent Swarms & DevOps (Skills 91–100)
91. `obra/superpowers` · 92. `superpowers/tdd-gate` · 93. `superpowers/systematic-debugging` · 94. `vercel-labs/webapp-testing` · 95. `playwright-e2e-verification` · 96. `git-workflow-semantic-commits` · 97. `zero-conflict-swarm-orchestration` · 98. `anthropics/web-artifacts-builder` · 99. `vercel-labs/find-skills` · 100. `continuous-daily-tracker-ci`
- **Applied:** Multi-agent specialist swarms, `tests/test_buyer_matcher.py` (13 tests), `tests/test_20_skills_audit.py` (6 tests), `tests/test_100_skills_gate.py`, and `.github/workflows/vip_daily_portfolio_tracker.yml`.
