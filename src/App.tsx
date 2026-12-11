import { useEffect, useMemo, useState } from 'react';
import {
  LogOut,
  Map,
  ScrollText,
  Vote,
  Award,
  Sparkles,
  Lock,
  CheckCircle2,
  Clock,
  AlertCircle,
  PauseCircle,
  Zap,
  Building2,
} from 'lucide-react';
import { BADGES, MISSIONS, TEXTBOOK_SOURCE, WORLD_EVENTS } from './data/curriculumData';
import {
  AppState,
  ElectionPoster,
  JobCard,
  MissionDef,
  StudentState,
  Submission,
  TileDef,
} from './types';
import {
  SaveStateOptions,
  calcCityMetrics,
  createInitialStudent,
  getDeviceId,
  loadState,
  loadStateAsync,
  resetAllDataAsync,
  saveState,
  subscribeState,
} from './store/gameStore';
import { LoginScreen } from './components/LoginScreen';
import { IslandCanvas } from './components/IslandCanvas';
import { ClassPlaza } from './components/ClassPlaza';
import { MissionModal } from './components/MissionModal';
import { ElectionHub } from './components/ElectionHub';
import { TeacherDashboard } from './components/TeacherDashboard';
import { TripoStudioModal } from './components/TripoStudioModal';
import { ActivityGuideBar, OnboardingModal } from './components/ActivityGuideBar';
import { TeacherPortal } from './components/TeacherPortal';
import { StudentHandoutView } from './components/StudentHandoutView';
import {
  ensureCleanStorageInit,
  findClassroomByCode,
  findClassroomByCodeAsync,
  loadClassrooms,
  syncRemoteClassrooms,
  updateClassroomSummary,
} from './store/authStore';
import { isCloudSyncEnabled } from './lib/oracleApi';

const SESSION_STUDENT_KEY = '423city_current_student_num';
const SESSION_CLASS_KEY = '423city_current_class_code';

function resolveInitialClassCode(): string | null {
  ensureCleanStorageInit();
  const classrooms = loadClassrooms();
  if (typeof window !== 'undefined') {
    const urlCode = new URLSearchParams(window.location.search).get('class');
    if (urlCode && urlCode.trim()) {
      const found = findClassroomByCode(urlCode);
      if (found) return found.classCode;
    }
  }
  try {
    const savedClass = sessionStorage.getItem(SESSION_CLASS_KEY);
    if (savedClass) {
      const found = findClassroomByCode(savedClass);
      if (found) return found.classCode;
      sessionStorage.removeItem(SESSION_CLASS_KEY);
      sessionStorage.removeItem(SESSION_STUDENT_KEY);
    }
  } catch {
    // 무시
  }
  return classrooms[0]?.classCode ?? null;
}

