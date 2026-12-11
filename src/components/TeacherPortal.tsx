import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  PlusCircle,
  LogOut,
  UserPlus,
  LogIn,
  School,
  Copy,
  Check,
  Trash2,
  FileText,
  Settings,
  ExternalLink,
  Sparkles,
  RotateCcw,
  Cloud,
  HardDrive,
} from 'lucide-react';
import { AuthMode, ClassroomSummary, TeacherAccount } from '../types';
import {
  createClassroomAsync,
  deleteClassroomAsync,
  getClassroomUrl,
  getLoggedInTeacher,
  loadClassrooms,
  loadTeachers,
  loginTeacherAsync,
  logoutTeacher,
  registerTeacherAsync,
  resetAllAccountsAndClassroomsAsync,
  syncRemoteClassrooms,
  syncRemoteTeachersCount,
} from '../store/authStore';
import { getCloudSyncLabel, isCloudSyncEnabled } from '../lib/oracleApi';

interface TeacherPortalProps {
  onOpenDashboard: (classCode: string) => void;
  onOpenHandout: (classCode: string) => void;
  onEnterStudentClass: (classCode: string) => void;
  onClassroomCreated: (classCode: string) => void;
  onClassroomDeleted: (classCode: string) => void;
  onAllDataReset: () => void;
  onBackToLogin: () => void;
}

