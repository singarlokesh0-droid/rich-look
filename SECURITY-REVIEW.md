# RICH LOOK Security Review

## Executive summary

The repository received a static security review covering 18 control areas plus dependency and build verification. The original dependency scan reported six vulnerabilities (1 critical, 4 high, 1 moderate). The affected dependency tree has been updated and the current full and production-only `npm audit` runs report zero vulnerabilities.

The critical Next.js advisory included a Windows-hosted App Router RCE condition. The production deployment host could not be verified, so exposure of the former version in production is unknown. The application now uses Next.js 15.5.29. A TOTP enrollment/challenge gate and AAL2 check have been added to the admin route, and `is_admin()` now requires AAL2. Existing databases must apply the new migration and live Supabase MFA configuration must be enabled before this protection can be verified.

No Supabase project credentials or live database were available. Database policies, authentication provider settings, ownership enforcement, storage rules, and account flows could not be exercised against a real backend.

Recorded outcome across the 18 control areas: 4 FIXED, 2 PASS, 9 NEEDS CONFIGURATION, and 3 NOT TESTED. There are no remaining npm advisories in the current dependency tree. Production security is not fully verified until the deployment and Supabase actions below are completed.

### Severity summary

- Critical: 1 dependency vulnerability found and fixed; none remain in the current dependency audit.
- High: 4 dependency vulnerabilities found and fixed. Admin MFA and authentication throttling still require live Supabase configuration and verification.
- Medium: 1 dependency vulnerability found and fixed. Several database, storage, and deployment controls remain unverified.
- Low: 0 dependency vulnerabilities reported.
- Vulnerabilities fixed: all 6 findings from the original npm audit; dependency audit now reports 0.
- Vulnerabilities unresolved: no known dependency advisory remains. Live database authorization, MFA enforcement, authentication abuse controls, and deployment configuration are not yet verified.

## Results

| # | Severity | File / area | Status | Finding and verification |
|---|---|---|---|---|
| 1 | Critical | `package.json`, `package-lock.json` | FIXED | Next.js 14.2.35 was in an advisory-affected range, including a Windows-hosted App Router RCE advisory (GHSA-p293-qw3h-jr36). Updated Next.js and `eslint-config-next` to 15.5.29. Production deployment OS was not verifiable. |
| 2 | High | Dependency tree (`postcss`) | FIXED | PostCSS advisories were inherited through Next.js. Added a compatible override to PostCSS 8.5.34. `npm audit` and `npm audit --omit=dev` both report zero vulnerabilities. |
| 3 | High / Moderate | Dependency tree (`glob`, `minimatch`) | FIXED | The vulnerable ranges reported by the original audit are no longer present in the resolved dependency tree after the Next.js/ESLint upgrade. Full `npm audit` reports zero vulnerabilities. |
| 4 | Medium | `next.config.mjs` | FIXED | Added and verified `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Permissions-Policy`; disabled the `X-Powered-By` header. A production response returned the configured headers. |
| 5 | Low | `.next/static` production output | PASS | Inspected the production static output; no browser source maps were present. |
| 6 | Medium | Environment/configuration | PASS | Reviewed the checked-in environment template and configuration. It contains placeholders, not actual credentials; the review found no service-role key. This is not a full secret-history scan. |
| 7 | High | Supabase RLS / database policies | NOT TESTED | SQL files contain RLS and admin/owner-scoped policy mechanisms, but the live database’s applied schema and policies could not be verified. |
| 8 | High | Admin authorization and customer BOLA | NOT TESTED | Authorization is intended to be enforced through Supabase policies/functions; cross-account access and privilege escalation were not tested against a configured project. |
| 9 | High | `components/admin-mfa-gate.tsx`, `components/admin-dashboard.tsx`, `database/schema.sql`, `database/admin-mfa.sql` | NEEDS CONFIGURATION | Added admin-only TOTP enrollment/challenge and dashboard gating. The database `is_admin()` function now requires an AAL2 JWT claim. Enable TOTP in Supabase Auth and apply `database/admin-mfa.sql` to existing databases; live enrollment and RLS enforcement could not be tested here. |
| 10 | High | Authentication throttling | NEEDS CONFIGURATION | Supabase Auth provider-side rate limits and abuse protections could not be inspected. There is no verified server-side application limiter in the available local configuration. Configure and test provider-side limits/CAPTCHA as appropriate. |
| 11 | High | Password, reset, and session settings | NEEDS CONFIGURATION | Password storage and authentication are delegated to Supabase Auth. Hashing, reset-token policy, expiry, email/phone verification, and session settings require verification in the live project. |
| 12 | Medium | CSRF / CORS / token handling | NEEDS CONFIGURATION | No first-party API route surface was identified in the project inventory. Supabase allowed origins and deployed session behavior could not be verified. The browser Supabase SDK uses its normal client session persistence; no HttpOnly server session was verified. |
| 13 | High | SQL injection | NOT TESTED | No live database was available for malformed-input or query testing. Database functions and policies must be exercised in the configured project before claiming this control passes. |
| 14 | High | XSS | NOT TESTED | No adversarial stored/reflected/DOM payload tests were run. The build is not evidence that user-generated content is safe. |
| 15 | Medium | `lib/image-optimization.ts`, `components/admin-dashboard.tsx`, Storage bucket policies | NEEDS CONFIGURATION | Uploads now accept a constrained raster source MIME set, decode and rasterize images before upload, use generated object paths, and retain the bucket size/MIME restrictions in the schema. Live bucket configuration and adversarial content/storage tests remain unverified. |
| 16 | Medium | SSRF | NOT TESTED | No authorized local SSRF test was run. Do not accept user-controlled fetch destinations without server-side destination and redirect validation. |
| 17 | Medium | CSP / HSTS / deployment CORS | NEEDS CONFIGURATION | A CSP and HSTS policy were not added because deployment origins, Supabase hostnames, and HTTPS topology are not configured here. Set and test these at deployment; do not copy a restrictive CSP without validating the storefront integrations. |
| 18 | Medium | Payment/webhook verification | NEEDS CONFIGURATION | No real online payment gateway or webhook credentials are configured. Do not enable online payment flows until server-side amount validation and signature verification are implemented and tested. |

