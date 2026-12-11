import React, { useState } from 'react';
import { Check, Lock, RotateCcw, Sparkles, Sprout } from 'lucide-react';
import {
  CROP_SPECS,
  CROP_UNLOCK_COSTS,
  DRONE_SPEEDS,
  EntityType,
  FarmSnapshot,
  GAME_IMAGES,
  GAME_LEVELS,
  GRID_SIZES,
  GRID_UPGRADE_COSTS,
  Inventory,
  ITEM_LABELS,
  ItemType,
  SPEED_UPGRADE_COSTS,
  WATER_CAPACITIES,
  WATER_UPGRADE_COSTS,
} from '../game/types';
import { ResourceIcon } from './ResourceIcons';

interface UpgradesPanelProps {
  snapshot: FarmSnapshot;
  onClaimLevelUp: () => void;
  onUpgradeGrid: () => void;
  onUpgradeSpeed: () => void;
  onUpgradeWater: () => void;
  onUnlockCrop: (entity: EntityType) => void;
  onResetProgress: () => void;
}

const GameArtCardImage: React.FC<{
  src: string;
  alt: string;
  fallbackTitle: string;
}> = ({ src, alt, fallbackTitle }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="w-20 h-20 rounded-xl bg-[#e7decb] border-2 border-[#cbbba0] flex flex-col items-center justify-center shrink-0 text-[#15803d]">
        <Sprout className="w-7 h-7" />
        <span className="text-[10px] text-[#5c4d3c] mt-1 text-center px-1 truncate max-w-full">
          {fallbackTitle}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-20 h-20 rounded-xl object-cover border-2 border-[#cbbba0] shrink-0 bg-[#25211c]"
    />
  );
};

function canAfford(inv: Inventory, cost: Partial<Inventory>): boolean {
  for (const [k, req] of Object.entries(cost) as [ItemType, number][]) {
    if ((inv[k] ?? 0) < req) return false;
  }
  return true;
}

const CostList: React.FC<{ cost: Partial<Inventory>; inv: Inventory }> = ({ cost, inv }) => {
  const entries = Object.entries(cost) as [ItemType, number][];
  if (entries.length === 0) return <span className="text-xs text-[#6d5d4b]">Gratis</span>;
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
      {entries.map(([item, req]) => {
        const has = inv[item] ?? 0;
        const ok = has >= req;
        return (
          <span
            key={item}
            className={`inline-flex items-center gap-1.5 font-medium ${
              ok ? 'text-[#2c251d]' : 'text-[#dc2626]'
            }`}
          >
            <ResourceIcon item={item} className="w-3.5 h-3.5" />
            <span>
              {has}/{req} {ITEM_LABELS[item].name}
            </span>
          </span>
        );
      })}
    </div>
  );
};

