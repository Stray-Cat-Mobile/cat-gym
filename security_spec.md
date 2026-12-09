# SakuraGym Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Owner-Only Profile Isolation**: A document at `/users/{userId}` can only be read, created, updated, or deleted when `request.auth != null`, `request.auth.uid == userId`, and `incoming().uid == request.auth.uid`.
2. **Verified Email on Writes**: All create/update/delete operations require `request.auth.token.email_verified == true`.
3. **Master Gate for Sessions**: A workout session at `/users/{userId}/sessions/{sessionId}` cannot be read or written unless the parent `/users/{userId}` document exists and belongs to `request.auth.uid` (`get(.../users/{userId}).data.uid == request.auth.uid`).
4. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, and `createdAt` can never be changed after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
5. **Strict Key & Volumetric Boundaries**: Every create checks `hasAll` and `hasOnly` with exact schema keys. Every update uses action-based `affectedKeys().hasOnly(...)`. Every string has `.size()` bounds; every array has `.size() <= MAX` and index-0 type validation when non-empty.
6. **Immutable Completed Sessions**: Once a `WorkoutSession` is created, it is a terminal record (no updates allowed; owner may delete if resetting).

## 2. The "Dirty Dozen" Payloads (All Must Fail with PERMISSION_DENIED)
1. **Identity Spoofing on Profile Create**: Creating `/users/userA` with `uid: "userB"`.
2. **Cross-User Read**: User B attempting `get` on `/users/userA`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` creating `/users/userA`.
4. **Shadow Field Injection**: Updating `/users/userA` with extra field `isAdmin: true`.
5. **Immutable Field Tampering**: Updating `/users/userA` to alter `createdAt` or `uid`.
6. **Client Timestamp Forgery**: Creating `/users/userA` with a past/future `createdAt != request.time`.
7. **ID Poisoning**: Creating `/users/userA/sessions/bad$id..123` with invalid characters or length > 128.
8. **String Overflow (Denial of Wallet)**: Updating `displayName` with a 500-character string (> 80).
9. **Array Overflow**: Updating `favoriteExerciseIds` with 35 entries (> 30).
10. **Array Type Poisoning**: Updating `favoriteExerciseIds` with `[123]` (number instead of string).
11. **Orphaned Session Write**: Creating `/users/userA/sessions/sess1` when `/users/userA` does not exist.
12. **Terminal Session Mutation**: Updating an already-completed `/users/userA/sessions/sess1`.
