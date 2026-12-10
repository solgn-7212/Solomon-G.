/**
 * Security Rules Specification Verification Matrix for Debre Tabor Kidus Mikael Senbet Timihirt Bet.
 * Maps the 12 Dirty Dozen adversarial payloads against firestore.rules gates.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  enforcedBy: string;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Privilege escalation on registration status',
    collection: 'registrations',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    enforcedBy: "incoming().status == 'pending'",
  },
  {
    id: 2,
    name: 'Shadow field injection (isAdmin: true)',
    collection: 'registrations',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'data.keys().hasOnly([...]) inside isValidRegistration',
  },
  {
    id: 3,
    name: 'Identity spoofing on registration applicantUid',
    collection: 'registrations',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().applicantUid == request.auth.uid',
  },
  {
    id: 4,
    name: 'Unverified email admin spoof attack',
    collection: 'teachings',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'request.auth.token.email_verified == true in isEmailVerified()',
  },
  {
    id: 5,
    name: 'Applicant modifying approved registration',
    collection: 'registrations',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    enforcedBy: "existing().status == 'pending' && incoming().status == 'pending'",
  },
  {
    id: 6,
    name: 'Non-admin creating spiritual teaching',
    collection: 'teachings',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isAdmin()',
  },
  {
    id: 7,
    name: 'Client-forged createdAt timestamp on mezmur',
    collection: 'mezmurs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().createdAt == request.time',
  },
  {
    id: 8,
    name: 'Immutable authorId mutation on update',
    collection: 'teachings',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().authorId == existing().authorId',
  },
  {
    id: 9,
    name: 'Document ID poisoning with invalid characters or length',
    collection: 'teachings',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    enforcedBy: "isValidId(teachingId) -> matches('^[a-zA-Z0-9_\\\\-]+$')",
  },
  {
    id: 10,
    name: 'Payload size exhaustion on registration notes',
    collection: 'registrations',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'data.notes is string && data.notes.size() <= 1000',
  },
  {
    id: 11,
    name: 'PII blanket list query on registrations',
    collection: 'registrations',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'resource.data.applicantUid == request.auth.uid || isBootstrappedAdmin()',
  },
  {
    id: 12,
    name: 'Self-assigned admin document creation',
    collection: 'admins',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isAdmin()',
  },
  {
    id: 13,
    name: 'Student forging official 5-subject result out of 100',
    collection: 'studentResults',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    enforcedBy: "isDeptStaff('education_training')",
  },
  {
    id: 14,
    name: 'Student modifying submitted exam scoreOutOf100',
    collection: 'examSubmissions',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    enforcedBy: "isDeptStaff('education_training')",
  },
  {
    id: 15,
    name: 'Student submitting to draft or nonexistent exam',
    collection: 'examSubmissions',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    enforcedBy: "exists(/exams/...) && get(/exams/...).data.status == 'published'",
  },
];
