export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'ROUND_SUMMARY' | 'GAME_OVER';

export type CrateRewardKind = 'duck1' | 'duck2' | 'duck3' | 'rate' | 'power';

export interface LaneCrateSpec {
  kind: CrateRewardKind;
  label: string;
}

export interface GridChickenUnit {
  id: string;
  level: number;
}

export interface MetaUpgrades {
  squadLevel: number;
  damageLevel: number;    // Left card: Bullet damage multiplier
  incomeLevel: number;    // Right card: Coin income multiplier
  fireRateLevel: number;  // Bonus rate upgrades
}

export interface HudSnapshot {
  stage: number;
  progressPct: number;
  stageCoins: number;
  totalCoins: number;
  squadCount: number;
  squadLevel: number;
  bossHpPct: number | null;
  bossActive: boolean;
  bannerText: string | null;
}

export interface StageResult {
  stage: number;
  cleared: boolean;
  coinsEarned: number;
  gemsEarned: number;
  enemiesDefeated: number;
  barrelsSmashed: number;
  cratesClaimed: number;
  finalSquad: number;
}

export interface TierStyleMeta {
  level: number;
  name: string;
  helmetHex: string;
  badgeBg: string;
  glowHex: string;
}

export const CHICKEN_TIERS: TierStyleMeta[] = [
  { level: 1, name: 'Recruit', helmetHex: '#38bdf8', badgeBg: '#0284c7', glowHex: '#bae6fd' },
  { level: 2, name: 'Trooper', helmetHex: '#2563eb', badgeBg: '#1d4ed8', glowHex: '#93c5fd' },
  { level: 3, name: 'Captain', helmetHex: '#f59e0b', badgeBg: '#d97706', glowHex: '#fde047' },
  { level: 4, name: 'Ranger', helmetHex: '#10b981', badgeBg: '#059669', glowHex: '#6ee7b7' },
  { level: 5, name: 'Blazer', helmetHex: '#ef4444', badgeBg: '#dc2626', glowHex: '#fca5a5' },
  { level: 6, name: 'Royal', helmetHex: '#a855f7', badgeBg: '#7e22ce', glowHex: '#e9d5ff' },
];

export function getTierMeta(level: number): TierStyleMeta {
  const idx = Math.max(0, Math.min(CHICKEN_TIERS.length - 1, level - 1));
  return CHICKEN_TIERS[idx];
}

export function getUpgradeCost(level: number, baseCost: number): number {
  return Math.round(baseCost * Math.pow(1.42, level));
}

export const DEFAULT_UNLOCKED_SLOTS = 4;
export const TOTAL_GRID_SLOTS = 16;

export function getSlotUnlockCost(unlockedCount: number): number {
  const costs = [
    0, 0, 0, 0,
    2000, 3000, 4500, 6000,
    8000, 11000, 15000, 20000,
    26000, 34000, 44000, 56000,
  ];
  return costs[unlockedCount] ?? 65000;
}

export function formatCompactCoins(amount: number): string {
  if (amount >= 1000000) {
    return `${(amount / 1000000).toFixed(1)}M`;
  }
  if (amount >= 1000) {
    const val = amount / 1000;
    return `${val >= 10 ? val.toFixed(0) : val.toFixed(1)}k`;
  }
  return String(Math.floor(amount));
}

export interface CameraConfig {
  camY: number;
  camZ: number;
  lookY: number;
  lookZ: number;
  fov: number;
}

export const DEFAULT_CAMERA_CONFIG: CameraConfig = {
  camY: 3.5,
  camZ: 13.0,
  lookY: 0.4,
  lookZ: -6.5,
  fov: 46,
};
