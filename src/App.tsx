import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { GameCanvas } from './components/GameCanvas';
import {
  CameraEmblem,
  CircleImageButton,
  CoinEmblem,
  GearEmblem,
  ImageButton,
  PlayEmblem,
  SoundEmblem,
} from './components/ImageButton';
import { MergeHomeOverlay } from './components/MergeHomeOverlay';
import { SpriteAnimation } from './components/SpriteAnimation';
import { SpriteAtlasModal } from './components/SpriteAtlasModal';
import {
  GAME_ART,
  getProcessedUiPlates,
  ProcessedPlates,
} from './game/assets';
import { soundEngine } from './game/audio';
import { getSpriteAtlasPack, loadStudioCharacterAtlases } from './game/spriteSheets';
import {
  CameraConfig,
  DEFAULT_CAMERA_CONFIG,
  formatCompactCoins,
  GameState,
  getSlotUnlockCost,
  getUpgradeCost,
  GridChickenUnit,
  HudSnapshot,
  LaneCrateSpec,
  MetaUpgrades,
  StageResult,
} from './game/types';

const STORAGE_COINS = 'duck_brigade_coins';
const STORAGE_GEMS = 'chicken_war_gems_v1';
const STORAGE_STAGE = 'duck_brigade_stage';
const STORAGE_UPGRADES = 'chicken_war_upgrades_v2';
const STORAGE_GRID = 'chicken_war_grid_v1';
const STORAGE_UNLOCKED_SLOTS = 'chicken_war_unlocked_slots_v1';
const STORAGE_HIRED_CAPTAIN = 'chicken_war_hired_captain_v1';
const STORAGE_LANE_DECK = 'chicken_war_lane_deck_v1';
const STORAGE_CAMERA = 'chicken_war_camera_v2';

const DEFAULT_DECK: LaneCrateSpec[] = [
  { kind: 'duck1', label: '+1' },
  { kind: 'duck2', label: '+2' },
  { kind: 'power', label: 'x2' },
  { kind: 'rate', label: '+Rate' },
];

const CRATE_POOL: LaneCrateSpec[] = [
  { kind: 'duck1', label: '+1' },
  { kind: 'duck2', label: '+2' },
  { kind: 'duck3', label: '+3' },
  { kind: 'rate', label: '+Rate' },
  { kind: 'power', label: 'x2' },
];

function createDefaultGrid(): (GridChickenUnit | null)[] {
  const arr: (GridChickenUnit | null)[] = Array(16).fill(null);
  arr[0] = { id: 'starter-1', level: 2 };
  arr[1] = { id: 'starter-2', level: 1 };
  arr[2] = { id: 'starter-3', level: 1 };
  return arr;
}

function loadNumber(key: string, fallback: number, min = 0): number {
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null) {
      const val = Number(raw);
      if (Number.isFinite(val) && val >= min) return val;
    }
  } catch {
    // Ignore storage error
  }
  return fallback;
}

function loadUpgrades(): MetaUpgrades {
  try {
    const raw = localStorage.getItem(STORAGE_UPGRADES);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        squadLevel: Number(parsed.squadLevel) || 1,
        damageLevel: Number(parsed.damageLevel) || 0,
        incomeLevel: Number(parsed.incomeLevel) || 0,
        fireRateLevel: Number(parsed.fireRateLevel) || 0,
      };
    }
  } catch {
    // Ignore parse error
  }
  return { squadLevel: 1, damageLevel: 0, incomeLevel: 0, fireRateLevel: 0 };
}

function loadGridSlots(): (GridChickenUnit | null)[] {
  try {
    const raw = localStorage.getItem(STORAGE_GRID);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length >= 15) {
        const full: (GridChickenUnit | null)[] = Array(16).fill(null);
        parsed.slice(0, 16).forEach((item, i) => {
          if (item && typeof item.level === 'number') {
            full[i] = { id: String(item.id || Math.random()), level: Math.max(1, item.level) };
          }
        });
        return full;
      }
    }
  } catch {
    // Ignore parse error
  }
  return createDefaultGrid();
}

function loadLaneDeck(): LaneCrateSpec[] {
  try {
    const raw = localStorage.getItem(STORAGE_LANE_DECK);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length >= 4) {
        return parsed.slice(0, 4);
      }
    }
  } catch {
    // Ignore parse error
  }
  return DEFAULT_DECK;
}

