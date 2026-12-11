import { ISLAND_GRID, MISSIONS, TILE_CATALOG } from '../data/curriculumData';
import { getOracleApiBase, isOracleApiEnabled, oracleApiRequest } from '../lib/oracleApi';
import { supabase } from '../lib/supabaseClient';
import {
  AppState,
  CityMetrics,
  ElectionPoster,
  JobCard,
  PlacedTile,
  StudentState,
  Submission,
} from '../types';

const DEVICE_KEY = '423city_device_id';
const CHANNEL_NAME = '423city_sync_channel';

export interface SaveStateOptions {
  studentNumbers?: number[];
  syncClassroom?: boolean;
  syncConfig?: boolean;
  upsertSubmissions?: Submission[];
  upsertPosters?: ElectionPoster[];
  upsertVotes?: Record<number, string>;
}

export function getRoomStorageKey(classCode: string): string {
  return `423city_room_${classCode.trim().toUpperCase()}`;
}

export function getDeviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = 'dev_' + Math.random().toString(36).slice(2, 10);
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return 'dev_temp';
  }
}

export function createInitialStudent(num: number): StudentState {
  const colors = ['#10b981', '#0ea5e9', '#f59e0b', '#ec4899', '#8b5cf6', '#f97316'];
  const emojis = ['🧒', '👧', '🦊', '🐼', '🐸', '🦁', '🐰', '🧑‍🔬'];
  return {
    number: num,
    cityName: `${num}번의 초록섬`,
    avatarEmoji: emojis[num % emojis.length],
    avatarColor: colors[num % colors.length],
    coins: 220,
    ecoLeaves: 25,
    badges: [],
    tiles: [
      { x: 2, y: 2, tileId: 'rice_field', floors: 1 },
      { x: 5, y: 3, tileId: 'apartment', floors: 1 },
    ],
    visitedCities: ['pyeongchang'],
    cheersReceived: [],
    dailyCheersSent: 0,
    lastActiveAt: new Date().toISOString(),
    online: false,
    plazaPos: { x: 20 + ((num * 13) % 60), y: 45 + ((num * 17) % 35) },
  };
}

export function createEmptyClassState(opts: {
  classCode: string;
  className: string;
  teacherId?: string;
  teacherName?: string;
  maxStudents: number;
  authMode: AppState['config']['authMode'];
  unlockedMissionOrder: number;
}): AppState {
  return {
    config: {
      className: opts.className,
      classCode: opts.classCode.trim().toUpperCase(),
      teacherId: opts.teacherId,
      teacherName: opts.teacherName,
      maxStudents: opts.maxStudents,
      authMode: opts.authMode,
      unlockedMissionOrder: opts.unlockedMissionOrder,
      isPaused: false,
      teacherPin: '',
      electionRevealed: false,
    },
    students: {},
    submissions: [],
    posters: [],
    votes: {},
  };
}

export function loadState(classCode: string): AppState | null {
  const normalized = classCode.trim().toUpperCase();
  if (!normalized) return null;
  const key = getRoomStorageKey(normalized);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as AppState;
  } catch {
    return null;
  }
}

