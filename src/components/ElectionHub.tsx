import React, { useState } from 'react';
import { Vote, Megaphone, Trophy, Sparkles, CheckCircle2, BarChart3 } from 'lucide-react';
import { AppState, ElectionPoster, StudentState } from '../types';

interface ElectionHubProps {
  state: AppState;
  student: StudentState;
  onSavePoster: (poster: Omit<ElectionPoster, 'id' | 'createdAt'>) => void;
  onCastVote: (posterId: string) => void;
}

const POSTER_COLORS = ['#10b981', '#0ea5e9', '#6366f1', '#f59e0b', '#ec4899', '#14b8a6'];

export const ElectionHub: React.FC<ElectionHubProps> = ({ state, student, onSavePoster, onCastVote }) => {
  const myExisting = state.posters.find((p) => p.candidateNumber === student.number);
  const [slogan, setSlogan] = useState(myExisting?.slogan ?? '');
  const [p1, setP1] = useState(myExisting?.pledges[0] ?? '');
  const [p2, setP2] = useState(myExisting?.pledges[1] ?? '');
  const [p3, setP3] = useState(myExisting?.pledges[2] ?? '');
  const [themeColor, setThemeColor] = useState(myExisting?.themeColor ?? POSTER_COLORS[0]);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'gallery' | 'create'>('gallery');

  const myVote = state.votes[student.number];
  const voteCounts: Record<string, number> = {};
  Object.values(state.votes).forEach((pid) => {
    voteCounts[pid] = (voteCounts[pid] || 0) + 1;
  });
  const totalVotes = Object.keys(state.votes).length;

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (slogan.trim().length < 4 || p1.trim().length < 4 || p2.trim().length < 4 || p3.trim().length < 4) {
      setError('구호와 3가지 공약을 모두 4자 이상 정성껏 작성해 주세요!');
      return;
    }
    setError('');
    onSavePoster({
      candidateNumber: student.number,
      memberNumbers: [student.number],
      cityName: student.cityName,
      slogan: slogan.trim(),
      pledges: [p1.trim(), p2.trim(), p3.trim()],
      themeColor,
      avatarEmoji: student.avatarEmoji,
    });
    setActiveTab('gallery');
  };

  return (
    <div className="space-y-4">
      <div className="bg-gradient-to-r from-indigo-600 via-sky-600 to-emerald-500 text-white rounded-3xl p-5 shadow-lg flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-xs font-extrabold">
            교과서 p.138~139 단원 마무리 캡스톤 (M14)
          </span>
          <h2 className="text-xl md:text-2xl font-black mt-1">🏛️ 살기 좋은 행복시 시장 선거 광장</h2>
          <p className="text-xs md:text-sm opacity-95 mt-0.5">
            도시의 좋은 점은 발전시키고 문제점은 해결하는 3가지 공약을 세워 포스터를 전시하고, 우리 반 행복시 시장을 뽑아 보세요!
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setActiveTab('gallery')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition ${
              activeTab === 'gallery' ? 'bg-white text-indigo-700 shadow' : 'bg-white/20 text-white'
            }`}
          >
            🗳️ 포스터 전시·투표 ({state.posters.length})
          </button>
          <button
            onClick={() => setActiveTab('create')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition ${
              activeTab === 'create' ? 'bg-white text-indigo-700 shadow' : 'bg-white/20 text-white'
            }`}
          >
            🎨 {myExisting ? '내 포스터 수정' : '내 선거 포스터 만들기'}
          </button>
        </div>
      </div>

      {activeTab === 'create' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 bg-white rounded-3xl p-5 border border-slate-200 shadow-sm">
          <form onSubmit={handlePublish} className="space-y-3">
            <h3 className="font-extrabold text-base text-slate-800 flex items-center gap-1.5">
              <Megaphone className="w-5 h-5 text-indigo-600" />
              기호 {student.number}번 후보 공약 작성
            </h3>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">📣 대표 구호</label>
              <input
                type="text"
                value={slogan}
                onChange={(e) => setSlogan(e.target.value)}
                placeholder="예: 환경과 교통이 모두 행복한 초록 행복시!"
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-indigo-500 focus:outline-none text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">1️⃣ 공약 1 (도시의 좋은 점 발전)</label>
              <input
                type="text"
                value={p1}
                onChange={(e) => setP1(e.target.value)}
                placeholder="예: 우리 동네마다 어린이 도서관과 작은 병원을 늘릴게요!"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">2️⃣ 공약 2 (교통 혼잡·주차 문제 해결)</label>
              <input
                type="text"
                value={p2}
                onChange={(e) => setP2(e.target.value)}
                placeholder="예: 지옥철 없는 모노레일과 안전한 자전거 도로를 만들게요!"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">3️⃣ 공약 3 (쓰레기·환경 오염 해결)</label>
              <input
                type="text"
                value={p3}
                onChange={(e) => setP3(e.target.value)}
                placeholder="예: 안동시처럼 빗물 정원을 짓고 쓰레기 분리배출을 강화할게요!"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">🎨 포스터 테마 색상</label>
              <div className="flex gap-2">
                {POSTER_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setThemeColor(c)}
                    className={`w-8 h-8 rounded-full border-4 ${themeColor === c ? 'border-slate-900 scale-110' : 'border-white shadow'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            {error && <p className="text-xs font-bold text-rose-600">⚠️ {error}</p>}
            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold shadow-md flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" /> 시청 선거 광장에 포스터 전시하기
            </button>
          </form>

          {/* 실시간 포스터 미리보기 */}
          <div className="flex flex-col items-center justify-center">
            <div
              className="w-full max-w-sm rounded-3xl p-5 text-white shadow-xl border-4 border-white relative overflow-hidden"
              style={{ background: `linear-gradient(150deg, ${themeColor}, #0f172a)` }}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="px-3 py-1 rounded-full bg-white text-slate-900 font-black text-sm shadow">
                  기호 {student.number}번
                </span>
                <span className="text-xs font-bold opacity-85">행복시 시장 후보</span>
              </div>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center text-4xl border-2 border-white/50">
                  {student.avatarEmoji}
                </div>
                <div>
                  <div className="text-xs opacity-85">{student.cityName} 대표</div>
                  <div className="text-lg font-black leading-tight mt-0.5">
                    “{slogan || '여기에 멋진 대표 구호가 들어가요!'}”
                  </div>
                </div>
              </div>
              <div className="space-y-2 bg-white/15 backdrop-blur rounded-2xl p-3.5 text-xs font-bold">
                <div className="text-[11px] uppercase tracking-wider opacity-80">★ 핵심 3대 공약 ★</div>
                <p>1. {p1 || '첫 번째 공약을 입력해 주세요'}</p>
                <p>2. {p2 || '두 번째 공약을 입력해 주세요'}</p>
                <p>3. {p3 || '세 번째 공약을 입력해 주세요'}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'gallery' && (
        <div className="space-y-4">
          {/* 개표 현황 바 */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
              <BarChart3 className="w-5 h-5 text-indigo-600" />
              실시간 투표 참여: <span className="text-indigo-600">{totalVotes}명</span>
              {myVote ? (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-xs">
                  ✅ 나의 소중한 한 표 완료!
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs">
                  👇 아래 후보 중 1명에게 투표해 주세요!
                </span>
              )}
            </div>
            <span className="text-xs font-bold text-slate-500">
              {state.config.electionRevealed ? '🎉 개표 결과 공개됨!' : '🔒 교사 관제실에서 [개표 공개] 전까지 익명 집계'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {state.posters.map((poster) => {
              const count = voteCounts[poster.id] || 0;
              const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
              const isVoted = myVote === poster.id;
              return (
                <div
                  key={poster.id}
                  className={`rounded-3xl p-4 text-white shadow-lg flex flex-col justify-between transition-all ${
                    isVoted ? 'ring-4 ring-amber-400 scale-[1.01]' : ''
                  }`}
                  style={{ background: `linear-gradient(155deg, ${poster.themeColor}, #1e293b)` }}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="px-2.5 py-1 rounded-full bg-white text-slate-900 font-black text-xs">
                        기호 {poster.candidateNumber}번
                      </span>
                      <span className="text-xs font-bold opacity-90">{poster.cityName}</span>
                    </div>
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center text-3xl shrink-0">
                        {poster.avatarEmoji}
                      </div>
                      <h4 className="font-black text-sm leading-snug">“{poster.slogan}”</h4>
                    </div>
                    <div className="space-y-1.5 bg-white/15 rounded-2xl p-3 text-xs font-semibold mb-4">
                      {poster.pledges.map((pl, idx) => (
                        <p key={idx}>
                          {idx + 1}. {pl}
                        </p>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    {state.config.electionRevealed && (
                      <div className="bg-black/25 rounded-xl p-2">
                        <div className="flex justify-between text-xs font-extrabold mb-1">
                          <span className="inline-flex items-center gap-1">
                            <Trophy className="w-3.5 h-3.5 text-amber-300" /> 득표수
                          </span>
                          <span>
                            {count}표 ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-white/20 overflow-hidden">
                          <div className="h-full bg-amber-300 rounded-full transition-all" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    )}
                    <button
                      onClick={() => onCastVote(poster.id)}
                      className={`w-full py-2.5 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1.5 transition ${
                        isVoted
                          ? 'bg-amber-300 text-slate-900'
                          : 'bg-white text-slate-900 hover:bg-amber-100'
                      }`}
                    >
                      {isVoted ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" /> 이 후보에게 투표했어요!
                        </>
                      ) : (
                        <>
                          <Vote className="w-4 h-4" /> 기호 {poster.candidateNumber}번에게 투표하기
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
