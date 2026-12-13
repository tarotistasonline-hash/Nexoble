# Security Specification — NexoBLE Firestore Rules

## 1. Data Invariants
- Every document in `/users/{userId}` belongs strictly to the verified `request.auth.uid == userId` (`ownerId == userId`), contains PII (`email`), and can only be read by the owner or verified admin (`tarotistasonline@gmail.com`).
- Non-admin users can ONLY create their `/users/{userId}` document with `plan == "free"` and `voiceCredits == 0`.
- Users cannot escalate their own `plan`, inflate `voiceCredits`, alter `ownerId`, or alter `createdAt`.
- Users with `voiceCredits > 0` may only decrement `voiceCredits` by exactly `1` per write.
- `/stats/site` only stores aggregate `totalVisits` (starts at `1`, increments strictly by `+1`, never resets or jumps arbitrarily).

## 2. Adversarial Payload Audit Matrix
1. **Self-Upgrade Plan Spoof**: Owner updates `/users/{uid}` setting `plan: "pro"` -> REJECTED (`incoming().plan == existing().plan`).
2. **Self-Grant Credits Spoof**: Owner updates `/users/{uid}` setting `voiceCredits: 500` -> REJECTED (`incoming().voiceCredits == existing().voiceCredits` or `existing().voiceCredits - 1`).
3. **Ghost Field Injection**: User creates `/users/{uid}` with `isAdmin: true` -> REJECTED (`keys().hasOnly(...)`).
4. **UID Mismatch**: User A attempts to create `/users/{userB}` with `ownerId: userA` -> REJECTED (`request.auth.uid == userId`).
5. **PII Read Leak**: Signed-in User A reads `/users/{userB}` or lists `/users` -> REJECTED (`isOwner(userId) || isAdmin()`).
6. **Unverified Email Spoof**: Account with `email_verified: false` tries to write `/users/{uid}` or access admin -> REJECTED (`request.auth.token.email_verified == true`).
7. **Timestamp Spoofing**: Client sends forged future `createdAt` or `updatedAt` -> REJECTED (`== request.time`).
8. **ID Poisoning**: Client writes 1KB junk doc ID `/users/{longJunkId}` -> REJECTED (`isValidId` regex + size <= 128).
9. **Visit Counter Manipulation**: Client sets `/stats/site` `totalVisits: 999999` or decrements it -> REJECTED (`totalVisits == existing().totalVisits + 1`).
10. **Visit Counter Ghost Field**: Client writes extra `payload` field into `/stats/site` -> REJECTED (`keys().hasOnly(['totalVisits', 'updatedAt'])`).
11. **Admin Document Creation**: Non-admin tries to write `/admins/{uid}` -> REJECTED (`allow create, update, delete: if false`).
12. **Profile Deletion**: User tries to delete `/users/{uid}` to reset daily quota -> REJECTED (`allow delete: if false`).