export async function loadStateAsync(classCode: string): Promise<AppState | null> {
  const normalized = classCode.trim().toUpperCase();
  if (!normalized) return null;

  if (!supabase && isOracleApiEnabled()) {
    const res = await oracleApiRequest<{ state: AppState | null }>(
      `/rooms/${encodeURIComponent(normalized)}`,
    );
    if (res.ok && res.data) {
      if (res.data.state) {
        try {
          localStorage.setItem(getRoomStorageKey(normalized), JSON.stringify(res.data.state));
        } catch {
          // 무시
        }
        return res.data.state;
      }
      try {
        localStorage.removeItem(getRoomStorageKey(normalized));
      } catch {
        // 무시
      }
      return null;
    }
    return loadState(normalized);
  }

  if (!supabase) {
    return loadState(normalized);
  }

  try {
    const [{ data: room, error: roomErr }, { data: studentRows, error: stErr }] = await Promise.all([
      supabase
        .from('classrooms')
        .select('class_code, class_name, teacher_id, teacher_name, max_students, auth_mode, config_json, submissions_json, posters_json, votes_json')
        .eq('class_code', normalized)
        .maybeSingle(),
      supabase
        .from('classroom_students')
        .select('student_number, student_json')
        .eq('class_code', normalized),
    ]);

    if (roomErr || !room) {
      return loadState(normalized);
    }

    const students: Record<number, StudentState> = {};
    if (!stErr && Array.isArray(studentRows)) {
      for (const row of studentRows) {
        const num = Number(row.student_number);
        if (Number.isFinite(num) && row.student_json) {
          students[num] = row.student_json as StudentState;
        }
      }
    }

    const configBase = (room.config_json || {}) as AppState['config'];
    const assembled: AppState = {
      config: {
        ...configBase,
        classCode: room.class_code,
        className: room.class_name,
        teacherId: room.teacher_id,
        teacherName: room.teacher_name,
        maxStudents: room.max_students,
        authMode: room.auth_mode,
      },
      students,
      submissions: Array.isArray(room.submissions_json) ? (room.submissions_json as Submission[]) : [],
      posters: Array.isArray(room.posters_json) ? (room.posters_json as ElectionPoster[]) : [],
      votes: (room.votes_json && typeof room.votes_json === 'object' ? room.votes_json : {}) as Record<number, string>,
    };

    try {
      localStorage.setItem(getRoomStorageKey(normalized), JSON.stringify(assembled));
    } catch {
      // 캐시 저장 실패 무시
    }
    return assembled;
  } catch {
    return loadState(normalized);
  }
}

let channel: BroadcastChannel | null = null;
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  channel = new BroadcastChannel(CHANNEL_NAME);
}

async function syncStateToSupabase(
  state: AppState,
  code: string,
  options?: SaveStateOptions,
): Promise<void> {
  if (!supabase) return;
  const now = new Date().toISOString();
  const tasks: PromiseLike<unknown>[] = [];

  if (options?.syncClassroom !== false) {
    tasks.push(
      supabase
        .from('classrooms')
        .update({
          class_name: state.config.className,
          max_students: state.config.maxStudents,
          auth_mode: state.config.authMode,
          config_json: state.config,
          submissions_json: state.submissions,
          posters_json: state.posters,
          votes_json: state.votes,
          updated_at: now,
        })
        .eq('class_code', code),
    );
  }

  const targetNumbers =
    options?.studentNumbers && options.studentNumbers.length > 0
      ? options.studentNumbers
      : Object.keys(state.students).map((n) => Number(n));

  const studentRows = targetNumbers
    .map((num) => state.students[num])
    .filter((st): st is StudentState => Boolean(st))
    .map((st) => ({
      class_code: code,
      student_number: st.number,
      student_json: st,
      updated_at: now,
    }));

  if (studentRows.length > 0) {
    tasks.push(
      supabase
        .from('classroom_students')
        .upsert(studentRows, { onConflict: 'class_code,student_number' }),
    );
  }

  await Promise.allSettled(tasks);
}

