import { ISLAND_GRID, MISSIONS, TILE_CATALOG } from '../data/curriculumData';
import {
  AppState,
  CityMetrics,
  ElectionPoster,
  JobCard,
  PlacedTile,
  StudentState,
  Submission,
} from '../types';

const DEFAULT_CLASS_CODE = '423-HAPPY';
const DEVICE_KEY = '423city_device_id';
const CHANNEL_NAME = '423city_sync_channel';

function getRoomStorageKey(classCode: string): string {
  return `423city_room_${classCode.trim().toUpperCase()}`;
}

export function getDeviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = 'dev_' + Math.random().toString(36).slice(2, 10);
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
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

function createSeedState(): AppState {
  // 수업 데모와 이웃 방문 체험을 위해 샘플 이웃 4명(1, 5, 12, 19번)의 섬·명함·포스터 미리 구성
  const s1 = createInitialStudent(1);
  s1.cityName = '바람언덕 에코섬';
  s1.avatarEmoji = '🦊';
  s1.coins = 460;
  s1.ecoLeaves = 75;
  s1.badges = ['detective', 'train_traveler', 'bird_guardian', 'eco_planner'];
  s1.online = true;
  s1.tiles = [
    { x: 3, y: 1, tileId: 'wind_turbine', floors: 1 },
    { x: 4, y: 1, tileId: 'eco_bridge', floors: 1 },
    { x: 1, y: 2, tileId: 'mudflat_sanctuary', floors: 1 },
    { x: 3, y: 3, tileId: 'river_restore', floors: 1 },
    { x: 4, y: 4, tileId: 'rain_garden', floors: 1 },
    { x: 5, y: 3, tileId: 'apartment', floors: 5 },
    { x: 6, y: 3, tileId: 'apartment', floors: 4 },
    { x: 7, y: 3, tileId: 'apartment', floors: 3 },
    { x: 5, y: 4, tileId: 'apartment', floors: 2 },
    { x: 6, y: 4, tileId: 'apartment', floors: 2 },
    { x: 7, y: 4, tileId: 'apartment', floors: 2 },
    { x: 8, y: 3, tileId: 'bridge', floors: 1 },
    { x: 4, y: 5, tileId: 'hospital', floors: 1 },
    { x: 5, y: 5, tileId: 'monorail', floors: 1 },
  ];
  s1.jobCard = {
    studentNumber: 1,
    jobTitle: '친환경 물 순환 건축가',
    workplace: '행복시 에코 연구소',
    roleDesc: '안동시처럼 빗물을 재활용하고 생태 통로를 설계해요!',
    emoji: '💧',
    color: '#0ea5e9',
  };

  const s5 = createInitialStudent(5);
  s5.cityName = '하늘철도 스카이시';
  s5.avatarEmoji = '🐼';
  s5.coins = 520;
  s5.ecoLeaves = 50;
  s5.badges = ['detective', 'skyline_builder', 'transit_pro'];
  s5.online = true;
  s5.tiles = [
    { x: 5, y: 3, tileId: 'apartment', floors: 12 },
    { x: 6, y: 3, tileId: 'apartment', floors: 10 },
    { x: 7, y: 3, tileId: 'apartment', floors: 8 },
    { x: 5, y: 4, tileId: 'apartment', floors: 6 },
    { x: 6, y: 4, tileId: 'apartment', floors: 5 },
    { x: 7, y: 4, tileId: 'apartment', floors: 4 },
    { x: 4, y: 4, tileId: 'hospital', floors: 1 },
    { x: 4, y: 5, tileId: 'library', floors: 1 },
    { x: 5, y: 5, tileId: 'mall', floors: 1 },
    { x: 2, y: 3, tileId: 'monorail', floors: 1 },
    { x: 8, y: 4, tileId: 'bridge', floors: 1 },
    { x: 3, y: 1, tileId: 'wind_turbine', floors: 1 },
    { x: 3, y: 4, tileId: 'river_restore', floors: 1 },
  ];
  s5.jobCard = {
    studentNumber: 5,
    jobTitle: '모노레일 기관사',
    workplace: '행복시 대중교통 본부',
    roleDesc: '지옥철 없는 빠르고 안전한 하늘 철도를 운전해요!',
    emoji: '🚝',
    color: '#8b5cf6',
  };

  const s12 = createInitialStudent(12);
  s12.cityName = '물떼새 평화섬';
  s12.avatarEmoji = '🐸';
  s12.coins = 380;
  s12.ecoLeaves = 95;
  s12.badges = ['detective', 'bird_guardian', 'eco_planner', 'island_master'];
  s12.tiles = [
    { x: 0, y: 2, tileId: 'mudflat_sanctuary', floors: 1 },
    { x: 1, y: 3, tileId: 'beach_resort', floors: 1 },
    { x: 2, y: 2, tileId: 'rice_field', floors: 1 },
    { x: 3, y: 1, tileId: 'ski_resort', floors: 1 },
    { x: 4, y: 1, tileId: 'eco_bridge', floors: 1 },
    { x: 3, y: 3, tileId: 'river_restore', floors: 1 },
    { x: 6, y: 2, tileId: 'artificial_lake', floors: 1 },
    { x: 5, y: 3, tileId: 'apartment', floors: 3 },
  ];

  const seedSubmissions: Submission[] = [
    {
      id: 'sub_seed_1',
      studentNumber: 1,
      missionId: 'M01',
      status: 'approved',
      payload: { summary: '자동 채점 완료' },
      teacherStamp: true,
      submittedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
    {
      id: 'sub_seed_2',
      studentNumber: 1,
      missionId: 'M06',
      status: 'pending',
      payload: {
        title: '태양광 + 빗물 정원 공원',
        note: '지붕에 태양열 판을 깔고 안동시처럼 빗물을 모아 나무에 물을 주는 공원을 설계했어요!',
      },
      teacherStamp: false,
      submittedAt: new Date(Date.now() - 3600000).toISOString(),
    },
    {
      id: 'sub_seed_3',
      studentNumber: 5,
      missionId: 'M09',
      status: 'approved',
      payload: { summary: '수직 증축 45층 달성' },
      teacherStamp: true,
      submittedAt: new Date(Date.now() - 7200000).toISOString(),
    },
  ];

  const seedPosters: ElectionPoster[] = [
    {
      id: 'poster_seed_1',
      candidateNumber: 1,
      memberNumbers: [1, 12],
      cityName: '바람언덕 에코섬',
      slogan: '자연과 사람이 함께 웃는 초록 행복시!',
      pledges: [
        '안동시처럼 모든 공원에 빗물 순환 정원 설치',
        '검은머리물떼새를 지키는 갯벌 보호 구역 지정',
        '매연 없는 전기 모노레일과 자전거 도로 확대',
      ],
      themeColor: '#10b981',
      avatarEmoji: '🦊',
      createdAt: new Date(Date.now() - 5000000).toISOString(),
    },
    {
      id: 'poster_seed_5',
      candidateNumber: 5,
      memberNumbers: [5],
      cityName: '하늘철도 스카이시',
      slogan: '지옥철 ZERO! 10분 만에 어디든 가는 편리한 행복시!',
      pledges: [
        '대구형 하늘 모노레일 3개 노선 개통으로 교통 혼잡 해결',
        '아파트 10채마다 어린이 도서관·소아병원 꼭 배치',
        '재활용 분리수거 로봇으로 쓰레기 문제 해결',
      ],
      themeColor: '#6366f1',
      avatarEmoji: '🐼',
      createdAt: new Date(Date.now() - 4000000).toISOString(),
    },
  ];

  return {
    config: {
      className: '4학년 2반 행복시',
      classCode: '423-HAPPY',
      maxStudents: 28,
      authMode: 'pure',
      unlockedMissionOrder: 14,
      isPaused: false,
      teacherPin: '4230',
      electionRevealed: false,
    },
    students: {
      1: s1,
      5: s5,
      12: s12,
    },
    submissions: seedSubmissions,
    posters: seedPosters,
    votes: { 12: 'poster_seed_1' },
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
  includeDemoNeighbors?: boolean;
}): AppState {
  if (opts.includeDemoNeighbors) {
    const seed = createSeedState();
    return {
      ...seed,
      config: {
        ...seed.config,
        classCode: opts.classCode,
        className: opts.className,
        teacherId: opts.teacherId,
        teacherName: opts.teacherName,
        maxStudents: opts.maxStudents,
        authMode: opts.authMode,
        unlockedMissionOrder: opts.unlockedMissionOrder,
      },
    };
  }
  return {
    config: {
      className: opts.className,
      classCode: opts.classCode,
      teacherId: opts.teacherId,
      teacherName: opts.teacherName,
      maxStudents: opts.maxStudents,
      authMode: opts.authMode,
      unlockedMissionOrder: opts.unlockedMissionOrder,
      isPaused: false,
      teacherPin: '4230',
      electionRevealed: false,
    },
    students: {},
    submissions: [],
    posters: [],
    votes: {},
  };
}

export function loadState(classCode = DEFAULT_CLASS_CODE): AppState {
  const key = getRoomStorageKey(classCode);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      // 기본 데모 교실인 경우 시드 데이터 생성
      const seed = createSeedState();
      if (classCode.toUpperCase() !== DEFAULT_CLASS_CODE) {
        seed.config.classCode = classCode.toUpperCase();
        seed.config.className = `${classCode.toUpperCase()} 교실`;
      }
      localStorage.setItem(key, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw) as AppState;
  } catch {
    return createSeedState();
  }
}

