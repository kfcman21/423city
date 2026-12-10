import React, { useState } from 'react';
import {
  Compass,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  HelpCircle,
  X,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { MissionDef } from '../types';
import { TEXTBOOK_SOURCE } from '../data/curriculumData';

interface ActivityGuideBarProps {
  currentTab: 'island' | 'plaza' | 'missions' | 'election' | 'profile';
  nextMission: MissionDef | null;
  completedCount: number;
  totalCount: number;
  onStartNextMission: (m: MissionDef) => void;
  onOpenOnboarding: () => void;
}

const TAB_GUIDES: Record<
  ActivityGuideBarProps['currentTab'],
  { title: string; steps: string[] }
> = {
  island: {
    title: '🏝️ [나의 섬·도시] 구체적 활동 안내',
    steps: [
      '① 아래 팔레트에서 지을 시설을 고른 뒤, 3D 섬의 알맞은 땅(해변·평야·산·주거·편의)을 클릭해 건설하세요. (드래그=회전, 휠=확대)',
      '② 25층 아파트 규칙(p.125): 연두색 [🏠주거] 6칸에 모두 1층 집을 지은 뒤 같은 칸을 또 클릭하면 2층~25층까지 높이 쌓여요! (누적 10층마다 편의시설 +1칸 해금)',
      '③ 조화 보너스(×1.5): 발전(🏗️)과 생태(🌿) 지수 차이를 15 이하로 맞추면 맑은 하늘과 검은머리물떼새가 날아와요! [🧊 Tripo 3D 모델 관리]로 나만의 3D 모델도 올릴 수 있어요.',
    ],
  },
  plaza: {
    title: '🏙️ [우리 반 행복시 광장] 구체적 활동 안내',
    steps: [
      '① 광장 바닥을 클릭하거나 방향키(WASD)로 내 아바타를 움직이고, 상단 안전 스탬프 버튼으로 친구들에게 인사해 보세요.',
      '② [🚉 전국 KTX 기차역]에서 교과서 12개 도시를 방문하면 도시마다 보너스 코인(+20🧱)과 여권 스탬프를 받아요.',
      '③ [🏘️ 이웃 마을 거리]에서 친구 섬을 구경하고 응원을 보내면 에코 리프(+10🍃), [🗼 행복시 전망대] 3층 퀴즈를 통과하면 +120🧱을 받아요!',
    ],
  },
  missions: {
    title: '📜 [3단원 미션 인증 보드] 구체적 활동 안내',
    steps: [
      '① Ch.1(환경 탐정) → Ch.2(조화 개발) → Ch.3(수직 시티) → Ch.4(전망대·선거) 순서대로 미션 카드를 눌러 시작하세요.',
      '② 각 미션 안의 [📖 교과서 핵심 돋보기]와 [🪜 1·2·3단계 활동 순서]를 읽고 퀴즈·분류·카드·그림을 제출하세요.',
      '③ 틀려도 감점은 없어요! 인공지능 우리봇이 알려 주는 교과서 쪽수를 보고 무제한 다시 도전할 수 있어요.',
    ],
  },
  election: {
    title: '🗳️ [행복시 시장 선거 광장] 구체적 활동 안내',
    steps: [
      '① 먼저 [🎨 내 선거 포스터 만들기]를 눌러 대표 구호와 3가지 공약(도시 장점 발전 + 교통/쓰레기 문제 해결)을 작성해 전시하세요.',
      '② [🗳️ 포스터 전시·투표]에서 친구들의 포스터와 공약을 꼼꼼히 읽어 보세요.',
      '③ 가장 살기 좋은 행복시를 만들 후보 1명에게 [투표하기]를 누르면 M14 최종 캡스톤 인증이 완료됩니다!',
    ],
  },
  profile: {
    title: '🪪 [배지 · 직업 명함 · 응원함] 안내',
    steps: [
      '① 단원 미션을 인증할 때마다 총 13종의 4학년 3단원 교과 배지가 컬러로 채워집니다.',
      '② M11 미션을 완료하면 내가 직접 디자인한 [423 CITY 공식 직업 명함]이 여기에 전시돼요.',
      '③ 광장에서 이웃 친구들이 보내 준 응원 스티커와 메시지도 여기서 확인할 수 있어요!',
    ],
  },
};

export const ActivityGuideBar: React.FC<ActivityGuideBarProps> = ({
  currentTab,
  nextMission,
  completedCount,
  totalCount,
  onStartNextMission,
  onOpenOnboarding,
}) => {
  // 모바일에서는 3D 섬·광장이 첫 화면에 바로 보이도록 기본 접힘, 태블릿/PC에서는 기본 펼침
  const [expanded, setExpanded] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  );
  const guide = TAB_GUIDES[currentTab];

  return (
    <div className="bg-white/95 rounded-2xl border-2 border-sky-200 shadow-sm overflow-hidden">
      {/* 상단: 지금 할 다음 미션 추천 바 */}
      <div className="px-4 py-2.5 bg-gradient-to-r from-sky-50 via-emerald-50 to-indigo-50 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs md:text-sm">
          <span className="px-2 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-black shrink-0">
            진도 {completedCount}/{totalCount}
          </span>
          {nextMission ? (
            <div className="font-extrabold text-slate-800">
              🎯 다음 추천 미션:{' '}
              <span className="text-sky-700">
                [{nextMission.id}] {nextMission.title}
              </span>{' '}
              <span className="text-xs font-bold text-slate-500 hidden sm:inline">
                ({nextMission.textbookPages})
              </span>
            </div>
          ) : (
            <div className="font-extrabold text-emerald-700">
              🏆 대단해요! 4학년 3단원 모든 미션({totalCount}/{totalCount})을 완주했어요!
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {nextMission && (
            <button
              onClick={() => onStartNextMission(nextMission)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold shadow-sm transition"
            >
              바로 도전하기 <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={onOpenOnboarding}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-extrabold"
          >
            <HelpCircle className="w-3.5 h-3.5 text-indigo-600" /> 전체 이용법
          </button>
          <button
            onClick={() => setExpanded((v) => !v)}
            className="p-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-600"
            title={expanded ? '안내 접기' : '안내 펼치기'}
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* 하단: 현재 공간 구체적 활동 3단계 */}
      {expanded && (
        <div className="px-4 py-3 bg-white border-t border-sky-100 space-y-1.5">
          <div className="text-xs font-black text-indigo-800 flex items-center gap-1.5">
            <Compass className="w-4 h-4 text-indigo-500" />
            {guide.title}
          </div>
          <ul className="space-y-1 text-xs text-slate-600 leading-relaxed">
            {guide.steps.map((line, i) => (
              <li key={i} className="font-medium">
                {line}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

interface OnboardingModalProps {
  studentNumber: number;
  cityName: string;
  onClose: () => void;
  onStartFirstMission: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  studentNumber,
  cityName,
  onClose,
  onStartFirstMission,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-white rounded-3xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-emerald-500 via-sky-500 to-indigo-500 text-white flex items-center justify-between">
          <div>
            <span className="text-xs font-bold opacity-90">{TEXTBOOK_SOURCE.fullLabel}</span>
            <h2 className="text-xl font-black mt-0.5">🤖 {studentNumber}번 시민, 423 City 활동 안내!</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl bg-white/20 hover:bg-white/30">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-slate-600 leading-relaxed">
            안녕! 나는 인공지능 <strong>우리봇</strong>이야. <strong>‘{cityName}’</strong>을 자연과 사람이 함께 웃는
            멋진 행복시로 키우는 <strong>3가지 활동 순서</strong>를 알려 줄게!
          </p>

          <div className="space-y-2.5">
            <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 flex items-start gap-3">
              <span className="w-8 h-8 rounded-xl bg-sky-600 text-white font-black flex items-center justify-center shrink-0">
                1
              </span>
              <div>
                <div className="font-extrabold text-sm text-slate-800">📜 미션 보드에서 교과서 탐구 & 인증하기</div>
                <p className="text-xs text-slate-600 mt-0.5">
                  M01부터 M14까지 미션을 열면 <strong>[📖 교과서 핵심 돋보기]</strong>와{' '}
                  <strong>[🪜 1·2·3단계 순서]</strong>가 나와요. 미션을 인증하면{' '}
                  <strong>건축 코인(🧱)</strong>과 <strong>에코 리프(🍃)</strong>를 받아요!
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
              <span className="w-8 h-8 rounded-xl bg-emerald-600 text-white font-black flex items-center justify-center shrink-0">
                2
              </span>
              <div>
                <div className="font-extrabold text-sm text-slate-800">🏝️ 3D 나의 섬을 25층 생태 도시로 키우기</div>
                <p className="text-xs text-slate-600 mt-0.5">
                  받은 보상으로 주거 구역에 아파트를 최대 <strong>25층</strong>까지 쌓고, 풍력 발전기·빗물 정원·생태 통로를
                  함께 지어 <strong>발전(🏗️)과 생태(🌿)의 조화 보너스(×1.5)</strong>를 받으세요! (Tripo 3D 모델도 적용 가능)
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-start gap-3">
              <span className="w-8 h-8 rounded-xl bg-indigo-600 text-white font-black flex items-center justify-center shrink-0">
                3
              </span>
              <div>
                <div className="font-extrabold text-sm text-slate-800">🏙️ 행복시 광장 탐험 & 시장 선거 참여하기</div>
                <p className="text-xs text-slate-600 mt-0.5">
                  전국 12개 도시 기차 여행, 이웃 도시 방문·응원, 전망대 3층 퀴즈에 도전하고 마지막엔{' '}
                  <strong>행복시 시장 선거 포스터 제작 & 투표</strong>로 단원을 마무리해요!
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold"
            >
              먼저 3D 섬 둘러보기
            </button>
            <button
              onClick={onStartFirstMission}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 hover:from-emerald-600 hover:to-sky-600 text-white text-xs font-extrabold shadow-md flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" /> 지금 바로 첫 미션 시작하기
              <CheckCircle2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
