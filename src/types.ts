export type AuthMode = 'pure' | 'device_bind' | 'icon_pin';

export type VerifyType = 'auto' | 'semi' | 'teacher' | 'peer';

export type TileCategory = 'natural' | 'human' | 'eco' | 'housing' | 'facility' | 'transport';

export type TerrainType = 'sea' | 'beach' | 'plain' | 'mountain' | 'river' | 'housing_lot' | 'facility_lot' | 'mainland';

export interface TileDef {
  id: string;
  name: string;
  emoji: string;
  category: TileCategory;
  coinCost: number;
  ecoCost: number;
  devDelta: number;
  ecoDelta: number;
  allowedTerrains: TerrainType[];
  textbookRef: string;
  description: string;
  maxFloors?: number;
}

export interface PlacedTile {
  x: number;
  y: number;
  tileId: string;
  floors: number; // housing: 1~25, others: 1
}

export interface MissionQuizQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  hintPage: string;
  explanation: string;
}

export interface MissionClassifyItem {
  label: string;
  emoji: string;
  group: 'A' | 'B';
}

export interface MissionDef {
  id: string;
  order: number;
  chapter: 1 | 2 | 3 | 4;
  chapterTitle: string;
  title: string;
  subtitle: string;
  textbookPages: string;
  verifyType: VerifyType;
  coinReward: number;
  ecoReward: number;
  badgeId?: string;
  activityKind:
    | 'quiz'
    | 'classify'
    | 'quiz_and_card'
    | 'order_and_card'
    | 'sketch_or_photo'
    | 'island_check'
    | 'building_check'
    | 'job_card'
    | 'roleplay_group'
    | 'observatory_and_bot'
    | 'election_poster';
  description: string;
  learningGoal: string;
  studyBox: { title: string; points: string[] };
  steps: string[];
  passCriteria: string;
  afterAction: string;
  questions?: MissionQuizQuestion[];
  classifyConfig?: {
    groupALabel: string;
    groupBLabel: string;
    items: MissionClassifyItem[];
  };
  orderConfig?: {
    prompt: string;
    correctOrder: string[];
  };
  cardPrompt?: {
    title: string;
    fields: { key: string; label: string; placeholder: string; minLength?: number }[];
  };
}

export interface Submission {
  id: string;
  studentNumber: number;
  missionId: string;
  status: 'pending' | 'approved' | 'revision';
  payload: Record<string, string>;
  imageDataUrl?: string;
  groupMembers?: number[];
  teacherStamp: boolean;
  teacherFeedback?: string;
  submittedAt: string;
}

export interface JobCard {
  studentNumber: number;
  jobTitle: string;
  workplace: string;
  roleDesc: string;
  emoji: string;
  color: string;
}

export interface ElectionPoster {
  id: string;
  candidateNumber: number;
  memberNumbers: number[];
  cityName: string;
  slogan: string;
  pledges: [string, string, string];
  themeColor: string;
  avatarEmoji: string;
  createdAt: string;
}

export interface CheerRecord {
  fromNumber: number;
  toNumber: number;
  sticker: string;
  message: string;
  createdAt: string;
}

export interface StudentState {
  number: number;
  cityName: string;
  avatarEmoji: string;
  avatarColor: string;
  iconPin?: [string, string];
  boundDeviceId?: string;
  coins: number;
  ecoLeaves: number;
  badges: string[];
  tiles: PlacedTile[];
  visitedCities: string[];
  jobCard?: JobCard;
  cheersReceived: CheerRecord[];
  dailyCheersSent: number;
  lastActiveAt: string;
  online: boolean;
  plazaPos: { x: number; y: number };
  plazaReaction?: { text: string; at: number };
  votedPosterId?: string;
  observatoryCleared?: boolean;
}

export interface WorldEventDef {
  id: string;
  title: string;
  emoji: string;
  textbookRef: string;
  description: string;
  requiredTileIds: string[];
  bonusCoins: number;
  bonusEco: number;
  bonusMessage: string;
  warningMessage: string;
}

export interface ActiveWorldEvent {
  eventId: string;
  triggeredAt: string;
  appliedToNumbers: number[];
}

export interface TeacherAccount {
  id: string;
  username: string;
  password: string;
  displayName: string;
  schoolName: string;
  createdAt: string;
}

export interface ClassroomSummary {
  classCode: string;
  className: string;
  teacherId: string;
  teacherName: string;
  maxStudents: number;
  authMode: AuthMode;
  createdAt: string;
}

export interface ClassConfig {
  className: string;
  classCode: string;
  teacherId?: string;
  teacherName?: string;
  maxStudents: number;
  authMode: AuthMode;
  unlockedMissionOrder: number; // 1~14
  isPaused: boolean;
  teacherPin: string;
  electionRevealed: boolean;
  activeEvent?: ActiveWorldEvent;
}

export interface AppState {
  config: ClassConfig;
  students: Record<number, StudentState>;
  submissions: Submission[];
  posters: ElectionPoster[];
  votes: Record<number, string>; // voterNumber -> posterId
}

export interface CityMetrics {
  devScore: number;
  ecoScore: number;
  population: number;
  harmonyStatus: 'harmony' | 'normal' | 'warning';
  harmonyLabel: string;
  totalHousingFloors: number;
  maxTowerHeight: number;
  facilityCount: number;
  facilitySlotsUnlocked: number;
  level: number;
  levelTitle: string;
  completedMissionCount: number;
}
