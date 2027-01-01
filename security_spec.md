# MVWC Firestore Security Specification

## 1. Data Invariants
1. Only a verified `convickystore9@gmail.com` account (or an existing `/admins/{uid}` record tied to a verified user) has administrator privileges.
2. Public visitors never read customer orders (`orders`) or order status histories (`orders/{orderId}/history`).
3. Guest orders can only be created with `status == 'pending_review'`, `paymentStatus == 'awaiting_payment_integration'`, empty `internalNotes`, valid `MVWC-YYYYMMDD-XXXXX` reference, non-empty bounded `items` list (<= 20), and server timestamp `request.time`.
4. Public product reads and list queries only return documents where `published == true && archived == false`.
5. Analytics events are strictly anonymous (no emails, names, phone numbers, or IP addresses) and readable only by the administrator.
6. All string and array fields are strictly bounded in size and key sets are exhaustively allowlisted on creation and updates.
7. Order status history entries are immutable after creation.
8. `createdAt` and `orderReference` are immutable after creation; timestamps match `request.time`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unverified Admin Spoof**: Sign in with `convickystore9@gmail.com` and `email_verified: false` -> attempt to read `/orders`. Expected: `PERMISSION_DENIED`.
2. **Self-Assigned Admin Record**: Regular user attempts `create` on `/admins/{theirUid}` with `role: 'admin'`. Expected: `PERMISSION_DENIED`.
3. **Guest Order Status Injection**: Guest creates `/orders/ord1` with `status: 'approved'` or `paymentStatus: 'paid'`. Expected: `PERMISSION_DENIED`.
4. **Shadow Field Injection on Order**: Guest creates `/orders/ord2` with extra field `isPaid: true`. Expected: `PERMISSION_DENIED`.
5. **PII Leak via Order List**: Anonymous or non-admin authenticated user lists `/orders`. Expected: `PERMISSION_DENIED`.
6. **PII Leak via Order Get**: Anonymous visitor fetches `/orders/ord1`. Expected: `PERMISSION_DENIED`.
7. **Unpublished Product Leak**: Public visitor queries `/products` without `where('published', '==', true)`. Expected: `PERMISSION_DENIED`.
8. **ID Poisoning**: Guest attempts to create `/orders/` with a 1500-char invalid ID containing special symbols. Expected: `PERMISSION_DENIED`.
9. **Timestamp Forgery**: Guest creates `/orders/ord3` with client-supplied past timestamp instead of `serverTimestamp()`. Expected: `PERMISSION_DENIED`.
10. **Internal Notes Tampering**: Guest creates `/orders/ord4` with non-empty `internalNotes: 'auto-approved'`. Expected: `PERMISSION_DENIED`.
11. **Analytics Scraping**: Anonymous visitor lists `/analytics_events`. Expected: `PERMISSION_DENIED`.
12. **Unbounded Array / Value Poisoning**: Admin creates product with 50 images or non-numeric price string, or guest submits 100 items in an order. Expected: `PERMISSION_DENIED`.
