# DHONG safe integration status

Updated: 2026-12-12

## Safety boundary

All work in this document is for the isolated `dhong-safe-integration-work` branch.
Do not merge, publish, deploy, change Firebase Rules, or write to production Worker/D1 without a separate explicit approval. Firebase remains the customer-order source of truth until reconciliation is proven.

## Verified current state

- The live Pages source is the `main` branch.
- The current storefront `saveOrder()` first writes the order and tracking data to Firebase.
- The storefront then calls `https://dhong-api.mdsizansarker579.workers.dev/api/orders` (the production Worker), not the staging Worker.
- That storefront request does not send an `Idempotency-Key` header and does not include a delivery-area classification.
- The staging Worker requires an `Idempotency-Key`, calculates product prices from `dhong_catalog`, and reserves stock in the staging catalog.
- The staging Worker currently applies one default delivery fee (BDT 130) and zero discount. It does not reproduce DHONG's Dhaka fee (BDT 70), outside-Dhaka fee (BDT 130), free-delivery threshold, or first-order discount.
- The Admin Panel source still uses Firebase Realtime Database for order operations. It is not yet reading or updating D1 orders.
- The staging D1 catalog previously contained only a synthetic test product/order, not the real DHONG catalog. Do not send customer orders to it.
- Existing production Worker/D1 and Firebase orders must remain unchanged during this integration work.

## Why checkout integration is blocked

A D1 mirror must not be treated as an accounting copy while its total differs from Firebase. In particular, the storefront's first-order discount is determined through Firebase's `dhong_firstorder` data, and the staging Worker has no reconciled first-order history. Simply trusting the browser's discount or delivery fee would reintroduce a price-tampering vulnerability.

The staging Worker also reserves inventory in D1. Its catalog stock must be reconciled with the authoritative product/variant stock before any real checkout traffic is sent there.

## Safe implementation sequence

1. Export the complete live product catalog and variants from the Admin Panel without changing Firebase data.
2. Validate the export format and compare product IDs, prices, sale prices, active flags, and stock/variant stock. Import only into staging D1.
3. Define a server-owned checkout quote policy that exactly matches the approved DHONG rules:
   - Dhaka city delivery: BDT 70.
   - Outside Dhaka delivery: BDT 130.
   - Free delivery threshold: read from the current Admin setting (currently the storefront default is BDT 3,000; confirm the live setting during staging verification).
   - First-order discount: preserve the configured percentage and determine eligibility from server-side, reconciled order history. Never trust a client-provided discount.
4. Extend the staging Worker contract and tests for delivery-area validation, server-side delivery calculation, free-delivery threshold, first-order eligibility, idempotency, and total reconciliation.
5. Update only the isolated branch storefront to call the staging Worker with the exact contract. Keep Firebase as primary and treat the mirror as non-blocking until reconciliation and recovery behavior are proven.
6. Connect an isolated Admin Panel test view to the staging D1 API using Firebase ID-token authentication plus the D1 admin UID allowlist. Keep the existing Firebase order view intact.
7. Test synthetic orders, duplicate submissions, failed Worker requests, stock conflicts, status changes, cancellation/restock, and old Firebase order visibility.
8. Only after all checks pass, prepare a reviewable production migration and rollback plan. Production deployment remains a separate approval.

## Current outcome

No production code, live website, production Worker, production D1 database, Firebase Rules, or real customer orders were changed by this review. No staging customer-order traffic should be enabled until the catalog and pricing rules are reconciled.

## Latest verification (2026-12-12)

- GitHub Actions run #52 completed successfully on commit `49dba2b88b8d0c3dbc4ab8f1cfd0949e32e317ab`.
- The run passed HTML structure/duplicate-ID checks, inline JavaScript syntax checks, Worker unit tests, and the project checks.
- The Admin Panel catalog export was reviewed against the current Firebase product model. Storefront products have no separate published/active field in the current model, and the storefront renders all records under `dhong_products`; the exporter therefore marks exported products active. This must be revisited if a product visibility/archive field is introduced.
- The catalog importer validates IDs, prices, sale prices, stock, active flags, and variant uniqueness, and emits transactional D1 upserts. It has fixture-based automated tests; no live catalog has been imported.

