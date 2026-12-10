import React, { useState } from 'react';
import { ArrowLeft, Printer, Copy, Check, QrCode, ShieldCheck, BookOpen } from 'lucide-react';
import { MISSIONS, TEXTBOOK_SOURCE } from '../data/curriculumData';
import { AppState } from '../types';
import { getClassroomUrl } from '../store/authStore';

interface StudentHandoutViewProps {
  state: AppState;
  onBack: () => void;
}

export const StudentHandoutView: React.FC<StudentHandoutViewProps> = ({ state, onBack }) => {
  const [copiedNotice, setCopiedNotice] = useState(false);
  const { config } = state;
  const classUrl = getClassroomUrl(config.classCode);
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(classUrl)}`;

  const noticeText = `[🏙️ ${TEXTBOOK_SOURCE.fullLabel} 「423 City」 학생 활동 안내]
▶ 우리 반: ${config.className}
▶ 학급 입장 코드: ${config.classCode}
▶ 접속 링크: ${classUrl}

[10초 입장 방법 (개인정보 ZERO)]
1. 위 링크에 들어가거나 칠판 QR코드를 스캔해요.
2. 이름·이메일 없이 '나의 출석 번호(1~${config.maxStudents}번)'만 눌러 입장해요!
3. 나의 멋진 섬 이름과 아바타를 정하고 시작해요.

