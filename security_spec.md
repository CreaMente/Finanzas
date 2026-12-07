# Security Specification (Phase 0)

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`payments`, `months`, `paymentStates`) belongs strictly to `userId == request.auth.uid` with `request.auth.token.email_verified == true`.
2. Users cannot read, list, create, update, or delete any document belonging to another `userId`.
3. `ownerId` / `uid` and `createdAt` are immutable after creation.
4. `updatedAt` (and `createdAt` on create) must equal `request.time`.
5. No shadow/unknown fields may be written: strict `keys().hasAll(...)` and `keys().hasOnly(...)` on create, and `diff(...).affectedKeys().hasOnly(...)` on update.
6. All string fields enforce `minLength` / `maxLength` and IDs match `^[a-zA-Z0-9_\-]+$` (or `^[0-9]{4}-[0-9]{2}$` for `monthKey`).

## 2. Dirty Dozen Payloads (Must All Be Denied)
1. Unauthenticated read/write to `/users/{uid}`.
2. Authenticated user A reading `/users/{userB}/payments`.
3. Unverified email (`email_verified == false`) writing to `/users/{uid}/payments/{id}`.
4. Spoofing `ownerId` to another user's UID on create.
5. Changing `ownerId` or `createdAt` during update.
6. Writing a shadow field (`isAdmin: true`) in `UserFinanceSettings` or `PaymentTemplate`.
7. Setting `usdRate <= 0` or `usdRate > 1000`.
8. Setting `day < 1` or `day > 31` or non-int `day`.
9. Injecting a 200-char payment `name` (> 80 maxLength).
10. Setting invalid `currency` (`"EUR"`) or invalid `fixedQuincena` (`"99"`).
11. Injecting a malformed `monthKey` (`"2026-13"` or `"../../etc"`).
12. Faking `updatedAt` with a past client timestamp instead of `request.time`.