export function saveState(state: AppState, classCode?: string, options?: SaveStateOptions): void {
  const code = (classCode || state.config.classCode || '').trim().toUpperCase();
  if (!code) return;
  const key = getRoomStorageKey(code);
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    // 무시
  }
  channel?.postMessage({ type: 'STATE_UPDATE', classCode: code, timestamp: Date.now() });

  if (supabase) {
    void syncStateToSupabase(state, code, options);
  } else if (isOracleApiEnabled()) {
    const hasDelta =
      options?.syncConfig !== undefined ||
      (options?.upsertSubmissions && options.upsertSubmissions.length > 0) ||
      (options?.upsertPosters && options.upsertPosters.length > 0) ||
      (options?.upsertVotes && Object.keys(options.upsertVotes).length > 0) ||
      options?.syncClassroom === false;

    let payload: Record<string, unknown>;
    if (hasDelta) {
      const studentsPatch: Record<number, StudentState> = {};
      if (options?.studentNumbers && options.studentNumbers.length > 0) {
        for (const num of options.studentNumbers) {
          if (state.students[num]) studentsPatch[num] = state.students[num];
        }
      }
      payload = {
        state: options?.syncConfig ? { config: state.config } : {},
        studentsPatch: Object.keys(studentsPatch).length > 0 ? studentsPatch : undefined,
        studentNumbers: options?.studentNumbers ?? [],
        syncConfig: Boolean(options?.syncConfig),
        upsertSubmissions: options?.upsertSubmissions,
        upsertPosters: options?.upsertPosters,
        upsertVotes: options?.upsertVotes,
      };
    } else {
      payload = {
        state,
        studentNumbers: options?.studentNumbers,
        syncClassroom: options?.syncClassroom,
      };
    }

    void oracleApiRequest<{ ok: boolean; state?: AppState }>(`/rooms/${encodeURIComponent(code)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }).then((res) => {
      if (res.ok && res.data?.state) {
        try {
          localStorage.setItem(key, JSON.stringify(res.data.state));
        } catch {
          // 무시
        }
      }
    });
  }
}

export function subscribeState(callback: (state: AppState | null) => void, classCode: string): () => void {
  const code = classCode.trim().toUpperCase();
  if (!code) return () => {};
  const key = getRoomStorageKey(code);

  const onStorage = (e: StorageEvent) => {
    if (e.key === key) callback(loadState(code));
  };
  const onMsg = (e: MessageEvent) => {
    const data = e.data as { classCode?: string } | undefined;
    if (!data?.classCode || data.classCode === code) {
      callback(loadState(code));
    }
  };
  window.addEventListener('storage', onStorage);
  channel?.addEventListener('message', onMsg);

  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let disposed = false;
  let rtChannel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;
  let eventSource: EventSource | null = null;

  const scheduleRemoteRefresh = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(async () => {
      if (disposed) return;
      const fresh = await loadStateAsync(code);
      if (!disposed) callback(fresh);
    }, 180);
  };

  if (supabase) {
    rtChannel = supabase
      .channel(`423city_room_${code}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'classrooms', filter: `class_code=eq.${code}` },
        scheduleRemoteRefresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'classroom_students', filter: `class_code=eq.${code}` },
        scheduleRemoteRefresh,
      )
      .subscribe();
  } else if (isOracleApiEnabled() && typeof EventSource !== 'undefined') {
    try {
      eventSource = new EventSource(`${getOracleApiBase()}/rooms/${encodeURIComponent(code)}/events`);
      eventSource.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(evt.data) as { type?: string };
          if (parsed.type === 'updated' || parsed.type === 'created' || parsed.type === 'deleted') {
            scheduleRemoteRefresh();
          }
        } catch {
          // 무시
        }
      };
    } catch {
      eventSource = null;
    }
  }

  let pollTimer: ReturnType<typeof setInterval> | null = null;
  if (!supabase && isOracleApiEnabled()) {
    // 학교 Wi-Fi/절전으로 SSE가 끊겨도 12초마다 안전하게 최신 대기열/상태 동기화
    pollTimer = setInterval(async () => {
      if (disposed || document.visibilityState === 'hidden') return;
      const fresh = await loadStateAsync(code);
      if (!disposed && fresh) callback(fresh);
    }, 12000);
  }

  return () => {
    disposed = true;
    if (debounceTimer) clearTimeout(debounceTimer);
    if (pollTimer) clearInterval(pollTimer);
    window.removeEventListener('storage', onStorage);
    channel?.removeEventListener('message', onMsg);
    if (supabase && rtChannel) {
      void supabase.removeChannel(rtChannel);
    }
    if (eventSource) {
      eventSource.close();
    }
  };
}

export function resetAllData(classCode: string): AppState | null {
  const prev = loadState(classCode);
  if (!prev) return null;
  const cleared = createEmptyClassState({
    classCode: prev.config.classCode,
    className: prev.config.className,
    teacherId: prev.config.teacherId,
    teacherName: prev.config.teacherName,
    maxStudents: prev.config.maxStudents,
    authMode: prev.config.authMode,
    unlockedMissionOrder: prev.config.unlockedMissionOrder,
  });
  saveState(cleared, classCode, { syncClassroom: true, studentNumbers: [] });
  return cleared;
}

