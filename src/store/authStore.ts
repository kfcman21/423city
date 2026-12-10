import { AuthMode, ClassroomSummary, TeacherAccount } from '../types';
import { createEmptyClassState, saveState } from './gameStore';

const TEACHERS_KEY = '423city_teachers_v1';
const CLASSROOMS_KEY = '423city_classrooms_v1';
const SESSION_TEACHER_KEY = '423city_teacher_session_v1';

export const DEFAULT_CLASS_CODE = '423-HAPPY';

function seedTeachers(): TeacherAccount[] {
  return [
    {
      id: 'teacher_demo',
      username: 'teacher',
      password: '4230',
      displayName: '체험 선생님',
      schoolName: '행복초등학교',
      createdAt: new Date().toISOString(),
    },
  ];
}

function seedClassrooms(): ClassroomSummary[] {
  return [
    {
      classCode: DEFAULT_CLASS_CODE,
      className: '4학년 2반 행복시 (체험 교실)',
      teacherId: 'teacher_demo',
      teacherName: '체험 선생님',
      maxStudents: 28,
      authMode: 'pure',
      createdAt: new Date().toISOString(),
    },
  ];
}

export function loadTeachers(): TeacherAccount[] {
  try {
    const raw = localStorage.getItem(TEACHERS_KEY);
    if (!raw) {
      const seed = seedTeachers();
      localStorage.setItem(TEACHERS_KEY, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw) as TeacherAccount[];
  } catch {
    return seedTeachers();
  }
}

export function loadClassrooms(): ClassroomSummary[] {
  try {
    const raw = localStorage.getItem(CLASSROOMS_KEY);
    if (!raw) {
      const seed = seedClassrooms();
      localStorage.setItem(CLASSROOMS_KEY, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw) as ClassroomSummary[];
  } catch {
    return seedClassrooms();
  }
}

function saveClassrooms(list: ClassroomSummary[]): void {
  localStorage.setItem(CLASSROOMS_KEY, JSON.stringify(list));
}

export function getLoggedInTeacher(): TeacherAccount | null {
  const id = sessionStorage.getItem(SESSION_TEACHER_KEY);
  if (!id) return null;
  return loadTeachers().find((t) => t.id === id) ?? null;
}

export function logoutTeacher(): void {
  sessionStorage.removeItem(SESSION_TEACHER_KEY);
}

export function registerTeacher(input: {
  username: string;
  password: string;
  displayName: string;
  schoolName: string;
}): { ok: boolean; teacher?: TeacherAccount; error?: string } {
  const username = input.username.trim().toLowerCase();
  if (username.length < 3) {
    return { ok: false, error: '교사 아이디는 3자 이상 입력해 주세요.' };
  }
  if (input.password.length < 4) {
    return { ok: false, error: '비밀번호는 4자 이상 입력해 주세요.' };
  }
  if (input.displayName.trim().length < 2) {
    return { ok: false, error: '선생님 표시 이름을 2자 이상 입력해 주세요.' };
  }

  const teachers = loadTeachers();
  if (teachers.some((t) => t.username.toLowerCase() === username)) {
    return { ok: false, error: '이미 사용 중인 아이디예요. 다른 아이디를 입력해 주세요.' };
  }

  const created: TeacherAccount = {
    id: 'tch_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    username,
    password: input.password,
    displayName: input.displayName.trim(),
    schoolName: input.schoolName.trim() || '행복초등학교',
    createdAt: new Date().toISOString(),
  };

  localStorage.setItem(TEACHERS_KEY, JSON.stringify([created, ...teachers]));
  sessionStorage.setItem(SESSION_TEACHER_KEY, created.id);
  return { ok: true, teacher: created };
}

export function loginTeacher(usernameInput: string, password: string): {
  ok: boolean;
  teacher?: TeacherAccount;
  error?: string;
} {
  const username = usernameInput.trim().toLowerCase();
  const found = loadTeachers().find(
    (t) => t.username.toLowerCase() === username && t.password === password,
  );
  if (!found) {
    return { ok: false, error: '아이디 또는 비밀번호가 맞지 않아요. (체험 계정: teacher / 4230)' };
  }
  sessionStorage.setItem(SESSION_TEACHER_KEY, found.id);
  return { ok: true, teacher: found };
}

function generateClassCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `423-${suffix}`;
}

export function createClassroom(
  teacher: TeacherAccount,
  input: {
    className: string;
    maxStudents: number;
    authMode: AuthMode;
    unlockedMissionOrder: number;
    customCode?: string;
    includeDemoNeighbors?: boolean;
  },
): { ok: boolean; classroom?: ClassroomSummary; error?: string } {
  const className = input.className.trim();
  if (className.length < 2) {
    return { ok: false, error: '교실 이름을 2자 이상 입력해 주세요. (예: 4학년 3반 행복시)' };
  }

  const existing = loadClassrooms();
  let code = (input.customCode || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!code) {
    code = generateClassCode();
    while (existing.some((c) => c.classCode === code)) {
      code = generateClassCode();
    }
  } else if (existing.some((c) => c.classCode === code)) {
    return { ok: false, error: `학급 코드 '${code}'는 이미 사용 중이에요. 다른 코드를 입력하거나 비워 두세요.` };
  }

  const summary: ClassroomSummary = {
    classCode: code,
    className,
    teacherId: teacher.id,
    teacherName: teacher.displayName,
    maxStudents: input.maxStudents,
    authMode: input.authMode,
    createdAt: new Date().toISOString(),
  };

  const initialState = createEmptyClassState({
    classCode: code,
    className,
    teacherId: teacher.id,
    teacherName: teacher.displayName,
    maxStudents: input.maxStudents,
    authMode: input.authMode,
    unlockedMissionOrder: input.unlockedMissionOrder,
    includeDemoNeighbors: input.includeDemoNeighbors ?? false,
  });

  saveState(initialState, code);
  saveClassrooms([summary, ...existing]);
  return { ok: true, classroom: summary };
}

export function updateClassroomSummary(
  classCode: string,
  patch: Partial<Pick<ClassroomSummary, 'className' | 'maxStudents' | 'authMode'>>,
): void {
  const cleanPatch: Partial<Pick<ClassroomSummary, 'className' | 'maxStudents' | 'authMode'>> = {};
  if (patch.className !== undefined) cleanPatch.className = patch.className;
  if (patch.maxStudents !== undefined) cleanPatch.maxStudents = patch.maxStudents;
  if (patch.authMode !== undefined) cleanPatch.authMode = patch.authMode;
  if (Object.keys(cleanPatch).length === 0) return;

  const list = loadClassrooms();
  const next = list.map((c) => (c.classCode === classCode ? { ...c, ...cleanPatch } : c));
  saveClassrooms(next);
}

export function deleteClassroom(classCode: string): void {
  if (classCode === DEFAULT_CLASS_CODE) return;
  const list = loadClassrooms().filter((c) => c.classCode !== classCode);
  saveClassrooms(list);
  localStorage.removeItem(`423city_room_${classCode}`);
}

export function findClassroomByCode(rawCode: string): ClassroomSummary | null {
  const code = rawCode.trim().toUpperCase();
  return loadClassrooms().find((c) => c.classCode.toUpperCase() === code) ?? null;
}

export function getClassroomUrl(classCode: string): string {
  if (typeof window === 'undefined') return `https://423city.vercel.app/?class=${classCode}`;
  return `${window.location.origin}/?class=${encodeURIComponent(classCode)}`;
}
