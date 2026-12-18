const APPROVED_STUDENT_UID_KEY = 'dtkm_student_uid';
const PENDING_STUDENT_UID_KEY = 'dtkm_pending_student_uid';

export function getPersistedStudentUid(): {
  approvedUid: string | null;
  pendingUid: string | null;
  rememberDevice: boolean;
} {
  try {
    const localApproved = window.localStorage.getItem(APPROVED_STUDENT_UID_KEY);
    const sessionApproved = window.sessionStorage.getItem(APPROVED_STUDENT_UID_KEY);
    return {
      approvedUid: localApproved || sessionApproved,
      pendingUid: window.localStorage.getItem(PENDING_STUDENT_UID_KEY),
      rememberDevice: Boolean(localApproved),
    };
  } catch {
    return { approvedUid: null, pendingUid: null, rememberDevice: true };
  }
}

export function persistApprovedStudentUid(
  uid: string | null,
  rememberDevice = true
): void {
  try {
    if (uid) {
      if (rememberDevice) {
        window.localStorage.setItem(APPROVED_STUDENT_UID_KEY, uid);
        window.sessionStorage.removeItem(APPROVED_STUDENT_UID_KEY);
      } else {
        window.sessionStorage.setItem(APPROVED_STUDENT_UID_KEY, uid);
        window.localStorage.removeItem(APPROVED_STUDENT_UID_KEY);
      }
      window.localStorage.removeItem(PENDING_STUDENT_UID_KEY);
    } else {
      window.localStorage.removeItem(APPROVED_STUDENT_UID_KEY);
      window.sessionStorage.removeItem(APPROVED_STUDENT_UID_KEY);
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
