import React, { useEffect, useState } from 'react';
import {
  X,
  Upload,
  Sparkles,
  ExternalLink,
  Copy,
  Check,
  Trash2,
  Wand2,
  Image as ImageIcon,
  Box,
  AlertCircle,
} from 'lucide-react';
import {
  TRIPO_SLOT_PRESETS,
  TripoModelMeta,
  deleteTripoModel,
  listTripoModelMetas,
  saveTripoModel,
} from '../store/tripoStore';

interface TripoStudioModalProps {
  initialSlotId?: string;
  initialSketchImage?: string;
  onClose: () => void;
  onApplied: (slotId: string, msg: string) => void;
}

export const TripoStudioModal: React.FC<TripoStudioModalProps> = ({
  initialSlotId = 'custom_eco_landmark',
  initialSketchImage,
  onClose,
  onApplied,
}) => {
  const [tab, setTab] = useState<'upload' | 'api'>(initialSketchImage ? 'api' : 'upload');
  const [selectedSlot, setSelectedSlot] = useState(initialSlotId);
  const [metas, setMetas] = useState<Record<string, TripoModelMeta>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // API 상태
  const [apiConfigured, setApiConfigured] = useState<boolean | null>(null);
  const [promptInput, setPromptInput] = useState(
    TRIPO_SLOT_PRESETS.find((p) => p.slotId === initialSlotId)?.recommendedPrompt ||
      TRIPO_SLOT_PRESETS[0].recommendedPrompt,
  );
  const [sketchImage, setSketchImage] = useState<string | undefined>(initialSketchImage);
  const [genMode, setGenMode] = useState<'text' | 'image'>(initialSketchImage ? 'image' : 'text');
  const [progress, setProgress] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  const refreshMetas = async () => {
    setMetas(await listTripoModelMetas());
  };

  useEffect(() => {
    refreshMetas();
    fetch(`${import.meta.env.BASE_URL}api/tripo?action=status`)
      .then((r) => (r.ok ? r.json() : { configured: false }))
      .then((d: { configured?: boolean }) => setApiConfigured(Boolean(d.configured)))
      .catch(() => setApiConfigured(false));
  }, []);

  const currentPreset = TRIPO_SLOT_PRESETS.find((p) => p.slotId === selectedSlot) ?? TRIPO_SLOT_PRESETS[0];

  const handleSelectSlot = (slotId: string) => {
    setSelectedSlot(slotId);
    const p = TRIPO_SLOT_PRESETS.find((x) => x.slotId === slotId);
    if (p) setPromptInput(p.recommendedPrompt);
  };

  const handleUploadGlb = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.glb') && !file.name.toLowerCase().endsWith('.gltf')) {
      setStatusMsg('⚠️ Tripo에서 내보낸 .glb 또는 .gltf 파일만 업로드할 수 있어요!');
      return;
    }
    await saveTripoModel({
      slotId: selectedSlot,
      name: file.name,
      source: 'upload',
      updatedAt: new Date().toISOString(),
      blob: file,
    });
    await refreshMetas();
    onApplied(selectedSlot, `🧊 '${currentPreset.label}'에 Tripo 3D 모델(${file.name})을 적용했어요!`);
  };

  const handleDeleteSlot = async (slotId: string) => {
    await deleteTripoModel(slotId);
    await refreshMetas();
    onApplied(slotId, '기본 3D 모델로 되돌렸어요.');
  };

  const handleCopyPrompt = (slotId: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(slotId);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleSketchFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setSketchImage(String(reader.result));
    reader.readAsDataURL(file);
  };

  // Vercel /api/tripo 호출 -> 폴링 -> GLB 프록시 다운로드 -> IndexedDB 저장
  const handleGenerateTripoAPI = async () => {
    setIsGenerating(true);
    setProgress(5);
    setStatusMsg('🚀 Tripo3D AI 서버에 3D 생성 요청 중...');

    try {
      const payload =
        genMode === 'image'
          ? { action: 'image_to_model', imageBase64: sketchImage }
          : { action: 'text_to_model', prompt: promptInput };

      if (genMode === 'image' && !sketchImage) {
        setStatusMsg('⚠️ 먼저 M06 친환경 스케치 그림이나 사진을 선택해 주세요!');
        setIsGenerating(false);
        return;
      }

      const startResp = await fetch(`${import.meta.env.BASE_URL}api/tripo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const startData = (await startResp.json()) as { taskId?: string; error?: string; message?: string };

      if (!startResp.ok || !startData.taskId) {
        throw new Error(startData.message || startData.error || 'Tripo API 요청 실패');
      }

      setStatusMsg('🧊 Tripo3D AI가 3D 모델을 조각하고 있어요... (약 20~60초)');
      const taskId = startData.taskId;

      for (let attempt = 0; attempt < 45; attempt++) {
        await new Promise((r) => setTimeout(r, 2500));
        const pollResp = await fetch(`${import.meta.env.BASE_URL}api/tripo?action=poll&taskId=${encodeURIComponent(taskId)}`);
        const pollData = (await pollResp.json()) as {
          status?: string;
          progress?: number;
          proxyModelUrl?: string;
          error?: string;
        };

        if (!pollResp.ok) throw new Error(pollData.error || '상태 확인 실패');
        setProgress(Math.max(10, Math.min(95, pollData.progress ?? 15 + attempt * 2)));

        if (pollData.status === 'success' && pollData.proxyModelUrl) {
          setStatusMsg('📥 완성된 Tripo .glb 모델을 내 도시에 불러오는 중...');
          const glbResp = await fetch(pollData.proxyModelUrl);
          if (!glbResp.ok) throw new Error('GLB 다운로드 실패');
          const blob = await glbResp.blob();

          await saveTripoModel({
            slotId: selectedSlot,
            name: `tripo_${selectedSlot}.glb`,
            source: 'tripo_api',
            prompt: genMode === 'text' ? promptInput : 'M06 스케치 Image-to-3D',
            updatedAt: new Date().toISOString(),
            blob,
          });
          setProgress(100);
          await refreshMetas();
          setIsGenerating(false);
          onApplied(selectedSlot, `🎉 Tripo AI가 만든 3D 모델이 '${currentPreset.label}'에 적용되었어요!`);
          return;
        }
        if (pollData.status === 'failed' || pollData.status === 'cancelled') {
          throw new Error(`Tripo 생성이 중단되었습니다 (${pollData.status}).`);
        }
      }
      throw new Error('생성 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.');
    } catch (err) {
      setStatusMsg(`⚠️ ${err instanceof Error ? err.message : String(err)}`);
      setIsGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6">
      <div className="w-full max-w-3xl max-h-[93dvh] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* 헤더 */}
        <div className="px-5 py-4 bg-gradient-to-r from-indigo-600 via-purple-600 to-sky-600 text-white flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold opacity-90">
              <Box className="w-4 h-4" /> Tripo3D Studio & OpenAPI v2 연동
            </div>
            <h2 className="text-lg md:text-xl font-black mt-0.5">🧊 Tripo 3D 모델 스튜디오</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl bg-white/20 hover:bg-white/30">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 탭 */}
        <div className="px-5 pt-3 bg-slate-50 border-b border-slate-200 flex gap-2">
          <button
            onClick={() => setTab('upload')}
            className={`px-4 py-2.5 rounded-t-2xl text-xs md:text-sm font-extrabold border-b-2 transition ${
              tab === 'upload'
                ? 'bg-white border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            📥 Tripo .glb 파일 바로 적용 (무료·즉시)
          </button>
          <button
            onClick={() => setTab('api')}
            className={`px-4 py-2.5 rounded-t-2xl text-xs md:text-sm font-extrabold border-b-2 transition ${
              tab === 'api'
                ? 'bg-white border-purple-600 text-purple-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            ✨ Tripo AI 실시간 생성 (텍스트 / M06 그림→3D)
          </button>
        </div>

        <div className="p-5 overflow-y-auto custom-scrollbar space-y-5 flex-1">
          {/* 공통: 적용할 3D 슬롯 선택 */}
          <div>
            <label className="block text-xs font-extrabold text-slate-600 mb-2">
              1️⃣ Tripo 3D 모델을 적용할 건물·아바타·랜드마크 선택
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {TRIPO_SLOT_PRESETS.map((preset) => {
                const hasCustom = Boolean(metas[preset.slotId]);
                const active = selectedSlot === preset.slotId;
                return (
                  <button
                    key={preset.slotId}
                    onClick={() => handleSelectSlot(preset.slotId)}
                    className={`relative text-left p-2.5 rounded-2xl border-2 transition ${
                      active
                        ? 'bg-indigo-50 border-indigo-500 shadow-sm'
                        : 'bg-slate-50 border-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    {hasCustom && (
                      <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-emerald-500 text-white text-[9px] font-black">
                        3D 적용됨
                      </span>
                    )}
                    <div className="text-xl">{preset.emoji}</div>
                    <div className="text-xs font-extrabold text-slate-800 mt-1 leading-tight">{preset.label}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 탭 1: .glb 직접 업로드 & Tripo Studio 원클릭 프롬프트 */}
          {tab === 'upload' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-indigo-900">
                    💡 Tripo3D에서 ‘{currentPreset.label}’ 3D 모델 만들기 추천 프롬프트
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => handleCopyPrompt(currentPreset.slotId, currentPreset.recommendedPrompt)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-indigo-300 text-[11px] font-extrabold text-indigo-700"
                    >
                      {copiedId === currentPreset.slotId ? (
                        <>
                          <Check className="w-3 h-3" /> 복사됨!
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" /> 프롬프트 복사
                        </>
                      )}
                    </button>
                    <a
                      href="https://studio.tripo3d.ai"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-extrabold"
                    >
                      Tripo3D 열기 <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
                <p className="text-xs font-mono bg-white p-2.5 rounded-xl border border-indigo-100 text-slate-700">
                  {currentPreset.recommendedPrompt}
                </p>
              </div>

              {/* .glb 업로드 영역 */}
              <label className="block p-6 rounded-3xl border-2 border-dashed border-indigo-300 bg-slate-50 hover:bg-indigo-50/50 text-center cursor-pointer transition">
                <Upload className="w-9 h-9 text-indigo-500 mx-auto mb-2" />
                <div className="text-sm font-extrabold text-slate-800">
                  Tripo에서 다운받은 <span className="text-indigo-600">.glb</span> 파일을 선택하거나 여기에 놓으세요!
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  선택한 슬롯 <strong>[{currentPreset.emoji} {currentPreset.label}]</strong>에 즉시 적용되며 브라우저(IndexedDB)에 영구 저장됩니다.
                </p>
                <input
                  type="file"
                  accept=".glb,.gltf"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadGlb(f);
                  }}
                  className="hidden"
                />
              </label>

              {/* 현재 적용된 커스텀 모델 정보 */}
              {metas[selectedSlot] && (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <strong className="text-emerald-900">✅ 현재 적용된 Tripo 모델:</strong> {metas[selectedSlot].name}{' '}
                    ({Math.round(metas[selectedSlot].sizeBytes / 1024)} KB)
                  </div>
                  <button
                    onClick={() => handleDeleteSlot(selectedSlot)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-600 font-extrabold"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> 기본 3D로 복구
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 탭 2: Tripo OpenAPI 실시간 생성 (텍스트 / M06 그림→3D) */}
          {tab === 'api' && (
            <div className="space-y-4">
              {apiConfigured === false && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-900 space-y-1">
                  <div className="font-extrabold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-amber-600" />
                    Vercel 환경 변수 <code>TRIPO_API_KEY</code> 설정 안내
                  </div>
                  <p>
                    실시간 AI 생성을 쓰려면 Vercel 프로젝트 <strong>Settings → Environment Variables</strong>에{' '}
                    <code>TRIPO_API_KEY</code>를 추가하고 재배포해 주세요. 키가 없어도 왼쪽 <strong>[.glb 파일 바로 적용]</strong> 탭은 무료로 즉시 사용할 수 있어요!
                  </p>
                </div>
              )}

              <div className="flex gap-2">
                <button
                  onClick={() => setGenMode('text')}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-extrabold border-2 flex items-center justify-center gap-1.5 ${
                    genMode === 'text' ? 'bg-purple-50 border-purple-500 text-purple-800' : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  <Wand2 className="w-4 h-4" /> 텍스트 프롬프트 → 3D
                </button>
                <button
                  onClick={() => setGenMode('image')}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-extrabold border-2 flex items-center justify-center gap-1.5 ${
                    genMode === 'image' ? 'bg-emerald-50 border-emerald-500 text-emerald-800' : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  <ImageIcon className="w-4 h-4" /> M06 스케치·사진 → 3D
                </button>
              </div>

              {genMode === 'text' ? (
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    2️⃣ 만들고 싶은 3D 모델 설명 (영문 프롬프트 권장)
                  </label>
                  <textarea
                    rows={3}
                    value={promptInput}
                    onChange={(e) => setPromptInput(e.target.value)}
                    className="w-full p-3 rounded-2xl border-2 border-slate-200 focus:border-purple-500 focus:outline-none text-xs font-semibold"
                  />
                </div>
              ) : (
                <div className="space-y-2.5">
                  <label className="block text-xs font-bold text-slate-600">
                    2️⃣ 3D로 바꿀 친환경 개발 계획서 그림/사진
                  </label>
                  {sketchImage ? (
                    <div className="relative rounded-2xl border-2 border-emerald-200 bg-slate-50 p-2 text-center">
                      <img src={sketchImage} alt="스케치" className="max-h-44 mx-auto rounded-xl object-contain" />
                    </div>
                  ) : (
                    <div className="p-5 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center text-xs text-slate-500">
                      M06 미션에서 그린 그림을 불러오거나 아래에서 그림 파일을 올려 주세요.
                    </div>
                  )}
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" /> 다른 그림/사진 선택
                    <input type="file" accept="image/*" onChange={handleSketchFile} className="hidden" />
                  </label>
                </div>
              )}

              {isGenerating && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-extrabold text-purple-700">
                    <span>{statusMsg}</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-purple-100 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-indigo-500 to-purple-600 transition-all duration-500"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}

              {!isGenerating && statusMsg && (
                <div className="p-3 rounded-xl bg-slate-100 text-xs font-bold text-slate-700">{statusMsg}</div>
              )}

              <button
                onClick={handleGenerateTripoAPI}
                disabled={isGenerating}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 disabled:opacity-50 text-white font-extrabold text-sm shadow-lg flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                {isGenerating ? 'Tripo3D AI가 생성 중이에요...' : `Tripo AI로 [${currentPreset.label}] 3D 생성하기`}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