export async function resetAllDataAsync(classCode: string): Promise<AppState | null> {
  const normalized = classCode.trim().toUpperCase();
  const prev = (await loadStateAsync(normalized)) ?? loadState(normalized);
  if (!prev) return null;

  const cleared = createEmptyClassState({
    classCode: prev.config.classCode,
    className: prev.config.className,
    teacherId: prev.config.teacherId,
    teacherName: prev.config.teacherName,
    maxStudents: prev.config.maxStudents,
    authMode: prev.config.authMode,
    unlockedMissionOrder: prev.config.unlockedMissionOrder,
  });

  if (supabase) {
    await supabase.from('classroom_students').delete().eq('class_code', normalized);
    await supabase
      .from('classrooms')
      .update({
        config_json: cleared.config,
        submissions_json: [],
        posters_json: [],
        votes_json: {},
        updated_at: new Date().toISOString(),
      })
      .eq('class_code', normalized);
  } else if (isOracleApiEnabled()) {
    await oracleApiRequest(`/rooms/${encodeURIComponent(normalized)}/reset`, {
      method: 'POST',
    });
  }

  localStorage.setItem(getRoomStorageKey(normalized), JSON.stringify(cleared));
  channel?.postMessage({ type: 'STATE_UPDATE', classCode: normalized, timestamp: Date.now() });
  return cleared;
}

export function getHousingLotCoords(): { x: number; y: number }[] {
  const coords: { x: number; y: number }[] = [];
  ISLAND_GRID.forEach((row, y) => {
    row.forEach((t, x) => {
      if (t === 'housing_lot') coords.push({ x, y });
    });
  });
  return coords;
}

export function calcCityMetrics(student: StudentState, submissions: Submission[]): CityMetrics {
  let dev = 20;
  let eco = 55;
  let totalHousingFloors = 0;
  let maxTowerHeight = 0;
  let facilityCount = 0;

  for (const placed of student.tiles) {
    const def = TILE_CATALOG.find((t) => t.id === placed.tileId);
    if (!def) continue;
    if (def.category === 'housing') {
      totalHousingFloors += placed.floors;
      if (placed.floors > maxTowerHeight) maxTowerHeight = placed.floors;
      dev += def.devDelta + Math.floor((placed.floors - 1) * 2.5);
      eco += def.ecoDelta - Math.floor((placed.floors - 1) * 0.5);
    } else {
      dev += def.devDelta;
      eco += def.ecoDelta;
      if (def.category === 'facility') facilityCount += 1;
    }
  }

  const devScore = Math.max(0, Math.min(100, Math.round(dev)));
  const ecoScore = Math.max(0, Math.min(100, Math.round(eco)));

  let harmonyStatus: CityMetrics['harmonyStatus'] = 'normal';
  let harmonyLabel = '성장 중인 도시';
  let multiplier = 1.0;

  if (ecoScore < 30) {
    harmonyStatus = 'warning';
    harmonyLabel = '환경 경보 (스모그 주의!)';
    multiplier = 0.6;
  } else if (Math.abs(devScore - ecoScore) <= 15 && devScore >= 35 && ecoScore >= 45) {
    harmonyStatus = 'harmony';
    harmonyLabel = '✨ 조화로운 생태 도시 (×1.5)';
    multiplier = 1.5;
  }

  const completedMissionCount = new Set(
    submissions
      .filter((s) => s.studentNumber === student.number && s.status === 'approved')
      .map((s) => s.missionId),
  ).size;

  const basePop = 20 + totalHousingFloors * 12 + devScore * 1.4 + completedMissionCount * 8;
  const population = Math.round(basePop * multiplier);

  // 교과서 p.125: 집 10채당 편의시설 1개 보너스 해금 (기본 1슬롯 + floor/10)
  const facilitySlotsUnlocked = 1 + Math.floor(totalHousingFloors / 10);

  let level = 1;
  let levelTitle = '촌락 탐험가';
  if (completedMissionCount >= 12) {
    level = 5;
    levelTitle = '행복시 시장 후보';
  } else if (completedMissionCount >= 9) {
    level = 4;
    levelTitle = '수직 도시 건축가';
  } else if (completedMissionCount >= 6) {
    level = 3;
    levelTitle = '에코 개발 설계자';
  } else if (completedMissionCount >= 3) {
    level = 2;
    levelTitle = '전국 기차 여행자';
  }

  return {
    devScore,
    ecoScore,
    population,
    harmonyStatus,
    harmonyLabel,
    totalHousingFloors,
    maxTowerHeight,
    facilityCount,
    facilitySlotsUnlocked,
    level,
    levelTitle,
    completedMissionCount,
  };
}

