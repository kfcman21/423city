import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  CheckCircle2,
  BookOpen,
  Eraser,
  Upload,
  Users,
  Send,
  Target,
  ListChecks,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  ArrowRight,
} from 'lucide-react';
import { CityMetrics, JobCard, MissionDef, StudentState, Submission } from '../types';
import { TILE_CATALOG } from '../data/curriculumData';

interface MissionModalProps {
  mission: MissionDef;
  student: StudentState;
  metrics: CityMetrics;
  maxStudents: number;
  existingSubmission?: Submission;
  onClose: () => void;
  onSubmitMission: (result: {
    missionId: string;
    status: 'approved' | 'pending';
    payload: Record<string, string>;
    imageDataUrl?: string;
    groupMembers?: number[];
    jobCard?: Omit<JobCard, 'studentNumber'>;
  }) => void;
  onOpenElection: () => void;
  onOpenObservatory: () => void;
  onOpenIsland?: () => void;
  onConvertSketchTo3D?: (imageDataUrl: string) => void;
}

export const MissionModal: React.FC<MissionModalProps> = ({
  mission,
  student,
  metrics,
  maxStudents,
  existingSubmission,
  onClose,
  onSubmitMission,
  onOpenElection,
  onOpenObservatory,
  onOpenIsland,
  onConvertSketchTo3D,
}) => {
  const [studyOpen, setStudyOpen] = useState(() => existingSubmission?.status !== 'revision');
  // 퀴즈 상태 (기존 제출/보완 요청 이력이 있으면 이미 통과한 정답 상태 복원)
  const [answers, setAnswers] = useState<Record<number, number>>(() => {
    if (!existingSubmission || !mission.questions) return {};
    const prefilled: Record<number, number> = {};
    mission.questions.forEach((q, idx) => {
      prefilled[idx] = q.correctIndex;
    });
    return prefilled;
  });
  const [quizFeedback, setQuizFeedback] = useState<string>('');

  // 분류 상태
  const [classifyMap, setClassifyMap] = useState<Record<string, 'A' | 'B'>>({});

  // 순서 배열 상태 (M05 영종도)
  const [shuffledSteps] = useState<string[]>(() => {
    if (!mission.orderConfig) return [];
    const arr = [...mission.orderConfig.correctOrder];
    return [arr[2], arr[0], arr[3], arr[1]];
  });
  const [pickedOrder, setPickedOrder] = useState<string[]>([]);

  // 카드 폼 상태 (이전 제출 내역 복원)
  const [cardValues, setCardValues] = useState<Record<string, string>>(() => existingSubmission?.payload ?? {});

  // 그림판 / 사진 업로드 상태 (M06)
  // 기존 제출 이미지가 있으면 캔버스 위에 불러와 바로 이어 그리기·수정이 가능하도록 처리
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushColor, setBrushColor] = useState('#10b981');
  const [brushSize, setBrushSize] = useState<number>(4);
  const [isEraser, setIsEraser] = useState(false);
  const [uploadedPhoto, setUploadedPhoto] = useState<string | undefined>(undefined);
  const [canvasSeedImage, setCanvasSeedImage] = useState<string | undefined>(existingSubmission?.imageDataUrl);
  const [sketchTitle, setSketchTitle] = useState(existingSubmission?.payload?.title ?? '');
  const [sketchNote, setSketchNote] = useState(existingSubmission?.payload?.note ?? '');

  // 직업 명함 상태 (M11)
  const [jobTitle, setJobTitle] = useState(student.jobCard?.jobTitle ?? '');
  const [workplace, setWorkplace] = useState(student.jobCard?.workplace ?? '');
  const [roleDesc, setRoleDesc] = useState(student.jobCard?.roleDesc ?? '');
  const [jobEmoji, setJobEmoji] = useState(student.jobCard?.emoji ?? '🚝');
  const [jobColor, setJobColor] = useState(student.jobCard?.color ?? '#0ea5e9');

  // 모둠 역할극 상태 (M12)
  const [roleplayScene, setRoleplayScene] = useState(existingSubmission?.payload?.scene ?? '');
  const [groupMembers, setGroupMembers] = useState<number[]>(
    existingSubmission?.groupMembers && existingSubmission.groupMembers.length > 0
      ? existingSubmission.groupMembers
      : [student.number],
  );

  useEffect(() => {
    if (mission.activityKind !== 'sketch_or_photo' || uploadedPhoto || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (canvasSeedImage) {
      const img = new Image();
      img.onload = () => {
        if (!canvasRef.current) return;
        const c = canvasRef.current;
        const cCtx = c.getContext('2d');
        if (!cCtx) return;
        cCtx.fillStyle = '#ffffff';
        cCtx.fillRect(0, 0, c.width, c.height);
        const scale = Math.min(c.width / img.width, c.height / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        const dx = (c.width - dw) / 2;
        const dy = (c.height - dh) / 2;
        cCtx.drawImage(img, dx, dy, dw, dh);
      };
      img.src = canvasSeedImage;
    }
  }, [mission.activityKind, uploadedPhoto, canvasSeedImage]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const { x, y } = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = isEraser ? '#ffffff' : brushColor;
    ctx.lineWidth = isEraser ? 16 : brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    setIsDrawing(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCanvasPoint(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const clearCanvas = () => {
    setUploadedPhoto(undefined);
    setCanvasSeedImage(undefined);
    setIsEraser(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (!canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvasRef.current.width, canvasRef.current.height);
  };

  const handleEditUploadedPhotoOnCanvas = () => {
    if (!uploadedPhoto) return;
    setCanvasSeedImage(uploadedPhoto);
    setUploadedPhoto(undefined);
    setIsEraser(false);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        const maxW = 600;
        const scale = Math.min(1, maxW / img.width);
        c.width = img.width * scale;
        c.height = img.height * scale;
        const ctx = c.getContext('2d');
        ctx?.drawImage(img, 0, 0, c.width, c.height);
        const dataUrl = c.toDataURL('image/jpeg', 0.75);
        setUploadedPhoto(dataUrl);
        setCanvasSeedImage(undefined);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const checkAllQuizzes = (): boolean => {
    if (!mission.questions || mission.questions.length === 0) return true;
    for (let i = 0; i < mission.questions.length; i++) {
      const q = mission.questions[i];
      if (answers[i] === undefined) {
        setQuizFeedback(`🤖 우리봇: ${i + 1}번 문제를 아직 선택하지 않았어요!`);
        return false;
      }
      if (answers[i] !== q.correctIndex) {
        setQuizFeedback(`🤖 우리봇 힌트: ${i + 1}번을 다시 생각해 볼까? [${q.hintPage}]을 살펴봐요!`);
        return false;
      }
    }
    return true;
  };

  const checkCardFields = (): boolean => {
    if (!mission.cardPrompt) return true;
    for (const f of mission.cardPrompt.fields) {
      const val = (cardValues[f.key] ?? '').trim();
      if (val.length < (f.minLength ?? 4)) {
        setQuizFeedback(`🤖 우리봇: '${f.label}' 칸을 조금 더 자세히(${f.minLength ?? 4}자 이상) 적어 주세요!`);
        return false;
      }
    }
    return true;
  };

  // M07, M09 메타 조건 체크
  const ecoTileCount = student.tiles.filter((t) => {
    const def = TILE_CATALOG.find((c) => c.id === t.tileId);
    return def?.category === 'eco';
  }).length;
  const islandReady = student.tiles.length >= 5 && ecoTileCount >= 1;
  const buildingReady = metrics.totalHousingFloors >= 6 && metrics.facilityCount >= 1;

  const handleSubmit = () => {
    setQuizFeedback('');

    if (mission.activityKind === 'classify' && mission.classifyConfig) {
      const items = mission.classifyConfig.items;
      for (const item of items) {
        if (!classifyMap[item.label]) {
          setQuizFeedback(`🤖 우리봇: '${item.label}'을(를) 아직 분류하지 않았어요!`);
          return;
        }
        if (classifyMap[item.label] !== item.group) {
          setQuizFeedback(
            `🤖 우리봇 힌트: '${item.label}'은(는) 다시 확인해 볼까? (${mission.textbookPages})`,
          );
          return;
        }
      }
      onSubmitMission({
        missionId: mission.id,
        status: 'approved',
        payload: { summary: `${items.length}개 항목 100% 분류 성공` },
      });
      return;
    }

    if (mission.activityKind === 'order_and_card' && mission.orderConfig) {
      if (pickedOrder.length !== mission.orderConfig.correctOrder.length) {
        setQuizFeedback('🤖 우리봇: 4개 시대를 모두 순서대로 클릭해 배열해 주세요!');
        return;
      }
      const isRight = pickedOrder.every((s, idx) => s === mission.orderConfig!.correctOrder[idx]);
      if (!isRight) {
        setQuizFeedback('🤖 우리봇 힌트: 1980년대 갯벌·염전 → 1990년대 간척 → 2000년대 공항·다리 → 2020년대 아파트 순서로 다시 맞춰 볼까요? (p.109~110)');
        return;
      }
      if (!checkCardFields()) return;
      onSubmitMission({
        missionId: mission.id,
        status: 'approved',
        payload: { ...cardValues, timeline: '영종도 4단계 타임라인 완료' },
      });
      return;
    }

    if (!checkAllQuizzes()) return;

    if (mission.activityKind === 'island_check') {
      if (!islandReady) {
        setQuizFeedback(
          `🤖 우리봇: 먼저 '나의 섬'에 시설을 5개 이상 짓고(현재 ${student.tiles.length}개), 친환경 시설을 1개 이상(현재 ${ecoTileCount}개) 배치해 주세요!`,
        );
        return;
      }
      onSubmitMission({
        missionId: mission.id,
        status: 'approved',
        payload: { summary: `내 섬 시설 ${student.tiles.length}개(친환경 ${ecoTileCount}개) + 사과 바구니 완료` },
      });
      return;
    }

    if (mission.activityKind === 'building_check') {
      if (!buildingReady) {
        setQuizFeedback(
          `🤖 우리봇: '나의 도시'에서 아파트 누적 6층 이상(현재 ${metrics.totalHousingFloors}층) + 편의시설 1개 이상(현재 ${metrics.facilityCount}개)을 건설해 주세요!`,
        );
        return;
      }
      onSubmitMission({
        missionId: mission.id,
        status: 'approved',
        payload: {
          summary: `아파트 누적 ${metrics.totalHousingFloors}층(최고 ${metrics.maxTowerHeight}층) + 편의시설 ${metrics.facilityCount}개`,
        },
      });
      return;
    }

    if (mission.activityKind === 'sketch_or_photo') {
      if (sketchTitle.trim().length < 2 || sketchNote.trim().length < 6) {
        setQuizFeedback('🤖 우리봇: 친환경 시설 이름과 설명(6자 이상)을 적어 주세요!');
        return;
      }
      const imgUrl = uploadedPhoto || canvasRef.current?.toDataURL('image/png');
      onSubmitMission({
        missionId: mission.id,
        status: 'pending',
        payload: { title: sketchTitle.trim(), note: sketchNote.trim() },
        imageDataUrl: imgUrl,
      });
      return;
    }

    if (mission.activityKind === 'job_card') {
      if (jobTitle.trim().length < 2 || workplace.trim().length < 2 || roleDesc.trim().length < 5) {
        setQuizFeedback('🤖 우리봇: 직업명, 일하는 곳, 하는 일 설명을 모두 채워 명함을 완성해 주세요!');
        return;
      }
      onSubmitMission({
        missionId: mission.id,
        status: 'approved',
        payload: { jobTitle, workplace, roleDesc },
        jobCard: { jobTitle, workplace, roleDesc, emoji: jobEmoji, color: jobColor },
      });
      return;
    }

    if (mission.activityKind === 'roleplay_group') {
      if (roleplayScene.trim().length < 10) {
        setQuizFeedback('🤖 우리봇: 도시 쥐와 시골 쥐의 대화 장면을 10자 이상 적어 주세요!');
        return;
      }
      onSubmitMission({
        missionId: mission.id,
        status: 'pending',
        payload: { scene: roleplayScene.trim(), members: groupMembers.join(', ') + '번' },
        groupMembers,
      });
      return;
    }

    if (mission.activityKind === 'observatory_and_bot') {
      onSubmitMission({
        missionId: mission.id,
        status: 'approved',
        payload: { summary: '전망대 & 인공지능 우리봇 단원 핵심 정리 완료' },
      });
      return;
    }

    if (!checkCardFields()) return;
    onSubmitMission({
      missionId: mission.id,
      status: 'approved',
      payload: Object.keys(cardValues).length > 0 ? cardValues : { summary: '자동 채점 정답 완료' },
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6">
      <div className="w-full max-w-2xl max-h-[93dvh] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* 헤더 */}
        <div className="px-5 py-4 bg-gradient-to-r from-emerald-500 to-sky-500 text-white flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold opacity-95">
              <span className="px-2 py-0.5 rounded-full bg-white/20">{mission.id}</span>
              <span>{mission.chapterTitle}</span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/20">
                <BookOpen className="w-3 h-3" /> {mission.textbookPages}
              </span>
            </div>
            <h2 className="text-lg md:text-xl font-extrabold mt-1">{mission.title}</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl bg-white/20 hover:bg-white/30 transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 본문 */}
        <div className="p-5 overflow-y-auto custom-scrollbar space-y-4 flex-1">
          {existingSubmission?.status === 'revision' && (
            <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-900 space-y-1 shadow-sm">
              <div className="text-xs md:text-sm font-black flex items-center gap-1.5">
                💬 선생님 보완 요청이 도착했어요!
              </div>
              <p className="text-xs md:text-sm font-bold text-rose-700">
                “{existingSubmission.teacherFeedback || '설명을 조금 더 보완해서 다시 제출해 보자!'}”
              </p>
              <p className="text-[11px] text-rose-600">
                아래에서 글과 그림을 수정한 뒤 <strong>[보완 완료! 선생님께 다시 제출하기]</strong>를 눌러 주세요.
              </p>
            </div>
          )}

          {/* 1. 배움 목표 + 보상 요약 */}
          <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 space-y-2">
            <div className="flex items-start gap-2 text-xs md:text-sm font-extrabold text-sky-900">
              <Target className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
              <span>배움 목표: {mission.learningGoal}</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{mission.description}</p>
            <div className="flex flex-wrap gap-2 text-[11px] font-bold pt-1">
              <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-800">🧱 +{mission.coinReward} 코인</span>
              <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800">🍃 +{mission.ecoReward} 에코 리프</span>
              <span className="px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-800">
                {mission.verifyType === 'auto'
                  ? '⚡ 즉시 자동 인증'
                  : mission.verifyType === 'semi'
                    ? '✅ 제출 즉시 1차 인증'
                    : mission.verifyType === 'teacher'
                      ? '👩‍🏫 선생님 1초 승인'
                      : '🗳️ 학급 동료 투표 인증'}
              </span>
            </div>
          </div>

          {/* 2. 교과서 핵심 돋보기 (실제 수치·사례 요약) */}
          <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/60 overflow-hidden">
            <button
              type="button"
              onClick={() => setStudyOpen((v) => !v)}
              className="w-full px-4 py-2.5 flex items-center justify-between text-xs md:text-sm font-extrabold text-emerald-900 hover:bg-emerald-100/50 transition"
            >
              <span>{mission.studyBox.title}</span>
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700">
                {studyOpen ? '접기' : '펼치기'}
                {studyOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </button>
            {studyOpen && (
              <ul className="px-4 pb-3.5 pt-1 space-y-1.5 text-xs text-slate-700 leading-relaxed border-t border-emerald-200/70">
                {mission.studyBox.points.map((pt, i) => (
                  <li key={i} className="font-medium">
                    • {pt}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 3. 단계별 활동 순서 & 인증 통과 기준 */}
          <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2.5">
            <div className="text-xs font-black text-indigo-900 flex items-center gap-1.5">
              <ListChecks className="w-4 h-4 text-indigo-600" />
              이렇게 활동해요! (순서대로 따라 하기)
            </div>
            <ol className="space-y-1 text-xs text-slate-700 font-medium">
              {mission.steps.map((st, i) => (
                <li key={i}>{st}</li>
              ))}
            </ol>
            <div className="pt-2 border-t border-indigo-200/70 space-y-1 text-[11px]">
              <div className="flex items-start gap-1.5 text-emerald-800 font-bold">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>인증 통과 기준: {mission.passCriteria}</span>
              </div>
              <div className="text-indigo-700 font-semibold">🏝️ 인증 후 추천 활동: {mission.afterAction}</div>
            </div>
          </div>

          {existingSubmission && (
            <div
              className={`p-3 rounded-2xl border text-xs font-bold flex items-center justify-between ${
                existingSubmission.status === 'approved'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : existingSubmission.status === 'pending'
                    ? 'bg-amber-50 border-amber-300 text-amber-800'
                    : 'bg-rose-50 border-rose-300 text-rose-800'
              }`}
            >
              <span>
                {existingSubmission.status === 'approved' && '🎉 이미 인증 완료된 미션이에요! (복습·수정 가능)'}
                {existingSubmission.status === 'pending' && '⏳ 선생님 승인을 기다리고 있어요!'}
                {existingSubmission.status === 'revision' &&
                  `💬 보완 요청: ${existingSubmission.teacherFeedback || '조금 더 자세히 적어 다시 제출해 주세요!'}`}
              </span>
              {existingSubmission.teacherStamp && <span>⭐ 선생님 반짝 스탬프!</span>}
            </div>
          )}

          {/* M14 특수: 선거 허브 바로가기 */}
          {mission.activityKind === 'election_poster' && (
            <div className="p-6 rounded-2xl bg-gradient-to-br from-indigo-50 to-emerald-50 border-2 border-indigo-200 text-center space-y-3">
              <div className="text-5xl">🗳️</div>
              <h3 className="text-lg font-extrabold text-slate-800">행복시 시청 선거 광장에서 진행해요!</h3>
              <p className="text-sm text-slate-600">
                3가지 공약을 세워 멋진 디지털 선거 포스터를 만들고, 친구들의 공약에 투표하면 M14 최종 캡스톤 미션이 인증됩니다.
              </p>
              <button
                onClick={() => {
                  onClose();
                  onOpenElection();
                }}
                className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold shadow-lg"
              >
                🏛️ 시청 선거 광장으로 이동하기
              </button>
            </div>
          )}

          {/* M07 / M09 메타 공간 실시간 조건 확인 배너 */}
          {mission.activityKind === 'island_check' && (
            <div className={`p-4 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-3 ${islandReady ? 'bg-emerald-50 border-emerald-300' : 'bg-amber-50 border-amber-300'}`}>
              <div>
                <h4 className="font-extrabold text-sm text-slate-800 mb-1">🏝️ 나의 섬 건설 조건 자동 감지</h4>
                <p className="text-xs text-slate-700">
                  • 시설 5개 이상 배치: <strong>{student.tiles.length} / 5개</strong> {student.tiles.length >= 5 ? '✅' : '⬜'}<br />
                  • 친환경 시설 1개 이상 포함: <strong>{ecoTileCount} / 1개</strong> {ecoTileCount >= 1 ? '✅' : '⬜'}
                </p>
              </div>
              {!islandReady && onOpenIsland && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenIsland();
                  }}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold shadow"
                >
                  내 섬 가서 건설하기 <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {mission.activityKind === 'building_check' && (
            <div className={`p-4 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-3 ${buildingReady ? 'bg-emerald-50 border-emerald-300' : 'bg-amber-50 border-amber-300'}`}>
              <div>
                <h4 className="font-extrabold text-sm text-slate-800 mb-1">🏢 25층 건물 짓기 & 편의시설 자동 감지</h4>
                <p className="text-xs text-slate-700">
                  • 주거 구역 아파트 누적 6층 이상: <strong>{metrics.totalHousingFloors} / 6층</strong> (최고 {metrics.maxTowerHeight}층) {metrics.totalHousingFloors >= 6 ? '✅' : '⬜'}<br />
                  • 편의시설(병원·도서관·마트·영화관) 1개 이상: <strong>{metrics.facilityCount} / 1개</strong> {metrics.facilityCount >= 1 ? '✅' : '⬜'}
                </p>
              </div>
              {!buildingReady && onOpenIsland && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenIsland();
                  }}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold shadow"
                >
                  내 도시 가서 아파트 쌓기 <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {mission.activityKind === 'observatory_and_bot' && (
            <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-between gap-3">
              <div>
                <h4 className="font-extrabold text-sm text-indigo-900">🗼 ‘전망대에 올라라!’ 보드게임도 함께 도전해요!</h4>
                <p className="text-xs text-indigo-700 mt-0.5">
                  현재 전망대 보드게임 기록: {student.observatoryCleared ? '🏆 3층 전망대 정복 완료!' : '아직 도전 전 (아래 우리봇 정리 완료 후 꼭 도전해 보세요)'}
                </p>
              </div>
              <button
                onClick={() => {
                  onClose();
                  onOpenObservatory();
                }}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-extrabold shrink-0"
              >
                전망대 입장
              </button>
            </div>
          )}

          {/* 분류 활동 (M02, M10) */}
          {mission.activityKind === 'classify' && mission.classifyConfig && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 text-center text-xs font-extrabold">
                <div className="p-2 rounded-xl bg-emerald-100 text-emerald-800">{mission.classifyConfig.groupALabel}</div>
                <div className="p-2 rounded-xl bg-sky-100 text-sky-800">{mission.classifyConfig.groupBLabel}</div>
              </div>
              <div className="space-y-2">
                {mission.classifyConfig.items.map((item) => {
                  const chosen = classifyMap[item.label];
                  return (
                    <div
                      key={item.label}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200"
                    >
                      <span className="font-bold text-sm text-slate-800">
                        {item.emoji} {item.label}
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setClassifyMap((prev) => ({ ...prev, [item.label]: 'A' }))}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                            chosen === 'A'
                              ? 'bg-emerald-500 text-white border-emerald-600'
                              : 'bg-white text-slate-600 border-slate-300'
                          }`}
                        >
                          {mission.classifyConfig!.groupALabel.split(' ')[1] || 'A'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setClassifyMap((prev) => ({ ...prev, [item.label]: 'B' }))}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                            chosen === 'B'
                              ? 'bg-sky-500 text-white border-sky-600'
                              : 'bg-white text-slate-600 border-slate-300'
                          }`}
                        >
                          {mission.classifyConfig!.groupBLabel.split(' ')[1] || 'B'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 순서 배열 (M05 영종도 타임머신) */}
          {mission.activityKind === 'order_and_card' && mission.orderConfig && (
            <div className="space-y-3">
              <h4 className="font-extrabold text-sm text-slate-800">⏱️ {mission.orderConfig.prompt}</h4>
              <div className="space-y-2">
                {shuffledSteps.map((stepText) => {
                  const idx = pickedOrder.indexOf(stepText);
                  return (
                    <button
                      key={stepText}
                      type="button"
                      onClick={() => {
                        if (idx >= 0) {
                          setPickedOrder(pickedOrder.filter((s) => s !== stepText));
                        } else {
                          setPickedOrder([...pickedOrder, stepText]);
                        }
                      }}
                      className={`w-full text-left p-3 rounded-xl border-2 text-xs md:text-sm font-bold flex items-center gap-3 transition ${
                        idx >= 0
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                          : 'bg-white border-slate-200 hover:border-sky-400 text-slate-700'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center font-black shrink-0 ${
                          idx >= 0 ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {idx >= 0 ? idx + 1 : '?'}
                      </span>
                      <span>{stepText}</span>
                    </button>
                  );
                })}
              </div>
              {pickedOrder.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPickedOrder([])}
                  className="text-xs font-bold text-slate-500 underline"
                >
                  순서 다시 고르기
                </button>
              )}
            </div>
          )}

          {/* 퀴즈 영역 */}
          {mission.questions && mission.questions.length > 0 && (
            <div className="space-y-4">
              {mission.questions.map((q, qi) => (
                <div key={qi} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <p className="font-extrabold text-sm text-slate-800 leading-snug">
                    Q{qi + 1}. {q.prompt}
                  </p>
                  <div className="space-y-1.5">
                    {q.options.map((opt, oi) => (
                      <button
                        key={oi}
                        type="button"
                        onClick={() => {
                          setAnswers((prev) => ({ ...prev, [qi]: oi }));
                          setQuizFeedback('');
                        }}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border-2 text-xs md:text-sm font-semibold transition ${
                          answers[qi] === oi
                            ? 'bg-sky-50 border-sky-500 text-sky-900'
                            : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                        }`}
                      >
                        <span className="font-black mr-2 text-sky-600">{oi + 1})</span>
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 구조화 카드 입력 (M03, M04, M05) */}
          {mission.cardPrompt && (
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-3">
              <h4 className="font-extrabold text-sm text-amber-900">{mission.cardPrompt.title}</h4>
              {mission.cardPrompt.fields.map((f) => (
                <div key={f.key}>
                  <label className="block text-xs font-bold text-slate-700 mb-1">{f.label}</label>
                  <textarea
                    rows={2}
                    value={cardValues[f.key] ?? ''}
                    onChange={(e) => setCardValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
                    placeholder={f.placeholder}
                    className="w-full p-3 rounded-xl border border-amber-300 bg-white text-sm focus:outline-none focus:border-emerald-500"
                  />
                </div>
              ))}
            </div>
          )}

          {/* M06 친환경 개발 계획서 (그림판 + 사진 업로드 + 보완 수정 지원) */}
          {mission.activityKind === 'sketch_or_photo' && (
            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-extrabold text-sm text-emerald-900">
                  🎨 나의 친환경 개발 계획서 (그림 그리기 또는 교과서 사진 올리기)
                </h4>
                {existingSubmission?.status === 'revision' && (
                  <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[11px] font-black border border-rose-200">
                    ✏️ 보완 수정 모드 (기존 그림·글 바로 수정 가능)
                  </span>
                )}
              </div>
              <input
                type="text"
                value={sketchTitle}
                onChange={(e) => setSketchTitle(e.target.value)}
                placeholder="친환경 시설 이름 (예: 태양열 빗물 공원, 동물 생태 다리)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-300 bg-white text-sm font-bold"
              />
              <textarea
                rows={3}
                value={sketchNote}
                onChange={(e) => setSketchNote(e.target.value)}
                placeholder="이 시설이 어떻게 자연과 조화를 이루는지 설명해 보세요! (6자 이상)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-300 bg-white text-sm"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {['#10b981', '#0ea5e9', '#f59e0b', '#8b5cf6', '#ef4444', '#1e293b'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setBrushColor(c);
                        setIsEraser(false);
                      }}
                      className={`w-6 h-6 rounded-full border-2 ${!isEraser && brushColor === c ? 'border-slate-900 scale-110' : 'border-white shadow'}`}
                      style={{ backgroundColor: c }}
                      title="펜 색 선택"
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => setBrushSize((s) => (s === 4 ? 8 : 4))}
                    className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-[11px] font-bold text-slate-700"
                    title="펜 굵기 전환"
                  >
                    {brushSize === 4 ? '펜 보통' : '펜 굵게'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEraser((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-bold ${
                      isEraser
                        ? 'bg-amber-500 text-white border-amber-600'
                        : 'bg-white border-slate-300 text-slate-600'
                    }`}
                  >
                    <Eraser className="w-3.5 h-3.5" /> 부분 지우개
                  </button>
                  <button
                    type="button"
                    onClick={clearCanvas}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-bold text-rose-700"
                  >
                    전체 지우기
                  </button>
                </div>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 text-white text-xs font-bold cursor-pointer hover:bg-sky-700">
                  <Upload className="w-3.5 h-3.5" /> {uploadedPhoto ? '사진 다시 올리기' : '교과서 사진 올리기'}
                  <input ref={fileInputRef} type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
              </div>

              {uploadedPhoto ? (
                <div className="space-y-2">
                  <div className="relative">
                    <img src={uploadedPhoto} alt="활동 사진" className="w-full max-h-56 object-contain rounded-xl border bg-white" />
                  </div>
                  <div className="flex flex-wrap gap-2 justify-end">
                    <button
                      type="button"
                      onClick={handleEditUploadedPhotoOnCanvas}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    >
                      ✏️ 이 사진 위에 그림판으로 보완하기
                    </button>
                    <button
                      type="button"
                      onClick={clearCanvas}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-bold"
                    >
                      🎨 사진 빼고 새로 그리기
                    </button>
                  </div>
                </div>
              ) : (
                <canvas
                  ref={canvasRef}
                  width={560}
                  height={220}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={() => setIsDrawing(false)}
                  onPointerCancel={() => setIsDrawing(false)}
                  onPointerLeave={() => setIsDrawing(false)}
                  className="w-full h-48 bg-white rounded-xl border-2 border-dashed border-emerald-300 touch-none cursor-crosshair"
                />
              )}

              {onConvertSketchTo3D && (
                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const imgUrl = uploadedPhoto || canvasRef.current?.toDataURL('image/png');
                      if (imgUrl) onConvertSketchTo3D(imgUrl);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white text-xs font-extrabold shadow"
                  >
                    🧊 이 그림을 Tripo 3D 랜드마크로 만들기!
                  </button>
                </div>
              )}
            </div>
          )}

          {/* M11 도시 직업 명함 생성기 */}
          {mission.activityKind === 'job_card' && (
            <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 space-y-3">
              <h4 className="font-extrabold text-sm text-sky-900">🪪 나만의 도시 직업 명함 만들기 (교과서 p.129)</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <input
                    type="text"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="직업 이름 (예: 모노레일 기관사, 소아과 의사)"
                    className="w-full px-3 py-2 rounded-xl border bg-white text-sm font-bold"
                  />
                  <input
                    type="text"
                    value={workplace}
                    onChange={(e) => setWorkplace(e.target.value)}
                    placeholder="일하는 곳 (예: 행복시 대학병원, 친환경 자동차 공장)"
                    className="w-full px-3 py-2 rounded-xl border bg-white text-sm"
                  />
                  <input
                    type="text"
                    value={roleDesc}
                    onChange={(e) => setRoleDesc(e.target.value)}
                    placeholder="도시 사람들을 위해 하는 일 (5자 이상)"
                    className="w-full px-3 py-2 rounded-xl border bg-white text-sm"
                  />
                  <div className="flex gap-1.5 flex-wrap">
                    {['🚝', '🩺', '👷', '🔬', '🎨', '🚒', '👩‍💻', '💧'].map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setJobEmoji(em)}
                        className={`p-1.5 rounded-lg border text-lg ${jobEmoji === em ? 'bg-sky-100 border-sky-500' : 'bg-white'}`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
                {/* 명함 실시간 미리보기 */}
                <div
                  className="rounded-2xl p-4 text-white shadow-lg flex flex-col justify-between min-h-[150px]"
                  style={{ background: `linear-gradient(135deg, ${jobColor}, #1e293b)` }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold opacity-85">423 CITY 공식 직업 명함</span>
                    <span className="text-2xl">{jobEmoji}</span>
                  </div>
                  <div className="my-2">
                    <div className="text-lg font-black">{jobTitle || '직업 이름을 적어주세요'}</div>
                    <div className="text-xs opacity-90 font-semibold">
                      {student.number}번 시민 · {workplace || '일하는 곳'}
                    </div>
                  </div>
                  <div className="text-[11px] bg-white/15 rounded-lg p-2">
                    {roleDesc || '도시 사람들의 생활을 편리하고 즐겁게 해 줘요!'}
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                {['#0ea5e9', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setJobColor(c)}
                    className={`w-6 h-6 rounded-full border-2 ${jobColor === c ? 'border-slate-900' : 'border-white'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* M12 모둠 역할극 인증 */}
          {mission.activityKind === 'roleplay_group' && (
            <div className="p-4 rounded-2xl bg-purple-50 border border-purple-200 space-y-3">
              <h4 className="font-extrabold text-sm text-purple-900 flex items-center gap-1.5">
                <Users className="w-4 h-4" /> 🎭 ‘도시 쥐와 시골 쥐’ 모둠 역할극 대본 인증 (교과서 p.133)
              </h4>
              <p className="text-xs text-purple-700">
                함께 역할극을 한 모둠 친구 번호를 눌러 체크하면, 선생님이 1번만 승인해도 모둠원 전원 동시 인증돼요!
              </p>
              <div className="flex flex-wrap gap-1.5">
                {Array.from({ length: maxStudents }, (_, i) => i + 1).map((n) => {
                  const active = groupMembers.includes(n);
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        if (n === student.number) return;
                        setGroupMembers((prev) =>
                          prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n].sort((a, b) => a - b),
                        );
                      }}
                      className={`w-8 h-8 rounded-lg text-xs font-extrabold border ${
                        active ? 'bg-purple-600 text-white border-purple-700' : 'bg-white text-slate-600 border-purple-200'
                      }`}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
              <textarea
                rows={3}
                value={roleplayScene}
                onChange={(e) => setRoleplayScene(e.target.value)}
                placeholder="예) 시골 쥐: 와! 높은 건물과 지하철이 정말 편리하네! / 도시 쥐: 대신 출퇴근 시간엔 차가 막히고 쓰레기 문제도 있어서 우리가 함께 해결해야 해!"
                className="w-full p-3 rounded-xl border border-purple-300 bg-white text-sm"
              />
            </div>
          )}

          {/* 우리봇 피드백 */}
          {quizFeedback && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs md:text-sm font-bold">
              {quizFeedback}
            </div>
          )}
        </div>

        {/* 하단 버튼 */}
        {mission.activityKind !== 'election_poster' && (
          <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 text-sm font-bold"
            >
              닫기
            </button>
            <button
              onClick={handleSubmit}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 hover:from-emerald-600 hover:to-sky-600 text-white text-sm font-extrabold shadow-md flex items-center gap-1.5"
            >
              {mission.verifyType === 'teacher' ? (
                <>
                  <Send className="w-4 h-4" />{' '}
                  {existingSubmission?.status === 'revision'
                    ? '보완 완료! 선생님께 다시 제출하기'
                    : existingSubmission
                      ? '수정해서 다시 승인 요청하기'
                      : '선생님께 승인 요청하기'}
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" /> 미션 인증 & 보상 받기
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
