# Security Specification — TENIS | MSKPPM 2026 Live Sync

## 1. Data Invariants
1. **Public Read-Only Scoreboard Scope**: Only the canonical document `/tournaments/main` may be read publicly via single-document `get`. Collection-wide `list` queries on `/tournaments` and `/admins` are strictly denied.
2. **Verified Write Gate**: Every write (`create`, `update`) to `/tournaments/main` requires an authenticated user with `request.auth.token.email_verified == true`.
3. **Strict Schema & No Shadow Fields**: Every document write must satisfy `isValidTournament(incoming())` with exact `hasAll` / `hasOnly` key allowlists and bounded sizes for every string, list, and map.
4. **Identity Integrity**: `updatedBy` must always equal `request.auth.uid`.
5. **Temporal Integrity & Immutability**: `createdAt` must equal `request.time` on `create` and must remain strictly immutable (`incoming().createdAt == existing().createdAt`) on `update`. `updatedAt` must equal `request.time` on both `create` and `update`.
6. **Privilege Escalation Prevention**: Non-admin users cannot read, create, update, or delete `/admins/{userId}` documents, nor can they delete `/tournaments/main`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Write**: Anonymous client attempts `setDoc('/tournaments/main', validPayload)`. -> Must return `PERMISSION_DENIED`.
2. **Unverified Email Spoofing**: Client with `email: 'kingnothing5457@gmail.com'` and `email_verified: false` attempts write. -> Must return `PERMISSION_DENIED`.
3. **Ghost / Shadow Field Injection**: Verified user sends valid payload plus `{ isAdmin: true }`. -> Rejected by `hasOnly(...)`.
4. **Identity Spoofing**: Verified user (`uid: 'user-a'`) sets `updatedBy: 'user-b'`. -> Rejected by `data.updatedBy == request.auth.uid`.
5. **Timestamp Forgery (Create)**: Verified user sets `createdAt` to a client-provided past date instead of `request.time`. -> Rejected by `incoming().createdAt == request.time`.
6. **Immortal Field Mutation (Update)**: Verified user attempts to alter `createdAt` on an existing tournament doc. -> Rejected by `incoming().createdAt == existing().createdAt`.
7. **ID Poisoning**: Verified user attempts to create `/tournaments/../../etc/passwd` or a 200-char ID or an ID other than `main`. -> Rejected by `isValidId(tournamentId) && tournamentId == 'main'`.
8. **Value Poisoning (Oversized String)**: Verified user sets `name` to a 200-character string (`> 48`). -> Rejected by `data.name.size() <= 48`.
9. **Array Exhaustion (Denial of Wallet)**: Verified user submits 50 teams (`> 32`) or fewer than 8 teams. -> Rejected by `data.teams.size() >= 8 && data.teams.size() <= 32`.
10. **Invalid Settings Bounds**: Verified user sets `settings.courts = 99` or `settings.start = '99:99'`. -> Rejected by `courts <= 9` and regex `^([01][0-9]|2[0-3]):[0-5][0-9]$`.
11. **Self-Assigned Admin Escalation**: Non-admin verified user attempts to create `/admins/{ownUid}` with `{ role: 'admin' }`. -> Rejected by `isAdmin()`.
12. **Collection Scraping & Unauthorized Delete**: Client attempts `list` on `/tournaments` or `delete` on `/tournaments/main` as non-admin. -> Rejected by `allow list: if false` and `allow delete: if isAdmin()`.
