# Security Specification — Iraqi Coffee Community (مجتمع القهوة العراقي)

## 1. Data Invariants
1. **Strict PII Isolation**: Phone numbers (`phone`) and TonBon contact consent live exclusively in `/members_private/{memberUid}` and are readable/writable ONLY by `request.auth.uid == memberUid` or `isAdmin()`.
2. **No Self-Privilege Escalation**: Members creating `/members_public/{memberUid}` MUST set `verified == false`, `points == 0`, and `premiumUntil == ""`. Only `isAdmin()` may modify `verified`, `points`, or `premiumUntil`.
3. **Mandatory Market Moderation**: New `/market_listings/{listingId}` documents MUST start with `status == 'pending'`. Any seller edit to title/description/price MUST reset `status == 'pending'`. Only `isAdmin()` can transition a listing to `'approved'` or `'rejected'`. Terminal `'sold'` or `'rejected'` listings cannot be edited by non-admins.
4. **Immutable Ownership & Server Timestamps**: `uid`, `authorUid`, `sellerUid`, `memberUid`, `reporterUid`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` MUST equal `request.time`.
5. **Verified Auth & Admin Bootstrap**: All authenticated writes require `request.auth != null && request.auth.token.email_verified == true`. Admin access requires either an `/admins/{uid}` document or verified runtime admin email (`coffeano.iq@gmail.com`).

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Be Rejected)
1. **PII Leak (Read Other Phone)**: Authenticated user `u2` calls `get(/members_private/u1)` -> DENIED.
2. **Self-Verification Escalation**: User `u1` creates `/members_public/u1` with `verified: true` -> DENIED.
3. **Points Tampering**: User `u1` updates `/members_public/u1` modifying `points: 9999` -> DENIED.
4. **Ghost Field Injection (Shadow Update)**: User `u1` updates `/members_public/u1` adding `isAdmin: true` -> DENIED.
5. **Identity Spoofing on Recipe**: User `u1` creates `/recipes/rec1` with `authorUid: "u2"` -> DENIED.
6. **Market Moderation Bypass**: User `u1` creates `/market_listings/m1` with `status: "approved"` -> DENIED.
7. **Market Edit Without Re-Review**: Seller `u1` updates `/market_listings/m1` price while keeping `status: "approved"` -> DENIED.
8. **Terminal State Violation**: Seller `u1` modifies a `/market_listings/m1` whose existing `status == "sold"` -> DENIED.
9. **Spoofed Unverified Admin Email**: Request with `email: "coffeano.iq@gmail.com"` and `email_verified: false` -> DENIED.
10. **Path ID Poisoning**: Creating `/recipes/<200-char-invalid-id>` -> DENIED by `isValidId()`.
11. **Value Poisoning / Denial of Wallet**: Creating `/posts/p1` with `content` > 2000 chars or `tags.size() > 10` -> DENIED.
12. **Client Timestamp Forgery**: Creating `/recipes/rec2` with client-supplied `createdAt != request.time` -> DENIED.
