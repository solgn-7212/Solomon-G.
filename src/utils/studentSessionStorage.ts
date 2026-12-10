const APPROVED_STUDENT_UID_KEY = 'dtkm_student_uid';
const PENDING_STUDENT_UID_KEY = 'dtkm_pending_student_uid';

export function getPersistedStudentUid(): {
  approvedUid: string | null;
  pendingUid: string | null;
} {
  try {
    return {
      approvedUid: window.localStorage.getItem(APPROVED_STUDENT_UID_KEY),
      pendingUid: window.localStorage.getItem(PENDING_STUDENT_UID_KEY),
    };
  } catch {
    return { approvedUid: null, pendingUid: null };
  }
}

export function persistApprovedStudentUid(uid: string | null): void {
  try {
    if (uid) {
      window.localStorage.setItem(APPROVED_STUDENT_UID_KEY, uid);
      window.localStorage.removeItem(PENDING_STUDENT_UID_KEY);
    } else {
      window.localStorage.removeItem(APPROVED_STUDENT_UID_KEY);
    }
  } catch {
    // Ignore storage access errors in private browsing modes
  }
}

export function persistPendingStudentUid(uid: string | null): void {
  try {
    if (uid) {
      window.localStorage.setItem(PENDING_STUDENT_UID_KEY, uid);
    } else {
      window.localStorage.removeItem(PENDING_STUDENT_UID_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
}