function loadCameraConfig(): CameraConfig {
  try {
    const raw = localStorage.getItem(STORAGE_CAMERA);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        camY: Number.isFinite(Number(p.camY)) ? Number(p.camY) : DEFAULT_CAMERA_CONFIG.camY,
        camZ: Number.isFinite(Number(p.camZ)) ? Number(p.camZ) : DEFAULT_CAMERA_CONFIG.camZ,
        lookY: Number.isFinite(Number(p.lookY)) ? Number(p.lookY) : DEFAULT_CAMERA_CONFIG.lookY,
        lookZ: Number.isFinite(Number(p.lookZ)) ? Number(p.lookZ) : DEFAULT_CAMERA_CONFIG.lookZ,
        fov: Number.isFinite(Number(p.fov)) ? Number(p.fov) : DEFAULT_CAMERA_CONFIG.fov,
      };
    }
  } catch {
    // Ignore parse error
  }
  return { ...DEFAULT_CAMERA_CONFIG };
}

export default function App() {
  const atlases = useMemo(() => getSpriteAtlasPack(), []);
  const [atlasRevision, setAtlasRevision] = useState(0);
  const [plates, setPlates] = useState<ProcessedPlates>({
    blueButton: GAME_ART.blueButtonRaw,
    orangeButton: GAME_ART.orangeButtonRaw,
    circleBadge: GAME_ART.circleBadgeRaw,
  });

  useEffect(() => {
    let active = true;
    getProcessedUiPlates().then((res) => {
      if (active) setPlates(res);
    });
    loadStudioCharacterAtlases(atlases).then(() => {
      if (active) setAtlasRevision((r) => r + 1);
    });
    return () => {
      active = false;
    };
  }, [atlases]);

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [totalCoins, setTotalCoins] = useState<number>(() => loadNumber(STORAGE_COINS, 1700, 0));
  const [gems, setGems] = useState<number>(() => loadNumber(STORAGE_GEMS, 4, 0));
  const [stage, setStage] = useState<number>(() => loadNumber(STORAGE_STAGE, 1, 1));
  const [upgrades, setUpgrades] = useState<MetaUpgrades>(() => loadUpgrades());
  const [gridSlots, setGridSlots] = useState<(GridChickenUnit | null)[]>(() => loadGridSlots());
  const [unlockedSlots, setUnlockedSlots] = useState<number>(() =>
    Math.min(16, Math.max(4, loadNumber(STORAGE_UNLOCKED_SLOTS, 4, 4)))
  );
  const [hiredCaptain, setHiredCaptain] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_HIRED_CAPTAIN) === 'true';
    } catch {
      return false;
    }
  });
  const [laneDeck, setLaneDeck] = useState<LaneCrateSpec[]>(() => loadLaneDeck());
  const [rerollCount, setRerollCount] = useState<number>(0);
  const [justMergedIndices, setJustMergedIndices] = useState<number[]>([]);

  const [runToken, setRunToken] = useState<number>(1);
  const [stageResult, setStageResult] = useState<StageResult | null>(null);
  const [showAtlasModal, setShowAtlasModal] = useState<boolean>(false);
  const [showCameraPanel, setShowCameraPanel] = useState<boolean>(false);
  const [cameraConfig, setCameraConfig] = useState<CameraConfig>(() => loadCameraConfig());
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());

  const [hud, setHud] = useState<HudSnapshot>({
    stage: 1,
    progressPct: 0,
    stageCoins: 0,
    totalCoins: 1700,
    squadCount: 3,
    squadLevel: 2,
    bossHpPct: null,
    bossActive: false,
    bannerText: null,
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_COINS, String(totalCoins));
    } catch {
      // Ignore storage error
    }
  }, [totalCoins]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_GEMS, String(gems));
    } catch {
      // Ignore storage error
    }
  }, [gems]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_STAGE, String(stage));
    } catch {
      // Ignore storage error
    }
  }, [stage]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_UPGRADES, JSON.stringify(upgrades));
    } catch {
      // Ignore storage error
    }
  }, [upgrades]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_GRID, JSON.stringify(gridSlots));
    } catch {
      // Ignore storage error
    }
  }, [gridSlots]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_UNLOCKED_SLOTS, String(unlockedSlots));
    } catch {
      // Ignore storage error
    }
  }, [unlockedSlots]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HIRED_CAPTAIN, String(hiredCaptain));
    } catch {
      // Ignore storage error
    }
  }, [hiredCaptain]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LANE_DECK, JSON.stringify(laneDeck));
    } catch {
      // Ignore storage error
    }
  }, [laneDeck]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CAMERA, JSON.stringify(cameraConfig));
    } catch {
      // Ignore storage error
    }
  }, [cameraConfig]);

  useEffect(() => {
    if (justMergedIndices.length === 0) return;
    const timer = window.setTimeout(() => setJustMergedIndices([]), 650);
    return () => window.clearTimeout(timer);
  }, [justMergedIndices]);

  const squadUnits = useMemo(
    () => gridSlots.filter((u): u is GridChickenUnit => u !== null),
    [gridSlots]
  );

  const canMergeAny = useMemo(() => {
    const counts = new Map<number, number>();
    for (let i = 0; i < unlockedSlots; i++) {
      const u = gridSlots[i];
      if (!u) continue;
      const next = (counts.get(u.level) ?? 0) + 1;
      if (next >= 2) return true;
      counts.set(u.level, next);
    }
    return false;
  }, [gridSlots, unlockedSlots]);

  const damageMult = 1 + upgrades.damageLevel * 0.18;
  const incomeMult = 1 + upgrades.incomeLevel * 0.25;
  const dmgCost = getUpgradeCost(upgrades.damageLevel, 100);
  const chickenCost = Math.round(95 * Math.pow(1.22, Math.max(0, upgrades.squadLevel - 1)));
  const incomeCost = getUpgradeCost(upgrades.incomeLevel, 110);

  const handleToggleMute = useCallback(() => {
    setMuted(soundEngine.toggleMute());
  }, []);

  const handleCoinsEarned = useCallback((delta: number) => {
    setTotalCoins((c) => c + delta);
  }, []);

  const startStage = useCallback((targetStage: number) => {
    setStage(targetStage);
    setRunToken((t) => t + 1);
    setStageResult(null);
    setShowCameraPanel(false);
    setGameState('PLAYING');
  }, []);

  const handleStageEnd = useCallback((result: StageResult) => {
    setStageResult(result);
    if (result.gemsEarned > 0) {
      setGems((g) => g + result.gemsEarned);
    }
    if (result.cleared) {
      setGameState('ROUND_SUMMARY');
    } else {
      setGameState('GAME_OVER');
    }
  }, []);

  const handleBuyChicken = useCallback(() => {
    if (totalCoins < chickenCost) return;
    const emptyIdx = gridSlots.findIndex((slot, idx) => idx < unlockedSlots && slot === null);
    if (emptyIdx === -1) return;

    setTotalCoins((c) => c - chickenCost);
    setUpgrades((prev) => ({ ...prev, squadLevel: prev.squadLevel + 1 }));
    setGridSlots((prev) => {
      const next = [...prev];
      next[emptyIdx] = { id: `chk-${Date.now()}-${Math.random()}`, level: 1 };
      return next;
    });
  }, [chickenCost, gridSlots, totalCoins, unlockedSlots]);

  const handleUpgradeDamage = useCallback(() => {
    if (totalCoins < dmgCost) return;
    setTotalCoins((c) => c - dmgCost);
    setUpgrades((prev) => ({ ...prev, damageLevel: prev.damageLevel + 1 }));
  }, [dmgCost, totalCoins]);

  const handleUpgradeIncome = useCallback(() => {
    if (totalCoins < incomeCost) return;
    setTotalCoins((c) => c - incomeCost);
    setUpgrades((prev) => ({ ...prev, incomeLevel: prev.incomeLevel + 1 }));
  }, [incomeCost, totalCoins]);

  const handleUnlockSlot = useCallback(() => {
    if (unlockedSlots >= 16) return;
    const cost = getSlotUnlockCost(unlockedSlots);
    if (totalCoins < cost) return;
    soundEngine.playUpgrade();
    setTotalCoins((c) => c - cost);
    setUnlockedSlots((n) => Math.min(16, n + 1));
  }, [totalCoins, unlockedSlots]);

  const handleSwapOrMerge = useCallback(
    (fromIdx: number, toIdx: number) => {
      if (fromIdx === toIdx) return;
      if (fromIdx < 0 || toIdx < 0 || fromIdx >= unlockedSlots || toIdx >= unlockedSlots) return;

      const fromUnit = gridSlots[fromIdx];
      const toUnit = gridSlots[toIdx];
      if (!fromUnit) return;

      if (toUnit && toUnit.level === fromUnit.level) {
        soundEngine.playUpgrade();
        const nextLevel = fromUnit.level + 1;
        setGridSlots((prev) => {
          const next = [...prev];
          next[fromIdx] = null;
          next[toIdx] = { id: `merged-${Date.now()}-${Math.random()}`, level: nextLevel };
          return next;
        });
        setJustMergedIndices([toIdx]);
      } else {
        soundEngine.playClick();
        setGridSlots((prev) => {
          const next = [...prev];
          next[fromIdx] = toUnit;
          next[toIdx] = fromUnit;
          return next;
        });
      }
    },
    [gridSlots, unlockedSlots]
  );

  const handleMergeAll = useCallback(() => {
    const next = [...gridSlots];
    const mergedDestinations: number[] = [];
    let didMerge = true;

    while (didMerge) {
      didMerge = false;
      const byLevel = new Map<number, number[]>();
      for (let i = 0; i < unlockedSlots; i++) {
        const u = next[i];
        if (!u) continue;
        const list = byLevel.get(u.level) ?? [];
        list.push(i);
        byLevel.set(u.level, list);
      }

      const levels = Array.from(byLevel.keys()).sort((a, b) => a - b);
      for (const lvl of levels) {
        const list = byLevel.get(lvl) ?? [];
        if (list.length >= 2) {
          const keepIdx = list[0];
          const consumeIdx = list[1];
          next[keepIdx] = { id: `auto-${Date.now()}-${keepIdx}`, level: lvl + 1 };
          next[consumeIdx] = null;
          mergedDestinations.push(keepIdx);
          didMerge = true;
          break;
        }
      }
    }

    if (mergedDestinations.length > 0) {
      setGridSlots(next);
      setJustMergedIndices(mergedDestinations);
    }
  }, [gridSlots, unlockedSlots]);

  const handleReroll = useCallback(() => {
    // Shuffle & refresh crate bonus deck + neatly compact squad slots
    const shuffled = [...CRATE_POOL].sort(() => Math.random() - 0.5).slice(0, 4);
    setLaneDeck(shuffled);
    setRerollCount((c) => c + 1);
    setGridSlots((prev) => {
      const units = prev
        .slice(0, unlockedSlots)
        .filter((u): u is GridChickenUnit => u !== null)
        .sort((a, b) => b.level - a.level);
      const next: (GridChickenUnit | null)[] = Array(16).fill(null);
      units.forEach((u, i) => {
        next[i] = u;
      });
      return next;
    });
  }, [unlockedSlots]);

  const handleHireCaptain = useCallback(() => {
    if (hiredCaptain || gems < 2) return;
    soundEngine.playUpgrade();
    setGems((g) => g - 2);
    setHiredCaptain(true);
  }, [gems, hiredCaptain]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0a1935] text-white flex items-center justify-center">
      {/* Subtle Sunlit Coastal Ambient Backdrop on Wide Desktop Screens */}
      <img
        src={GAME_ART.titleKeyArt}
        alt=""
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30 scale-105"
      />
      <div className="pointer-events-none absolute inset-0 bg-[#081733]/55" />

      {/* Centered 9:16 3D Coastal Highway Stage */}
      <div
        className="relative h-full max-h-[960px] w-auto max-w-full rounded-none sm:rounded-3xl overflow-hidden border-0 sm:border-4 sm:border-amber-300/85 shadow-[0_24px_64px_rgba(0,0,0,0.85)] bg-[#38bdf8]"
        style={{ aspectRatio: '9 / 16' }}
      >
        {/* LIVE 3D THREE.JS BRIDGE SHOOTER & 3D ROAD MERGE CANVAS */}
        <GameCanvas
          gameState={gameState}
          stage={stage}
          runToken={runToken}
          upgrades={upgrades}
          squadUnits={squadUnits}
          gridSlots={gridSlots}
          unlockedSlots={unlockedSlots}
          hiredCaptain={hiredCaptain}
          laneDeck={laneDeck}
          incomeMult={incomeMult}
          totalCoins={totalCoins}
          gems={gems}
          atlases={atlases}
          atlasRevision={atlasRevision}
          cameraConfig={cameraConfig}
          onHudUpdate={setHud}
          onCoinsEarned={handleCoinsEarned}
          onStageEnd={handleStageEnd}
          onUnlockSlot={handleUnlockSlot}
          onSwapOrMerge={handleSwapOrMerge}
          onHireCaptain={handleHireCaptain}
        />

        {/* ---------------- IN-BATTLE TOP HUD (hidden on TITLE_MENU) ---------------- */}
        {gameState !== 'TITLE_MENU' && (
          <div className="pointer-events-none absolute top-0 left-0 right-0 z-20 flex items-start justify-between gap-2 px-3 pt-3">
            {/* Top-Left: Blue Glossy Coin Plaque */}
            <div className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-gradient-to-b from-[#38bdf8] via-[#0284c7] to-[#1d4ed8] border-2 border-white/85 pl-1 pr-3.5 py-0.5 shadow-[0_4px_12px_rgba(0,0,0,0.4)]">
              <CoinEmblem className="w-7 h-7 shrink-0" />
              <span className="font-display text-base font-bold text-white arcade-text-shadow tabular-nums">
                {formatCompactCoins(totalCoins)}
              </span>
            </div>

            {/* Top-Center: Shield Banner */}
            <div className="flex flex-col items-center">
              <div className="relative flex flex-col items-center bg-gradient-to-b from-[#2563eb] via-[#1d4ed8] to-[#1e3a8a] border-2 border-[#93c5fd] px-3.5 pt-1.5 pb-3 shadow-[0_6px_16px_rgba(0,0,0,0.55)] min-w-[154px] rounded-t-xl rounded-b-3xl">
                <div className="w-full flex items-center gap-1.5">
                  <div className="relative flex-1 h-4 rounded-full bg-[#0f172a] border border-sky-300/70 overflow-hidden flex items-center justify-center">
                    <div
                      className="absolute left-0 top-0 bottom-0 bg-gradient-to-r from-sky-400 to-cyan-300 transition-[width] duration-100"
                      style={{ width: `${hud.progressPct}%` }}
                    />
                    <span className="relative z-10 font-display text-[11px] font-bold text-white arcade-text-shadow tabular-nums">
                      {hud.progressPct}%
                    </span>
                  </div>
                  <svg viewBox="0 0 20 20" className="w-4 h-4 shrink-0" aria-hidden="true">
                    <rect x="3" y="2" width="2.2" height="16" rx="1" fill="#FDE047" />
                    <path d="M5.2 2.5L17 5.5L5.2 9.5Z" fill="#EF4444" stroke="#7F1D1D" strokeWidth="1" />
                  </svg>
                </div>

                <div className="mt-1.5 flex items-center justify-center gap-1.5">
                  <CoinEmblem className="w-4 h-4" />
                  <span className="font-display text-sm font-bold text-amber-200 arcade-text-shadow tabular-nums">
                    {formatCompactCoins(hud.stageCoins)}
                  </span>
                </div>
              </div>
            </div>

            {/* Top-Right: Camera Tune, Sound & Pause Gear */}
            <div className="pointer-events-auto flex items-center gap-1">
              <CircleImageButton
                label="Adjust Camera"
                plates={plates}
                size={40}
                icon={<CameraEmblem className="w-5 h-5" />}
                onClick={() => setShowCameraPanel((s) => !s)}
              />
              <CircleImageButton
                label={muted ? 'Unmute Sound' : 'Mute Sound'}
                plates={plates}
                size={40}
                icon={<SoundEmblem muted={muted} className="w-5 h-5" />}
                onClick={handleToggleMute}
              />
              <CircleImageButton
                label="Pause or Settings"
                plates={plates}
                size={40}
                icon={<GearEmblem className="w-5 h-5" />}
                onClick={() => {
                  setShowCameraPanel(false);
                  setGameState((prev) =>
                    prev === 'PLAYING' ? 'PAUSED' : prev === 'PAUSED' ? 'PLAYING' : prev
                  );
                }}
              />
            </div>
          </div>
        )}

        {/* ---------------- VIDEO-MATCHED HOME HUD & SHOP OVERLAY ---------------- */}
        {gameState === 'TITLE_MENU' && !showCameraPanel && (
          <MergeHomeOverlay
            stage={stage}
            totalCoins={totalCoins}
            gems={gems}
            activeSquadCount={squadUnits.length + (hiredCaptain ? 1 : 0)}
            laneDeck={laneDeck}
            damageMult={damageMult}
            incomeMult={incomeMult}
            dmgCost={dmgCost}
            chickenCost={chickenCost}
            incomeCost={incomeCost}
            canMergeAny={canMergeAny}
            rerollCount={rerollCount}
            hasEmptySlot={gridSlots.slice(0, unlockedSlots).some((s) => s === null)}
            plates={plates}
            muted={muted}
            onToggleMute={handleToggleMute}
            onOpenCamera={() => setShowCameraPanel(true)}
            onOpenSprites={() => setShowAtlasModal(true)}
            onBuyChicken={handleBuyChicken}
            onUpgradeDamage={handleUpgradeDamage}
            onUpgradeIncome={handleUpgradeIncome}
            onMergeAll={handleMergeAll}
            onReroll={handleReroll}
            onBattle={() => startStage(stage)}
          />
        )}

        {/* ---------------- STAGE / BOSS BANNER ---------------- */}
        {hud.bannerText && gameState === 'PLAYING' && (
          <div className="pointer-events-none absolute top-28 left-1/2 -translate-x-1/2 z-20">
            <div className="px-6 py-1.5 rounded-2xl bg-gradient-to-b from-orange-500 to-red-600 border-2 border-amber-300 shadow-[0_8px_20px_rgba(0,0,0,0.55)] whitespace-nowrap">
              <span className="font-display text-lg font-bold text-white arcade-text-shadow">
                {hud.bannerText}
              </span>
            </div>
          </div>
        )}

        {/* ---------------- BOTTOM STEER HINT ---------------- */}
        {gameState === 'PLAYING' && !showCameraPanel && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-20 rounded-full bg-[#091632]/80 border border-sky-300/40 px-4 py-1 text-[11px] font-bold text-sky-100 whitespace-nowrap">
            Drag Left / Right or use A / D
          </div>
        )}

        {/* ---------------- LIVE CAMERA TUNER OVERLAY ---------------- */}
        {showCameraPanel && (
          <div
            className="pointer-events-auto absolute inset-x-2 bottom-2 z-40 rounded-2xl border-2 border-amber-300 bg-[#081733]/92 p-3 shadow-[0_16px_40px_rgba(0,0,0,0.75)] flex flex-col gap-2"
            role="dialog"
            aria-label="Camera Tuner"
          >
            <div className="flex items-center justify-between gap-2 border-b border-sky-300/20 pb-1.5">
              <span className="font-display text-sm font-bold text-amber-300">
                Camera Settings
              </span>
              <span className="font-mono-num text-[11px] font-bold text-sky-100 tabular-nums">
                Y:{cameraConfig.camY.toFixed(1)} · Z:{cameraConfig.camZ.toFixed(1)} · LY:{cameraConfig.lookY.toFixed(1)} · LZ:{cameraConfig.lookZ.toFixed(1)} · FOV:{cameraConfig.fov}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-1.5 text-xs">
              <label className="flex items-center gap-2">
                <span className="w-20 font-bold text-sky-100 shrink-0">Height Y</span>
                <input
                  type="range"
                  min={2.0}
                  max={14.0}
                  step={0.1}
                  value={cameraConfig.camY}
                  onChange={(e) =>
                    setCameraConfig((prev) => ({ ...prev, camY: Number(e.target.value) }))
                  }
                  className="flex-1 accent-amber-400"
                />
                <span className="w-10 text-right font-mono-num font-bold text-amber-200 tabular-nums">
                  {cameraConfig.camY.toFixed(1)}
                </span>
              </label>

              <label className="flex items-center gap-2">
                <span className="w-20 font-bold text-sky-100 shrink-0">Dist Z</span>
                <input
                  type="range"
                  min={8.0}
                  max={24.0}
                  step={0.2}
                  value={cameraConfig.camZ}
                  onChange={(e) =>
                    setCameraConfig((prev) => ({ ...prev, camZ: Number(e.target.value) }))
                  }
                  className="flex-1 accent-amber-400"
                />
                <span className="w-10 text-right font-mono-num font-bold text-amber-200 tabular-nums">
                  {cameraConfig.camZ.toFixed(1)}
                </span>
              </label>

              <label className="flex items-center gap-2">
                <span className="w-20 font-bold text-sky-100 shrink-0">Look Y</span>
                <input
                  type="range"
                  min={-2.0}
                  max={5.0}
                  step={0.1}
                  value={cameraConfig.lookY}
                  onChange={(e) =>
                    setCameraConfig((prev) => ({ ...prev, lookY: Number(e.target.value) }))
                  }
                  className="flex-1 accent-sky-400"
                />
                <span className="w-10 text-right font-mono-num font-bold text-sky-200 tabular-nums">
                  {cameraConfig.lookY.toFixed(1)}
                </span>
              </label>

              <label className="flex items-center gap-2">
                <span className="w-20 font-bold text-sky-100 shrink-0">Look Z</span>
                <input
                  type="range"
                  min={-18.0}
                  max={4.0}
                  step={0.5}
                  value={cameraConfig.lookZ}
                  onChange={(e) =>
                    setCameraConfig((prev) => ({ ...prev, lookZ: Number(e.target.value) }))
                  }
                  className="flex-1 accent-sky-400"
                />
                <span className="w-10 text-right font-mono-num font-bold text-sky-200 tabular-nums">
                  {cameraConfig.lookZ.toFixed(1)}
                </span>
              </label>

              <label className="flex items-center gap-2">
                <span className="w-20 font-bold text-sky-100 shrink-0">FOV</span>
                <input
                  type="range"
                  min={30}
                  max={65}
                  step={1}
                  value={cameraConfig.fov}
                  onChange={(e) =>
                    setCameraConfig((prev) => ({ ...prev, fov: Number(e.target.value) }))
                  }
                  className="flex-1 accent-sky-400"
                />
                <span className="w-10 text-right font-mono-num font-bold text-sky-200 tabular-nums">
                  {cameraConfig.fov}
                </span>
              </label>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <ImageButton
                label="Reset"
                variant="blue"
                size="sm"
                plates={plates}
                onClick={() => setCameraConfig({ ...DEFAULT_CAMERA_CONFIG })}
                className="flex-1 !min-w-0 !h-[38px]"
              />
              <ImageButton
                label="Done"
                variant="orange"
                size="sm"
                plates={plates}
                onClick={() => setShowCameraPanel(false)}
                className="flex-1 !min-w-0 !h-[38px]"
              />
            </div>
          </div>
        )}

        {/* ---------------- PAUSED OVERLAY ---------------- */}
        {gameState === 'PAUSED' && !showCameraPanel && (
          <div
            className="absolute inset-0 z-30 flex items-center justify-center bg-[#061126]/82 p-5"
            role="dialog"
            aria-modal="true"
            aria-label="Game Paused"
          >
            <div className="w-full max-w-sm rounded-3xl border-4 border-amber-300 bg-gradient-to-b from-[#1d4ed8] to-[#0f172a] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.8)] flex flex-col items-center text-center gap-4">
              <h2 className="font-display text-3xl font-bold text-white arcade-text-shadow">
                Paused
              </h2>
              <p className="text-sm font-bold text-sky-100 tabular-nums">
                Stage {hud.stage} · {hud.progressPct}% · Squad x{hud.squadCount}
              </p>
              <div className="flex flex-col items-center gap-3 w-full pt-1">
                <ImageButton
                  label="Resume"
                  variant="orange"
                  size="md"
                  plates={plates}
                  onClick={() => setGameState('PLAYING')}
                  className="w-full"
                />
                <ImageButton
                  label="Adjust Camera"
                  variant="blue"
                  size="md"
                  plates={plates}
                  onClick={() => setShowCameraPanel(true)}
                  className="w-full"
                />
                <ImageButton
                  label="Sprite Sheets"
                  variant="blue"
                  size="md"
                  plates={plates}
                  onClick={() => setShowAtlasModal(true)}
                  className="w-full"
                />
                <ImageButton
                  label={muted ? 'Sound Off' : 'Sound On'}
                  variant="blue"
                  size="md"
                  plates={plates}
                  onClick={handleToggleMute}
                  className="w-full"
                />
                <ImageButton
                  label="Home Merge Board"
                  variant="blue"
                  size="md"
                  plates={plates}
                  onClick={() => setGameState('TITLE_MENU')}
                  className="w-full"
                />
              </div>
            </div>
          </div>
        )}

        {/* ---------------- STAGE CLEARED SUMMARY ---------------- */}
        {gameState === 'ROUND_SUMMARY' && stageResult && (
          <div
            className="absolute inset-0 z-30 flex items-center justify-center bg-[#061126]/85 p-5"
            role="dialog"
            aria-modal="true"
            aria-label="Stage Cleared"
          >
            <div className="w-full max-w-sm rounded-3xl border-4 border-amber-300 bg-gradient-to-b from-[#1e40af] to-[#0f172a] p-6 shadow-[0_24px_64px_rgba(0,0,0,0.85)] flex flex-col items-center text-center gap-4">
              <SpriteAnimation key={`summary-${atlasRevision}`} atlas={atlases.duckTrooper} animationKey="leader" size={68} />
              <h2 className="font-display text-3xl font-bold text-amber-200 arcade-text-shadow">
                Stage {stageResult.stage} Cleared!
              </h2>

              <div className="w-full grid grid-cols-2 gap-2.5 rounded-2xl border-2 border-sky-300/35 bg-black/40 p-3.5 text-sm font-mono-num">
                <div>
                  <span className="text-xs text-sky-200 block">Coins Earned</span>
                  <span className="text-lg font-bold text-amber-300">
                    +{stageResult.coinsEarned}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-sky-200 block">Gems Earned</span>
                  <span className="text-lg font-bold text-sky-300">
                    +{stageResult.gemsEarned}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-sky-200 block">Foes Defeated</span>
                  <span className="text-base font-bold text-emerald-300">
                    {stageResult.enemiesDefeated}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-sky-200 block">Crates Claimed</span>
                  <span className="text-base font-bold text-sky-300">
                    {stageResult.cratesClaimed}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 w-full pt-1">
                <ImageButton
                  label={`Next Stage ${stageResult.stage + 1}`}
                  variant="orange"
                  size="md"
                  plates={plates}
                  icon={<PlayEmblem />}
                  onClick={() => startStage(stageResult.stage + 1)}
                  className="w-full"
                />
                <ImageButton
                  label="Home Merge Board"
                  variant="blue"
                  size="sm"
                  plates={plates}
                  onClick={() => {
                    setStage(stageResult.stage + 1);
                    setGameState('TITLE_MENU');
                  }}
                  className="w-full"
                />
              </div>
            </div>
          </div>
        )}

        {/* ---------------- GAME OVER MODAL ---------------- */}
        {gameState === 'GAME_OVER' && stageResult && (
          <div
            className="absolute inset-0 z-30 flex items-center justify-center bg-[#090d1a]/86 p-5"
            role="dialog"
            aria-modal="true"
            aria-label="Squad Defeated"
          >
            <div className="w-full max-w-sm rounded-3xl border-4 border-amber-300 bg-gradient-to-b from-[#991b1b] via-[#1e293b] to-[#0f172a] p-6 shadow-[0_24px_64px_rgba(0,0,0,0.9)] flex flex-col items-center text-center gap-4">
              <h2 className="font-display text-3xl font-bold text-white arcade-text-shadow">
                Squad Down!
              </h2>
              <p className="text-sm text-sky-100">
                The enemy chickens broke through on Stage {stageResult.stage}. Merge and upgrade your squad!
              </p>

              <div className="w-full grid grid-cols-2 gap-2.5 rounded-2xl border-2 border-amber-300/35 bg-black/45 p-3.5 text-sm font-mono-num">
                <div>
                  <span className="text-xs text-sky-200 block">Coins Earned</span>
                  <span className="text-lg font-bold text-amber-300">
                    +{stageResult.coinsEarned}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-sky-200 block">Foes Defeated</span>
                  <span className="text-lg font-bold text-white">
                    {stageResult.enemiesDefeated}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-3 w-full pt-1">
                <ImageButton
                  label="Play Again"
                  variant="orange"
                  size="md"
                  plates={plates}
                  icon={<PlayEmblem />}
                  onClick={() => startStage(stageResult.stage)}
                  className="w-full"
                />
                <ImageButton
                  label="Home Merge Board"
                  variant="blue"
                  size="sm"
                  plates={plates}
                  onClick={() => setGameState('TITLE_MENU')}
                  className="w-full"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ======================= SPRITE ATLAS MODAL ======================= */}
      {showAtlasModal && (
        <SpriteAtlasModal
          key={`atlas-${atlasRevision}`}
          atlases={atlases}
          plates={plates}
          onClose={() => setShowAtlasModal(false)}
        />
      )}
    </div>
  );
}
