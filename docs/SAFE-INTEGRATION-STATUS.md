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