export function canBuildHousingAt(
  tiles: PlacedTile[],
  x: number,
  y: number,
): { ok: boolean; reason?: string; isUpgrade: boolean } {
  const existing = tiles.find((t) => t.x === x && t.y === y);
  if (!existing) {
    return { ok: true, isUpgrade: false };
  }
  if (existing.tileId !== 'apartment') {
    return { ok: false, reason: '이미 다른 시설이 지어져 있어요.', isUpgrade: false };
  }
  if (existing.floors >= 25) {
    return { ok: false, reason: '교과서 p.125 규칙: 한 땅에는 최대 25층까지만 지을 수 있어요!', isUpgrade: false };
  }
  // 교과서 p.125 핵심 규칙: 모든 주거 땅에 1층씩 집을 지은 후에 위로 쌓을 수 있음!
  const allLots = getHousingLotCoords();
  const filledLots = allLots.filter((lot) =>
    tiles.some((t) => t.x === lot.x && t.y === lot.y && t.tileId === 'apartment' && t.floors >= 1),
  );
  if (filledLots.length < allLots.length) {
    return {
      ok: false,
      reason: `교과서 p.125 규칙! 모든 주거 구역(${allLots.length}칸)에 1층 집을 먼저 채운 뒤에 2층 위로 쌓을 수 있어요! (현재 ${filledLots.length}/${allLots.length}칸)`,
      isUpgrade: false,
    };
  }
  return { ok: true, isUpgrade: true };
}

export function getClassObservatoryProgress(state: AppState): {
  totalApproved: number;
  target: number;
  percent: number;
  floorStage: 1 | 2 | 3 | 4;
} {
  const activeCount = Math.max(3, Object.keys(state.students).length);
  const target = activeCount * 8;
  const totalApproved = state.submissions.filter((s) => s.status === 'approved').length;
  const percent = Math.min(100, Math.round((totalApproved / target) * 100));
  const floorStage: 1 | 2 | 3 | 4 = percent >= 90 ? 4 : percent >= 60 ? 3 : percent >= 30 ? 2 : 1;
  return { totalApproved, target, percent, floorStage };
}

export function exportClassReportCSV(state: AppState): string {
  const headers = [
    '출석번호',
    '섬/도시이름',
    '레벨',
    '완료미션수',
    '발전지수',
    '생태지수',
    '행복인구',
    '최고아파트층수',
    '획득배지',
    '직업명함',
  ];
  const rows: string[][] = [];
  for (let n = 1; n <= state.config.maxStudents; n++) {
    const st = state.students[n];
    if (!st) continue;
    const m = calcCityMetrics(st, state.submissions);
    rows.push([
      `${n}번`,
      st.cityName,
      `Lv.${m.level} ${m.levelTitle}`,
      `${m.completedMissionCount}/${MISSIONS.length}`,
      String(m.devScore),
      String(m.ecoScore),
      String(m.population),
      `${m.maxTowerHeight}층`,
      st.badges.join('|'),
      st.jobCard ? st.jobCard.jobTitle : '',
    ]);
  }
  const csv = [headers, ...rows]
    .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  return '\uFEFF' + csv;
}

export type JobCardInput = Omit<JobCard, 'studentNumber'>;