export const UpgradesPanel: React.FC<UpgradesPanelProps> = ({
  snapshot,
  onClaimLevelUp,
  onUpgradeGrid,
  onUpgradeSpeed,
  onUpgradeWater,
  onUnlockCrop,
  onResetProgress,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  const { level, upgrades, inventory, worldSize, totalHarvested } = snapshot;

  const gridNextCost = GRID_UPGRADE_COSTS[upgrades.gridLevel];
  const gridMaxed = upgrades.gridLevel >= GRID_SIZES.length - 1;

  const speedNextCost = SPEED_UPGRADE_COSTS[upgrades.speedLevel];
  const speedMaxed = upgrades.speedLevel >= DRONE_SPEEDS.length - 1;

  const waterNextCost = WATER_UPGRADE_COSTS[upgrades.waterLevel];
  const waterMaxed = upgrades.waterLevel >= WATER_CAPACITIES.length - 1;

  const unlockableEntities: EntityType[] = [
    EntityType.Kacangan,
    EntityType.SawitTenera,
    EntityType.SawitUnggul,
    EntityType.Biogas,
  ];

  return (
    <div className="h-full overflow-y-auto ide-scroll bg-[#dce8dc] px-6 py-6">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Staged Levels Roadmap */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4 bg-[#fbf7ee] border-2 border-[#cbbba0] rounded-2xl p-5 shadow-[0_3px_0_#c6b497]">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#2c251d]">
                Tahap Level Kebun Sawit
              </h2>
              <p className="text-sm text-[#6d5d4b] mt-1">
                Selesaikan target setiap level untuk membuka varietas tanaman baru, memperluas lahan, dan mempercepat drone secara bertahap.
              </p>
            </div>
            <div className="text-right tabular-nums">
              <div className="text-xs font-medium text-[#6d5d4b]">Total Panen</div>
              <div className="font-display text-xl font-bold text-[#d97706]">
                {totalHarvested} kali
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {GAME_LEVELS.map((lvl) => {
              const isCleared = level > lvl.level;
              const isCurrent = level === lvl.level;
              const isFuture = level < lvl.level;
              const prog = lvl.getProgress(inventory, worldSize, totalHarvested);
              const pct = Math.min(100, Math.round((prog.current / prog.target) * 100));

              return (
                <div
                  key={lvl.level}
                  className={`p-4 rounded-2xl border-2 flex flex-col justify-between gap-3 transition-colors ${
                    isCleared
                      ? 'bg-[#ecf7ed] border-[#86c993]'
                      : isCurrent
                      ? 'bg-[#fbf7ee] border-[#d97706] shadow-[0_4px_0_#d97706]'
                      : 'bg-[#f1e9d8] border-[#cbbba0] opacity-80'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                      <span
                        className={
                          isCleared
                            ? 'text-[#15803d]'
                            : isCurrent
                            ? 'text-[#b45309]'
                            : 'text-[#6d5d4b]'
                        }
                      >
                        Level {lvl.level} · {lvl.title}
                      </span>
                      {isCleared && <Check className="w-4 h-4 text-[#15803d] shrink-0" />}
                      {isFuture && <Lock className="w-3.5 h-3.5 text-[#8c7a65] shrink-0" />}
                    </div>

                    <p className="text-xs font-medium text-[#2c251d] mt-2 leading-relaxed">
                      {lvl.goalLabel}
                    </p>
                    <p className="text-[11px] text-[#6d5d4b] mt-1">
                      Hadiah: {lvl.rewardSummary}
                    </p>
                  </div>

                  {isCurrent && (
                    <div className="space-y-2 pt-2 border-t border-[#e4d9c3]">
                      <div className="flex justify-between text-[11px] font-semibold text-[#5c4d3c] tabular-nums">
                        <span>Progres</span>
                        <span>
                          {prog.current}/{prog.target}
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-[#e5dac4] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#22c55e] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      {prog.completed && (
                        <button
                          type="button"
                          onClick={onClaimLevelUp}
                          className="w-full py-1.5 px-3 rounded-xl text-xs font-display font-semibold bg-[#22c55e] hover:bg-[#4ade80] text-[#052e16] border-2 border-[#15803d] border-b-4 active:border-b-2 active:translate-y-[2px] transition-all"
                        >
                          Klaim &amp; Naik Level
                        </button>
                      )}
                    </div>
                  )}

                  {isCleared && (
                    <div className="text-[11px] font-semibold text-[#15803d]">
                      Tahap Selesai
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Hardware & Drone Upgrades */}
        <section className="space-y-3">
          <h3 className="font-display text-lg font-bold text-[#2c251d]">
            Bengkel Drone &amp; Perluasan Lahan
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Grid Size */}
            <div className="bg-[#fbf7ee] border-2 border-[#cbbba0] rounded-2xl p-4 shadow-[0_3px_0_#c6b497] flex flex-col justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <GameArtCardImage
                  src={GAME_IMAGES.drone}
                  alt="Drone Agronomi Sawit"
                  fallbackTitle="Blok Lahan"
                />
                <div>
                  <div className="text-xs font-medium text-[#6d5d4b] tabular-nums">
                    Level {upgrades.gridLevel + 1} / {GRID_SIZES.length}
                  </div>
                  <h4 className="font-display text-base font-bold text-[#2c251d] mt-0.5">
                    Luas Kebun ({worldSize}x{worldSize})
                  </h4>
                  <p className="text-xs text-[#5c4d3c] mt-1 leading-relaxed">
                    Menambah jumlah petak tanam agar produksi sawit makin melimpah.
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-[#e4d9c3] space-y-3">
                {gridMaxed ? (
                  <div className="text-xs font-semibold text-[#15803d]">
                    Ukuran lahan maksimal (10x10 · 100 petak) tercapai
                  </div>
                ) : (
                  <>
                    <CostList cost={gridNextCost ?? {}} inv={inventory} />
                    <button
                      type="button"
                      disabled={!gridNextCost || !canAfford(inventory, gridNextCost)}
                      onClick={onUpgradeGrid}
                      className="w-full py-2 px-4 rounded-xl text-xs font-display font-semibold whitespace-nowrap bg-[#f59e0b] hover:bg-[#fbbf24] text-[#2c1a05] border-2 border-[#b45309] border-b-4 active:border-b-2 active:translate-y-[2px] disabled:bg-[#e7decb] disabled:text-[#968672] disabled:border-[#cbbba0] disabled:border-b-2 disabled:translate-y-0 disabled:cursor-not-allowed transition-all"
                    >
                      Perluas ke {GRID_SIZES[upgrades.gridLevel + 1]}x
                      {GRID_SIZES[upgrades.gridLevel + 1]}
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Drone Speed */}
            <div className="bg-[#fbf7ee] border-2 border-[#cbbba0] rounded-2xl p-4 shadow-[0_3px_0_#c6b497] flex flex-col justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-[#6d5d4b] tabular-nums">
                  Level {upgrades.speedLevel + 1} / {DRONE_SPEEDS.length} ·{' '}
                  {DRONE_SPEEDS[upgrades.speedLevel]} petak/dtk
                </div>
                <h4 className="font-display text-base font-bold text-[#2c251d] mt-0.5">
                  Motor Drone Gesit
                </h4>
                <p className="text-xs text-[#5c4d3c] mt-1 leading-relaxed">
                  Membuat drone terbang, membajak, menanam, dan memanen lebih cepat.
                </p>
              </div>

              <div className="pt-3 border-t border-[#e4d9c3] space-y-3">
                {speedMaxed ? (
                  <div className="text-xs font-semibold text-[#15803d]">
                    Kecepatan motor maksimal tercapai
                  </div>
                ) : (
                  <>
                    <CostList cost={speedNextCost ?? {}} inv={inventory} />
                    <button
                      type="button"
                      disabled={!speedNextCost || !canAfford(inventory, speedNextCost)}
                      onClick={onUpgradeSpeed}
                      className="w-full py-2 px-4 rounded-xl text-xs font-display font-semibold whitespace-nowrap bg-[#f59e0b] hover:bg-[#fbbf24] text-[#2c1a05] border-2 border-[#b45309] border-b-4 active:border-b-2 active:translate-y-[2px] disabled:bg-[#e7decb] disabled:text-[#968672] disabled:border-[#cbbba0] disabled:border-b-2 disabled:translate-y-0 disabled:cursor-not-allowed transition-all"
                    >
                      Upgrade ke {DRONE_SPEEDS[upgrades.speedLevel + 1]} petak/dtk
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Water Tank */}
            <div className="bg-[#fbf7ee] border-2 border-[#cbbba0] rounded-2xl p-4 shadow-[0_3px_0_#c6b497] flex flex-col justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-[#6d5d4b] tabular-nums">
                  Level {upgrades.waterLevel + 1} / {WATER_CAPACITIES.length} · Kapasitas{' '}
                  {WATER_CAPACITIES[upgrades.waterLevel]}
                </div>
                <h4 className="font-display text-base font-bold text-[#2c251d] mt-0.5">
                  Tangki Irigasi Tetes
                </h4>
                <p className="text-xs text-[#5c4d3c] mt-1 leading-relaxed">
                  Kapasitas air lebih besar dan isi ulang otomatis lebih cepat agar sawit tumbuh 2.5x.
                </p>
              </div>

              <div className="pt-3 border-t border-[#e4d9c3] space-y-3">
                {waterMaxed ? (
                  <div className="text-xs font-semibold text-[#15803d]">
                    Kapasitas tangki air maksimal
                  </div>
                ) : (
                  <>
                    <CostList cost={waterNextCost ?? {}} inv={inventory} />
                    <button
                      type="button"
                      disabled={!waterNextCost || !canAfford(inventory, waterNextCost)}
                      onClick={onUpgradeWater}
                      className="w-full py-2 px-4 rounded-xl text-xs font-display font-semibold whitespace-nowrap bg-[#f59e0b] hover:bg-[#fbbf24] text-[#2c1a05] border-2 border-[#b45309] border-b-4 active:border-b-2 active:translate-y-[2px] disabled:bg-[#e7decb] disabled:text-[#968672] disabled:border-[#cbbba0] disabled:border-b-2 disabled:translate-y-0 disabled:cursor-not-allowed transition-all"
                    >
                      Upgrade Tangki ({WATER_CAPACITIES[upgrades.waterLevel + 1]} unit)
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Crop Varieties Unlock */}
        <section className="space-y-3">
          <h3 className="font-display text-lg font-bold text-[#2c251d]">
            Buka Varietas Tanaman Lebih Cepat
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {unlockableEntities.map((entity) => {
              const spec = CROP_SPECS[entity];
              const unlocked = upgrades.unlockedCrops[entity];
              const cost = CROP_UNLOCK_COSTS[entity];
              const affordable = canAfford(inventory, cost);

              return (
                <div
                  key={entity}
                  className="bg-[#fbf7ee] border-2 border-[#cbbba0] rounded-2xl p-4 shadow-[0_3px_0_#c6b497] flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    {spec.image && (
                      <GameArtCardImage
                        src={spec.image}
                        alt={spec.name}
                        fallbackTitle={spec.shortName}
                      />
                    )}
                    <div>
                      <div className="text-xs font-medium text-[#6d5d4b] tabular-nums">
                        Hasil: +{spec.yieldAmount} {ITEM_LABELS[spec.yieldItem].name}
                      </div>
                      <h4 className="font-display text-base font-bold text-[#2c251d] mt-0.5">
                        {spec.name}
                      </h4>
                      <p className="text-xs text-[#5c4d3c] mt-1 leading-relaxed">
                        {spec.description}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#e4d9c3] space-y-3">
                    {unlocked ? (
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1 font-semibold text-[#15803d]">
                          <Check className="w-4 h-4" />
                          Terbuka
                        </span>
                        <code className="font-mono text-[#5c4d3c]">Entities.{entity}</code>
                      </div>
                    ) : (
                      <>
                        <CostList cost={cost} inv={inventory} />
                        <button
                          type="button"
                          disabled={!affordable}
                          onClick={() => onUnlockCrop(entity)}
                          className="w-full py-2 px-3 rounded-xl text-xs font-display font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap bg-[#22c55e] hover:bg-[#4ade80] text-[#052e16] border-2 border-[#15803d] border-b-4 active:border-b-2 active:translate-y-[2px] disabled:bg-[#e7decb] disabled:text-[#968672] disabled:border-[#cbbba0] disabled:border-b-2 disabled:translate-y-0 disabled:cursor-not-allowed transition-all"
                        >
                          {affordable ? (
                            <Sparkles className="w-3.5 h-3.5" />
                          ) : (
                            <Lock className="w-3.5 h-3.5" />
                          )}
                          <span>Buka Varietas</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Reset Progress */}
        <section className="bg-[#fbf7ee] border-2 border-[#cbbba0] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h4 className="font-display text-sm font-bold text-[#2c251d]">
              Mulai Ulang dari Level 1
            </h4>
            <p className="text-xs text-[#6d5d4b] mt-0.5">
              Mengembalikan level ke 1, lahan ke 1x1, dan stok gudang ke nol.
            </p>
          </div>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#f3ebd8] hover:bg-[#fee2e2] text-[#b91c1c] border-2 border-[#dca5a5] transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Progress</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetProgress();
                  setConfirmReset(false);
                }}
                className="px-4 py-2 rounded-xl text-xs font-display font-semibold bg-[#ef4444] text-white border-2 border-[#b91c1c] border-b-4 active:border-b-2 active:translate-y-[2px] whitespace-nowrap"
              >
                Ya, Reset Semua
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-4 py-2 rounded-xl text-xs font-medium bg-[#f3ebd8] text-[#3a3025] border-2 border-[#cbbba0] whitespace-nowrap"
              >
                Batal
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
