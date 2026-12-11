import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Sparkles,
  Lock,
  UserCog,
  ArrowRight,
  CheckCircle2,
  BookOpen,
  FileText,
  KeyRound,
  School,
} from 'lucide-react';
import { AVATAR_COLORS, AVATAR_EMOJIS, PIN_ICONS, TEXTBOOK_SOURCE } from '../data/curriculumData';
import { AppState, ClassroomSummary, StudentState } from '../types';
import { getDeviceId } from '../store/gameStore';
import { findClassroomByCodeAsync, loadClassrooms, syncRemoteClassrooms } from '../store/authStore';
import { isCloudSyncEnabled } from '../lib/oracleApi';

interface LoginScreenProps {
  state: AppState | null;
  onSelectClassCode: (code: string) => void;
  onLoginStudent: (
    num: number,
    setup?: { cityName: string; avatarEmoji: string; avatarColor: string; iconPin?: [string, string] },
  ) => void;
  onEnterTeacherPortal: () => void;
  onOpenStudentHandout: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  state,
  onSelectClassCode,
  onLoginStudent,
  onEnterTeacherPortal,
  onOpenStudentHandout,
}) => {
  const [selectedNum, setSelectedNum] = useState<number | null>(null);
  const [step, setStep] = useState<'grid' | 'setup' | 'pin_verify'>('grid');
  const [cityName, setCityName] = useState('');
  const [avatarEmoji, setAvatarEmoji] = useState(AVATAR_EMOJIS[0]);
  const [avatarColor, setAvatarColor] = useState(AVATAR_COLORS[0]);
  const [pinDraft, setPinDraft] = useState<string[]>([]);
  const [codeInput, setCodeInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [searchingCode, setSearchingCode] = useState(false);
  const [availableClassrooms, setAvailableClassrooms] = useState<ClassroomSummary[]>(() => loadClassrooms());

  const activeClassCode = state?.config.classCode ?? null;
  const cloudMode = isCloudSyncEnabled();

  useEffect(() => {
    setSelectedNum(null);
    setStep('grid');
    setPinDraft([]);
    setErrorMsg('');
  }, [activeClassCode]);

  useEffect(() => {
    let cancelled = false;
    if (cloudMode) {
      void syncRemoteClassrooms().then((list) => {
        if (!cancelled) setAvailableClassrooms(list);
      });
    } else {
      setAvailableClassrooms(loadClassrooms());
    }
    return () => {
      cancelled = true;
    };
  }, [cloudMode, activeClassCode]);

  const deviceId = getDeviceId();

  const handleSwitchClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (searchingCode) return;
    setErrorMsg('');
    const normalized = codeInput.trim().toUpperCase();
    if (!normalized) {
      setErrorMsg('학급 코드를 입력해 주세요.');
      return;
    }
    setSearchingCode(true);
    try {
      const found = await findClassroomByCodeAsync(normalized);
      if (!found) {
        setErrorMsg(`학급 코드 '${normalized}' 교실을 찾을 수 없어요. 선생님께 코드를 확인해 주세요!`);
        return;
      }
      onSelectClassCode(found.classCode);
      setCodeInput('');
    } finally {
      setSearchingCode(false);
    }
  };

  if (!state) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-sky-100 via-emerald-50 to-amber-50 flex flex-col items-center justify-center p-4 md:p-8">
        <div className="w-full max-w-3xl flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-500 text-white flex items-center justify-center text-2xl shadow-lg shadow-emerald-200">
              🏙️
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-800">
                  423 City
                </h1>
                <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200">
                  4학년 3단원 메타월드 · {TEXTBOOK_SOURCE.publisher}
                </span>
              </div>
              <p className="text-xs md:text-sm text-slate-600">
                선생님이 학급을 개설하면 학생 번호 입장이 시작됩니다.
              </p>
            </div>
          </div>

          <button
            onClick={onEnterTeacherPortal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs md:text-sm shadow-md transition"
          >
            <UserCog className="w-4 h-4" />
            교사 회원가입 · 교실 개설
          </button>
        </div>

        <div className="w-full max-w-3xl bg-white/95 backdrop-blur rounded-3xl shadow-xl border border-white/80 p-8 md:p-12 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-3xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <School className="w-9 h-9" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl md:text-2xl font-black text-slate-800">
              아직 개설된 학급이 없어요
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              먼저 <strong>선생님 회원가입</strong> 후 우리 반 전용 학급을 개설해 주세요.
              개설이 완료되면 학급 코드와 출석 번호 입장 화면이 자동으로 열립니다.
            </p>
          </div>

          <form
            onSubmit={handleSwitchClass}
            className="max-w-sm mx-auto flex items-center gap-2 pt-1"
          >
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="선생님께 받은 학급 코드 입력"
              className="flex-1 px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-sky-500 focus:outline-none text-xs md:text-sm font-bold uppercase"
            />
            <button
              type="submit"
              disabled={searchingCode}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-white text-xs md:text-sm font-extrabold shrink-0"
            >
              {searchingCode ? '검색...' : '코드 입장'}
            </button>
          </form>

          {errorMsg && <p className="text-xs font-bold text-rose-600">⚠️ {errorMsg}</p>}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={onEnterTeacherPortal}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 text-white font-extrabold text-sm shadow-lg transition"
            >
              <Sparkles className="w-4 h-4" />
              교사 회원가입하고 첫 학급 개설하기
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="pt-4 border-t border-slate-100 text-xs text-slate-500">
            교과서 출처: {TEXTBOOK_SOURCE.fullLabel}
          </div>
        </div>
      </div>
    );
  }

  const { config, students } = state;
  const numbers = Array.from({ length: config.maxStudents }, (_, i) => i + 1);

  const handleNumberTap = (num: number) => {
    setErrorMsg('');
    const existing: StudentState | undefined = students[num];

    // Lv.1 기기 잠금 체크
    if (config.authMode === 'device_bind' && existing?.boundDeviceId && existing.boundDeviceId !== deviceId) {
      setErrorMsg(
        `${num}번은 다른 태블릿에 잠겨 있어요! 선생님께 '기기 잠금 해제'를 요청하거나 내 번호를 확인해 주세요.`,
      );
      return;
    }

    // 기존 학생 로그인
    if (existing) {
      if (config.authMode === 'icon_pin' && existing.iconPin) {
        setSelectedNum(num);
        setPinDraft([]);
        setStep('pin_verify');
        return;
      }
      onLoginStudent(num);
      return;
    }

    // 첫 접속 학생: 순수 번호 모드여도 섬 이름·아바타를 3초 만에 정하고 시작 (기본값 프리필)
    setSelectedNum(num);
    setCityName(`${num}번의 초록섬`);
    setAvatarEmoji(AVATAR_EMOJIS[num % AVATAR_EMOJIS.length]);
    setAvatarColor(AVATAR_COLORS[num % AVATAR_COLORS.length]);
    setPinDraft([]);
    setStep('setup');
  };

  const togglePinIcon = (icon: string) => {
    setErrorMsg('');
    if (pinDraft.length >= 2) {
      setPinDraft([icon]);
    } else {
      setPinDraft([...pinDraft, icon]);
    }
  };

  const handleCompleteSetup = () => {
    if (selectedNum === null) return;
    if (config.authMode === 'icon_pin' && pinDraft.length < 2) {
      setErrorMsg('비밀 그림 2개를 골라 주세요!');
      return;
    }
    onLoginStudent(selectedNum, {
      cityName: cityName.trim() || `${selectedNum}번의 초록섬`,
      avatarEmoji,
      avatarColor,
      iconPin: config.authMode === 'icon_pin' ? [pinDraft[0], pinDraft[1]] : undefined,
    });
  };

  const handleVerifyPin = () => {
    if (selectedNum === null) return;
    const existing = students[selectedNum];
    if (!existing?.iconPin) {
      onLoginStudent(selectedNum);
      return;
    }
    if (pinDraft.length === 2 && pinDraft[0] === existing.iconPin[0] && pinDraft[1] === existing.iconPin[1]) {
      onLoginStudent(selectedNum);
    } else {
      setErrorMsg('비밀 그림이 달라요! 다시 골라 보거나 선생님께 초기화를 부탁하세요.');
      setPinDraft([]);
    }
  };

  const authModeBadge =
    config.authMode === 'pure'
      ? '⚡ 번호 1탭 즉시 입장'
      : config.authMode === 'device_bind'
        ? '🔒 번호 + 기기 잠금 모드'
        : '🎨 번호 + 비밀 그림 2개';

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-100 via-emerald-50 to-amber-50 flex flex-col items-center justify-center p-4 md:p-8">
      {/* 상단 헤더 */}
      <div className="w-full max-w-4xl flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-500 text-white flex items-center justify-center text-2xl shadow-lg shadow-emerald-200">
            🏙️
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-800">
                423 City
              </h1>
              <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200">
                4학년 3단원 메타월드 · {TEXTBOOK_SOURCE.publisher}
              </span>
            </div>
            <p className="text-xs md:text-sm text-slate-600">
              {config.className} · 학급 코드 <strong className="text-sky-700">{config.classCode}</strong> ·{' '}
              <span className="font-semibold text-emerald-700">{authModeBadge}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onOpenStudentHandout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-extrabold text-xs md:text-sm border border-emerald-200 shadow-sm transition"
          >
            <FileText className="w-4 h-4 text-emerald-600" />
            학생 활동 안내지
          </button>
          <button
            onClick={onEnterTeacherPortal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs md:text-sm shadow-md transition"
          >
            <UserCog className="w-4 h-4" />
            교사 회원가입 · 교실 개설
          </button>
        </div>
      </div>

      {/* 학급 코드 선택 / 입력 바 */}
      <div className="w-full max-w-4xl mb-4 bg-white/90 rounded-2xl p-3 border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-extrabold text-slate-600 inline-flex items-center gap-1">
            <KeyRound className="w-3.5 h-3.5 text-sky-600" /> 우리 반 선택:
          </span>
          {availableClassrooms.map((cls) => (
            <button
              key={cls.classCode}
              type="button"
              onClick={() => onSelectClassCode(cls.classCode)}
              className={`px-2.5 py-1 rounded-lg font-extrabold border transition ${
                cls.classCode === config.classCode
                  ? 'bg-sky-600 text-white border-sky-700 shadow-sm'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-sky-300'
              }`}
            >
              {cls.className} ({cls.classCode})
            </button>
          ))}
        </div>
        <form onSubmit={handleSwitchClass} className="flex items-center gap-1.5">
          <input
            type="text"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            placeholder="학급 코드 입력"
            className="w-28 sm:w-32 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold uppercase"
          />
          <button
            type="submit"
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-extrabold hover:bg-slate-700"
          >
            이동
          </button>
        </form>
      </div>

      {/* 메인 카드 */}
      <div className="w-full max-w-4xl bg-white/95 backdrop-blur rounded-3xl shadow-xl border border-white/80 p-5 md:p-8">
        {step === 'grid' && (
          <>
            {/* 학생용 4단계 활동 안내 요약 카드 */}
            <div className="mb-5 p-4 rounded-2xl bg-gradient-to-r from-sky-50 via-emerald-50 to-indigo-50 border border-sky-200">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <div className="text-xs md:text-sm font-black text-slate-800 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-emerald-600" />
                  📢 4학년 3단원 「423 City」 학생 활동 안내 (이렇게 참여해요!)
                </div>
                <button
                  type="button"
                  onClick={onOpenStudentHandout}
                  className="text-[11px] font-extrabold text-indigo-700 hover:underline"
                >
                  전체 14개 미션 안내지 보기 →
                </button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-[11px] md:text-xs">
                <div className="p-2.5 rounded-xl bg-white/90 border border-sky-100">
                  <div className="font-black text-sky-700">1단계 · 번호 입장</div>
                  <div className="text-slate-600 mt-0.5">이름 없이 내 출석 번호만 눌러 시작!</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white/90 border border-emerald-100">
                  <div className="font-black text-emerald-700">2단계 · 미션 인증</div>
                  <div className="text-slate-600 mt-0.5">교과서 돋보기 읽고 M01~M14 인증!</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white/90 border border-amber-100">
                  <div className="font-black text-amber-700">3단계 · 3D 도시 건설</div>
                  <div className="text-slate-600 mt-0.5">25층 아파트 + 친환경 시설로 조화 보너스!</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white/90 border border-indigo-100">
                  <div className="font-black text-indigo-700">4단계 · 광장·선거</div>
                  <div className="text-slate-600 mt-0.5">전국 여행·이웃 응원·행복시 시장 투표!</div>
                </div>
              </div>
            </div>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6">
              <div>
                <h2 className="text-xl md:text-2xl font-extrabold text-slate-800 flex items-center gap-2">
                  <span>🤖 안녕! 너의 출석 번호를 눌러 입장해 줘!</span>
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  다양한 환경과 도시를 탐험하고, 나만의 에코 섬을 25층 행복시로 키워 보세요.
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold self-start">
                <ShieldCheck className="w-4 h-4" />
                개인정보 ZERO (이름·이메일 미수집)
              </div>
            </div>

            {errorMsg && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold">
                ⚠️ {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-7 gap-2.5 md:gap-3">
              {numbers.map((num) => {
                const st = students[num];
                const isLocked =
                  config.authMode === 'device_bind' && st?.boundDeviceId && st.boundDeviceId !== deviceId;
                return (
                  <button
                    key={num}
                    onClick={() => handleNumberTap(num)}
                    className={`group relative flex flex-col items-center justify-center p-3 md:p-4 rounded-2xl border-2 transition-all active:scale-95 ${
                      st
                        ? 'bg-gradient-to-b from-emerald-50 to-white border-emerald-200 hover:border-emerald-400 hover:shadow-md'
                        : 'bg-slate-50/70 border-slate-200 hover:bg-sky-50 hover:border-sky-400 hover:shadow-md'
                    }`}
                  >
                    {st && (
                      <span
                        className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-white"
                        title="도시 개설 완료"
                      />
                    )}
                    {isLocked && (
                      <Lock className="absolute top-1.5 left-1.5 w-3.5 h-3.5 text-amber-500" />
                    )}
                    <span className="text-xl md:text-2xl font-black text-slate-800 group-hover:text-sky-700">
                      {num}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 mt-0.5 truncate max-w-full">
                      {st ? `${st.avatarEmoji} ${st.cityName}` : '입장하기'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" /> 이미 도시를 만든 번호
                </span>
              </div>
              <span>교과서 출처: {TEXTBOOK_SOURCE.fullLabel}</span>
            </div>
          </>
        )}

        {step === 'setup' && selectedNum !== null && (
          <div className="max-w-lg mx-auto">
            <button
              onClick={() => setStep('grid')}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 mb-3"
            >
              ← 번호 다시 고르기
            </button>
            <div className="text-center mb-5">
              <div
                className="w-20 h-20 rounded-3xl mx-auto flex items-center justify-center text-4xl shadow-lg border-4 border-white mb-3"
                style={{ backgroundColor: avatarColor }}
              >
                {avatarEmoji}
              </div>
              <h2 className="text-2xl font-extrabold text-slate-800">
                환영해요, <span className="text-emerald-600">{selectedNum}번 시민!</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                실명은 적지 말고, 나만의 멋진 <strong>섬·도시 이름</strong>과 아바타를 골라 주세요.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">🏝️ 나의 섬·도시 이름</label>
                <input
                  type="text"
                  maxLength={14}
                  value={cityName}
                  onChange={(e) => setCityName(e.target.value)}
                  placeholder="예: 초록별섬, 바람행복시"
                  className="w-full px-4 py-3 rounded-2xl border-2 border-slate-200 focus:border-emerald-500 focus:outline-none font-bold text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">🎭 아바타 고르기</label>
                <div className="grid grid-cols-6 gap-2">
                  {AVATAR_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setAvatarEmoji(em)}
                      className={`p-2 rounded-xl text-2xl border-2 transition ${
                        avatarEmoji === em ? 'border-emerald-500 bg-emerald-50 scale-105' : 'border-slate-200 bg-white'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">🎨 아바타 배경색</label>
                <div className="flex gap-2 flex-wrap">
                  {AVATAR_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setAvatarColor(c)}
                      className={`w-9 h-9 rounded-full border-4 transition ${
                        avatarColor === c ? 'border-slate-800 scale-110' : 'border-white shadow'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              {config.authMode === 'icon_pin' && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
                  <label className="block text-xs font-bold text-amber-800 mb-2">
                    🔐 비밀 그림 2개를 골라 주세요! ({pinDraft.length}/2) : {pinDraft.join(' + ')}
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {PIN_ICONS.map((ic) => (
                      <button
                        key={ic}
                        type="button"
                        onClick={() => togglePinIcon(ic)}
                        className={`p-2 rounded-xl text-2xl bg-white border-2 ${
                          pinDraft.includes(ic) ? 'border-amber-500 bg-amber-100' : 'border-amber-100'
                        }`}
                      >
                        {ic}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {errorMsg && <p className="text-xs font-bold text-rose-600">⚠️ {errorMsg}</p>}

              <button
                onClick={handleCompleteSetup}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 hover:from-emerald-600 hover:to-sky-600 text-white font-extrabold text-base shadow-lg shadow-emerald-200 flex items-center justify-center gap-2 transition"
              >
                <Sparkles className="w-5 h-5" />
                {selectedNum}번으로 423 City 입장하기
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {step === 'pin_verify' && selectedNum !== null && (
          <div className="max-w-md mx-auto text-center">
            <button
              onClick={() => setStep('grid')}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 mb-4 block"
            >
              ← 번호 다시 고르기
            </button>
            <h2 className="text-2xl font-extrabold text-slate-800 mb-1">{selectedNum}번 비밀 그림 입력</h2>
            <p className="text-xs text-slate-500 mb-4">
              처음 정한 그림 2개를 순서대로 눌러 주세요!
            </p>
            <div className="h-14 rounded-2xl bg-slate-100 flex items-center justify-center gap-4 text-3xl mb-4 border border-slate-200">
              <span>{pinDraft[0] ?? '❓'}</span>
              <span>{pinDraft[1] ?? '❓'}</span>
            </div>
            <div className="grid grid-cols-4 gap-2 mb-4">
              {PIN_ICONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => togglePinIcon(ic)}
                  className="p-3 rounded-2xl text-2xl bg-white border-2 border-slate-200 hover:border-sky-400 active:scale-95"
                >
                  {ic}
                </button>
              ))}
            </div>
            {errorMsg && <p className="text-xs font-bold text-rose-600 mb-3">⚠️ {errorMsg}</p>}
            <button
              onClick={handleVerifyPin}
              disabled={pinDraft.length < 2}
              className="w-full py-3 rounded-2xl bg-sky-600 disabled:bg-slate-300 text-white font-extrabold flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-5 h-5" />
              입장하기
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