[우리 반 4단계 활동 순서]
① 미션 보드(M01~M14)에서 교과서 돋보기를 읽고 미션 인증하기
② 받은 건축 코인(🧱)과 에코 리프(🍃)로 3D 내 섬에 시설·25층 아파트 짓기
③ 발전(🏗️)과 생태(🌿)의 조화를 맞춰 검은머리물떼새가 날아오는 생태 도시 만들기
④ 행복시 광장에서 전국 12도시 여행·이웃 응원·전망대 퀴즈·행복시 시장 선거 참여하기!`;

  const handleCopyNotice = () => {
    navigator.clipboard?.writeText(noticeText);
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 2000);
  };

  return (
    <div className="min-h-screen bg-slate-100 p-4 md:p-8 print:bg-white print:p-0">
      {/* 상단 제어 바 (인쇄 시 숨김) */}
      <div className="max-w-4xl mx-auto mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-extrabold shadow-sm"
        >
          <ArrowLeft className="w-4 h-4" /> 돌아가기
        </button>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleCopyNotice}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow"
          >
            {copiedNotice ? (
              <>
                <Check className="w-4 h-4" /> 알림장·클래스팅용 안내문 복사됨!
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" /> 알림장·클래스팅용 텍스트 복사
              </>
            )}
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shadow"
          >
            <Printer className="w-4 h-4" /> A4 안내지 인쇄 / PDF 저장
          </button>
        </div>
      </div>

      {/* A4 인쇄 & 전자칠판 투사용 학생 활동 안내지 본문 */}
      <div className="max-w-4xl mx-auto bg-white rounded-3xl print:rounded-none shadow-xl print:shadow-none border border-slate-200 print:border-0 p-6 md:p-8 space-y-6">
        {/* 헤더 + QR */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pb-5 border-b-2 border-emerald-200">
          <div className="space-y-1.5 text-center sm:text-left">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-black">
              <BookOpen className="w-3.5 h-3.5" /> {TEXTBOOK_SOURCE.fullLabel} · 「{TEXTBOOK_SOURCE.unitTitle}」
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-slate-900">
              🏙️ 423 City 학생 활동 안내지
            </h1>
            <p className="text-sm font-bold text-slate-600">
              우리 반: <span className="text-indigo-700">{config.className}</span> · 학급 코드:{' '}
              <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-black">{config.classCode}</span>
            </p>
            <p className="text-xs text-slate-500 font-mono break-all">{classUrl}</p>
          </div>
          <div className="flex flex-col items-center p-2.5 rounded-2xl bg-slate-50 border-2 border-slate-200 shrink-0">
            <img src={qrUrl} alt="학생 입장 QR" className="w-28 h-28 rounded-lg" />
            <span className="text-[11px] font-black text-slate-700 mt-1 flex items-center gap-1">
              <QrCode className="w-3 h-3 text-indigo-600" /> 태블릿 카메라로 스캔!
            </span>
          </div>
        </div>

        {/* 1. 10초 입장 방법 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200">
            <div className="text-xs font-black text-sky-700">STEP 1 · 접속하기</div>
            <div className="font-extrabold text-sm text-slate-800 mt-1">QR 스캔 또는 링크 입장</div>
            <p className="text-xs text-slate-600 mt-1">
              위 QR을 찍거나 학급 코드 <strong>{config.classCode}</strong>를 입력해 우리 반에 들어와요.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
            <div className="text-xs font-black text-emerald-700">STEP 2 · 번호만 터치!</div>
            <div className="font-extrabold text-sm text-slate-800 mt-1">개인정보 없이 출석 번호 로그인</div>
            <p className="text-xs text-slate-600 mt-1">
              실명·이메일 없이 <strong>내 출석 번호(1~{config.maxStudents}번)</strong>만 눌러 입장해요!
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200">
            <div className="text-xs font-black text-indigo-700">STEP 3 · 섬 이름 정하기</div>
            <div className="font-extrabold text-sm text-slate-800 mt-1">나만의 섬 & 아바타 선택</div>
            <p className="text-xs text-slate-600 mt-1">
              내 실명 대신 멋진 <strong>섬 이름</strong>(예: 초록별섬)과 귀여운 아바타를 골라 시작해요!
            </p>
          </div>
        </div>

        {/* 2. 게임 핵심 규칙 3가지 */}
        <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
          <h2 className="text-sm font-black text-amber-900">⚖️ 내 3D 섬을 살기 좋은 행복시로 키우는 3가지 비밀 규칙</h2>
          <ul className="text-xs text-slate-700 space-y-1.5 font-medium">
            <li>
              <strong>1) 조화 보너스(×1.5):</strong> 발전(🏗️)만 높이면 스모그 경보가 떠요! <strong>발전 지수와 생태 지수(🌿) 차이를 15 이하</strong>로 맞추면 맑은 하늘과 천연기념물 <strong>검은머리물떼새</strong>가 날아와요.
            </li>
            <li>
              <strong>2) 25층 수직 증축 & 편의시설(교과서 p.125):</strong> 연두색 주거 구역 6칸에 1층 집을 모두 채운 뒤 위로 <strong>최대 25층</strong>까지 쌓을 수 있어요. 집이 <strong>10층 늘어날 때마다</strong> 병원·도서관·영화관 등 편의시설 칸이 1개씩 열려요!
            </li>
            <li>
              <strong>3) 나만의 3D 랜드마크(M06 + Tripo 3D):</strong> 친환경 개발 계획서 그림을 그리면 3D 랜드마크로 내 섬에 세울 수 있고, 선생님이 <strong>실시간 이벤트 카드(폭설·폭우·철새·지옥철)</strong>를 뽑을 때 보너스를 받아요!
            </li>
          </ul>
        </div>

        {/* 3. 14개 미션 활동 체크리스트 */}
        <div className="space-y-2.5">
          <h2 className="text-sm font-black text-slate-800">📜 4학년 3단원 14개 미션 활동 체크표 (교과서 p.94~139)</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {MISSIONS.map((m) => (
              <div
                key={m.id}
                className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-start gap-2.5 text-xs"
              >
                <span className="w-5 h-5 rounded border-2 border-slate-400 bg-white shrink-0 mt-0.5" />
                <div>
                  <div className="font-extrabold text-slate-800">
                    <span className="text-sky-700">{m.id}</span> {m.title}{' '}
                    <span className="text-[10px] text-slate-500 font-bold">({m.textbookPages})</span>
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">{m.learningGoal}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 4. 우리 반 메타 공간 약속 */}
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-900">
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <strong>🤝 우리 반 행복시 약속:</strong> ① 반드시 <strong>내 출석 번호</strong>로만 입장해요. ② 다른 친구 섬에 놀러 가면 따뜻한 <strong>응원 스티커</strong>를 남겨요. ③ 선생님이 <strong>‘선생님 보세요!’</strong>를 누르면 화면을 멈추고 앞을 봐요!
          </div>
        </div>
      </div>
    </div>
  );
};