function resolveInitialStudentNumber(initialCode: string | null): number | null {
  if (!initialCode) return null;
  try {
    const savedClass = sessionStorage.getItem(SESSION_CLASS_KEY);
    const savedNum = sessionStorage.getItem(SESSION_STUDENT_KEY);
    if (savedClass && savedClass.toUpperCase() !== initialCode.toUpperCase()) {
      sessionStorage.removeItem(SESSION_STUDENT_KEY);
      return null;
    }
    return savedNum ? Number(savedNum) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [activeClassCode, setActiveClassCode] = useState<string | null>(() => resolveInitialClassCode());
  const [state, setState] = useState<AppState | null>(() => {
    const initialCode = resolveInitialClassCode();
    return initialCode ? loadState(initialCode) : null;
  });
  const [currentNumber, setCurrentNumber] = useState<number | null>(() =>
    resolveInitialStudentNumber(resolveInitialClassCode()),
  );
  const [viewMode, setViewMode] = useState<'login' | 'student' | 'teacher_portal' | 'teacher' | 'handout'>(() => {
    const initialCode = resolveInitialClassCode();
    const num = resolveInitialStudentNumber(initialCode);
    return initialCode && num !== null ? 'student' : 'login';
  });
  const [handoutReturnTo, setHandoutReturnTo] = useState<'login' | 'teacher_portal' | 'teacher'>('login');

  const [mainTab, setMainTab] = useState<'island' | 'plaza' | 'missions' | 'election' | 'profile'>('island');
  const [plazaSubTarget, setPlazaSubTarget] = useState<'none' | 'station' | 'neighbors' | 'observatory' | 'wuribot'>('none');
  const [activeMission, setActiveMission] = useState<MissionDef | null>(null);
  const [tripoModal, setTripoModal] = useState<{ open: boolean; slotId?: string; sketch?: string }>({
    open: false,
  });
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [chapterFilter, setChapterFilter] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [toast, setToast] = useState<string | null>(null);

  const syncClassCodeUrl = (code: string | null) => {
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      if (code) {
        url.searchParams.set('class', code);
      } else {
        url.searchParams.delete('class');
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // 무시
    }
  };

  const switchActiveClass = (code: string | null) => {
    const normalized = code ? code.trim().toUpperCase() : null;
    setActiveClassCode(normalized);
    setState(normalized ? loadState(normalized) : null);
    try {
      if (normalized) {
        sessionStorage.setItem(SESSION_CLASS_KEY, normalized);
      } else {
        sessionStorage.removeItem(SESSION_CLASS_KEY);
      }
    } catch {
      // 무시
    }
    syncClassCodeUrl(normalized);
  };

  // 클라우드(Supabase 또는 오라클 클라우드 서버) 모드일 때 URL ?class= 또는 원격 학급 목록 초기 동기화
  useEffect(() => {
    if (!isCloudSyncEnabled()) return;
    let cancelled = false;
    (async () => {
      const urlCode =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('class')?.trim().toUpperCase() || null
          : null;

      const remoteList = await syncRemoteClassrooms();
      if (cancelled) return;

      if (urlCode) {
        const found = await findClassroomByCodeAsync(urlCode);
        if (!cancelled && found) {
          const remoteState = await loadStateAsync(found.classCode);
          if (!cancelled) {
            setActiveClassCode(found.classCode);
            setState(remoteState);
            try {
              sessionStorage.setItem(SESSION_CLASS_KEY, found.classCode);
            } catch {
              // 무시
            }
          }
          return;
        }
      }

      if (!activeClassCode && remoteList.length > 0) {
        const firstCode = remoteList[0].classCode;
        const remoteState = await loadStateAsync(firstCode);
        if (!cancelled) {
          setActiveClassCode(firstCode);
          setState(remoteState);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!activeClassCode) {
      setState(null);
      return;
    }
    let cancelled = false;
    const cached = loadState(activeClassCode);
    if (cached) setState(cached);
    try {
      sessionStorage.setItem(SESSION_CLASS_KEY, activeClassCode);
    } catch {
      // 무시
    }
    if (isCloudSyncEnabled()) {
      void loadStateAsync(activeClassCode).then((remote) => {
        if (!cancelled) setState(remote);
      });
    }
    const unsub = subscribeState((next) => {
      if (!cancelled) setState(next);
    }, activeClassCode);
    return () => {
      cancelled = true;
      unsub();
    };
  }, [activeClassCode]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  const commit = (updater: (prev: AppState) => AppState, saveOptions?: SaveStateOptions) => {
    if (!activeClassCode) return;
    setState((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      saveState(next, activeClassCode, saveOptions);
      return next;
    });
  };

  const student: StudentState | null =
    state && currentNumber !== null ? (state.students[currentNumber] ?? null) : null;

  const metrics = useMemo(
    () => (state && student ? calcCityMetrics(student, state.submissions) : null),
    [state, student],
  );

  // 번호 로그인 처리
  const handleLoginStudent = (
    num: number,
    setup?: { cityName: string; avatarEmoji: string; avatarColor: string; iconPin?: [string, string] },
  ) => {
    const deviceId = getDeviceId();
    commit((prev) => {
      const existing = prev.students[num];
      const nextStudent: StudentState = existing
        ? {
            ...existing,
            online: true,
            lastActiveAt: new Date().toISOString(),
            boundDeviceId:
              prev.config.authMode === 'device_bind' ? existing.boundDeviceId || deviceId : existing.boundDeviceId,
          }
        : {
            ...createInitialStudent(num),
            cityName: setup?.cityName || `${num}번의 초록섬`,
            avatarEmoji: setup?.avatarEmoji || '🧒',
            avatarColor: setup?.avatarColor || '#10b981',
            iconPin: setup?.iconPin,
            boundDeviceId: prev.config.authMode === 'device_bind' ? deviceId : undefined,
            online: true,
          };
      return {
        ...prev,
        students: { ...prev.students, [num]: nextStudent },
      };
    }, { studentNumbers: [num], syncClassroom: false });
    sessionStorage.setItem(SESSION_STUDENT_KEY, String(num));
    setCurrentNumber(num);
    setViewMode('student');
    setMainTab('island');
    if (setup) setShowOnboarding(true);
    showToast(`🎉 ${num}번 시민, 423 City에 어서 오세요!`);
  };

  const handleLogout = () => {
    if (currentNumber !== null) {
      commit((prev) => {
        const st = prev.students[currentNumber];
        if (!st) return prev;
        return { ...prev, students: { ...prev.students, [currentNumber]: { ...st, online: false } } };
      }, { studentNumbers: [currentNumber], syncClassroom: false });
    }
    sessionStorage.removeItem(SESSION_STUDENT_KEY);
    setCurrentNumber(null);
    setViewMode('login');
  };

  // 타일 건설 / 아파트 25층 수직 증축
  const handlePlaceOrUpgrade = (x: number, y: number, tileDef: TileDef) => {
    if (!student) return;
    commit((prev) => {
      const st = prev.students[student.number];
      if (!st) return prev;
      const idx = st.tiles.findIndex((t) => t.x === x && t.y === y);
      let nextTiles = [...st.tiles];
      let msg = `🏗️ '${tileDef.name}' 건설 완료!`;

      if (idx >= 0 && tileDef.category === 'housing') {
        const nextFloor = nextTiles[idx].floors + 1;
        nextTiles[idx] = { ...nextTiles[idx], floors: nextFloor };
        msg = `🏢 아파트 ${nextFloor}층 수직 증축 완료! (교과서 p.125)`;
      } else {
        nextTiles.push({ x, y, tileId: tileDef.id, floors: 1 });
      }

      showToast(msg);
      return {
        ...prev,
        students: {
          ...prev.students,
          [st.number]: {
            ...st,
            coins: st.coins - tileDef.coinCost,
            ecoLeaves: st.ecoLeaves - tileDef.ecoCost,
            tiles: nextTiles,
            lastActiveAt: new Date().toISOString(),
          },
        },
      };
    }, { studentNumbers: [student.number], syncClassroom: false });
  };

  const handleRemoveTile = (x: number, y: number) => {
    if (!student) return;
    commit((prev) => {
      const st = prev.students[student.number];
      if (!st) return prev;
      const nextTiles = st.tiles.filter((t) => !(t.x === x && t.y === y));
      showToast('🗑️ 시설을 정리했어요! (빈 땅으로 복구)');
      return {
        ...prev,
        students: { ...prev.students, [st.number]: { ...st, tiles: nextTiles } },
      };
    }, { studentNumbers: [student.number], syncClassroom: false });
  };

  // 미션 제출 및 인증 보상 지급
  const handleSubmitMission = (res: {
    missionId: string;
    status: 'approved' | 'pending';
    payload: Record<string, string>;
    imageDataUrl?: string;
    groupMembers?: number[];
    jobCard?: Omit<JobCard, 'studentNumber'>;
  }) => {
    if (!student) return;
    const mission = MISSIONS.find((m) => m.id === res.missionId);
    if (!mission) return;

    const newSub: Submission = {
      id: 'sub_' + Date.now() + '_' + student.number,
      studentNumber: student.number,
      missionId: res.missionId,
      status: res.status,
      payload: res.payload,
      imageDataUrl: res.imageDataUrl,
      groupMembers: res.groupMembers,
      teacherStamp: false,
      submittedAt: new Date().toISOString(),
    };

    commit((prev) => {
      const alreadyApproved = prev.submissions.some(
        (s) => s.studentNumber === student.number && s.missionId === res.missionId && s.status === 'approved',
      );
      const filteredSubs = prev.submissions.filter(
        (s) => !(s.studentNumber === student.number && s.missionId === res.missionId),
      );

      const st = prev.students[student.number];
      const nextSt: StudentState = { ...st, lastActiveAt: new Date().toISOString() };
      if (res.jobCard) {
        nextSt.jobCard = { ...res.jobCard, studentNumber: student.number };
      }
      if (res.status === 'approved' && !alreadyApproved) {
        nextSt.coins += mission.coinReward;
        nextSt.ecoLeaves += mission.ecoReward;
        if (mission.badgeId && !nextSt.badges.includes(mission.badgeId)) {
          nextSt.badges = [...nextSt.badges, mission.badgeId];
        }
      }

      return {
        ...prev,
        students: { ...prev.students, [student.number]: nextSt },
        submissions: [newSub, ...filteredSubs],
      };
    }, { studentNumbers: [student.number], syncConfig: false, upsertSubmissions: [newSub] });

    setActiveMission(null);
    if (res.status === 'approved') {
      showToast(`🎉 [${mission.id}] 인증 완료! 🧱+${mission.coinReward} 🍃+${mission.ecoReward} 지급!`);
    } else {
      showToast(`📨 [${mission.id}] 선생님 승인 대기열로 전송했어요! 승인되면 보상이 들어와요.`);
    }
  };

  // 광장 아바타 이동 / 안전 스탬프 / 도시 여권 / 이웃 응원 / 전망대 클리어
  const handleMoveAvatar = (x: number, y: number) => {
    if (!student) return;
    commit((prev) => {
      const st = prev.students[student.number];
      if (!st) return prev;
      return { ...prev, students: { ...prev.students, [st.number]: { ...st, plazaPos: { x, y } } } };
    }, { studentNumbers: [student.number], syncClassroom: false });
  };

  const handleSendReaction = (text: string) => {
    if (!student) return;
    commit((prev) => {
      const st = prev.students[student.number];
      if (!st) return prev;
      return {
        ...prev,
        students: { ...prev.students, [st.number]: { ...st, plazaReaction: { text, at: Date.now() } } },
      };
    }, { studentNumbers: [student.number], syncClassroom: false });
  };

  const handleVisitKoreaCity = (cityId: string) => {
    if (!student) return;
    commit((prev) => {
      const st = prev.students[student.number];
      if (!st || st.visitedCities.includes(cityId)) return prev;
      return {
        ...prev,
        students: {
          ...prev.students,
          [st.number]: {
            ...st,
            coins: st.coins + 20,
            visitedCities: [...st.visitedCities, cityId],
          },
        },
      };
    }, { studentNumbers: [student.number], syncClassroom: false });
    showToast('🚆 도시 여권 스탬프 획득! (+20 코인)');
  };

  const handleCheerNeighbor = (targetNumber: number, sticker: string, message: string) => {
    if (!student || targetNumber === student.number) return;
    commit((prev) => {
      const me = prev.students[student.number];
      const target = prev.students[targetNumber];
      if (!me || !target) return prev;
      const bonusEco = me.dailyCheersSent < 3 ? 10 : 0;
      return {
        ...prev,
        students: {
          ...prev.students,
          [me.number]: {
            ...me,
            ecoLeaves: me.ecoLeaves + bonusEco,
            dailyCheersSent: me.dailyCheersSent + 1,
          },
          [target.number]: {
            ...target,
            cheersReceived: [
              { fromNumber: me.number, toNumber: target.number, sticker, message, createdAt: new Date().toISOString() },
              ...target.cheersReceived,
            ],
          },
        },
      };
    }, { studentNumbers: [student.number, targetNumber], syncClassroom: false });
    showToast(`❤️ ${targetNumber}번 친구 도시를 응원했어요! (일일 보너스 🍃+10)`);
  };

  const handleClearObservatory = () => {
    if (!student) return;
    commit((prev) => {
      const st = prev.students[student.number];
      if (!st) return prev;
      const firstClear = !st.observatoryCleared;
      return {
        ...prev,
        students: {
          ...prev.students,
          [st.number]: {
            ...st,
            observatoryCleared: true,
            coins: firstClear ? st.coins + 120 : st.coins,
            ecoLeaves: firstClear ? st.ecoLeaves + 20 : st.ecoLeaves,
          },
        },
      };
    }, { studentNumbers: [student.number], syncClassroom: false });
    showToast('🗼 전망대 3층 정복 성공! (+120 코인, +20 에코)');
  };

  // M14 선거 포스터 저장 & 투표
  const handleSavePoster = (posterData: Omit<ElectionPoster, 'id' | 'createdAt'>) => {
    if (!student) return;
    const nextPoster: ElectionPoster = {
      ...posterData,
      id: 'poster_' + student.number + '_' + Date.now(),
      createdAt: new Date().toISOString(),
    };
    commit((prev) => {
      const others = prev.posters.filter((p) => p.candidateNumber !== student.number);
      return { ...prev, posters: [nextPoster, ...others] };
    }, { studentNumbers: [], syncConfig: false, upsertPosters: [nextPoster] });
    showToast('🏛️ 기호 ' + student.number + '번 선거 포스터가 시청 광장에 전시되었어요!');
  };

  const handleCastVote = (posterId: string) => {
    if (!student) return;
    const m14 = MISSIONS.find((m) => m.id === 'M14')!;
    const m14Sub: Submission = {
      id: 'sub_m14_' + student.number,
      studentNumber: student.number,
      missionId: 'M14',
      status: 'approved',
      payload: { summary: '행복시 시장 선거 투표 및 참여 완료' },
      teacherStamp: false,
      submittedAt: new Date().toISOString(),
    };
    commit((prev) => {
      const alreadyApproved = prev.submissions.some(
        (s) => s.studentNumber === student.number && s.missionId === 'M14' && s.status === 'approved',
      );
      const st = prev.students[student.number];
      const nextSt: StudentState = {
        ...st,
        votedPosterId: posterId,
        coins: alreadyApproved ? st.coins : st.coins + m14.coinReward,
        ecoLeaves: alreadyApproved ? st.ecoLeaves : st.ecoLeaves + m14.ecoReward,
        badges:
          m14.badgeId && !st.badges.includes(m14.badgeId) ? [...st.badges, m14.badgeId] : st.badges,
      };
      const nextSubs = alreadyApproved ? prev.submissions : [m14Sub, ...prev.submissions];
      return {
        ...prev,
        students: { ...prev.students, [student.number]: nextSt },
        submissions: nextSubs,
        votes: { ...prev.votes, [student.number]: posterId },
      };
    }, {
      studentNumbers: [student.number],
      syncConfig: false,
      upsertSubmissions: [m14Sub],
      upsertVotes: { [student.number]: posterId },
    });
    showToast('🗳️ 소중한 한 표 완료! [M14 행복시 시장 선거] 미션이 인증되었습니다!');
  };

  // 교사 관제 액션들
  const handleReviewSubmission = (
    subId: string,
    decision: 'approved' | 'revision',
    stamp = false,
    feedback?: string,
  ) => {
    if (!state) return;
    const targetSub = state.submissions.find((s) => s.id === subId);
    if (!targetSub) return;
    const mission = MISSIONS.find((m) => m.id === targetSub.missionId);
    const affectedNumbers =
      decision === 'approved' && targetSub.groupMembers && targetSub.groupMembers.length > 0
        ? targetSub.groupMembers
        : [targetSub.studentNumber];

    const updatedMainSub: Submission = {
      ...targetSub,
      status: decision,
      teacherStamp: stamp,
      teacherFeedback: feedback,
    };
    const extraSubs: Submission[] = [];
    if (decision === 'approved' && mission) {
      for (const num of affectedNumbers) {
        const already = state.submissions.some(
          (s) => s.studentNumber === num && s.missionId === mission.id && s.status === 'approved',
        );
        if (num !== targetSub.studentNumber && !already) {
          extraSubs.push({
            ...targetSub,
            id: `sub_grp_${Date.now()}_${num}`,
            studentNumber: num,
            status: 'approved',
            teacherStamp: stamp,
            teacherFeedback: feedback,
          });
        }
      }
    }

    commit((prev) => {
      const nextStudents = { ...prev.students };
      if (decision === 'approved' && mission) {
        for (const num of affectedNumbers) {
          const st = nextStudents[num] || createInitialStudent(num);
          const already = prev.submissions.some(
            (s) => s.studentNumber === num && s.missionId === mission.id && s.status === 'approved',
          );
          nextStudents[num] = {
            ...st,
            coins: already ? st.coins : st.coins + mission.coinReward,
            ecoLeaves: (already ? st.ecoLeaves : st.ecoLeaves + mission.ecoReward) + (stamp ? 20 : 0),
            badges:
              mission.badgeId && !st.badges.includes(mission.badgeId)
                ? [...st.badges, mission.badgeId]
                : st.badges,
          };
        }
      }

      const nextSubs = prev.submissions.map((s) => (s.id === subId ? updatedMainSub : s));
      return {
        ...prev,
        students: nextStudents,
        submissions: [...extraSubs, ...nextSubs],
      };
    }, {
      studentNumbers: decision === 'approved' ? affectedNumbers : [],
      syncConfig: false,
      upsertSubmissions: [updatedMainSub, ...extraSubs],
    });
    showToast(decision === 'approved' ? '✅ 승인 및 보상 지급 완료!' : '💬 보완 요청을 전송했습니다.');
  };

  const handleApproveAllPending = () => {
    if (!state) return;
    const pendingList = state.submissions.filter((s) => s.status === 'pending');
    if (pendingList.length === 0) return;

    const affectedSet = new Set<number>();
    const updatedSubs: Submission[] = [];
    const extraSubs: Submission[] = [];
    const approvedTracker = new Set(
      state.submissions.filter((s) => s.status === 'approved').map((s) => `${s.studentNumber}:${s.missionId}`),
    );

    for (const targetSub of pendingList) {
      updatedSubs.push({ ...targetSub, status: 'approved' });
      const mission = MISSIONS.find((m) => m.id === targetSub.missionId);
      if (!mission) continue;
      const affected =
        targetSub.groupMembers && targetSub.groupMembers.length > 0
          ? targetSub.groupMembers
          : [targetSub.studentNumber];
      for (const num of affected) {
        affectedSet.add(num);
        const key = `${num}:${mission.id}`;
        if (!approvedTracker.has(key)) {
          approvedTracker.add(key);
          if (num !== targetSub.studentNumber) {
            extraSubs.push({
              ...targetSub,
              id: `sub_grp_${Date.now()}_${num}_${mission.id}`,
              studentNumber: num,
              status: 'approved',
            });
          }
        }
      }
    }

    commit((prev) => {
      const nextStudents = { ...prev.students };
      const tracker = new Set(
        prev.submissions.filter((s) => s.status === 'approved').map((s) => `${s.studentNumber}:${s.missionId}`),
      );

      for (const targetSub of pendingList) {
        const mission = MISSIONS.find((m) => m.id === targetSub.missionId);
        if (!mission) continue;
        const affected =
          targetSub.groupMembers && targetSub.groupMembers.length > 0
            ? targetSub.groupMembers
            : [targetSub.studentNumber];
        for (const num of affected) {
          const key = `${num}:${mission.id}`;
          const st = nextStudents[num] || createInitialStudent(num);
          if (!tracker.has(key)) {
            tracker.add(key);
            nextStudents[num] = {
              ...st,
              coins: st.coins + mission.coinReward,
              ecoLeaves: st.ecoLeaves + mission.ecoReward,
              badges:
                mission.badgeId && !st.badges.includes(mission.badgeId)
                  ? [...st.badges, mission.badgeId]
                  : st.badges,
            };
          }
        }
      }

      const pendingIds = new Set(pendingList.map((p) => p.id));
      const nextSubs = prev.submissions.map((s) =>
        pendingIds.has(s.id) ? { ...s, status: 'approved' as const } : s,
      );
      return {
        ...prev,
        students: nextStudents,
        submissions: [...extraSubs, ...nextSubs],
      };
    }, {
      studentNumbers: Array.from(affectedSet),
      syncConfig: false,
      upsertSubmissions: [...updatedSubs, ...extraSubs],
    });
    showToast(`✅ 대기 중이던 ${pendingList.length}건을 한 번에 모두 승인했습니다!`);
  };

  const handleTriggerEvent = (eventId: string) => {
    if (!state) return;
    const ev = WORLD_EVENTS.find((e) => e.id === eventId);
    if (!ev) return;
    const applied: number[] = [];
    Object.values(state.students).forEach((st) => {
      if (st.tiles.some((t) => ev.requiredTileIds.includes(t.tileId))) {
        applied.push(st.number);
      }
    });
    commit((prev) => {
      const nextStudents = { ...prev.students };
      for (const num of applied) {
        const st = nextStudents[num];
        if (!st) continue;
        nextStudents[num] = {
          ...st,
          coins: st.coins + ev.bonusCoins,
          ecoLeaves: st.ecoLeaves + ev.bonusEco,
        };
      }
      return {
        ...prev,
        students: nextStudents,
        config: {
          ...prev.config,
          activeEvent: { eventId, triggeredAt: new Date().toISOString(), appliedToNumbers: applied },
        },
      };
    }, { studentNumbers: applied, syncConfig: true });
    showToast(`⚡ [${ev.title}] 이벤트 카드가 학급 전체에 발동되었습니다!`);
  };

  // 뷰 분기
  if (viewMode === 'handout' && state) {
    return (
      <StudentHandoutView
        state={state}
        onBack={() => setViewMode(handoutReturnTo)}
      />
    );
  }

  if (viewMode === 'teacher_portal') {
    return (
      <>
        <TeacherPortal
          onOpenDashboard={(code) => {
            switchActiveClass(code);
            setViewMode('teacher');
          }}
          onOpenHandout={(code) => {
            switchActiveClass(code);
            setHandoutReturnTo('teacher_portal');
            setViewMode('handout');
          }}
          onEnterStudentClass={(code) => {
            sessionStorage.removeItem(SESSION_STUDENT_KEY);
            setCurrentNumber(null);
            switchActiveClass(code);
            setViewMode('login');
          }}
          onClassroomCreated={(code) => {
            switchActiveClass(code);
          }}
          onClassroomDeleted={(deletedCode) => {
            if (activeClassCode && activeClassCode.toUpperCase() === deletedCode.toUpperCase()) {
              sessionStorage.removeItem(SESSION_STUDENT_KEY);
              setCurrentNumber(null);
              const remaining = loadClassrooms();
              switchActiveClass(remaining[0]?.classCode ?? null);
            }
          }}
          onAllDataReset={() => {
            sessionStorage.removeItem(SESSION_STUDENT_KEY);
            setCurrentNumber(null);
            switchActiveClass(null);
            showToast('🔄 모든 회원 등록 자료와 학급 기록이 초기화되었습니다.');
          }}
          onBackToLogin={() => setViewMode('login')}
        />
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl bg-slate-900 text-white text-sm font-extrabold shadow-2xl">
            {toast}
          </div>
        )}
      </>
    );
  }

  if (viewMode === 'teacher' && state && activeClassCode) {
    return (
      <>
        <TeacherDashboard
          state={state}
          onUpdateConfig={(patch) => {
            commit((prev) => ({ ...prev, config: { ...prev.config, ...patch } }), {
              studentNumbers: [],
              syncConfig: true,
            });
            updateClassroomSummary(activeClassCode, {
              className: patch.className,
              maxStudents: patch.maxStudents,
              authMode: patch.authMode,
            });
          }}
          onReviewSubmission={handleReviewSubmission}
          onApproveAllPending={handleApproveAllPending}
          onTriggerEvent={handleTriggerEvent}
          onUnlockDevice={(num) => {
            commit((prev) => {
              const st = prev.students[num];
              if (!st) return prev;
              return {
                ...prev,
                students: { ...prev.students, [num]: { ...st, boundDeviceId: undefined, iconPin: undefined } },
              };
            }, { studentNumbers: [num], syncConfig: false });
            showToast(`🔓 ${num}번 학생의 기기 잠금 및 그림 PIN이 초기화되었습니다.`);
          }}
          onResetAll={() => {
            void resetAllDataAsync(activeClassCode).then((cleared) => {
              setState(cleared);
              showToast('🔄 현재 교실 학생 데이터가 초기화되었습니다.');
            });
          }}
          onOpenHandout={() => {
            setHandoutReturnTo('teacher');
            setViewMode('handout');
          }}
          onExit={() => setViewMode('teacher_portal')}
        />
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl bg-slate-900 text-white text-sm font-extrabold shadow-2xl">
            {toast}
          </div>
        )}
      </>
    );
  }

  if (viewMode === 'login' || !state || !student || !metrics) {
    return (
      <>
        <LoginScreen
          state={state}
          onSelectClassCode={(code) => {
            sessionStorage.removeItem(SESSION_STUDENT_KEY);
            setCurrentNumber(null);
            switchActiveClass(code);
            showToast(`🏫 '${code}' 교실로 이동했어요!`);
          }}
          onLoginStudent={handleLoginStudent}
          onEnterTeacherPortal={() => setViewMode('teacher_portal')}
          onOpenStudentHandout={() => {
            if (!state) return;
            setHandoutReturnTo('login');
            setViewMode('handout');
          }}
        />
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl bg-slate-900 text-white text-sm font-extrabold shadow-2xl">
            {toast}
          </div>
        )}
      </>
    );
  }

  const activeEvDef = state.config.activeEvent
    ? WORLD_EVENTS.find((e) => e.id === state.config.activeEvent!.eventId)
    : null;
  const studentGotEventBonus =
    activeEvDef && state.config.activeEvent?.appliedToNumbers.includes(student.number);

  const visibleMissions =
    chapterFilter === 0 ? MISSIONS : MISSIONS.filter((m) => m.chapter === chapterFilter);

  const nextRecommendedMission =
    MISSIONS.find(
      (m) =>
        m.order <= state.config.unlockedMissionOrder &&
        !state.submissions.some(
          (s) => s.studentNumber === student.number && s.missionId === m.id && s.status === 'approved',
        ),
    ) ?? null;

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50 via-emerald-50/40 to-slate-100 pb-24">
      {/* 교사 집중 일시정지 오버레이 */}
      {state.config.isPaused && (
        <div className="fixed inset-0 z-50 bg-slate-900/90 backdrop-blur-md flex flex-col items-center justify-center text-white p-6 text-center">
          <PauseCircle className="w-20 h-20 text-amber-400 mb-4 animate-bounce" />
          <h2 className="text-3xl md:text-4xl font-black mb-2">👀 잠깐! 선생님을 보세요!</h2>
          <p className="text-base md:text-lg text-slate-300 max-w-md">
            선생님의 중요한 설명이 끝날 때까지 화면이 잠시 쉬고 있어요. 설명을 잘 듣고 다시 행복시를 만들어 봐요! 🤖
          </p>
        </div>
      )}

      {/* 상단 HUD 헤더 (모바일 컴팩트 최적화) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 shadow-sm">
        <div className="max-w-6xl mx-auto px-3 md:px-5 py-2 flex items-center justify-between gap-2">
          {/* 좌측: 번호 & 도시 프로필 */}
          <div className="flex items-center gap-2 min-w-0">
            <div
              className="w-9 h-9 md:w-10 md:h-10 rounded-xl md:rounded-2xl flex items-center justify-center text-lg md:text-xl text-white shadow border-2 border-white shrink-0"
              style={{ backgroundColor: student.avatarColor }}
            >
              {student.avatarEmoji}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-black text-xs sm:text-sm md:text-base text-slate-800 truncate">
                  {student.number}번 · {student.cityName}
                </span>
                <span className="px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-black shrink-0">
                  Lv.{metrics.level}
                  <span className="hidden sm:inline"> {metrics.levelTitle}</span>
                </span>
              </div>
              {/* 발전 / 생태 / 인구 3대 지표 */}
              <div className="flex items-center gap-2 text-[10px] sm:text-[11px] font-extrabold mt-0.5">
                <span className="text-sky-700">🏗️{metrics.devScore}</span>
                <span className={metrics.ecoScore < 30 ? 'text-rose-600 animate-pulse' : 'text-emerald-700'}>
                  🌿{metrics.ecoScore}
                </span>
                <span className="text-amber-700">👨‍👩‍👧{metrics.population}명</span>
              </div>
            </div>
          </div>

          {/* 우측: 이중 재화 & 로그아웃 */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="px-2 sm:px-3 py-1 rounded-xl bg-amber-50 border border-amber-200 text-[11px] sm:text-xs font-black text-amber-800">
              🧱{student.coins}
            </div>
            <div className="px-2 sm:px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] sm:text-xs font-black text-emerald-800">
              🍃{student.ecoLeaves}
            </div>
            <button
              onClick={handleLogout}
              className="p-1.5 sm:p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
              title="번호 바꾸기 / 나가기"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* 메인 컨테이너 */}
      <main className="max-w-6xl mx-auto px-3 md:px-5 pt-4 space-y-4">
        {/* 상단: 다음 추천 미션 & 현재 공간 구체적 활동 안내 */}
        <ActivityGuideBar
          currentTab={mainTab}
          nextMission={nextRecommendedMission}
          completedCount={metrics.completedMissionCount}
          totalCount={MISSIONS.length}
          onStartNextMission={(m) => setActiveMission(m)}
          onOpenOnboarding={() => setShowOnboarding(true)}
        />

        {/* 실시간 이벤트 카드 배너 (교사 발동 시) */}
        {activeEvDef && (
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-100 via-yellow-50 to-emerald-100 border-2 border-amber-300 shadow-sm flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="text-2xl">{activeEvDef.emoji}</span>
              <div>
                <div className="text-xs md:text-sm font-black text-slate-800 flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-amber-600" />
                  [학급 이벤트 발동!] {activeEvDef.title} ({activeEvDef.textbookRef})
                </div>
                <p className="text-xs font-bold text-slate-700 mt-0.5">
                  {studentGotEventBonus ? `🎉 ${activeEvDef.bonusMessage}` : `💡 ${activeEvDef.warningMessage}`}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* 뷰 1: 개인 메타 공간 (나의 섬 → 나의 도시) */}
        {mainTab === 'island' && (
          <IslandCanvas
            student={student}
            metrics={metrics}
            onPlaceOrUpgrade={handlePlaceOrUpgrade}
            onRemoveTile={handleRemoveTile}
            onNotify={showToast}
            onOpenTripoStudio={(slotId) => setTripoModal({ open: true, slotId })}
          />
        )}

        {/* 뷰 2: 학급 공용 메타 공간 (우리 반 행복시 광장) */}
        {mainTab === 'plaza' && (
          <ClassPlaza
            state={state}
            student={student}
            initialSubModal={plazaSubTarget}
            onMoveAvatar={handleMoveAvatar}
            onSendReaction={handleSendReaction}
            onVisitKoreaCity={handleVisitKoreaCity}
            onCheerNeighbor={handleCheerNeighbor}
            onClearObservatory={handleClearObservatory}
            onOpenElection={() => setMainTab('election')}
          />
        )}

        {/* 뷰 3: 4학년 3단원 14개 미션 보드 */}
        {mainTab === 'missions' && (
          <div className="space-y-4">
            <div className="bg-white rounded-3xl p-4 md:p-5 border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg md:text-xl font-black text-slate-800">
                  📜 4학년 3단원 미션 인증 보드 ({metrics.completedMissionCount}/{MISSIONS.length} 완료)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  근거 교과서: <strong>{TEXTBOOK_SOURCE.fullLabel}</strong> · 미션을 인증해 건축 코인(🧱)과 에코 리프(🍃)를 모아 보세요!
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 0, label: '전체' },
                  { id: 1, label: 'Ch.1 환경 탐정' },
                  { id: 2, label: 'Ch.2 조화 개발' },
                  { id: 3, label: 'Ch.3 수직 시티' },
                  { id: 4, label: 'Ch.4 전망대·선거' },
                ].map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setChapterFilter(c.id as typeof chapterFilter)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold ${
                      chapterFilter === c.id
                        ? 'bg-emerald-500 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {visibleMissions.map((mission) => {
                const locked = mission.order > state.config.unlockedMissionOrder;
                const sub = state.submissions.find(
                  (s) => s.studentNumber === student.number && s.missionId === mission.id,
                );
                return (
                  <button
                    key={mission.id}
                    disabled={locked}
                    onClick={() => setActiveMission(mission)}
                    className={`text-left p-4 rounded-2xl border-2 transition-all flex flex-col justify-between gap-2.5 ${
                      locked
                        ? 'bg-slate-100 border-slate-200 opacity-60 cursor-not-allowed'
                        : sub?.status === 'approved'
                          ? 'bg-emerald-50/70 border-emerald-300 hover:shadow-md'
                          : sub?.status === 'pending'
                            ? 'bg-amber-50/70 border-amber-300 hover:shadow-md'
                            : sub?.status === 'revision'
                              ? 'bg-rose-50/80 border-rose-400 hover:shadow-md ring-2 ring-rose-200'
                              : 'bg-white border-slate-200 hover:border-sky-400 hover:shadow-md'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[11px] font-black text-sky-700">
                          {mission.id} · {mission.textbookPages}
                        </span>
                        {locked ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 text-[10px] font-black">
                            <Lock className="w-3 h-3" /> 차시 잠금
                          </span>
                        ) : sub?.status === 'approved' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-black">
                            <CheckCircle2 className="w-3 h-3" /> 인증 완료
                          </span>
                        ) : sub?.status === 'pending' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black">
                            <Clock className="w-3 h-3" /> 승인 대기
                          </span>
                        ) : sub?.status === 'revision' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black animate-pulse">
                            <AlertCircle className="w-3 h-3" /> 보완 수정하기 →
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-black">
                            도전하기 →
                          </span>
                        )}
                      </div>
                      <h3 className="font-extrabold text-sm md:text-base text-slate-800">{mission.title}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">{mission.subtitle}</p>
                      {sub?.status === 'revision' && (
                        <p className="mt-2 px-2.5 py-1.5 rounded-xl bg-white border border-rose-200 text-[11px] font-bold text-rose-700">
                          💬 선생님 피드백: {sub.teacherFeedback || '조금 더 보완해서 다시 제출해 보자!'}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-bold pt-2 border-t border-slate-100">
                      <span className="text-slate-500">{mission.chapterTitle}</span>
                      <span className="text-amber-700">
                        🧱+{mission.coinReward} · 🍃+{mission.ecoReward}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 뷰 4: 행복시 시장 선거 */}
        {mainTab === 'election' && (
          <ElectionHub
            state={state}
            student={student}
            onSavePoster={handleSavePoster}
            onCastVote={handleCastVote}
          />
        )}

        {/* 뷰 5: 내 프로필·배지·직업 명함·응원함 */}
        {mainTab === 'profile' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 배지 컬렉션 */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-3">
              <h2 className="font-black text-base text-slate-800 flex items-center gap-1.5">
                <Award className="w-5 h-5 text-amber-500" />
                나의 3단원 교과 배지 ({student.badges.length}/{Object.keys(BADGES).length})
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {Object.entries(BADGES).map(([id, b]) => {
                  const owned = student.badges.includes(id);
                  return (
                    <div
                      key={id}
                      className={`p-2.5 rounded-2xl border text-center ${
                        owned ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 border-slate-200 opacity-45 grayscale'
                      }`}
                    >
                      <div className="text-2xl">{b.emoji}</div>
                      <div className="text-xs font-extrabold text-slate-800 mt-1">{b.name}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5 leading-tight">{b.desc}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-4">
              {/* 나의 도시 직업 명함 (M11) */}
              <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-3">
                <h2 className="font-black text-base text-slate-800">🪪 나의 도시 직업 명함 (M11)</h2>
                {student.jobCard ? (
                  <div
                    className="rounded-2xl p-4 text-white shadow-lg"
                    style={{ background: `linear-gradient(135deg, ${student.jobCard.color}, #1e293b)` }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold opacity-85">423 CITY 공식 명함</span>
                      <span className="text-2xl">{student.jobCard.emoji}</span>
                    </div>
                    <div className="text-lg font-black mt-1">{student.jobCard.jobTitle}</div>
                    <div className="text-xs opacity-90 font-semibold">
                      {student.number}번 시민 · {student.jobCard.workplace}
                    </div>
                    <div className="text-xs bg-white/15 rounded-xl p-2 mt-2">{student.jobCard.roleDesc}</div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    아직 직업 명함이 없어요! 미션 보드에서 <strong>M11(도시 직업 명함)</strong>을 완료하면 여기에 전시돼요.
                  </p>
                )}
              </div>

              {/* 친구들에게 받은 응원 스티커함 */}
              <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-3">
                <h2 className="font-black text-base text-slate-800">
                  ❤️ 이웃에게 받은 응원 ({student.cheersReceived.length}개)
                </h2>
                {student.cheersReceived.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    우리 반 행복시 광장에서 이웃 도시를 방문하고 응원을 주고받아 보세요!
                  </p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar">
                    {student.cheersReceived.map((c, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-900">
                        {c.sticker} <strong>{c.fromNumber}번 친구:</strong> {c.message}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* 하단 고정 독 네비게이션 (모바일 안전 영역 대응) */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 shadow-lg pb-[env(safe-area-inset-bottom)]">
        <div className="max-w-3xl mx-auto px-2 py-2 grid grid-cols-5 gap-1">
          {[
            { id: 'island', icon: Building2, label: '나의 섬·도시' },
            { id: 'plaza', icon: Map, label: '행복시 광장' },
            { id: 'missions', icon: ScrollText, label: `미션 (${metrics.completedMissionCount}/14)` },
            { id: 'election', icon: Vote, label: '시장 선거' },
            { id: 'profile', icon: Award, label: '배지·명함' },
          ].map((nav) => {
            const Icon = nav.icon;
            const active = mainTab === nav.id;
            return (
              <button
                key={nav.id}
                onClick={() => {
                  setPlazaSubTarget('none');
                  setMainTab(nav.id as typeof mainTab);
                }}
                className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition ${
                  active ? 'bg-emerald-500 text-white shadow-md scale-[1.02]' : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] md:text-xs font-extrabold mt-0.5 truncate">{nav.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* 플로팅 인공지능 우리봇 버튼 */}
      <button
        onClick={() => {
          setMainTab('plaza');
          setPlazaSubTarget('wuribot');
        }}
        className="fixed bottom-20 right-4 z-30 w-13 h-13 px-3.5 py-2.5 rounded-full bg-gradient-to-r from-cyan-500 to-indigo-600 text-white shadow-xl hover:scale-105 transition flex items-center gap-1.5 font-extrabold text-xs border-2 border-white"
      >
        <span className="text-lg">🤖</span>
        <span className="hidden sm:inline">우리봇 힌트</span>
      </button>

      {/* 미션 모달 */}
      {activeMission && (
        <MissionModal
          mission={activeMission}
          student={student}
          metrics={metrics}
          maxStudents={state.config.maxStudents}
          existingSubmission={state.submissions.find(
            (s) => s.studentNumber === student.number && s.missionId === activeMission.id,
          )}
          onClose={() => setActiveMission(null)}
          onSubmitMission={handleSubmitMission}
          onOpenElection={() => setMainTab('election')}
          onOpenObservatory={() => {
            setMainTab('plaza');
            setPlazaSubTarget('observatory');
          }}
          onOpenIsland={() => setMainTab('island')}
          onConvertSketchTo3D={(imageDataUrl) => {
            setActiveMission(null);
            setMainTab('island');
            setTripoModal({ open: true, slotId: 'custom_eco_landmark', sketch: imageDataUrl });
          }}
        />
      )}

      {/* 첫 접속 및 상시 열람 가능한 3단계 활동 안내 모달 */}
      {showOnboarding && (
        <OnboardingModal
          studentNumber={student.number}
          cityName={student.cityName}
          onClose={() => setShowOnboarding(false)}
          onStartFirstMission={() => {
            setShowOnboarding(false);
            if (nextRecommendedMission) {
              setActiveMission(nextRecommendedMission);
            } else {
              setMainTab('missions');
            }
          }}
        />
      )}

      {/* Tripo 3D 스튜디오 모달 */}
      {tripoModal.open && (
        <TripoStudioModal
          initialSlotId={tripoModal.slotId}
          initialSketchImage={tripoModal.sketch}
          onClose={() => setTripoModal({ open: false })}
          onApplied={(_slotId, msg) => showToast(msg)}
        />
      )}

      {/* 토스트 알림 (하단 독 위 배치로 상단 버튼 가림 방지) */}
      {toast && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-[90vw] max-w-md px-4 py-2.5 rounded-2xl bg-slate-900/95 text-white text-xs md:text-sm font-extrabold shadow-2xl flex items-center justify-center gap-2 border border-white/15 text-center">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
