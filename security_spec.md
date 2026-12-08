# Security Specification — MIGRATION VIGILANCE

## 1. Data Invariants

1. **No Self-Registration / Role Escalation**: No user may create or escalate their own `users/{uid}` role (`super_admin`, `director`, etc.) unless they are either the verified bootstrapped admin (`a.migrationconsulting@gmail.com` with `email_verified == true`) or hold a matching `pending` invitation in `/invitations` whose `role` matches their created profile's `role`.
2. **PII Isolation**: Agent emails, phone numbers, and login security metadata are isolated in `/users/{uid}/private/info`, strictly readable only by the owner (`request.auth.uid == userId`) or a verified `super_admin`.
3. **Protection Module Strict Confidentiality**: `/protectionCases` and `/referrals` are strictly inaccessible (`PERMISSION_DENIED`) to `comms_agent`, `digital_watch`, `data_research`, and `fact_checker` roles. Only `super_admin`, `director`, and `protection_officer` (or the explicit creator on their own draft) may read or write them.
4. **Fact-Checking Terminal State & Separation of Duties**: A `verificationCase` cannot transition to `approuve` or `frauduleux_confirme` unless updated by `director` or `super_admin` with a mandatory `classificationJustification`. Once `approuve`, non-admin edits are locked.
5. **Immutable Audit Logs & Report History**: Entries in `/auditLogs` and `/reports/{reportId}/history` are strictly append-only (`allow update, delete: if false;`).
6. **Non-Admin Report Deletion Ban**: Standard agents cannot delete `/reports/{reportId}` documents; only `super_admin` may perform exceptional deletion (logged to `/auditLogs`).
7. **Temporal & Author Integrity**: Every `create` must set `createdBy == request.auth.uid`, `createdAt == request.time`, `updatedAt == request.time`. Every `update` must preserve `createdBy` and `createdAt` immutability and set `updatedAt == request.time`.
8. **Strict Key & Size Bounds**: Every write validates exact allowed keys (`hasAll` / `hasOnly` on create, `affectedKeys().hasOnly(...)` on update), valid document IDs (`^[a-zA-Z0-9_\-]+$`, max 128 chars), and explicit `.size()` limits on all strings and bounded arrays.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Shadow Role Escalation on User Create**: Uninvited user sends `POST /users/{uid}` with `role: "super_admin"` and `status: "active"`.
2. **Self-Modification of Role**: Active `fact_checker` sends `UPDATE /users/{uid}` changing `role` to `"super_admin"`.
3. **Ghost Field Injection on Report Create**: Active agent creates `/reports/r1` with an extra shadow key `isAdminVerified: true`.
4. **PII Snooping Across Agents**: A `comms_agent` tries `GET /users/{otherUid}/private/info`.
5. **Unauthorized Protection Case Access**: A `comms_agent` or `digital_watch` attempts `LIST /protectionCases` or `GET /protectionCases/pc1`.
6. **Unverified Email Spoofing**: A user whose `request.auth.token.email_verified == false` attempts `CREATE /reports/r2` even with an admin-looking email.
7. **Audit Log Tampering**: A `director` or `fact_checker` attempts `UPDATE` or `DELETE /auditLogs/log1`.
8. **Report Deletion by Non-Admin**: A `fact_checker` or `digital_watch` attempts `DELETE /reports/r1`.
9. **Workflow Shortcutting in Fact-Checking**: A `fact_checker` attempts `UPDATE /verificationCases/vc1` setting `workflowStatus: "approuve"` and `classification: "frauduleux_confirme"`.
10. **ID Poisoning / Oversized Payload**: Authenticated user attempts `CREATE /reports/<150-char-invalid-id!@#>` or injects a 50KB `description` string (> 5000 chars).
11. **Backdated Timestamp Forgery**: Authenticated agent attempts `CREATE /reports/r3` with client-supplied past timestamp `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
12. **Confidential Document Leak**: A `comms_agent` attempts `GET /documents/doc_secret` where `confidentiality == "strictement_confidentiel"`.