export const TeacherPortal: React.FC<TeacherPortalProps> = ({
  onOpenDashboard,
  onOpenHandout,
  onEnterStudentClass,
  onClassroomCreated,
  onClassroomDeleted,
  onAllDataReset,
  onBackToLogin,
}) => {
  const cloudMode = isCloudSyncEnabled();
  const cloudLabel = getCloudSyncLabel();
  const [teacher, setTeacher] = useState<TeacherAccount | null>(() => getLoggedInTeacher());
  const [authTab, setAuthTab] = useState<'login' | 'register'>(() =>
    loadTeachers().length === 0 ? 'register' : 'login',
  );

  // 로그인/가입 입력 상태
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [authError, setAuthError] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  // 교실 개설 상태
  const [classrooms, setClassrooms] = useState<ClassroomSummary[]>(() => loadClassrooms());
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newClassName, setNewClassName] = useState('');
  const [newMaxStudents, setNewMaxStudents] = useState(25);
  const [newAuthMode, setNewAuthMode] = useState<AuthMode>('pure');
  const [newUnlockedOrder, setNewUnlockedOrder] = useState(14);
  const [newCustomCode, setNewCustomCode] = useState('');
  const [createError, setCreateError] = useState('');
  const [createSuccess, setCreateSuccess] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const refreshClassrooms = async () => {
    if (cloudMode) {
      const list = await syncRemoteClassrooms();
      setClassrooms(list);
    } else {
      setClassrooms(loadClassrooms());
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (cloudMode) {
        const [remoteList, teacherCount] = await Promise.all([
          syncRemoteClassrooms(),
          syncRemoteTeachersCount(),
        ]);
        if (!cancelled) {
          setClassrooms(remoteList);
          if (!getLoggedInTeacher()) {
            setAuthTab(teacherCount === 0 ? 'register' : 'login');
          }
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cloudMode]);

  const resetCreateForm = () => {
    setNewClassName('');
    setNewMaxStudents(25);
    setNewAuthMode('pure');
    setNewUnlockedOrder(14);
    setNewCustomCode('');
    setCreateError('');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setAuthError('');
    setIsBusy(true);
    try {
      const res = await loginTeacherAsync(username, password);
      if (!res.ok || !res.teacher) {
        setAuthError(res.error || '로그인 실패');
        return;
      }
      setTeacher(res.teacher);
      await refreshClassrooms();
    } finally {
      setIsBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setAuthError('');
    if (password !== passwordConfirm) {
      setAuthError('비밀번호와 비밀번호 확인이 서로 달라요.');
      return;
    }
    setIsBusy(true);
    try {
      const res = await registerTeacherAsync({ username, password, displayName, schoolName });
      if (!res.ok || !res.teacher) {
        setAuthError(res.error || '회원가입 실패');
        return;
      }
      setTeacher(res.teacher);
      setPassword('');
      setPasswordConfirm('');
      resetCreateForm();
      setShowCreateForm(true);
      await refreshClassrooms();
    } finally {
      setIsBusy(false);
    }
  };

  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacher || isBusy) return;
    setCreateError('');
    setCreateSuccess('');
    setIsBusy(true);
    try {
      const res = await createClassroomAsync(teacher, {
        className: newClassName,
        maxStudents: newMaxStudents,
        authMode: newAuthMode,
        unlockedMissionOrder: newUnlockedOrder,
        customCode: newCustomCode,
      });
      if (!res.ok || !res.classroom) {
        setCreateError(res.error || '교실 개설 실패');
        return;
      }
      resetCreateForm();
      setShowCreateForm(false);
      setCreateSuccess(`'${res.classroom.className}' (학급 코드: ${res.classroom.classCode}) 교실이 개설되었어요!`);
      await refreshClassrooms();
      onClassroomCreated(res.classroom.classCode);
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteClassroom = async (cls: ClassroomSummary) => {
    if (isBusy) return;
    if (!window.confirm(`'${cls.className}' 교실과 모든 학생 데이터를 삭제할까요?`)) return;
    setIsBusy(true);
    try {
      const res = await deleteClassroomAsync(cls.classCode);
      if (!res.ok) {
        setCreateError(res.error || '교실 삭제 실패');
        return;
      }
      await refreshClassrooms();
      onClassroomDeleted(cls.classCode);
    } finally {
      setIsBusy(false);
    }
  };

  const handleResetAllRecords = async () => {
    if (isBusy) return;
    if (
      !window.confirm(
        '등록된 모든 교사 회원 기록과 개설된 모든 학급·학생 데이터를 완전히 초기화할까요? 이 작업은 되돌릴 수 없습니다.',
      )
    ) {
      return;
    }
    setIsBusy(true);
    try {
      const res = await resetAllAccountsAndClassroomsAsync();
      if (!res.ok) {
        setAuthError(res.error || '초기화 실패');
        setCreateError(res.error || '초기화 실패');
        return;
      }
      setTeacher(null);
      setClassrooms([]);
      setAuthTab('register');
      setUsername('');
      setPassword('');
      setPasswordConfirm('');
      setDisplayName('');
      setSchoolName('');
      setAuthError('');
      setCreateSuccess('');
      resetCreateForm();
      setShowCreateForm(false);
      onAllDataReset();
    } finally {
      setIsBusy(false);
    }
  };

  const handleCopyUrl = (code: string) => {
    navigator.clipboard?.writeText(getClassroomUrl(code));
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  const myClassrooms = teacher
    ? classrooms.filter((c) => c.teacherId === teacher.id)
    : [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-indigo-50/60 to-sky-50 p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-5">
        {/* 상단 네비게이션 */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={onBackToLogin}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-sm font-extrabold shadow-sm"
          >
            <ArrowLeft className="w-4 h-4" /> 학생 번호 로그인으로 돌아가기
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                cloudMode
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {cloudMode ? (
                <>
                  <Cloud className="w-3.5 h-3.5 text-emerald-600" /> {cloudLabel}
                </>
              ) : (
                <>
                  <HardDrive className="w-3.5 h-3.5 text-amber-600" /> 로컬 브라우저 모드
                </>
              )}
            </span>

            {teacher && (
              <>
                <span className="px-3.5 py-1.5 rounded-xl bg-indigo-100 text-indigo-900 text-xs font-extrabold">
                  👩‍🏫 {teacher.schoolName} · {teacher.displayName} ({teacher.username})
                </span>
                <button
                  onClick={() => {
                    logoutTeacher();
                    setTeacher(null);
                    setAuthTab('login');
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200 text-xs font-extrabold"
                >
                  <LogOut className="w-3.5 h-3.5" /> 로그아웃
                </button>
              </>
            )}
            <button
              onClick={handleResetAllRecords}
              disabled={isBusy}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 text-xs font-extrabold disabled:opacity-50"
              title="모든 회원 등록 자료와 학급 데이터 초기화"
            >
              <RotateCcw className="w-3.5 h-3.5" /> 전체 기록 초기화
            </button>
          </div>
        </div>

        {/* 1. 교사 로그인 / 회원가입 화면 */}
        {!teacher ? (
          <div className="max-w-md mx-auto bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-5 bg-gradient-to-r from-indigo-600 to-sky-600 text-white">
              <div className="text-xs font-bold opacity-90">423 City 교사 전용 포털</div>
              <h1 className="text-2xl font-black mt-0.5">👩‍🏫 교사 로그인 · 회원가입</h1>
              <p className="text-xs opacity-90 mt-1">
                선생님 계정으로 가입하면 우리 반 전용 학급 코드·QR·학생 활동 안내지가 자동 생성됩니다.
              </p>
            </div>

            <div className="grid grid-cols-2 bg-slate-50 border-b border-slate-200">
              <button
                onClick={() => {
                  setAuthTab('login');
                  setAuthError('');
                }}
                className={`py-3 text-sm font-extrabold flex items-center justify-center gap-1.5 border-b-2 transition ${
                  authTab === 'login' ? 'bg-white border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500'
                }`}
              >
                <LogIn className="w-4 h-4" /> 교사 로그인
              </button>
              <button
                onClick={() => {
                  setAuthTab('register');
                  setAuthError('');
                }}
                className={`py-3 text-sm font-extrabold flex items-center justify-center gap-1.5 border-b-2 transition ${
                  authTab === 'register' ? 'bg-white border-emerald-600 text-emerald-700' : 'border-transparent text-slate-500'
                }`}
              >
                <UserPlus className="w-4 h-4" /> 교사 회원가입
              </button>
            </div>

            {authTab === 'login' ? (
              <form onSubmit={handleLogin} className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">교사 아이디</label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="가입한 아이디 입력"
                    className="w-full px-4 py-2.5 rounded-xl border-2 border-slate-200 focus:border-indigo-500 focus:outline-none text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">비밀번호</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="비밀번호 입력"
                    className="w-full px-4 py-2.5 rounded-xl border-2 border-slate-200 focus:border-indigo-500 focus:outline-none text-sm font-bold"
                  />
                </div>

                {authError && <p className="text-xs font-bold text-rose-600">⚠️ {authError}</p>}

                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-extrabold text-sm shadow-md transition"
                >
                  {isBusy ? '확인 중...' : '로그인하고 내 교실 관리하기'}
                </button>

                <p className="text-center text-xs text-slate-500">
                  아직 계정이 없으신가요?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('register');
                      setAuthError('');
                    }}
                    className="text-emerald-600 font-extrabold hover:underline"
                  >
                    교사 회원가입 바로가기
                  </button>
                </p>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="p-6 space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">교사 아이디 (영문·숫자 3자 이상)</label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="예: kim423"
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-emerald-500 focus:outline-none text-sm font-bold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">비밀번호 (4자 이상)</label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••"
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-emerald-500 focus:outline-none text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">비밀번호 확인</label>
                    <input
                      type="password"
                      required
                      value={passwordConfirm}
                      onChange={(e) => setPasswordConfirm(e.target.value)}
                      placeholder="••••"
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-emerald-500 focus:outline-none text-sm font-bold"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">선생님 표시 이름</label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="예: 김하늘 선생님"
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-emerald-500 focus:outline-none text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">학교 이름 (선택)</label>
                  <input
                    type="text"
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="예: 서울행복초등학교"
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-emerald-500 focus:outline-none text-sm font-bold"
                  />
                </div>

                {authError && <p className="text-xs font-bold text-rose-600">⚠️ {authError}</p>}

                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 hover:from-emerald-600 hover:to-sky-600 disabled:opacity-60 text-white font-extrabold text-sm shadow-md transition flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4" />
                  {isBusy ? '가입 처리 중...' : '교사 회원가입 완료 & 바로 교실 개설하기'}
                </button>
              </form>
            )}
          </div>
        ) : (
          /* 2. 로그인된 교사의 교실 개설 & 관리 허브 */
          <div className="space-y-5">
            <div className="bg-slate-900 text-white rounded-3xl p-6 shadow-xl flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-400/30">
                  {teacher.schoolName} 교사 대시보드
                </span>
                <h1 className="text-2xl font-black mt-1">🏫 {teacher.displayName}의 423 City 교실 허브</h1>
                <p className="text-xs text-slate-300 mt-1">
                  새 교실을 개설하면 학급 전용 코드·QR·학생 활동 안내지(A4 인쇄/알림장 복사)가 즉시 발급됩니다.
                </p>
              </div>
              <button
                onClick={() => {
                  setCreateError('');
                  setCreateSuccess('');
                  setShowCreateForm((v) => !v);
                }}
                className="px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 hover:from-emerald-600 hover:to-sky-600 text-white font-extrabold text-sm shadow-lg flex items-center gap-2 transition"
              >
                <PlusCircle className="w-5 h-5" />
                {showCreateForm ? '개설 양식 닫기' : '새 교실 개설하기'}
              </button>
            </div>

            {createSuccess && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs md:text-sm font-extrabold">
                ✅ {createSuccess}
              </div>
            )}

            {/* 새 교실 개설 폼 */}
            {showCreateForm && (
              <form
                onSubmit={handleCreateClassroom}
                className="bg-white rounded-3xl p-6 border-2 border-emerald-300 shadow-lg space-y-4"
              >
                <h2 className="text-lg font-black text-slate-800 flex items-center gap-2">
                  <School className="w-5 h-5 text-emerald-600" />
                  ✨ 새 학급 교실 개설 설정
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">교실 이름</label>
                    <input
                      type="text"
                      required
                      value={newClassName}
                      onChange={(e) => setNewClassName(e.target.value)}
                      placeholder="예: 4학년 3반 행복시"
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-emerald-500 focus:outline-none text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      학급 코드 (선택 · 비워두면 자동 발급)
                    </label>
                    <input
                      type="text"
                      maxLength={16}
                      value={newCustomCode}
                      onChange={(e) => {
                        setNewCustomCode(e.target.value);
                        if (createError) setCreateError('');
                      }}
                      placeholder="예: 403-ECO (영문·숫자·하이픈 3~16자)"
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-emerald-500 focus:outline-none text-sm font-bold uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      학급 학생 수: <strong>1번 ~ {newMaxStudents}번</strong>
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={40}
                      value={newMaxStudents}
                      onChange={(e) => setNewMaxStudents(Number(e.target.value))}
                      className="w-full accent-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      초기 개방 미션: <strong>M01 ~ M{String(newUnlockedOrder).padStart(2, '0')}</strong>
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={14}
                      value={newUnlockedOrder}
                      onChange={(e) => setNewUnlockedOrder(Number(e.target.value))}
                      className="w-full accent-indigo-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">번호 로그인 보안 방식</label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'pure', label: '⚡ Lv.0 순수 번호 1탭 (권장)' },
                        { id: 'device_bind', label: '🔒 Lv.1 번호 + 기기 잠금' },
                        { id: 'icon_pin', label: '🎨 Lv.2 번호 + 비밀 그림 2개' },
                      ] as { id: AuthMode; label: string }[]
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setNewAuthMode(m.id)}
                        className={`p-2.5 rounded-xl border-2 text-xs font-extrabold ${
                          newAuthMode === m.id ? 'bg-indigo-50 border-indigo-500 text-indigo-900' : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {createError && <p className="text-xs font-bold text-rose-600">⚠️ {createError}</p>}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCreateError('');
                      setShowCreateForm(false);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-extrabold"
                  >
                    취소
                  </button>
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-extrabold shadow"
                  >
                    {isBusy ? '개설 중...' : '🏫 교실 개설 완료하기'}
                  </button>
                </div>
              </form>
            )}

            {/* 개설된 교실 카드 목록 */}
            {myClassrooms.length === 0 ? (
              <div className="bg-white rounded-3xl p-10 border-2 border-dashed border-slate-300 text-center space-y-3">
                <div className="text-4xl">🏫</div>
                <h3 className="text-lg font-black text-slate-800">아직 개설된 학급 교실이 없어요</h3>
                <p className="text-xs md:text-sm text-slate-500">
                  위의 <strong>[새 교실 개설하기]</strong> 버튼을 눌러 우리 반 전용 학급 코드와 학생 입장 화면을 만들어 주세요.
                </p>
                {!showCreateForm && (
                  <button
                    onClick={() => {
                      resetCreateForm();
                      setShowCreateForm(true);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold shadow"
                  >
                    <PlusCircle className="w-4 h-4" /> 첫 교실 개설하기
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {myClassrooms.map((cls) => (
                  <div
                    key={cls.classCode}
                    className="bg-white rounded-3xl p-5 border-2 border-slate-200 hover:border-indigo-300 shadow-sm flex flex-col justify-between gap-4 transition"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-xs font-black">
                            학급 코드: {cls.classCode}
                          </span>
                          <h3 className="text-lg font-black text-slate-800 mt-1.5">{cls.className}</h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            담당: {cls.teacherName} · 학생 1~{cls.maxStudents}번 · 보안:{' '}
                            {cls.authMode === 'pure' ? '순수 1탭' : cls.authMode === 'device_bind' ? '기기 잠금' : '비밀 그림 2개'}
                          </p>
                        </div>
                        <button
                          onClick={() => handleDeleteClassroom(cls)}
                          disabled={isBusy}
                          className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                          title="교실 삭제"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="mt-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-[11px]">
                        <span className="truncate font-mono text-slate-600">{getClassroomUrl(cls.classCode)}</span>
                        <button
                          onClick={() => handleCopyUrl(cls.classCode)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 font-extrabold text-slate-700 shrink-0"
                        >
                          {copiedCode === cls.classCode ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" /> 복사됨
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> 입장 링크 복사
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <button
                        onClick={() => onOpenDashboard(cls.classCode)}
                        className="py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center justify-center gap-1 shadow-sm"
                      >
                        <Settings className="w-3.5 h-3.5" /> 관제실 열기
                      </button>
                      <button
                        onClick={() => onOpenHandout(cls.classCode)}
                        className="py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center gap-1 shadow-sm"
                      >
                        <FileText className="w-3.5 h-3.5" /> 학생 안내지
                      </button>
                      <button
                        onClick={() => onEnterStudentClass(cls.classCode)}
                        className="py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-extrabold flex items-center justify-center gap-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> 학생 입장
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
