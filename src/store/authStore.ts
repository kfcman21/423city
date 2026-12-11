import { isOracleApiEnabled, oracleApiRequest } from '../lib/oracleApi';
import { supabase } from '../lib/supabaseClient';
import { AppState, AuthMode, ClassroomSummary, TeacherAccount } from '../types';
import { createEmptyClassState, getRoomStorageKey, saveState } from './gameStore';

const TEACHERS_KEY = '423city_teachers_v2';
const CLASSROOMS_KEY = '423city_classrooms_v2';
const SESSION_TEACHER_KEY = '423city_teacher_session_v2';
const STORAGE_RESET_MARKER_KEY = '423city_storage_reset_v2';

const LEGACY_KEYS = [
  '423city_teachers_v1',
  '423city_classrooms_v1',
  '423city_teacher_session_v1',
  '423city_current_student_num',
  '423city_current_class_code',
  '423city_device_id',
];

async function hashPassword(raw: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(`423city_salt:${raw}`);
      const buf = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // 비보안 HTTP 컨텍스트 등에서는 폴백 해시 사용
  }
  let h = 2166136261;
  const salted = `423city_salt:${raw}`;
  for (let i = 0; i < salted.length; i++) {
    h ^= salted.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv_${(h >>> 0).toString(16)}`;
}

/**
 * 구버전(v1) 예시 학급, 기존 회원 등록 자료 및 모든 교실/세션 기록을 1회 초기화합니다.
 */
export function ensureCleanStorageInit(): void {
  if (typeof window === 'undefined') return;
  try {
    if (localStorage.getItem(STORAGE_RESET_MARKER_KEY) === 'done') return;

    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('423city_') || LEGACY_KEYS.includes(k))) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));

    const sessionKeysToRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith('423city_')) {
        sessionKeysToRemove.push(k);
      }
    }
    sessionKeysToRemove.forEach((k) => sessionStorage.removeItem(k));

    localStorage.setItem(TEACHERS_KEY, JSON.stringify([]));
    localStorage.setItem(CLASSROOMS_KEY, JSON.stringify([]));
    localStorage.setItem(STORAGE_RESET_MARKER_KEY, 'done');
  } catch {
    // 무시
  }
}

/**
 * 로컬 저장소의 모든 회원 등록 자료, 학급 목록, 교실 데이터, 세션 기록을 초기화합니다.
 */
export function resetAllAccountsAndClassrooms(): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('423city_')) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));

    const sessionKeysToRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith('423city_')) {
        sessionKeysToRemove.push(k);
      }
    }
    sessionKeysToRemove.forEach((k) => sessionStorage.removeItem(k));

    localStorage.setItem(TEACHERS_KEY, JSON.stringify([]));
    localStorage.setItem(CLASSROOMS_KEY, JSON.stringify([]));
    localStorage.setItem(STORAGE_RESET_MARKER_KEY, 'done');
  } catch {
    // 무시
  }
}

/**
 * Supabase 원격 DB(연결된 경우)와 로컬 저장소의 모든 회원·학급 기록을 완전 초기화합니다.
 */
export async function resetAllAccountsAndClassroomsAsync(): Promise<{ ok: boolean; error?: string }> {
  if (supabase) {
    try {
      const { error: stErr } = await supabase.from('classroom_students').delete().neq('class_code', '');
      if (stErr) return { ok: false, error: `학생 기록 삭제 실패: ${stErr.message}` };
      const { error: clsErr } = await supabase.from('classrooms').delete().neq('class_code', '');
      if (clsErr) return { ok: false, error: `학급 기록 삭제 실패: ${clsErr.message}` };
      const { error: tchErr } = await supabase.from('teachers').delete().neq('id', '');
      if (tchErr) return { ok: false, error: `교사 회원 기록 삭제 실패: ${tchErr.message}` };
    } catch {
      return { ok: false, error: 'Supabase 서버와 통신 중 오류가 발생했어요.' };
    }
  } else if (isOracleApiEnabled()) {
    const res = await oracleApiRequest('/admin/reset-all', { method: 'POST' });
    if (!res.ok) return { ok: false, error: res.error || '서버 초기화 실패' };
  }
  resetAllAccountsAndClassrooms();
  return { ok: true };
}

export function loadTeachers(): TeacherAccount[] {
  ensureCleanStorageInit();
  try {
    const raw = localStorage.getItem(TEACHERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TeacherAccount[]) : [];
  } catch {
    return [];
  }
}

export function loadClassrooms(): ClassroomSummary[] {
  ensureCleanStorageInit();
  try {
    const raw = localStorage.getItem(CLASSROOMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ClassroomSummary[]) : [];
  } catch {
    return [];
  }
}

function saveTeachersCache(list: TeacherAccount[]): void {
  try {
    localStorage.setItem(TEACHERS_KEY, JSON.stringify(list));
  } catch {
    // 무시
  }
}

function saveClassrooms(list: ClassroomSummary[]): void {
  localStorage.setItem(CLASSROOMS_KEY, JSON.stringify(list));
}

function mapRemoteClassroom(row: {
  class_code: string;
  class_name: string;
  teacher_id: string;
  teacher_name: string;
  max_students: number;
  auth_mode: AuthMode;
  created_at: string;
}): ClassroomSummary {
  return {
    classCode: row.class_code,
    className: row.class_name,
    teacherId: row.teacher_id,
    teacherName: row.teacher_name,
    maxStudents: row.max_students,
    authMode: row.auth_mode,
    createdAt: row.created_at,
  };
}

export async function syncRemoteClassrooms(): Promise<ClassroomSummary[]> {
  ensureCleanStorageInit();
  if (!supabase && isOracleApiEnabled()) {
    const res = await oracleApiRequest<{ classrooms: ClassroomSummary[] }>('/classrooms');
    if (res.ok && Array.isArray(res.data?.classrooms)) {
      try {
        saveClassrooms(res.data.classrooms);
      } catch {
        // 무시
      }
      return res.data.classrooms;
    }
    return loadClassrooms();
  }
  if (!supabase) return loadClassrooms();
  try {
    const { data, error } = await supabase
      .from('classrooms')
      .select('class_code, class_name, teacher_id, teacher_name, max_students, auth_mode, created_at')
      .order('created_at', { ascending: false });
    if (error || !data) return loadClassrooms();
    const mapped = data.map((row) =>
      mapRemoteClassroom(
        row as {
          class_code: string;
          class_name: string;
          teacher_id: string;
          teacher_name: string;
          max_students: number;
          auth_mode: AuthMode;
          created_at: string;
        },
      ),
    );
    try {
      saveClassrooms(mapped);
    } catch {
      // 무시
    }
    return mapped;
  } catch {
    return loadClassrooms();
  }
}

export async function syncRemoteTeachersCount(): Promise<number> {
  ensureCleanStorageInit();
  if (!supabase && isOracleApiEnabled()) {
    const res = await oracleApiRequest<{ count: number }>('/teachers/count');
    if (res.ok && typeof res.data?.count === 'number') {
      return res.data.count;
    }
    return loadTeachers().length;
  }
  if (!supabase) return loadTeachers().length;
  try {
    const { count, error } = await supabase
      .from('teachers')
      .select('id', { count: 'exact', head: true });
    if (error || count === null) return loadTeachers().length;
    return count;
  } catch {
    return loadTeachers().length;
  }
}

export function getLoggedInTeacher(): TeacherAccount | null {
  ensureCleanStorageInit();
  try {
    const raw = sessionStorage.getItem(SESSION_TEACHER_KEY);
    if (!raw) return null;
    if (raw.startsWith('{')) {
      return JSON.parse(raw) as TeacherAccount;
    }
    return loadTeachers().find((t) => t.id === raw) ?? null;
  } catch {
    return null;
  }
}

function setLoggedInTeacherSession(teacher: TeacherAccount): void {
  try {
    const safeSession: TeacherAccount = { ...teacher, password: '' };
    sessionStorage.setItem(SESSION_TEACHER_KEY, JSON.stringify(safeSession));
  } catch {
    // 무시
  }
}

export function logoutTeacher(): void {
  try {
    sessionStorage.removeItem(SESSION_TEACHER_KEY);
  } catch {
    // 무시
  }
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
  if (!/^[a-z0-9._-]+$/.test(username)) {
    return { ok: false, error: '교사 아이디는 영문 소문자, 숫자, ., _, - 만 사용할 수 있어요.' };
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
    schoolName: input.schoolName.trim() || '초등학교',
    createdAt: new Date().toISOString(),
  };

  try {
    localStorage.setItem(TEACHERS_KEY, JSON.stringify([created, ...teachers]));
    setLoggedInTeacherSession(created);
    return { ok: true, teacher: created };
  } catch {
    return { ok: false, error: '브라우저 저장 공간이 부족하거나 저장이 차단되어 회원가입에 실패했어요.' };
  }
}

export async function registerTeacherAsync(input: {
  username: string;
  password: string;
  displayName: string;
  schoolName: string;
}): Promise<{ ok: boolean; teacher?: TeacherAccount; error?: string }> {
  const username = input.username.trim().toLowerCase();
  if (username.length < 3) {
    return { ok: false, error: '교사 아이디는 3자 이상 입력해 주세요.' };
  }
  if (!/^[a-z0-9._-]+$/.test(username)) {
    return { ok: false, error: '교사 아이디는 영문 소문자, 숫자, ., _, - 만 사용할 수 있어요.' };
  }
  if (input.password.length < 4) {
    return { ok: false, error: '비밀번호는 4자 이상 입력해 주세요.' };
  }
  if (input.displayName.trim().length < 2) {
    return { ok: false, error: '선생님 표시 이름을 2자 이상 입력해 주세요.' };
  }

  if (!supabase && isOracleApiEnabled()) {
    const passwordHash = await hashPassword(input.password);
    const res = await oracleApiRequest<{ ok: boolean; teacher?: TeacherAccount }>('/teachers/register', {
      method: 'POST',
      body: JSON.stringify({
        username,
        passwordHash,
        displayName: input.displayName.trim(),
        schoolName: input.schoolName.trim() || '초등학교',
      }),
    });
    if (!res.ok || !res.data?.teacher) {
      return { ok: false, error: res.error || '회원가입 실패' };
    }
    const created = res.data.teacher;
    saveTeachersCache([created, ...loadTeachers().filter((t) => t.id !== created.id)]);
    setLoggedInTeacherSession(created);
    return { ok: true, teacher: created };
  }

  if (!supabase) return registerTeacher(input);

  try {
    const { data: dup } = await supabase
      .from('teachers')
      .select('id')
      .eq('username', username)
      .maybeSingle();

    if (dup) {
      return { ok: false, error: '이미 사용 중인 아이디예요. 다른 아이디를 입력해 주세요.' };
    }

    const passwordHash = await hashPassword(input.password);
    const created: TeacherAccount = {
      id: 'tch_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      username,
      password: '',
      displayName: input.displayName.trim(),
      schoolName: input.schoolName.trim() || '초등학교',
      createdAt: new Date().toISOString(),
    };

    const { error } = await supabase.from('teachers').insert({
      id: created.id,
      username: created.username,
      password_hash: passwordHash,
      display_name: created.displayName,
      school_name: created.schoolName,
      created_at: created.createdAt,
    });

    if (error) {
      return { ok: false, error: `회원가입 저장 중 오류가 발생했어요. (${error.message})` };
    }

    saveTeachersCache([created, ...loadTeachers().filter((t) => t.id !== created.id)]);
    setLoggedInTeacherSession(created);
    return { ok: true, teacher: created };
  } catch {
    return { ok: false, error: 'Supabase 서버에 연결할 수 없어요. 네트워크 또는 환경변수를 확인해 주세요.' };
  }
}

export function loginTeacher(usernameInput: string, password: string): {
  ok: boolean;
  teacher?: TeacherAccount;
  error?: string;
} {
  const username = usernameInput.trim().toLowerCase();
  const teachers = loadTeachers();
  if (teachers.length === 0) {
    return { ok: false, error: '등록된 교사 계정이 없습니다. 먼저 [교사 회원가입]을 진행해 주세요.' };
  }
  const found = teachers.find(
    (t) => t.username.toLowerCase() === username && t.password === password,
  );
  if (!found) {
    return { ok: false, error: '아이디 또는 비밀번호가 맞지 않아요.' };
  }
  setLoggedInTeacherSession(found);
  return { ok: true, teacher: found };
}

export async function loginTeacherAsync(
  usernameInput: string,
  password: string,
): Promise<{ ok: boolean; teacher?: TeacherAccount; error?: string }> {
  const username = usernameInput.trim().toLowerCase();
  if (!username || !password) {
    return { ok: false, error: '아이디와 비밀번호를 입력해 주세요.' };
  }

  if (!supabase && isOracleApiEnabled()) {
    const passwordHash = await hashPassword(password);
    const res = await oracleApiRequest<{ ok: boolean; teacher?: TeacherAccount }>('/teachers/login', {
      method: 'POST',
      body: JSON.stringify({ username, passwordHash }),
    });
    if (!res.ok || !res.data?.teacher) {
      return { ok: false, error: res.error || '로그인 실패' };
    }
    const teacher = res.data.teacher;
    saveTeachersCache([teacher, ...loadTeachers().filter((t) => t.id !== teacher.id)]);
    setLoggedInTeacherSession(teacher);
    return { ok: true, teacher };
  }

  if (!supabase) return loginTeacher(usernameInput, password);

  try {
    const { data, error } = await supabase
      .from('teachers')
      .select('id, username, password_hash, display_name, school_name, created_at')
      .eq('username', username)
      .maybeSingle();

    if (error) {
      return { ok: false, error: `로그인 확인 중 오류가 발생했어요. (${error.message})` };
    }
    if (!data) {
      return { ok: false, error: '등록된 아이디가 없거나 비밀번호가 맞지 않아요.' };
    }

    const passwordHash = await hashPassword(password);
    if (data.password_hash !== passwordHash) {
      return { ok: false, error: '아이디 또는 비밀번호가 맞지 않아요.' };
    }

    const teacher: TeacherAccount = {
      id: data.id,
      username: data.username,
      password: '',
      displayName: data.display_name,
      schoolName: data.school_name,
      createdAt: data.created_at,
    };

    saveTeachersCache([teacher, ...loadTeachers().filter((t) => t.id !== teacher.id)]);
    setLoggedInTeacherSession(teacher);
    return { ok: true, teacher };
  } catch {
    return { ok: false, error: 'Supabase 서버에 연결할 수 없어요.' };
  }
}

function generateClassCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `423-${suffix}`;
}

export function normalizeClassCode(raw: string): string {
  return raw.trim().toUpperCase();
}

function validateCustomCode(
  rawCustom: string,
  existingCodes: Set<string>,
): { ok: boolean; code?: string; error?: string } {
  if (rawCustom.length > 0) {
    const upperCustom = rawCustom.toUpperCase();
    if (!/^[A-Z0-9-]+$/.test(upperCustom)) {
      return {
        ok: false,
        error: '학급 코드는 영문, 숫자, 하이픈(-)만 입력할 수 있어요. (예: 403-ECO)',
      };
    }
    if (upperCustom.length < 3 || upperCustom.length > 16) {
      return {
        ok: false,
        error: '학급 코드는 3자 이상 16자 이하로 입력해 주세요.',
      };
    }
    if (!/[A-Z0-9]/.test(upperCustom) || upperCustom.startsWith('-') || upperCustom.endsWith('-')) {
      return {
        ok: false,
        error: '학급 코드는 영문 또는 숫자로 시작하고 끝나야 해요.',
      };
    }
    if (existingCodes.has(upperCustom)) {
      return {
        ok: false,
        error: `학급 코드 '${upperCustom}'는 이미 사용 중이에요. 다른 코드를 입력하거나 비워 두세요.`,
      };
    }
    return { ok: true, code: upperCustom };
  }

  let code = generateClassCode();
  let tries = 0;
  while (existingCodes.has(code) && tries < 100) {
    code = generateClassCode();
    tries += 1;
  }
  if (existingCodes.has(code)) {
    return { ok: false, error: '학급 코드 자동 생성에 실패했어요. 다시 시도해 주세요.' };
  }
  return { ok: true, code };
}

export function createClassroom(
  teacher: TeacherAccount,
  input: {
    className: string;
    maxStudents: number;
    authMode: AuthMode;
    unlockedMissionOrder: number;
    customCode?: string;
  },
): { ok: boolean; classroom?: ClassroomSummary; error?: string } {
  const className = input.className.trim();
  if (className.length < 2) {
    return { ok: false, error: '교실 이름을 2자 이상 입력해 주세요. (예: 4학년 3반 행복시)' };
  }

  const maxStudents = Math.max(1, Math.min(40, Math.round(Number(input.maxStudents) || 25)));
  const unlockedMissionOrder = Math.max(1, Math.min(14, Math.round(Number(input.unlockedMissionOrder) || 14)));

  const existing = loadClassrooms();
  const existingCodes = new Set(existing.map((c) => c.classCode.toUpperCase()));
  const codeCheck = validateCustomCode((input.customCode || '').trim(), existingCodes);
  if (!codeCheck.ok || !codeCheck.code) {
    return { ok: false, error: codeCheck.error };
  }
  const code = codeCheck.code;

  const summary: ClassroomSummary = {
    classCode: code,
    className,
    teacherId: teacher.id,
    teacherName: teacher.displayName,
    maxStudents,
    authMode: input.authMode,
    createdAt: new Date().toISOString(),
  };

  const initialState = createEmptyClassState({
    classCode: code,
    className,
    teacherId: teacher.id,
    teacherName: teacher.displayName,
    maxStudents,
    authMode: input.authMode,
    unlockedMissionOrder,
  });

  try {
    saveState(initialState, code, { syncClassroom: false, studentNumbers: [] });
    saveClassrooms([summary, ...existing]);
    return { ok: true, classroom: summary };
  } catch {
    try {
      localStorage.removeItem(getRoomStorageKey(code));
    } catch {
      // 롤백 무시
    }
    return {
      ok: false,
      error: '브라우저 저장 공간이 부족하거나 저장 권한이 없어 교실을 개설할 수 없어요.',
    };
  }
}

export async function createClassroomAsync(
  teacher: TeacherAccount,
  input: {
    className: string;
    maxStudents: number;
    authMode: AuthMode;
    unlockedMissionOrder: number;
    customCode?: string;
  },
): Promise<{ ok: boolean; classroom?: ClassroomSummary; error?: string }> {
  const className = input.className.trim();
  if (className.length < 2) {
    return { ok: false, error: '교실 이름을 2자 이상 입력해 주세요. (예: 4학년 3반 행복시)' };
  }

  const maxStudents = Math.max(1, Math.min(40, Math.round(Number(input.maxStudents) || 25)));
  const unlockedMissionOrder = Math.max(1, Math.min(14, Math.round(Number(input.unlockedMissionOrder) || 14)));

  if (!supabase && isOracleApiEnabled()) {
    const res = await oracleApiRequest<{ ok: boolean; classroom?: ClassroomSummary; state?: AppState }>(
      '/classrooms',
      {
        method: 'POST',
        body: JSON.stringify({
          teacher: { id: teacher.id, displayName: teacher.displayName },
          className,
          maxStudents,
          authMode: input.authMode,
          unlockedMissionOrder,
          customCode: input.customCode,
        }),
      },
    );
    if (!res.ok || !res.data?.classroom) {
      return { ok: false, error: res.error || '교실 개설 실패' };
    }
    const summary = res.data.classroom;
    if (res.data.state) {
      try {
        localStorage.setItem(getRoomStorageKey(summary.classCode), JSON.stringify(res.data.state));
      } catch {
        // 무시
      }
    }
    const cached = loadClassrooms();
    try {
      saveClassrooms([summary, ...cached.filter((c) => c.classCode !== summary.classCode)]);
    } catch {
      // 무시
    }
    return { ok: true, classroom: summary };
  }

  if (!supabase) return createClassroom(teacher, input);

  try {
    const remoteList = await syncRemoteClassrooms();
    const existingCodes = new Set(remoteList.map((c) => c.classCode.toUpperCase()));
    const codeCheck = validateCustomCode((input.customCode || '').trim(), existingCodes);
    if (!codeCheck.ok || !codeCheck.code) {
      return { ok: false, error: codeCheck.error };
    }
    const code = codeCheck.code;
    const now = new Date().toISOString();

    const summary: ClassroomSummary = {
      classCode: code,
      className,
      teacherId: teacher.id,
      teacherName: teacher.displayName,
      maxStudents,
      authMode: input.authMode,
      createdAt: now,
    };

    const initialState = createEmptyClassState({
      classCode: code,
      className,
      teacherId: teacher.id,
      teacherName: teacher.displayName,
      maxStudents,
      authMode: input.authMode,
      unlockedMissionOrder,
    });

    const { error } = await supabase.from('classrooms').insert({
      class_code: code,
      class_name: className,
      teacher_id: teacher.id,
      teacher_name: teacher.displayName,
      max_students: maxStudents,
      auth_mode: input.authMode,
      config_json: initialState.config,
      submissions_json: [],
      posters_json: [],
      votes_json: {},
      created_at: now,
      updated_at: now,
    });

    if (error) {
      if (error.code === '23505') {
        return { ok: false, error: `학급 코드 '${code}'는 이미 사용 중이에요. 다른 코드를 입력하거나 비워 두세요.` };
      }
      return { ok: false, error: `학급 개설 저장 실패: ${error.message}` };
    }

    try {
      localStorage.setItem(getRoomStorageKey(code), JSON.stringify(initialState));
      saveClassrooms([summary, ...remoteList.filter((c) => c.classCode !== code)]);
    } catch {
      // 로컬 캐시 실패는 치명적이지 않음
    }

    return { ok: true, classroom: summary };
  } catch {
    return { ok: false, error: 'Supabase 서버와 통신 중 오류가 발생했어요.' };
  }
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

  const targetCode = normalizeClassCode(classCode);
  const list = loadClassrooms();
  const next = list.map((c) =>
    c.classCode.toUpperCase() === targetCode ? { ...c, ...cleanPatch } : c,
  );
  try {
    saveClassrooms(next);
  } catch {
    // 무시
  }
}

export function deleteClassroom(classCode: string): void {
  const targetCode = normalizeClassCode(classCode);
  const list = loadClassrooms().filter((c) => c.classCode.toUpperCase() !== targetCode);
  try {
    saveClassrooms(list);
    localStorage.removeItem(getRoomStorageKey(targetCode));
  } catch {
    // 무시
  }
}

export async function deleteClassroomAsync(classCode: string): Promise<{ ok: boolean; error?: string }> {
  const targetCode = normalizeClassCode(classCode);
  if (supabase) {
    try {
      const { error } = await supabase.from('classrooms').delete().eq('class_code', targetCode);
      if (error) {
        return { ok: false, error: `학급 삭제 실패: ${error.message}` };
      }
    } catch {
      return { ok: false, error: 'Supabase 서버와 통신 중 오류가 발생했어요.' };
    }
  } else if (isOracleApiEnabled()) {
    const res = await oracleApiRequest(`/classrooms/${encodeURIComponent(targetCode)}`, {
      method: 'DELETE',
    });
    if (!res.ok) return { ok: false, error: res.error || '학급 삭제 실패' };
  }
  deleteClassroom(targetCode);
  return { ok: true };
}

export function findClassroomByCode(rawCode: string): ClassroomSummary | null {
  const code = normalizeClassCode(rawCode);
  if (!code) return null;
  return loadClassrooms().find((c) => c.classCode.toUpperCase() === code) ?? null;
}

export async function findClassroomByCodeAsync(rawCode: string): Promise<ClassroomSummary | null> {
  const code = normalizeClassCode(rawCode);
  if (!code) return null;

  if (!supabase && isOracleApiEnabled()) {
    const res = await oracleApiRequest<{ classroom: ClassroomSummary | null }>(
      `/classrooms/${encodeURIComponent(code)}`,
    );
    if (res.ok && res.data?.classroom) {
      const found = res.data.classroom;
      const cached = loadClassrooms();
      try {
        saveClassrooms([found, ...cached.filter((c) => c.classCode.toUpperCase() !== code)]);
      } catch {
        // 무시
      }
      return found;
    }
    return null;
  }

  if (!supabase) {
    return findClassroomByCode(code);
  }

  try {
    const { data, error } = await supabase
      .from('classrooms')
      .select('class_code, class_name, teacher_id, teacher_name, max_students, auth_mode, created_at')
      .eq('class_code', code)
      .maybeSingle();

    if (error || !data) {
      return findClassroomByCode(code);
    }

    const found = mapRemoteClassroom(
      data as {
        class_code: string;
        class_name: string;
        teacher_id: string;
        teacher_name: string;
        max_students: number;
        auth_mode: AuthMode;
        created_at: string;
      },
    );

    const cached = loadClassrooms();
    try {
      saveClassrooms([found, ...cached.filter((c) => c.classCode.toUpperCase() !== code)]);
    } catch {
      // 무시
    }
    return found;
  } catch {
    return findClassroomByCode(code);
  }
}

export function getClassroomUrl(classCode: string): string {
  const normalized = normalizeClassCode(classCode);
  const baseUrl = import.meta.env.BASE_URL || '/423city/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  if (typeof window === 'undefined') {
    return `https://kfcman.link${normalizedBase}?class=${encodeURIComponent(normalized)}`;
  }
  return `${window.location.origin}${normalizedBase}?class=${encodeURIComponent(normalized)}`;
}