## Remaining release blockers (not safely automatable without owner input)

- The production storefront still sends orders to the older production Worker without an idempotency key or trusted delivery-area data. The staging Worker contract is intentionally not wired into checkout because its current quote policy does not match the live Firebase checkout.
- Staging checkout still needs exact parity for Dhaka/outside delivery, free-delivery threshold, and first-order discount eligibility, with server-side reconciled history.
- The staging catalog still needs a fresh export from the authenticated Admin Panel and a dry-run comparison before import.
- The D1 Admin API has not been connected to the Admin Panel; live Firebase order history remains the current operational view.
- Firebase Rules and production Worker configuration still require a read-only export/review and an approved migration/rollback plan.
- Pathao and Steadfast activation requires merchant credentials and provider-side setup. Do not paste secrets into chat or Git.
- Actual net-profit reporting requires recorded product costs, courier costs, refunds/returns, and ad-spend allocation. Delivered-only filtering alone is not enough to calculate actual profit.

No production deployment, branch merge, live Firebase write, production D1 write, real order mutation, courier booking, or campaign action was performed.

## Staging delivery-fee policy update (2026-12-12)

- The isolated Worker now requires an explicit `delivery_area` value of `dhaka` or `outside_dhaka` for checkout requests.
- Server-side fees default to the owner-confirmed values: Dhaka ৳70 and outside Dhaka ৳130. Optional Worker environment overrides are validated as non-negative whole BDT amounts.
- Unknown/missing delivery areas are rejected rather than silently charging the wrong fee.
- Unit tests cover both default fees, environment overrides, invalid areas, and invalid fee configuration.
- This change is on the isolated branch only. The live storefront is not wired to this contract and Production Worker remains unchanged.
- Free-delivery threshold and first-order discounts remain disabled in staging until the current Firebase settings and first-order history can be reconciled server-side.


## Additional work and live staging inspection (2026-12-12)

- Hardened delivery-fee environment configuration: empty or whitespace-only overrides are now rejected instead of being silently interpreted as BDT 0.
- Added unit tests for empty and whitespace-only fee overrides. GitHub Actions run #58 passed.
- Added a Firebase Authentication password-reset action to the Admin login screen. It sends the standard Firebase reset email to the entered admin email and reports a user-friendly result; no password or credential is stored by this feature. GitHub Actions run #59 passed HTML/JavaScript and project checks.
- Read-only inspection of the isolated staging D1 database confirmed the required five tables exist. Current staging data is only one catalog product, one synthetic staging order, one active Admin API allowlist row, and no inventory reservation rows. This is not the real DHONG catalog or customer-order history.
- The Admin Panel remains Firebase Realtime Database-backed for its live order view. The new D1 Admin API has not yet been wired into the Admin Panel or verified with the owner's real Firebase login.
- Pathao integration is not present in the current Admin courier screen; the existing courier configuration screen is Steadfast-only. Provider integration cannot be activated without merchant accounts and API credentials, which must be entered as Cloudflare secrets rather than shared in chat.
- The existing profit panel estimates delivered-order profit from a manually entered margin percentage. It does not yet calculate true net profit from per-product purchase cost, courier charge, returns/refunds, and allocated ad spend.

## Updated verification state

- Run #56: success (delivery-fee policy documentation).
- Run #57: success (reject empty delivery-fee override).
- Run #58: success (tests for empty/whitespace fee overrides).
- Run #59: success (Admin Firebase password-reset UI).
- All changes above remain on the isolated work branch. Production Pages, Production Worker, Production D1, Firebase Rules, and real customer orders remain untouched.
