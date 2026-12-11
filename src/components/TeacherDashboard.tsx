import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Lock,
  PauseCircle,
  PlayCircle,
  QrCode,
  RefreshCw,
  Star,
  Tv,
  Zap,
  AlertCircle,
  Trophy,
  FileText,
} from 'lucide-react';
import { MISSIONS, TEXTBOOK_SOURCE, WORLD_EVENTS } from '../data/curriculumData';
import { AppState, AuthMode } from '../types';
import { calcCityMetrics, exportClassReportCSV, getClassObservatoryProgress } from '../store/gameStore';
import { getClassroomUrl } from '../store/authStore';
import { getCloudSyncLabel, isCloudSyncEnabled } from '../lib/oracleApi';

interface TeacherDashboardProps {
  state: AppState;
  onUpdateConfig: (patch: Partial<AppState['config']>) => void;
  onReviewSubmission: (subId: string, decision: 'approved' | 'revision', stamp?: boolean, feedback?: string) => void;
  onApproveAllPending: () => void;
  onTriggerEvent: (eventId: string) => void;
  onUnlockDevice: (studentNumber: number) => void;
  onResetAll: () => void;
  onOpenHandout: () => void;
  onExit: () => void;
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  state,
  onUpdateConfig,
  onReviewSubmission,
  onApproveAllPending,
  onTriggerEvent,
  onUnlockDevice,
  onResetAll,
  onOpenHandout,
  onExit,
}) => {
  const [tab, setTab] = useState<'queue' | 'matrix' | 'live' | 'settings' | 'tv'>('queue');
  const [feedbackDraft, setFeedbackDraft] = useState<Record<string, string>>({});

  const pendingSubs = state.submissions.filter((s) => s.status === 'pending');
  const allStudents = Object.values(state.students).sort((a, b) => a.number - b.number);
  const obsProgress = getClassObservatoryProgress(state);

  const shareUrl = getClassroomUrl(state.config.classCode);
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(shareUrl)}`;

  const handleDownloadCSV = () => {
    const csv = exportClassReportCSV(state);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `423city_${state.config.classCode}_report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // 다관왕 명예의 전당 계산 (서열화 랭킹 대신 분야별 강점 인정)
  const metricsList = allStudents.map((st) => ({ st, m: calcCityMetrics(st, state.submissions) }));
  const topEco = [...metricsList].sort((a, b) => b.m.ecoScore - a.m.ecoScore)[0];
  const topTower = [...metricsList].sort((a, b) => b.m.maxTowerHeight - a.m.maxTowerHeight)[0];
  const topPop = [...metricsList].sort((a, b) => b.m.population - a.m.population)[0];

  const voteCounts: Record<string, number> = {};
  Object.values(state.votes).forEach((pid) => {
    voteCounts[pid] = (voteCounts[pid] || 0) + 1;
  });

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 p-4 md:p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* 헤더 */}
        <div className="bg-slate-900 text-white rounded-3xl p-5 shadow-lg flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={onExit}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition"
              title="로그인 화면으로"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black">👩‍🏫 423 City 교사 관제 대시보드</h1>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-400/30">
                  {state.config.className} ({state.config.classCode})
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                근거 교과서: <strong>{TEXTBOOK_SOURCE.fullLabel}</strong> · 새 탭으로 학생 화면을 열면 이벤트·집중 잠금·승인이 실시간 연동됩니다!
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onOpenHandout}
              className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold flex items-center gap-1.5 shadow"
            >
              <FileText className="w-4 h-4" /> 학생 활동 안내지(QR·인쇄)
            </button>
            <button
              onClick={() => onUpdateConfig({ isPaused: !state.config.isPaused })}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition ${
                state.config.isPaused
                  ? 'bg-rose-500 hover:bg-rose-600 text-white animate-pulse'
                  : 'bg-amber-400 hover:bg-amber-300 text-slate-900'
              }`}
            >
              {state.config.isPaused ? <PlayCircle className="w-4 h-4" /> : <PauseCircle className="w-4 h-4" />}
              {state.config.isPaused ? '수업 집중 해제하기' : '⏸️ 선생님 보세요! (전체 잠금)'}
            </button>
            <button
              onClick={handleDownloadCSV}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-extrabold flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" /> CSV 리포트
            </button>
          </div>
        </div>

        {/* 탭 메뉴 */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'queue', label: `✅ 1초 승인 대기열 (${pendingSubs.length})` },
            { id: 'matrix', label: `📊 번호×미션 진도판 (${allStudents.length}명)` },
            { id: 'live', label: '⚡ 수업 라이브·이벤트 카드' },
            { id: 'tv', label: '📺 전자칠판 투사 뷰' },
            { id: 'settings', label: '⚙️ 학급·번호 로그인 & QR' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-4 py-2.5 rounded-2xl text-xs md:text-sm font-extrabold transition ${
                tab === t.id
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* 1. 승인 대기열 */}
        {tab === 'queue' && (
          <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-slate-800">미션 승인 대기열 (친환경 계획서·역할극 등)</h2>
                <p className="text-xs text-slate-500">
                  모둠 미션(M12)은 1번만 승인해도 체크된 모둠원 전원에게 자동 인증 및 보상이 지급됩니다.
                </p>
              </div>
              {pendingSubs.length > 0 && (
                <button
                  onClick={onApproveAllPending}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow"
                >
                  <CheckCircle2 className="w-4 h-4" /> 대기 {pendingSubs.length}건 전체 일괄 승인
                </button>
              )}
            </div>

            {pendingSubs.length === 0 ? (
              <div className="py-12 text-center text-slate-400 font-bold text-sm">
                🎉 현재 승인 대기 중인 제출물이 모두 처리되었습니다!
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pendingSubs.map((sub) => {
                  const mission = MISSIONS.find((m) => m.id === sub.missionId);
                  return (
                    <div key={sub.id} className="p-4 rounded-2xl border-2 border-amber-200 bg-amber-50/40 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-black">
                          {sub.studentNumber}번 시민
                          {sub.groupMembers && sub.groupMembers.length > 1
                            ? ` (모둠: ${sub.groupMembers.join(', ')}번)`
                            : ''}
                        </span>
                        <span className="text-xs font-bold text-slate-500">
                          {mission?.id} · {mission?.title}
                        </span>
                      </div>
                      {sub.imageDataUrl && (
                        <img
                          src={sub.imageDataUrl}
                          alt="제출 그림/사진"
                          className="w-full h-44 object-contain rounded-xl bg-white border"
                        />
                      )}
                      <div className="p-3 rounded-xl bg-white border text-xs space-y-1 text-slate-700">
                        {Object.entries(sub.payload).map(([k, v]) => (
                          <p key={k}>
                            <strong className="text-slate-500">{k}:</strong> {v}
                          </p>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={feedbackDraft[sub.id] ?? ''}
                        onChange={(e) => setFeedbackDraft((p) => ({ ...p, [sub.id]: e.target.value }))}
                        placeholder="선택: 피드백 한 줄 (예: 안동 물 순환 아이디어가 훌륭해요!)"
                        className="w-full px-3 py-2 rounded-xl border text-xs bg-white"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => onReviewSubmission(sub.id, 'approved', false, feedbackDraft[sub.id])}
                          className="flex-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> 1초 승인
                        </button>
                        <button
                          onClick={() => onReviewSubmission(sub.id, 'approved', true, feedbackDraft[sub.id])}
                          className="flex-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold flex items-center justify-center gap-1"
                        >
                          <Star className="w-3.5 h-3.5" /> 승인 + 반짝스탬프(+20🍃)
                        </button>
                        <button
                          onClick={() =>
                            onReviewSubmission(
                              sub.id,
                              'revision',
                              false,
                              feedbackDraft[sub.id] || '설명을 조금 더 보완해서 다시 제출해 보자!',
                            )
                          }
                          className="px-3 py-2 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-700 text-xs font-extrabold"
                        >
                          보완 요청
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 2. 번호 × 미션 진도 매트릭스 */}
        {tab === 'matrix' && (
          <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-4 overflow-x-auto">
            <h2 className="text-lg font-extrabold text-slate-800">실시간 번호×미션 진도 히트맵 (개인정보 비식별)</h2>
            <table className="w-full text-xs border-collapse min-w-[760px]">
              <thead>
                <tr className="bg-slate-50 border-b">
                  <th className="p-2 text-left font-black">번호 / 섬 이름</th>
                  <th className="p-2 text-center font-black">발전/생태/인구</th>
                  {MISSIONS.map((m) => (
                    <th key={m.id} className="p-1.5 text-center font-black text-slate-600" title={m.title}>
                      {m.id}
                    </th>
                  ))}
                  <th className="p-2 text-center font-black">보안 관리</th>
                </tr>
              </thead>
              <tbody>
                {allStudents.map((st) => {
                  const m = calcCityMetrics(st, state.submissions);
                  return (
                    <tr key={st.number} className="border-b hover:bg-slate-50">
                      <td className="p-2 font-extrabold">
                        {st.avatarEmoji} {st.number}번 · {st.cityName}
                      </td>
                      <td className="p-2 text-center font-bold whitespace-nowrap">
                        🏗️{m.devScore} / 🌿{m.ecoScore} / 👨‍👩‍👧{m.population}
                      </td>
                      {MISSIONS.map((mi) => {
                        const sub = state.submissions.find(
                          (s) => s.studentNumber === st.number && s.missionId === mi.id,
                        );
                        return (
                          <td key={mi.id} className="p-1 text-center">
                            {sub?.status === 'approved' ? (
                              <span title="완료" className="text-emerald-600 font-black">
                                ●
                              </span>
                            ) : sub?.status === 'pending' ? (
                              <span title="승인 대기" className="text-amber-500 font-black">
                                ◐
                              </span>
                            ) : (
                              <span className="text-slate-200">○</span>
                            )}
                          </td>
                        );
                      })}
                      <td className="p-2 text-center">
                        <button
                          onClick={() => onUnlockDevice(st.number)}
                          className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700"
                        >
                          잠금/PIN 해제
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* 3. 수업 라이브 컨트롤러 & 이벤트 카드 */}
        {tab === 'live' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* 차시 잠금 & 선거 제어 */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-5">
              <div>
                <h2 className="text-lg font-extrabold text-slate-800 flex items-center gap-2">
                  <Lock className="w-5 h-5 text-indigo-600" /> 차시별 미션 개방 제어
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  학생들이 진도보다 앞서 나가지 않도록 오늘 수업 차시까지만 미션을 열 수 있어요.
                </p>
                <div className="mt-4 p-4 rounded-2xl bg-indigo-50 border border-indigo-200 space-y-2">
                  <div className="flex justify-between text-sm font-extrabold text-indigo-900">
                    <span>현재 개방 범위</span>
                    <span>M01 ~ M{String(state.config.unlockedMissionOrder).padStart(2, '0')} 개방 중</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={14}
                    value={state.config.unlockedMissionOrder}
                    onChange={(e) => onUpdateConfig({ unlockedMissionOrder: Number(e.target.value) })}
                    className="w-full accent-indigo-600"
                  />
                  <div className="flex justify-between text-[11px] font-bold text-slate-500">
                    <span>M01 (단원열기)</span>
                    <span>M07 (나만의 섬)</span>
                    <span>M14 (시장 선거)</span>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100">
                <h3 className="text-base font-extrabold text-slate-800 mb-2">🗳️ 행복시 시장 선거 개표 제어</h3>
                <button
                  onClick={() => onUpdateConfig({ electionRevealed: !state.config.electionRevealed })}
                  className={`w-full py-3 rounded-2xl font-extrabold text-sm transition ${
                    state.config.electionRevealed
                      ? 'bg-emerald-600 text-white'
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                  }`}
                >
                  {state.config.electionRevealed
                    ? '🎉 개표 결과 공개 중 (다시 비공개로 전환)'
                    : '📢 지금 행복시 시장 선거 개표 결과 공개하기!'}
                </button>
              </div>
            </div>

            {/* 교과서 p.114 나만의 섬 실시간 이벤트 카드 발동 */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-3">
              <h2 className="text-lg font-extrabold text-slate-800 flex items-center gap-2">
                <Zap className="w-5 h-5 text-amber-500" /> ‘나만의 섬’ 실시간 이벤트 카드 (p.114)
              </h2>
              <p className="text-xs text-slate-500">
                카드를 발동하면 해당 시설을 갖춘 모든 학생에게 즉시 보너스가 지급되고 학급 배너에 표시됩니다!
              </p>
              <div className="space-y-2.5">
                {WORLD_EVENTS.map((ev) => {
                  const isActive = state.config.activeEvent?.eventId === ev.id;
                  return (
                    <div
                      key={ev.id}
                      className={`p-3.5 rounded-2xl border-2 flex items-center justify-between gap-3 ${
                        isActive ? 'bg-amber-50 border-amber-400' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div>
                        <div className="font-extrabold text-sm text-slate-800">
                          {ev.emoji} {ev.title}{' '}
                          <span className="text-[11px] font-bold text-slate-500">({ev.textbookRef})</span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">{ev.description}</p>
                      </div>
                      <button
                        onClick={() => onTriggerEvent(ev.id)}
                        className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold shrink-0 shadow-sm"
                      >
                        {isActive ? '다시 발동' : '카드 발동!'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 4. 전자칠판 투사 모드 */}
        {tab === 'tv' && (
          <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-emerald-950 text-white rounded-3xl p-6 md:p-8 shadow-2xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-extrabold">
                  <Tv className="w-4 h-4" /> 교실 전자칠판 투사 뷰
                </span>
                <h2 className="text-2xl md:text-3xl font-black mt-2">🏙️ {state.config.className} 실시간 현황</h2>
              </div>
              <div className="text-right">
                <div className="text-xs text-emerald-300 font-bold">우리 반 공용 전망대 건설도</div>
                <div className="text-3xl font-black">{obsProgress.percent}%</div>
              </div>
            </div>

            {/* 분야별 다관왕 명예의 전당 */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {topEco && (
                <div className="p-5 rounded-2xl bg-white/10 backdrop-blur border border-emerald-400/30">
                  <div className="text-xs font-bold text-emerald-300">🌿 최고 생태 조화 도시</div>
                  <div className="text-xl font-black mt-1">
                    {topEco.st.avatarEmoji} {topEco.st.number}번 · {topEco.st.cityName}
                  </div>
                  <div className="text-sm font-bold text-white/80 mt-1">생태 지수 {topEco.m.ecoScore}점</div>
                </div>
              )}
              {topTower && (
                <div className="p-5 rounded-2xl bg-white/10 backdrop-blur border border-amber-400/30">
                  <div className="text-xs font-bold text-amber-300">🏢 최고층 스카이라인 도시</div>
                  <div className="text-xl font-black mt-1">
                    {topTower.st.avatarEmoji} {topTower.st.number}번 · {topTower.st.cityName}
                  </div>
                  <div className="text-sm font-bold text-white/80 mt-1">
                    최고 {topTower.m.maxTowerHeight}층 / 누적 {topTower.m.totalHousingFloors}층
                  </div>
                </div>
              )}
              {topPop && (
                <div className="p-5 rounded-2xl bg-white/10 backdrop-blur border border-sky-400/30">
                  <div className="text-xs font-bold text-sky-300">👨‍👩‍👧‍👦 가장 인기 많은 행복 도시</div>
                  <div className="text-xl font-black mt-1">
                    {topPop.st.avatarEmoji} {topPop.st.number}번 · {topPop.st.cityName}
                  </div>
                  <div className="text-sm font-bold text-white/80 mt-1">행복 인구 {topPop.m.population}명</div>
                </div>
              )}
            </div>

            {/* 실시간 시장 선거 개표 중계 */}
            <div className="p-5 rounded-2xl bg-white/10 border border-white/15 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-black text-lg flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-300" /> 행복시 시장 선거 실시간 중계 (총 {Object.keys(state.votes).length}표)
                </h3>
                <button
                  onClick={() => onUpdateConfig({ electionRevealed: !state.config.electionRevealed })}
                  className="px-3 py-1.5 rounded-xl bg-amber-400 text-slate-900 text-xs font-black"
                >
                  {state.config.electionRevealed ? '개표 숨기기' : '개표 결과 공개!'}
                </button>
              </div>
              <div className="space-y-2.5">
                {state.posters.map((p) => {
                  const cnt = voteCounts[p.id] || 0;
                  const total = Math.max(1, Object.keys(state.votes).length);
                  const pct = Math.round((cnt / total) * 100);
                  return (
                    <div key={p.id} className="space-y-1">
                      <div className="flex justify-between text-xs font-extrabold">
                        <span>
                          기호 {p.candidateNumber}번 {p.avatarEmoji} {p.cityName} — “{p.slogan}”
                        </span>
                        <span>{state.config.electionRevealed ? `${cnt}표 (${pct}%)` : '🔒 집계 중'}</span>
                      </div>
                      <div className="h-3 rounded-full bg-white/15 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{
                            width: state.config.electionRevealed ? `${pct}%` : '8%',
                            backgroundColor: p.themeColor,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 5. 학급·번호 로그인 설정 & QR */}
        {tab === 'settings' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-4">
              <h2 className="text-lg font-extrabold text-slate-800">⚙️ 학급 및 번호 로그인 설정</h2>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">학급 이름</label>
                <input
                  type="text"
                  value={state.config.className}
                  onChange={(e) => onUpdateConfig({ className: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  학생 인원수 (출석 번호 1 ~ {state.config.maxStudents}번)
                </label>
                <input
                  type="range"
                  min={1}
                  max={40}
                  value={state.config.maxStudents}
                  onChange={(e) => onUpdateConfig({ maxStudents: Number(e.target.value) })}
                  className="w-full accent-indigo-600"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-2">번호 로그인 보안 단계</label>
                <div className="space-y-2">
                  {(
                    [
                      { id: 'pure', title: 'Lv.0 순수 번호 1탭 (권장)', desc: '가장 빠름! 번호 버튼만 누르면 즉시 입장' },
                      {
                        id: 'device_bind',
                        title: 'Lv.1 번호 + 기기 잠금',
                        desc: '첫 접속 태블릿에 번호 고정 (남의 번호 들어가기 차단)',
                      },
                      {
                        id: 'icon_pin',
                        title: 'Lv.2 번호 + 비밀 그림 2개',
                        desc: '학생이 고른 그림 2개로 간단 암호 보호 (가정 연계 시 추천)',
                      },
                    ] as { id: AuthMode; title: string; desc: string }[]
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      onClick={() => onUpdateConfig({ authMode: mode.id })}
                      className={`w-full text-left p-3 rounded-2xl border-2 transition ${
                        state.config.authMode === mode.id
                          ? 'bg-indigo-50 border-indigo-500'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="font-extrabold text-sm text-slate-800">{mode.title}</div>
                      <div className="text-xs text-slate-500">{mode.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <button
                  onClick={() => {
                    if (window.confirm('현재 학급의 모든 학생 진행 데이터를 초기화할까요?')) {
                      onResetAll();
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-extrabold border border-rose-200"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> 학급 학생 데이터 초기화
                </button>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm flex flex-col items-center justify-center text-center space-y-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                <QrCode className="w-4 h-4" /> 칠판 게시용 학생 입장 QR 코드
              </div>
              <img src={qrUrl} alt="학급 접속 QR" className="w-44 h-44 rounded-2xl border-4 border-slate-100 shadow" />
              <div className="text-sm font-extrabold text-slate-800">{shareUrl}</div>
              <p className="text-xs text-slate-500 max-w-xs">
                학생들이 태블릿 카메라로 QR을 찍고 <strong>자기 출석 번호</strong>만 누르면 회원가입 없이 바로 입장합니다!
              </p>
              <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200 text-xs text-sky-900 font-bold flex items-start gap-2 text-left">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {isCloudSyncEnabled()
                    ? `🟢 ${getCloudSyncLabel()}이 활성화되어 교실 30대 기기에서 실시간으로 연동됩니다!`
                    : '🟡 현재 로컬 브라우저 모드입니다. 서버 API 또는 Supabase를 연결하면 교실 30대 기기 간 원격 실시간 동기화로 확장됩니다.'}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