## Authentication and database notes

- There is no `Auth.jsx`; the customer authentication implementation is in `components/auth-form.tsx` and `components/password-reset-form.tsx`. Authentication failures now use generic messages that do not disclose whether an email address or phone number exists.
- Supabase Auth performs customer authentication. The local project has no configured Supabase environment, so successful authentication, password reset, session expiry, rate limits, phone verification, and authorization could not be retested.
- The SQL schema and migrations define RLS and scoped account/order operations, but repository SQL is not proof that those policies have been applied to production.
- Administrator TOTP enrollment and challenge are implemented in the app, and admin database authorization checks AAL2. Enable TOTP in Supabase Auth, apply `database/admin-mfa.sql` to existing databases, and test with a real administrator before production use.
- Never put a Supabase service-role key or other privileged secret in a `NEXT_PUBLIC_*` variable or browser bundle.

## Dependency and application verification

- Original dependency audit: 6 reported vulnerabilities (1 critical, 4 high, 1 moderate).
- Current `npm audit`: 0 vulnerabilities.
- Current `npm audit --omit=dev`: 0 vulnerabilities.
- `npm run build`: passed after upgrading Next.js. Dynamic route parameters were updated for the Next.js 15 API. Existing CSS autoprefixer and `<img>` optimization warnings remain; they did not fail the build.
- `npm run typecheck`: passed.
- `npm run lint`: passed with existing `<img>` optimization warnings.
- Production HTTP check: returned 200 and the configured security headers.
- Production source-map check: no `.map` files found under `.next/static`.
- No live authentication, database, storage, payment, or cross-customer authorization tests were possible.

## Files changed for this review

- `package.json`, `package-lock.json`
- `next.config.mjs`
- `app/orders/[id]/page.tsx`, `app/product/[slug]/page.tsx`, `app/shop/[category]/page.tsx`
- `components/admin-dashboard.tsx`, `components/admin-mfa-gate.tsx`
- `components/auth-form.tsx`, `components/password-reset-form.tsx`
- `database/schema.sql`, `database/admin-mfa.sql`
- `lib/image-optimization.ts`
- `README.md`
- `SECURITY-REVIEW.md`

## Environment variables and manual actions

The local template documents:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_URL`

These are configuration placeholders; no actual values were present in the reviewed workspace. Configure them in the deployment environment. The Supabase anon key is intended for browser use only when database RLS is correctly configured. Do not expose service-role keys.

Before production:

1. Apply and verify all current database schema and account/order migrations; test RLS with customer, unauthenticated, and administrator identities.
2. Implement administrator MFA enrollment/challenge and enforce AAL2 in privileged database operations.
3. Configure and test Supabase Auth rate limits, CAPTCHA/abuse controls, password policy, reset behavior, and session lifetime.
4. Configure allowed origins, HTTPS, HSTS, and a CSP compatible with the real storefront and Supabase domains.
5. Test upload restrictions and storage policies using safe local test files.
6. Keep online payments disabled until a real gateway, server-side price/stock validation, and webhook-signature verification are configured.
7. Rotate any credentials that may have been exposed outside the reviewed workspace.

## Scope and limitations

This review did not attack external systems or perform destructive tests. It was limited to the local repository, dependency metadata, production build output, and a local production HTTP response. It is not a penetration test or a guarantee of security. Deployment configuration, live Supabase policies, provider-side controls, customer data isolation, and payment integrations remain unverified.
