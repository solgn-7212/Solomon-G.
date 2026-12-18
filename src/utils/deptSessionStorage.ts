import { DepartmentSession, OfficialDepartment } from '../types';

const DEPT_SESSION_PREFIX = 'dtkm_dept_session_';

export function loadDeptSession(dept: OfficialDepartment): DepartmentSession | null {
  try {
    const raw = window.localStorage.getItem(`${DEPT_SESSION_PREFIX}${dept}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DepartmentSession>;
    if (
      !parsed ||
      typeof parsed.uid !== 'string' ||
      parsed.department !== dept ||
      typeof parsed.username !== 'string' ||
      typeof parsed.virtualEmail !== 'string'
    ) {
      return null;
    }
    return parsed as DepartmentSession;
  } catch {
    return null;
  }
}

export function saveDeptSession(dept: OfficialDepartment, session: DepartmentSession): void {
  try {
    window.localStorage.setItem(`${DEPT_SESSION_PREFIX}${dept}`, JSON.stringify(session));
  } catch {
    // Ignore storage errors
  }
}

export function clearDeptSession(dept: OfficialDepartment): void {
  try {
    window.localStorage.removeItem(`${DEPT_SESSION_PREFIX}${dept}`);
  } catch {
    // Ignore storage errors
  }
}