let channel: BroadcastChannel | null = null;
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  channel = new BroadcastChannel(CHANNEL_NAME);
}

export function saveState(state: AppState, classCode?: string): void {
  const code = (classCode || state.config.classCode || DEFAULT_CLASS_CODE).toUpperCase();
  const key = getRoomStorageKey(code);
  localStorage.setItem(key, JSON.stringify(state));
  channel?.postMessage({ type: 'STATE_UPDATE', classCode: code, timestamp: Date.now() });
}

export function subscribeState(callback: (state: AppState) => void, classCode = DEFAULT_CLASS_CODE): () => void {
  const code = classCode.toUpperCase();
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
  return () => {
    window.removeEventListener('storage', onStorage);
    channel?.removeEventListener('message', onMsg);
  };
}

export function resetAllData(classCode = DEFAULT_CLASS_CODE): AppState {
  const prev = loadState(classCode);
  const seed = createEmptyClassState({
    classCode: prev.config.classCode,
    className: prev.config.className,
    teacherId: prev.config.teacherId,
    teacherName: prev.config.teacherName,
    maxStudents: prev.config.maxStudents,
    authMode: prev.config.authMode,
    unlockedMissionOrder: prev.config.unlockedMissionOrder,
    includeDemoNeighbors: classCode.toUpperCase() === DEFAULT_CLASS_CODE,
  });
  saveState(seed, classCode);
  return seed;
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
    return { ok: false, reason: '이미 다른 시설이 지어져 있어요.' , isUpgrade: false};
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
