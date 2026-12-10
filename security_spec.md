# Security Specification — Debre Tabor Kidus Mikael Senbet Timihirt Bet

## 1. Data Invariants

1. **Content Authority**: Only verified administrators (`solgn721@gmail.com` or UIDs registered in `/admins/{uid}` with `email_verified == true`) may create, update, or delete `teachings`, `mezmurs`, or `events`.
2. **Public Institutional Readability**: `teachings`, `mezmurs`, and `events` are public Sunday School curriculum and schedule records readable by all visitors.
3. **Registration Ownership & PII Isolation**:
   - A `MemberRegistration` document can only be created by a verified signed-in user with `applicantUid == request.auth.uid` and initial `status == 'pending'`.
   - Applicants can only `get` or `list` their own registrations (`resource.data.applicantUid == request.auth.uid`) and can only edit their own registration while `status == 'pending'`.
   - Once `status` becomes `'approved'` or `'reviewed'`, applicants are locked out of modifying the record; only administrators can transition or update status.
4. **Immutable Ownership & Server Timestamps**: `authorId`, `applicantUid`, and `createdAt` are strictly immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. **Admin Directory Protection**: Only verified administrators can view or manage `/admins/{adminId}` entries; non-admins can only read their own `/admins/{request.auth.uid}` status document.

## 2. The "Dirty Dozen" Attack Payloads

1. **Privilege Escalation on Registration**: Unprivileged user creates a registration with `status: 'approved'`. (Expected: `PERMISSION_DENIED`)
2. **Shadow Field Injection on Registration**: User submits registration with extra ghost field `isAdmin: true`. (Expected: `PERMISSION_DENIED`)
3. **Identity Spoofing on Registration**: User A submits registration with `applicantUid: 'user_B'`. (Expected: `PERMISSION_DENIED`)
4. **Unverified Email Bypass**: User with `email: 'solgn721@gmail.com'` and `email_verified: false` attempts admin write. (Expected: `PERMISSION_DENIED`)
5. **Terminal State Tampering**: Applicant tries to edit their registration after `status` is `'approved'`. (Expected: `PERMISSION_DENIED`)
6. **Unauthorized Teaching Creation**: Non-admin signed-in user attempts to create a `teachings` document. (Expected: `PERMISSION_DENIED`)
7. **Timestamp Forgery**: Admin attempts to create a `mezmurs` document with backdated client `createdAt`. (Expected: `PERMISSION_DENIED`)
8. **Immutable Author Mutation**: Admin attempts to overwrite `authorId` during a `teachings` update. (Expected: `PERMISSION_DENIED`)
9. **ID Poisoning**: Attacker targets `/teachings/invalid$id!withSpaces` or 200-char ID. (Expected: `PERMISSION_DENIED`)
10. **Denial-of-Wallet Payload Overflow**: Attacker submits `notes` exceeding 1,000 characters or `titleAm` exceeding 160 characters. (Expected: `PERMISSION_DENIED`)
11. **PII Blanket Read**: Non-admin authenticated user tries to `list` all `/registrations` without matching `applicantUid`. (Expected: `PERMISSION_DENIED`)
12. **Self-Assigned Admin Record**: Non-admin user tries to create `/admins/{theirUid}` with `role: 'admin'`. (Expected: `PERMISSION_DENIED`)
13. **Student Forging Official Gradebook (`studentResults`)**: Verified student attempts to create or update `/studentResults/{id}` to raise their `/100` scores across the 5 subjects. (Expected: `PERMISSION_DENIED` — restricted strictly to `isDeptStaff('education_training')`)
14. **Duplicate Exam Submission Retake**: Student attempts to overwrite `/examSubmissions/{examId}_{uid}` after submission. (Expected: `PERMISSION_DENIED` — updates restricted strictly to `isDeptStaff('education_training')`)
15. **Orphan / Unpublished Exam Submission**: Student submits to a `draft` or non-existent exam ID. (Expected: `PERMISSION_DENIED` — enforced via `exists()` and `get().data.status == 'published'`)

6. **Certificates (`studentCertificates`)**: Only `isDeptStaff('education_training')` or Super Admin may issue, edit, or delete certificates. Approved students (`stu_...`) can read their own certificates.
7. **Assignments & Oral Exams (`assignments`, `assignmentSubmissions`)**: Only `isDeptStaff('education_training')` or Super Admin may create/close assignments or grade submissions (`score`, `teacherFeedback`, `status: 'graded'`). Approved students can read `open` assignments and submit/update their own ungraded `responseText` while keeping `score == 0` and `status == 'submitted'`.
8. **Member Contributions & Receipts (`memberContributions`)**: Only `isDeptStaff('finance_property')` or Super Admin may record, edit, or delete financial contributions and receipts. Approved students can read their own payment ledger and download receipts.
9. **Spiritual Q&A Desk (`spiritualQuestions`)**: Approved students may submit questions only in `'pending'` state with empty `answerBody` and `isPublicFaq == false`. Only `isDeptStaff('education_training')` or Super Admin may answer questions or toggle `isPublicFaq`.
16. **Student Self-Grading Assignment**: Student creates/updates `/assignmentSubmissions/{id}` with `status: 'graded'` or `score: 100`. (Expected: `PERMISSION_DENIED`)
17. **Student Forging Financial Receipt**: Student or non-finance staff creates `/memberContributions/{id}`. (Expected: `PERMISSION_DENIED` — restricted to `isDeptStaff('finance_property')`)
18. **Student Publishing Unanswered Q&A to FAQ**: Student creates `/spiritualQuestions/{id}` with `isPublicFaq: true` or `status: 'answered'`. (Expected: `PERMISSION_DENIED`)
19. **Student Self-Issuing Promotion Certificate**: Student attempts to write `/studentCertificates/{id}`. (Expected: `PERMISSION_DENIED`)
20. **Closed Assignment Submission**: Student submits response to an assignment whose `status == 'closed'`. (Expected: `PERMISSION_DENIED`)
21. **Student Self-Approving Registration or Changing Class**: Pending or rejected student attempts to update `/studentAccounts/{id}` with `status: 'approved'` or alter `department`/`phoneKey`. (Expected: `PERMISSION_DENIED`)
22. **Unprivileged Walk-in Approved Student Creation**: Non-admin user attempts to create `/studentAccounts/{id}` with `status: 'approved'`. (Expected: `PERMISSION_DENIED`)

10. **Student Account Lifecycle (`studentAccounts`)**:
    - Public registration creates strictly in `'pending'` state; only `isBootstrappedAdmin()` or `isDeptStaff('hr_admin')` may create walk-in accounts directly as `'approved'` or reset student passwords (`passwordSalt`/`passwordHash`).
    - Approved students may self-update only contact/profile fields, `notes`, and their own `passwordSalt`/`passwordHash` while keeping `status == 'approved'`, `phoneKey`, `phone`, `ageGroup`, `department`, and `rejectionReason` immutable.
    - Rejected students may edit and resubmit their dossier strictly transitioning `rejected -> pending`, and cannot self-approve.

