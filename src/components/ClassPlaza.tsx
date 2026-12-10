import React, { useEffect, useState } from 'react';
import { Heart, Train, Building, Bot, Users, X, Sparkles, Compass } from 'lucide-react';
import { KOREA_CITIES, OBSERVATORY_QUIZZES, WURIBOT_QA } from '../data/curriculumData';
import { AppState, StudentState } from '../types';
import { calcCityMetrics, getClassObservatoryProgress } from '../store/gameStore';
import { IslandCanvas } from './IslandCanvas';

interface ClassPlazaProps {
  state: AppState;
  student: StudentState;
  initialSubModal?: 'none' | 'station' | 'neighbors' | 'observatory' | 'wuribot';
  onMoveAvatar: (x: number, y: number) => void;
  onSendReaction: (text: string) => void;
  onVisitKoreaCity: (cityId: string) => void;
  onCheerNeighbor: (targetNumber: number, sticker: string, message: string) => void;
  onClearObservatory: () => void;
  onOpenElection: () => void;
}

const SAFE_STAMPS = [
  '👋 안녕 친구들!',
  '🌿 친환경 개발 멋져요!',
  '🚝 교통이 편리해요!',
  '👍 최고예요!',
  '🗳️ 공약 응원해요!',
];

export const ClassPlaza: React.FC<ClassPlazaProps> = ({
  state,
  student,
  initialSubModal = 'none',
  onMoveAvatar,
  onSendReaction,
  onVisitKoreaCity,
  onCheerNeighbor,
  onClearObservatory,
  onOpenElection,
}) => {
  const [subModal, setSubModal] = useState<'none' | 'station' | 'neighbors' | 'observatory' | 'wuribot'>(initialSubModal);
  const [inspectNeighborNum, setInspectNeighborNum] = useState<number | null>(null);

  // 전망대 보드게임 상태 (교과서 p.134: 1층 -> 2층 -> 3층 -> 전망대 입구, 2층 오답 시 1층 강등!)
  const [obsFloor, setObsFloor] = useState<1 | 2 | 3 | 4>(student.observatoryCleared ? 4 : 1);
  const [obsIndex, setObsIndex] = useState(0);
  const [obsMessage, setObsMessage] = useState('주사위 대신 퀴즈를 맞혀 1층 → 2층 → 3층 → 전망대 꼭대기에 올라가 보세요!');
  const [, setNowTick] = useState(0);

  // 아바타 말풍선 8초 뒤 자동 소멸 타이머
  useEffect(() => {
    const id = window.setInterval(() => setNowTick((t) => t + 1), 2000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (initialSubModal !== 'none') setSubModal(initialSubModal);
  }, [initialSubModal]);

  // 키보드 방향키 이동
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (subModal !== 'none') return;
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
      const step = 6;
      if (e.key === 'ArrowUp' || e.key === 'w') onMoveAvatar(student.plazaPos.x, Math.max(15, student.plazaPos.y - step));
      if (e.key === 'ArrowDown' || e.key === 's') onMoveAvatar(student.plazaPos.x, Math.min(88, student.plazaPos.y + step));
      if (e.key === 'ArrowLeft' || e.key === 'a') onMoveAvatar(Math.max(8, student.plazaPos.x - step), student.plazaPos.y);
      if (e.key === 'ArrowRight' || e.key === 'd') onMoveAvatar(Math.min(92, student.plazaPos.x + step), student.plazaPos.y);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [subModal, student.plazaPos, onMoveAvatar]);

  const obsProgress = getClassObservatoryProgress(state);
  const allStudents = Object.values(state.students).sort((a, b) => a.number - b.number);
  const floorQuestions = OBSERVATORY_QUIZZES.filter((q) => q.floor === obsFloor);
  const currentObsQuiz = floorQuestions[obsIndex % Math.max(1, floorQuestions.length)];

  const handlePlazaClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(8, Math.min(92, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    const y = Math.max(15, Math.min(88, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
    onMoveAvatar(x, y);
  };

  const handleAnswerObs = (choiceIdx: number) => {
    if (!currentObsQuiz) return;
    if (choiceIdx === currentObsQuiz.answer) {
      if (obsFloor === 1) {
        setObsFloor(2);
        setObsIndex((i) => i + 1);
        setObsMessage('🎉 1층 통과! 계단을 올라 2층에 도착했어요! (주의: 2층에서 틀리면 1층으로 내려가요!)');
      } else if (obsFloor === 2) {
        setObsFloor(3);
        setObsIndex((i) => i + 1);
        setObsMessage('🚀 2층 통과! 이제 마지막 3층 문제만 맞히면 전망대 입구 도착!');
      } else if (obsFloor === 3) {
        setObsFloor(4);
        setObsMessage('🏆 축하해요! 행복시 전망대 꼭대기 도착! (+보상 및 M13 인증 연동)');
        onClearObservatory();
      }
    } else {
      if (obsFloor === 2) {
        setObsFloor(1);
        setObsIndex((i) => i + 1);
        setObsMessage(`😅 아쉽다! 교과서 p.134 규칙대로 2층 오답이라 1층으로 내려왔어요. [${currentObsQuiz.page}]를 보고 다시 도전!`);
      } else {
        setObsIndex((i) => i + 1);
        setObsMessage(`💡 아쉽지만 오답! 교과서 [${currentObsQuiz.page}]를 떠올리며 다시 도전해 봐요!`);
      }
    }
  };

  const inspectedStudent = inspectNeighborNum ? state.students[inspectNeighborNum] : null;

  return (
    <div className="space-y-4">
      {/* 상단 공동 전망대 성장 바 */}
      <div className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="text-2xl">🗼</span>
          <div>
            <div className="text-xs md:text-sm font-extrabold text-slate-800">
              우리 반 행복시 공용 전망대 건설도: <span className="text-indigo-600">{obsProgress.percent}%</span> (현재 {obsProgress.floorStage}단계)
            </div>
            <div className="w-48 sm:w-64 h-2.5 rounded-full bg-slate-100 overflow-hidden mt-1">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 via-sky-500 to-indigo-500 rounded-full transition-all duration-500"
                style={{ width: `${obsProgress.percent}%` }}
              />
            </div>
          </div>
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 max-w-full custom-scrollbar">
          {SAFE_STAMPS.map((st) => (
            <button
              key={st}
              onClick={() => onSendReaction(st)}
              className="px-2.5 py-1 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[11px] font-bold text-sky-800 transition active:scale-95 whitespace-nowrap shrink-0"
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* 모바일 전용: 겹침 없는 4대 랜드마크 2×2 바로가기 */}
      <div className="grid grid-cols-2 gap-2 sm:hidden">
        <button
          type="button"
          onClick={() => setSubModal('station')}
          className="bg-white p-3 rounded-2xl shadow-sm border-2 border-sky-200 text-left active:scale-95 transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-2xl">🚉</span>
            <span className="px-1.5 py-0.5 rounded-full bg-sky-100 text-sky-700 text-[10px] font-black">
              {student.visitedCities.length}/{KOREA_CITIES.length}
            </span>
          </div>
          <div className="font-extrabold text-xs text-slate-800 mt-1">전국 KTX 기차역</div>
          <div className="text-[10px] text-slate-500">12도시 여권 스탬프</div>
        </button>
        <button
          type="button"
          onClick={() => setSubModal('observatory')}
          className="bg-white p-3 rounded-2xl shadow-sm border-2 border-indigo-200 text-left active:scale-95 transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-2xl">🗼</span>
            <span className="px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-black">
              {student.observatoryCleared ? '🏆정복' : 'p.134'}
            </span>
          </div>
          <div className="font-extrabold text-xs text-slate-800 mt-1">행복시 전망대</div>
          <div className="text-[10px] text-slate-500">3층 퀴즈 타워 도전</div>
        </button>
        <button
          type="button"
          onClick={() => setSubModal('neighbors')}
          className="bg-white p-3 rounded-2xl shadow-sm border-2 border-emerald-200 text-left active:scale-95 transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-2xl">🏘️</span>
            <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black">
              {allStudents.length}명
            </span>
          </div>
          <div className="font-extrabold text-xs text-slate-800 mt-1">이웃 마을 거리</div>
          <div className="text-[10px] text-slate-500">친구 섬 방문·응원</div>
        </button>
        <button
          type="button"
          onClick={onOpenElection}
          className="bg-white p-3 rounded-2xl shadow-sm border-2 border-amber-200 text-left active:scale-95 transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-2xl">🏛️</span>
            <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black">
              {state.posters.length}개
            </span>
          </div>
          <div className="font-extrabold text-xs text-slate-800 mt-1">시청·시장 선거장</div>
          <div className="text-[10px] text-slate-500">포스터 전시·투표</div>
        </button>
      </div>

      {/* 공용 메타 광장 인터랙티브 맵 */}
      <div
        onClick={handlePlazaClick}
        className="relative h-[270px] sm:h-[440px] md:h-[490px] rounded-3xl border-4 border-white shadow-xl overflow-hidden cursor-crosshair select-none bg-gradient-to-b from-sky-200 via-emerald-100 to-lime-200"
      >
        {/* 광장 도로/잔디 장식 */}
        <div className="absolute inset-x-0 top-[46%] h-14 bg-slate-300/60 border-y-2 border-dashed border-white/80 pointer-events-none" />
        <div className="absolute inset-y-0 left-[48%] w-14 bg-slate-300/60 border-x-2 border-dashed border-white/80 pointer-events-none" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 rounded-full bg-amber-100/80 border-4 border-white/90 pointer-events-none flex items-center justify-center">
          <span className="text-xs font-black text-amber-800/70">행복시 중앙 광장</span>
        </div>

        <div className="absolute top-3 left-3 z-10 px-3 py-1.5 rounded-full bg-white/85 backdrop-blur text-[11px] font-extrabold text-slate-700 shadow-sm pointer-events-none">
          🧭 화면 클릭 또는 방향키(WASD)로 아바타를 움직이고 건물을 눌러 입장해 보세요!
        </div>

        {/* 랜드마크 1~4: 태블릿·PC 광장 내 배치 (모바일은 위쪽 2×2 카드 사용) */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSubModal('station');
          }}
          className="hidden sm:block absolute top-12 left-5 md:left-10 z-10 bg-white/95 hover:scale-105 transition p-3 rounded-2xl shadow-lg border-2 border-sky-300 text-left w-44 md:w-48"
        >
          <div className="flex items-center justify-between">
            <span className="text-3xl">🚉</span>
            <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-700 text-[10px] font-black">
              여권 {student.visitedCities.length}/{KOREA_CITIES.length}
            </span>
          </div>
          <div className="font-extrabold text-sm text-slate-800 mt-1">전국 KTX 기차역</div>
          <div className="text-[11px] text-slate-500">평창·나주·부산·5대 도시 탐험</div>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSubModal('observatory');
          }}
          className="hidden sm:block absolute top-12 right-5 md:right-10 z-10 bg-white/95 hover:scale-105 transition p-3 rounded-2xl shadow-lg border-2 border-indigo-300 text-left w-44 md:w-48"
        >
          <div className="flex items-center justify-between">
            <span className="text-3xl">🗼</span>
            <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-black">
              {student.observatoryCleared ? '🏆 정복!' : 'p.134 게임'}
            </span>
          </div>
          <div className="font-extrabold text-sm text-slate-800 mt-1">행복시 전망대</div>
          <div className="text-[11px] text-slate-500">‘전망대에 올라라!’ 3층 퀴즈</div>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSubModal('neighbors');
          }}
          className="hidden sm:block absolute bottom-6 left-5 md:left-10 z-10 bg-white/95 hover:scale-105 transition p-3 rounded-2xl shadow-lg border-2 border-emerald-300 text-left w-44 md:w-48"
        >
          <div className="flex items-center justify-between">
            <span className="text-3xl">🏘️</span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black">
              이웃 {allStudents.length}명
            </span>
          </div>
          <div className="font-extrabold text-sm text-slate-800 mt-1">이웃 마을 거리</div>
          <div className="text-[11px] text-slate-500">친구 섬 방문 & 응원 스티커</div>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenElection();
          }}
          className="hidden sm:block absolute bottom-6 right-5 md:right-10 z-10 bg-white/95 hover:scale-105 transition p-3 rounded-2xl shadow-lg border-2 border-amber-300 text-left w-44 md:w-48"
        >
          <div className="flex items-center justify-between">
            <span className="text-3xl">🏛️</span>
            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black">
              포스터 {state.posters.length}개
            </span>
          </div>
          <div className="font-extrabold text-sm text-slate-800 mt-1">행복시 시청·선거장</div>
          <div className="text-[11px] text-slate-500">공약 전시 & 시장 선거 투표</div>
        </button>

        {/* NPC 인공지능 우리봇 (중앙) */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSubModal('wuribot');
          }}
          className="absolute left-1/2 top-[34%] -translate-x-1/2 z-20 flex flex-col items-center group"
        >
          <span className="px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-bold mb-1 shadow">
            궁금한 걸 물어봐!
          </span>
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-400 to-indigo-500 text-white text-2xl flex items-center justify-center shadow-lg border-2 border-white group-hover:scale-110 transition animate-float-slow">
            🤖
          </div>
          <span className="text-[11px] font-black text-slate-800 bg-white/90 px-2 rounded-full mt-1 shadow-sm">
            인공지능 우리봇
          </span>
        </button>

        {/* 광장 속 학생 아바타들 */}
        {allStudents.map((st) => {
          const isMe = st.number === student.number;
          const showReaction = st.plazaReaction && Date.now() - st.plazaReaction.at < 8000;
          return (
            <div
              key={st.number}
              style={{ left: `${st.plazaPos.x}%`, top: `${st.plazaPos.y}%` }}
              onClick={(e) => {
                e.stopPropagation();
                if (!isMe) {
                  setInspectNeighborNum(st.number);
                  setSubModal('neighbors');
                }
              }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300 flex flex-col items-center ${
                isMe ? 'z-30' : 'z-20 cursor-pointer hover:scale-110'
              }`}
            >
              {showReaction && (
                <div className="mb-1 px-2.5 py-1 rounded-2xl bg-white text-slate-800 text-[11px] font-extrabold shadow-md border border-sky-200 whitespace-nowrap">
                  {st.plazaReaction!.text}
                </div>
              )}
              <div
                className={`w-11 h-11 rounded-2xl flex items-center justify-center text-2xl shadow-md border-2 ${
                  isMe ? 'border-amber-400 ring-4 ring-amber-300/60 scale-110' : 'border-white'
                }`}
                style={{ backgroundColor: st.avatarColor }}
              >
                {st.avatarEmoji}
              </div>
              <span
                className={`mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-black shadow-sm whitespace-nowrap ${
                  isMe ? 'bg-amber-400 text-slate-900' : 'bg-white/90 text-slate-700'
                }`}
              >
                {st.number}번 {isMe ? '(나)' : ''}
              </span>
            </div>
          );
        })}
      </div>

      {/* 하위 모달 1: 전국 기차역 도시 여권 */}
      {subModal === 'station' && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[88vh] bg-white rounded-3xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-gradient-to-r from-sky-600 to-indigo-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Train className="w-5 h-5" />
                <h3 className="font-extrabold text-lg">전국 KTX 기차역 — 3단원 12대 도시 스탬프 여권</h3>
              </div>
              <button onClick={() => setSubModal('none')} className="p-1.5 rounded-xl bg-white/20">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-3 custom-scrollbar">
              {KOREA_CITIES.map((city) => {
                const visited = student.visitedCities.includes(city.id);
                return (
                  <div
                    key={city.id}
                    className={`p-4 rounded-2xl border-2 transition ${
                      visited ? 'bg-emerald-50/70 border-emerald-300' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-3xl">{city.emoji}</span>
                        <div>
                          <div className="font-extrabold text-sm text-slate-800">{city.name}</div>
                          <div className="text-[11px] font-bold text-sky-700">
                            {city.tag} ({city.pages})
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => onVisitKoreaCity(city.id)}
                        disabled={visited}
                        className={`px-2.5 py-1 rounded-xl text-xs font-extrabold shrink-0 ${
                          visited
                            ? 'bg-emerald-500 text-white'
                            : 'bg-sky-600 hover:bg-sky-700 text-white shadow-sm'
                        }`}
                      >
                        {visited ? '✅ 스탬프 완료' : '🚆 방문 (+20🧱)'}
                      </button>
                    </div>
                    <div className="mt-2.5 text-xs space-y-1 text-slate-700">
                      <p>
                        <strong>🌿 자연환경:</strong> {city.natural}
                      </p>
                      <p>
                        <strong>🏗️ 인문환경:</strong> {city.human}
                      </p>
                      <p className="text-indigo-700 font-bold pt-1">💡 {city.highlight}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 하위 모달 2: 이웃 마을 방문 & 응원 */}
      {subModal === 'neighbors' && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[90vh] bg-white rounded-3xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-gradient-to-r from-emerald-500 to-teal-500 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5" />
                <h3 className="font-extrabold text-lg">🏘️ 우리 반 이웃 마을 거리 (친구 도시 구경 & 응원)</h3>
              </div>
              <button
                onClick={() => {
                  setInspectNeighborNum(null);
                  setSubModal('none');
                }}
                className="p-1.5 rounded-xl bg-white/20"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto custom-scrollbar space-y-4">
              {inspectedStudent ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      onClick={() => setInspectNeighborNum(null)}
                      className="text-xs font-extrabold text-slate-600 hover:text-slate-900"
                    >
                      ← 이웃 목록으로 돌아가기
                    </button>
                    {inspectedStudent.number !== student.number && (
                      <div className="flex flex-wrap gap-2">
                        {[
                          { sticker: '🌿', msg: '친환경 개발이 정말 멋져요!' },
                          { sticker: '🚝', msg: '교통과 편의시설이 편리해 보여요!' },
                          { sticker: '❤️', msg: '살고 싶은 멋진 도시예요!' },
                        ].map((ch) => (
                          <button
                            key={ch.sticker}
                            onClick={() => onCheerNeighbor(inspectedStudent.number, ch.sticker, ch.msg)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-extrabold"
                          >
                            <Heart className="w-3.5 h-3.5" /> {ch.sticker} 응원 보내기 (+10🍃)
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <IslandCanvas
                    student={inspectedStudent}
                    metrics={calcCityMetrics(inspectedStudent, state.submissions)}
                    readOnly
                    onPlaceOrUpgrade={() => {}}
                    onRemoveTile={() => {}}
                    onNotify={() => {}}
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {allStudents.map((st) => {
                    const m = calcCityMetrics(st, state.submissions);
                    return (
                      <div
                        key={st.number}
                        className="p-4 rounded-2xl border-2 border-slate-200 hover:border-emerald-400 bg-slate-50/70 transition flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl text-white shadow"
                            style={{ backgroundColor: st.avatarColor }}
                          >
                            {st.avatarEmoji}
                          </div>
                          <div>
                            <div className="font-extrabold text-sm text-slate-800">
                              {st.number}번 · {st.cityName}
                            </div>
                            <div className="text-[11px] font-bold text-slate-500">
                              Lv.{m.level} {m.levelTitle} · ❤️ 응원 {st.cheersReceived.length}개
                            </div>
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-1 text-center text-[11px] font-extrabold bg-white p-2 rounded-xl border">
                          <span className="text-sky-700">🏗️ {m.devScore}</span>
                          <span className="text-emerald-700">🌿 {m.ecoScore}</span>
                          <span className="text-amber-700">👨‍👩‍👧 {m.population}</span>
                        </div>
                        <button
                          onClick={() => setInspectNeighborNum(st.number)}
                          className="w-full py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center gap-1"
                        >
                          <Compass className="w-3.5 h-3.5" /> 도시 놀러 가기
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 하위 모달 3: '전망대에 올라라!' 3층 퀴즈 타워 (교과서 p.134) */}
      {subModal === 'observatory' && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-white rounded-3xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building className="w-5 h-5" />
                <h3 className="font-extrabold text-lg">🗼 ‘전망대에 올라라!’ 퀴즈 타워 (p.134)</h3>
              </div>
              <button onClick={() => setSubModal('none')} className="p-1.5 rounded-xl bg-white/20">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              {/* 층별 진행 시각화 */}
              <div className="grid grid-cols-4 gap-2 text-center text-xs font-black">
                {[1, 2, 3, 4].map((fl) => (
                  <div
                    key={fl}
                    className={`py-2.5 rounded-xl border-2 ${
                      obsFloor === fl
                        ? 'bg-indigo-600 text-white border-indigo-700 shadow'
                        : obsFloor > fl
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          : 'bg-slate-100 text-slate-400 border-slate-200'
                    }`}
                  >
                    {fl === 4 ? '🏆 전망대' : `${fl}층`}
                  </div>
                ))}
              </div>

              <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200 text-xs font-bold text-indigo-900">
                {obsMessage}
              </div>

              {obsFloor === 4 ? (
                <div className="text-center py-6 space-y-3">
                  <div className="text-6xl">🗼✨</div>
                  <h4 className="text-xl font-black text-slate-800">행복시 전망대 꼭대기 정복 완료!</h4>
                  <p className="text-sm text-slate-600">
                    1~3층 계단을 모두 올라 멋진 도시 야경을 한눈에 내려다보고 있어요!
                  </p>
                  <button
                    onClick={() => {
                      setObsFloor(1);
                      setObsMessage('다시 처음부터 도전해 볼까요? 1층 출발!');
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
                  >
                    다시 연습하기
                  </button>
                </div>
              ) : (
                currentObsQuiz && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-extrabold text-indigo-600">
                      현재 {obsFloor}층 문제 ({currentObsQuiz.page})
                    </div>
                    <p className="font-extrabold text-base text-slate-800">{currentObsQuiz.q}</p>
                    <div className="space-y-2">
                      {currentObsQuiz.options.map((opt, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleAnswerObs(idx)}
                          className="w-full text-left p-3 rounded-xl border-2 border-slate-200 hover:border-indigo-500 hover:bg-indigo-50 text-sm font-bold text-slate-700 transition"
                        >
                          {idx + 1}) {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {/* 하위 모달 4: NPC 인공지능 우리봇 (교과서 p.136~137) */}
      {subModal === 'wuribot' && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-white rounded-3xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-gradient-to-r from-cyan-500 to-sky-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bot className="w-5 h-5" />
                <h3 className="font-extrabold text-lg">🤖 인공지능 우리봇 도우미 (교과서 p.136)</h3>
              </div>
              <button onClick={() => setSubModal('none')} className="p-1.5 rounded-xl bg-white/20">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3 max-h-[75vh] overflow-y-auto custom-scrollbar">
              <div className="p-3 rounded-2xl bg-cyan-50 border border-cyan-200 text-xs font-bold text-cyan-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 shrink-0" />
                “안녕! ‘다양한 환경과 삶의 모습’ 단원에서 궁금한 점을 눌러 봐!”
              </div>
              {WURIBOT_QA.map((item, idx) => (
                <div key={idx} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="font-extrabold text-sm text-sky-800">Q. {item.q}</div>
                  <div className="text-xs md:text-sm text-slate-700 leading-relaxed">🤖 {item.a}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
