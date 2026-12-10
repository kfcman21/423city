import React, { useState } from 'react';
import { Hammer, Trash2, Sparkles, AlertTriangle, Info, Building2, Box, Grid } from 'lucide-react';
import { ISLAND_GRID, TERRAIN_LABELS, TILE_CATALOG } from '../data/curriculumData';
import { CityMetrics, StudentState, TileCategory, TileDef } from '../types';
import { canBuildHousingAt } from '../store/gameStore';
import { Island3DCanvas } from './Island3DCanvas';

interface IslandCanvasProps {
  student: StudentState;
  metrics: CityMetrics;
  readOnly?: boolean;
  onPlaceOrUpgrade: (x: number, y: number, tileDef: TileDef) => void;
  onRemoveTile: (x: number, y: number) => void;
  onNotify: (msg: string) => void;
  onOpenTripoStudio?: (slotId?: string) => void;
}

const CATEGORY_TABS: { id: 'all' | TileCategory; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: 'housing', label: '🏢 25층 주거' },
  { id: 'eco', label: '🌿 친환경' },
  { id: 'facility', label: '🏥 편의시설' },
  { id: 'transport', label: '🚝 교통' },
  { id: 'human', label: '🏝️ 섬 시설' },
];

export const IslandCanvas: React.FC<IslandCanvasProps> = ({
  student,
  metrics,
  readOnly = false,
  onPlaceOrUpgrade,
  onRemoveTile,
  onNotify,
  onOpenTripoStudio,
}) => {
  const [viewKind, setViewKind] = useState<'3d' | '2d'>('3d');
  const [selectedTileId, setSelectedTileId] = useState<string | null>('apartment');
  const [demolishMode, setDemolishMode] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<'all' | TileCategory>('all');

  const selectedDef = TILE_CATALOG.find((t) => t.id === selectedTileId) ?? null;

  const filteredCatalog =
    categoryFilter === 'all' ? TILE_CATALOG : TILE_CATALOG.filter((t) => t.category === categoryFilter);

  const handleCellClick = (x: number, y: number) => {
    if (readOnly) return;
    const terrain = ISLAND_GRID[y][x];
    const existing = student.tiles.find((t) => t.x === x && t.y === y);

    if (demolishMode) {
      if (!existing) {
        onNotify('철거할 시설이 없는 땅이에요.');
        return;
      }
      onRemoveTile(x, y);
      return;
    }

    if (!selectedDef) {
      onNotify('먼저 아래 건설 팔레트에서 지을 시설을 골라 주세요!');
      return;
    }

    if (!selectedDef.allowedTerrains.includes(terrain)) {
      const allowedNames = selectedDef.allowedTerrains.map((tr) => TERRAIN_LABELS[tr].name).join(', ');
      onNotify(`'${selectedDef.name}'은(는) [${allowedNames}] 지형에만 지을 수 있어요!`);
      return;
    }

    // 주거 구역 25층 수직 증축 규칙 (교과서 p.125)
    if (selectedDef.category === 'housing') {
      const check = canBuildHousingAt(student.tiles, x, y);
      if (!check.ok) {
        onNotify(check.reason || '여기에 지을 수 없어요.');
        return;
      }
    } else if (existing) {
      onNotify('이미 시설이 지어져 있어요! 바꾸려면 철거 모드(🗑️)로 먼저 정리해 주세요.');
      return;
    }

    // 편의시설 슬롯 체크 (집 10채당 1슬롯 보너스 안내 — 기본 1개 + 10층당 1개)
    if (selectedDef.category === 'facility' && metrics.facilityCount >= metrics.facilitySlotsUnlocked) {
      onNotify(
        `교과서 p.125 규칙! 편의시설은 현재 최대 ${metrics.facilitySlotsUnlocked}개까지 지을 수 있어요. 아파트를 누적 ${(metrics.facilitySlotsUnlocked) * 10}층까지 더 쌓아 편의시설 슬롯을 해금해 보세요!`,
      );
      return;
    }

    if (student.coins < selectedDef.coinCost) {
      onNotify(`건축 코인이 부족해요! (필요: 🧱${selectedDef.coinCost}, 보유: 🧱${student.coins}) 미션을 인증해 코인을 모아 보세요!`);
      return;
    }
    if (student.ecoLeaves < selectedDef.ecoCost) {
      onNotify(`에코 리프가 부족해요! (필요: 🍃${selectedDef.ecoCost}, 보유: 🍃${student.ecoLeaves}) 환경 미션이나 이웃 응원으로 모아 보세요!`);
      return;
    }

    onPlaceOrUpgrade(x, y, selectedDef);
  };

  return (
    <div className="space-y-4">
      {/* 상단 상태 배너: 환경 조화 & 25층 규칙 현황 */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-white/90 border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2 text-xs md:text-sm font-extrabold">
          {metrics.harmonyStatus === 'harmony' ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              {metrics.harmonyLabel} — 맑은 하늘 & 검은머리물떼새 도래!
            </span>
          ) : metrics.harmonyStatus === 'warning' ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-100 text-rose-800 border border-rose-300 animate-pulse">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              {metrics.harmonyLabel} — 친환경 시설로 환경을 회복해 주세요!
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-100 text-sky-800 border border-sky-200">
              🏝️ {student.cityName} · 발전({metrics.devScore})과 생태({metrics.ecoScore}) 차이를 15 이하로 맞추면 조화 보너스!
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600">
          <div className="inline-flex rounded-xl bg-slate-100 p-0.5 border border-slate-200">
            <button
              onClick={() => setViewKind('3d')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
                viewKind === '3d' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              <Box className="w-3.5 h-3.5" /> 3D 메타 뷰
            </button>
            <button
              onClick={() => setViewKind('2d')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
                viewKind === '2d' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              <Grid className="w-3.5 h-3.5" /> 2.5D 타일 뷰
            </button>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800">
            <Building2 className="w-3.5 h-3.5" />
            아파트 누적 {metrics.totalHousingFloors}층 (최고 {metrics.maxTowerHeight}/25층)
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800">
            🏥 편의시설 {metrics.facilityCount}/{metrics.facilitySlotsUnlocked}칸
          </span>
        </div>
      </div>

      {viewKind === '3d' ? (
        <Island3DCanvas
          student={student}
          metrics={metrics}
          readOnly={readOnly}
          onCellClick={handleCellClick}
          onOpenTripoStudio={() => onOpenTripoStudio?.(selectedTileId ?? 'custom_eco_landmark')}
          onWebGLFallback={() => {
            setViewKind('2d');
            onNotify('이 기기에서는 2.5D 타일 뷰로 안정적으로 실행돼요!');
          }}
        />
      ) : (
      /* 메타 공간 2.5D 아이소메트릭 섬 캔버스 */
      <div
        className={`relative rounded-3xl p-3 md:p-5 border-4 overflow-hidden shadow-xl transition-all duration-700 ${
          metrics.harmonyStatus === 'warning'
            ? 'bg-gradient-to-b from-slate-400 via-slate-300 to-cyan-700/70 border-rose-300'
            : metrics.harmonyStatus === 'harmony'
              ? 'bg-gradient-to-b from-sky-300 via-cyan-200 to-sky-400 border-emerald-300'
              : 'bg-gradient-to-b from-sky-200 via-cyan-100 to-sky-300 border-white'
        }`}
      >
        {/* 배경 장식: 태양 / 스모그 / 검은머리물떼새 */}
        <div className="flex items-center justify-between text-xs font-bold mb-2 relative z-10">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full bg-white/85 backdrop-blur text-slate-700 shadow-sm">
              📍 {student.cityName} ({student.number}번 시민)
            </span>
            {metrics.harmonyStatus === 'harmony' && (
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/90 text-white shadow-sm animate-bird inline-flex items-center gap-1">
                🐦 검은머리물떼새 비행 중!
              </span>
            )}
          </div>
          <span className="px-2.5 py-1 rounded-full bg-white/80 text-slate-600 hidden sm:inline">
            {readOnly ? '👀 이웃 섬 구경 모드' : '👆 땅을 클릭해 시설을 짓거나 아파트를 위로 쌓으세요!'}
          </span>
        </div>

        {/* 스모그 오버레이 */}
        {metrics.harmonyStatus === 'warning' && (
          <div className="pointer-events-none absolute inset-0 bg-slate-700/25 backdrop-blur-[1px] z-20 flex items-start justify-end p-4">
            <div className="px-3 py-1.5 rounded-xl bg-rose-600/90 text-white text-xs font-extrabold shadow-lg">
              🌫️ 생태 지수 30 미만! 빗물 정원·생태 통로·하천 복원을 지어 공기를 맑게 해요!
            </div>
          </div>
        )}

        {/* 10x8 아이소메트릭 스타일 2.5D 타일맵 */}
        <div className="overflow-x-auto pb-2 relative z-10">
          <div className="min-w-[640px] grid grid-cols-10 gap-1 md:gap-1.5 p-2 rounded-2xl bg-sky-500/20 backdrop-blur-[2px]">
            {ISLAND_GRID.map((row, y) =>
              row.map((terrain, x) => {
                const placed = student.tiles.find((t) => t.x === x && t.y === y);
                const def = placed ? TILE_CATALOG.find((c) => c.id === placed.tileId) : null;
                const tInfo = TERRAIN_LABELS[terrain];
                const isAllowed =
                  !readOnly && !demolishMode && selectedDef && selectedDef.allowedTerrains.includes(terrain);

                // 2.5D 수직 아파트 높이 연출
                const towerHeightPx = placed && def?.category === 'housing' ? Math.min(64, 10 + placed.floors * 2.2) : 0;

                return (
                  <button
                    key={`${x}-${y}`}
                    type="button"
                    onClick={() => handleCellClick(x, y)}
                    title={`${tInfo.name}${def ? ` — ${def.name}${placed && placed.floors > 1 ? ` (${placed.floors}층)` : ''}` : ''}`}
                    className={`relative h-14 md:h-16 rounded-xl bg-gradient-to-br ${tInfo.bg} border ${tInfo.border} flex flex-col items-center justify-center transition-all select-none ${
                      readOnly
                        ? 'cursor-default'
                        : demolishMode && placed
                          ? 'ring-2 ring-rose-500 hover:scale-105 cursor-pointer'
                          : isAllowed
                            ? 'hover:scale-105 hover:ring-2 hover:ring-amber-400 hover:z-20 cursor-pointer shadow-sm'
                            : 'opacity-95 cursor-pointer'
                    }`}
                  >
                    {/* 바다/하천 물결 */}
                    {(terrain === 'sea' || terrain === 'river') && !placed && (
                      <span className="text-[10px] text-white/70 animate-wave">〰️</span>
                    )}
                    {/* 산지 기본 아이콘 */}
                    {terrain === 'mountain' && !placed && <span className="text-lg opacity-80">⛰️</span>}
                    {/* 본토 라벨 */}
                    {terrain === 'mainland' && y === 3 && (
                      <span className="text-[10px] font-black text-teal-900 bg-white/60 px-1 rounded">행복시</span>
                    )}
                    {/* 주거/편의 구역 힌트 */}
                    {terrain === 'housing_lot' && !placed && (
                      <span className="text-[9px] font-extrabold text-amber-900/70">🏠주거</span>
                    )}
                    {terrain === 'facility_lot' && !placed && (
                      <span className="text-[9px] font-extrabold text-indigo-900/70">🏥편의</span>
                    )}

                    {/* 배치된 건물/시설 (2.5D 수직 스택 연출) */}
                    {placed && def && (
                      <div className="relative flex flex-col items-center justify-end w-full h-full pb-1">
                        {def.category === 'housing' ? (
                          <div className="flex flex-col items-center">
                            <div
                              className="w-9 md:w-10 rounded-t-lg bg-gradient-to-t from-amber-500 via-amber-400 to-yellow-200 border-2 border-amber-700/70 shadow-md flex flex-col items-center justify-between py-0.5 transition-all"
                              style={{ height: `${towerHeightPx}px`, marginTop: `${-Math.max(0, towerHeightPx - 36)}px` }}
                            >
                              <span className="text-xs leading-none">🏢</span>
                              <span className="text-[10px] font-black text-amber-950 bg-white/80 px-1 rounded leading-tight">
                                {placed.floors}F
                              </span>
                            </div>
                          </div>
                        ) : (
                          <>
                            <span
                              className={`text-2xl md:text-3xl drop-shadow-sm ${
                                def.id === 'wind_turbine' ? 'animate-spin-slow' : def.id === 'mudflat_sanctuary' ? 'animate-bounce-soft' : ''
                              }`}
                            >
                              {def.emoji}
                            </span>
                            <span className="text-[9px] font-extrabold bg-white/85 text-slate-800 px-1 rounded max-w-[92%] truncate shadow-sm">
                              {def.name.split(' ')[0]}
                            </span>
                          </>
                        )}
                      </div>
                    )}
                  </button>
                );
              }),
            )}
          </div>
        </div>

        {/* 범례 */}
        <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-bold text-slate-700 relative z-10">
          <span className="px-2 py-0.5 rounded bg-white/75">🏖️ 서쪽 해변</span>
          <span className="px-2 py-0.5 rounded bg-white/75">⛰️ 중앙 산지</span>
          <span className="px-2 py-0.5 rounded bg-white/75">🏠 주거 구역(6칸 모두 1층 후 최대 25층!)</span>
          <span className="px-2 py-0.5 rounded bg-white/75">🏥 편의 구역(집 10채당 1칸 해금)</span>
          <span className="px-2 py-0.5 rounded bg-white/75">🌉 동쪽 바다 → 행복시 본토</span>
        </div>
      </div>
      )}

      {/* 건설 팔레트 (읽기 전용 아닐 때만) */}
      {!readOnly && (
        <div className="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              {CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => {
                    setCategoryFilter(tab.id);
                    setDemolishMode(false);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${
                    categoryFilter === tab.id && !demolishMode
                      ? 'bg-emerald-500 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              onClick={() => setDemolishMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition ${
                demolishMode
                  ? 'bg-rose-500 text-white border-rose-600 shadow'
                  : 'bg-white text-rose-600 border-rose-200 hover:bg-rose-50'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              {demolishMode ? '철거 모드 켜짐 (땅 클릭)' : '시설 철거'}
            </button>
          </div>

          {/* 선택된 시설 상세 설명 */}
          {selectedDef && !demolishMode && (
            <div className="p-3 rounded-2xl bg-sky-50/80 border border-sky-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">{selectedDef.emoji}</span>
                <div>
                  <div className="font-extrabold text-slate-800 flex items-center gap-1.5">
                    <Hammer className="w-3.5 h-3.5 text-sky-600" />
                    {selectedDef.name}
                    <span className="px-1.5 py-0.5 rounded bg-white text-slate-500 text-[10px] border">
                      {selectedDef.textbookRef}
                    </span>
                  </div>
                  <p className="text-slate-600 mt-0.5">{selectedDef.description}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 font-extrabold">
                <span className="px-2 py-1 rounded-lg bg-amber-100 text-amber-800">🧱 {selectedDef.coinCost}</span>
                {selectedDef.ecoCost > 0 && (
                  <span className="px-2 py-1 rounded-lg bg-emerald-100 text-emerald-800">🍃 {selectedDef.ecoCost}</span>
                )}
                <span className="px-2 py-1 rounded-lg bg-white border text-slate-700">
                  🏗️ {selectedDef.devDelta >= 0 ? `+${selectedDef.devDelta}` : selectedDef.devDelta} / 🌿{' '}
                  {selectedDef.ecoDelta >= 0 ? `+${selectedDef.ecoDelta}` : selectedDef.ecoDelta}
                </span>
              </div>
            </div>
          )}

          {/* 시설 카드 그리드 */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
            {filteredCatalog.map((tile) => {
              const isSelected = !demolishMode && selectedTileId === tile.id;
              const affordable = student.coins >= tile.coinCost && student.ecoLeaves >= tile.ecoCost;
              return (
                <button
                  key={tile.id}
                  onClick={() => {
                    setDemolishMode(false);
                    setSelectedTileId(tile.id);
                  }}
                  className={`text-left p-2.5 rounded-2xl border-2 transition-all ${
                    isSelected
                      ? 'bg-emerald-50 border-emerald-500 shadow-md scale-[1.02]'
                      : 'bg-slate-50/70 border-slate-200 hover:border-sky-300'
                  } ${!affordable ? 'opacity-65' : ''}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-2xl">{tile.emoji}</span>
                    <span className="text-[10px] font-extrabold text-slate-500">
                      🧱{tile.coinCost}
                      {tile.ecoCost > 0 ? ` 🍃${tile.ecoCost}` : ''}
                    </span>
                  </div>
                  <div className="text-xs font-extrabold text-slate-800 mt-1 truncate">{tile.name}</div>
                  <div className="text-[10px] font-bold text-slate-500 mt-0.5 flex items-center gap-1.5">
                    <span className="text-sky-700">🏗️{tile.devDelta >= 0 ? `+${tile.devDelta}` : tile.devDelta}</span>
                    <span className={tile.ecoDelta >= 0 ? 'text-emerald-700' : 'text-rose-600'}>
                      🌿{tile.ecoDelta >= 0 ? `+${tile.ecoDelta}` : tile.ecoDelta}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 flex items-center gap-1">
            <Info className="w-3.5 h-3.5 text-sky-500" />
            초록색 테두리가 반짝이는 지형에 배치할 수 있어요. 주거 구역 6칸을 모두 1층으로 채우면 25층까지 수직 증축할 수 있습니다!
          </p>
        </div>
      )}
    </div>
  );
};
