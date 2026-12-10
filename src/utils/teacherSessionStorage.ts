const APPROVED_TEACHER_UID_KEY = 'dtkm_teacher_uid';
const PENDING_TEACHER_UID_KEY = 'dtkm_pending_teacher_uid';

export function getPersistedTeacherUid(): {
  approvedUid: string | null;
  pendingUid: string | null;
} {
  try {
    return {
      approvedUid: window.localStorage.getItem(APPROVED_TEACHER_UID_KEY),
      pendingUid: window.localStorage.getItem(PENDING_TEACHER_UID_KEY),
    };
  } catch {
    return { approvedUid: null, pendingUid: null };
  }
}

export function persistApprovedTeacherUid(uid: string | null): void {
  try {
    if (uid) {
      window.localStorage.setItem(APPROVED_TEACHER_UID_KEY, uid);
      window.localStorage.removeItem(PENDING_TEACHER_UID_KEY);
    } else {
      window.localStorage.removeItem(APPROVED_TEACHER_UID_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function persistPendingTeacherUid(uid: string | null): void {
  try {
    if (uid) {
      window.localStorage.setItem(PENDING_TEACHER_UID_KEY, uid);
    } else {
      window.localStorage.removeItem(PENDING_TEACHER_UID_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}
