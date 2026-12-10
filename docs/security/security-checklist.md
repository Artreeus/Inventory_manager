# ICT-AMS Security Checklist & Residual Risk Register

## Implemented Controls
1. **Authentication & Sessions**
   - Password hashing via Node `crypto.scrypt` with random 16-byte salts and `crypto.timingSafeEqual`.
   - Opaque 256-bit session tokens stored SHA-256 hashed in PostgreSQL (`sessions`), delivered in `HttpOnly`, `SameSite=Lax`, `Secure` (production) cookies.
   - Login rate limiting (per IP and per email), 5-attempt account lockouts (15 min), and automatic session revocation on logout, password reset, or user deactivation.
2. **Authorization & Scope Isolation**
   - Centralised permission catalogue (`src/lib/permissions.ts`) checked server-side on every page (`requirePermission`), Server Action (`requirePermissionOrThrow`), and API route.
   - Row-level scope filters (`assetScopeWhere`, `ticketScopeWhere`, `employeeScopeWhere`) isolate Wing Coordinators to their own wing and Employees to their own records.
   - Internal ICT notes (`visibility = "INTERNAL"`) are stripped server-side before returning ticket data to non-ICT roles.
3. **Input Validation & Data Integrity**
   - Zod validation schemas on all form actions and JSON API bodies (`src/lib/validation.ts`).
   - PostgreSQL `SELECT ... FOR UPDATE` locks inside `prisma.$transaction` prevent concurrent asset assignments and duplicate pending transfers.
   - Atomic counter sequences (`sequences` table) prevent duplicate asset tags and ticket numbers.
4. **File Upload & Export Security**
   - Magic-byte signature validation (`src/lib/storage.ts`), extension/MIME allowlist, random 40-hex storage keys, path traversal guards, and authenticated download route (`/api/files/[kind]/[id]`) with `X-Content-Type-Options: nosniff`.
   - CSV/Excel exports neutralize spreadsheet formula injection (`=`, `+`, `-`, `@`).
5. **Transport & HTTP Headers**
   - Configured CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `poweredByHeader: false`, and same-origin validation on mutating API routes.

## Verification & Known Residual Risks
- Static analysis (`npm run typecheck`, `npm run lint`), automated unit/integration/E2E tests, and `npm audit --omit=dev` are executed as part of release verification.
- **Dependency audit (`npm audit --omit=dev`)**: Reported 2 low-severity transitive advisories in `katex` (via `mermaid` `<=12.1.0`, `GHSA-238p-pmpm-9mq7`). Mitigated by passing only static trusted Mermaid syntax with `securityLevel: "strict"` on `/docs`.
- **Residual risks**:
  - In-memory rate limiting (`src/lib/rate-limit.ts`) resets on process restart and is per-instance; multi-replica deployments should back rate limiting with Redis.
  - Local disk storage (`STORAGE_LOCAL_DIR`) is single-node; multi-replica deployments should plug in S3-compatible object storage.
  - No automated DAST scan (e.g. OWASP ZAP) is bundled in CI; run ZAP against a staging deployment before internet-facing exposure.
