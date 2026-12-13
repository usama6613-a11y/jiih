import React, { useState } from 'react';
import { ProcessedPlates } from '../game/assets';
import { soundEngine } from '../game/audio';
import { formatCompactCoins, LaneCrateSpec } from '../game/types';
import {
  CameraEmblem,
  CircleImageButton,
  CoinEmblem,
  GearEmblem,
  GridEmblem,
  SoundEmblem,
} from './ImageButton';

interface MergeHomeOverlayProps {
  stage: number;
  totalCoins: number;
  gems: number;
  activeSquadCount: number;
  laneDeck: LaneCrateSpec[];
  damageMult: number;
  incomeMult: number;
  dmgCost: number;
  chickenCost: number;
  incomeCost: number;
  canMergeAny: boolean;
  rerollCount: number;
  hasEmptySlot: boolean;
  plates: ProcessedPlates;
  muted: boolean;
  onToggleMute: () => void;
  onOpenCamera: () => void;
  onOpenSprites: () => void;
  onBuyChicken: () => void;
  onUpgradeDamage: () => void;
  onUpgradeIncome: () => void;
  onMergeAll: () => void;
  onReroll: () => void;
  onBattle: () => void;
}

const GemEmblem: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M6.5 4H17.5L21 9.5L12 20.5L3 9.5L6.5 4Z"
      fill="#38BDF8"
      stroke="#0C4A6E"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path d="M6.5 4L9 9.5L12 20.5L15 9.5L17.5 4" stroke="#E0F2FE" strokeWidth="1.3" />
    <path d="M3 9.5H21" stroke="#BAE6FD" strokeWidth="1.3" />
  </svg>
);

const ShopBasketEmblem: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
    <path
      d="M8 15L12 31H28L32 15H8Z"
      fill="#0284C7"
      stroke="#0F172A"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <path d="M12 15L15 8H25L28 15" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M14 19L26 27M26 19L14 27" stroke="#BAE6FD" strokeWidth="2" strokeLinecap="round" />
    <circle cx="20" cy="12" r="3" fill="#C084FC" stroke="#581C87" strokeWidth="1.5" />
    <circle cx="16" cy="14" r="2.5" fill="#E879F9" />
    <circle cx="24" cy="14" r="2.5" fill="#38BDF8" />
  </svg>
);

const SwordsEmblem: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M5 19L9 15M6 14L10 18M9 15L19 5L19 8L11 16"
      stroke="#FFFBEB"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M19 19L15 15M18 14L14 18M15 15L5 5L5 8L13 16"
      stroke="#FEF08A"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const BlasterEmblem: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => (
  <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
    <path d="M18 10L23 5L28 10H24V14H22V10H18Z" fill="#4ADE80" stroke="#052E16" strokeWidth="1.2" />
    <rect x="8" y="16" width="18" height="11" rx="3.5" fill="#2563EB" stroke="#0F172A" strokeWidth="2.2" />
    <rect x="23" y="18" width="9" height="7" rx="2" fill="#FBBF24" stroke="#0F172A" strokeWidth="2" />
    <rect x="12" y="25" width="6" height="9" rx="1.8" fill="#1D4ED8" stroke="#0F172A" strokeWidth="1.8" />
    <circle cx="15" cy="21.5" r="2.8" fill="#FEF08A" />
  </svg>
);

const BabyDuckEmblem: React.FC<{ className?: string }> = ({ className = 'w-12 h-12' }) => (
  <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
    {/* Soft Glow */}
    <circle cx="24" cy="24" r="20" fill="rgba(255,255,255,0.18)" />
    {/* Plump White Baby Duck Body */}
    <ellipse cx="24" cy="29" rx="11" ry="10" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.2" />
    {/* Round Head */}
    <circle cx="24" cy="18" r="9" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.2" />
    {/* Cute Eye */}
    <circle cx="21" cy="17" r="1.6" fill="#0F172A" />
    {/* Orange Beak */}
    <ellipse cx="27" cy="19" rx="3.4" ry="2.2" fill="#FB923C" stroke="#7C2D12" strokeWidth="1.4" />
    {/* Little Orange Feet */}
    <ellipse cx="20" cy="38" rx="3.2" ry="1.6" fill="#FB923C" stroke="#7C2D12" strokeWidth="1.2" />
    <ellipse cx="27" cy="38" rx="3.2" ry="1.6" fill="#FB923C" stroke="#7C2D12" strokeWidth="1.2" />
    {/* Plus Badge */}
    <g transform="translate(26, 26)">
      <rect x="0" y="0" width="14" height="14" rx="4" fill="#22C55E" stroke="#052E16" strokeWidth="1.6" />
      <path d="M7 3V11M3 7H11" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  </svg>
);

const CoinStackEmblem: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => (
  <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
    {/* Up green arrows */}
    <path d="M28 14L32 10L36 14H34V18H30V14H28Z" fill="#4ADE80" stroke="#052E16" strokeWidth="1.2" />
    <path d="M28 22L32 18L36 22H34V26H30V22H28Z" fill="#4ADE80" stroke="#052E16" strokeWidth="1.2" />
    {/* Gold coins stack */}
    <ellipse cx="18" cy="14" rx="10" ry="3.8" fill="#FDE047" stroke="#78350F" strokeWidth="2" />
    <path d="M8 14V19C8 21.1 12.5 22.8 18 22.8C23.5 22.8 28 21.1 28 19V14" fill="#F59E0B" stroke="#78350F" strokeWidth="2" />
    <path d="M8 19V24C8 26.1 12.5 27.8 18 27.8C23.5 27.8 28 26.1 28 24V19" fill="#D97706" stroke="#78350F" strokeWidth="2" />
    <path d="M8 24V29C8 31.1 12.5 32.8 18 32.8C23.5 32.8 28 31.1 28 29V24" fill="#B45309" stroke="#78350F" strokeWidth="2" />
  </svg>
);

export const MergeHomeOverlay: React.FC<MergeHomeOverlayProps> = ({
  stage,
  totalCoins,
  gems,
  activeSquadCount,
  laneDeck,
  damageMult,
  incomeMult,
  dmgCost,
  chickenCost,
  incomeCost,
  canMergeAny,
  rerollCount,
  hasEmptySlot,
  plates,
  muted,
  onToggleMute,
  onOpenCamera,
  onOpenSprites,
  onBuyChicken,
  onUpgradeDamage,
  onUpgradeIncome,
  onMergeAll,
  onReroll,
  onBattle,
}) => {
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3">
      {/* ---------------- TOP BAR: SETTINGS + SHOP + COINS / GEMS (matching frame_01!) ---------------- */}
      <div className="pointer-events-auto relative flex items-start justify-between gap-2">
        <div className="flex flex-col items-center gap-1.5">
          <CircleImageButton
            label="Settings"
            plates={plates}
            size={42}
            icon={<GearEmblem className="w-5 h-5" />}
            onClick={() => setShowSettingsMenu((s) => !s)}
          />
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowSettingsMenu(true);
            }}
            className="flex flex-col items-center cursor-pointer group active:scale-95"
          >
            <ShopBasketEmblem className="w-9 h-9 drop-shadow-[0_4px_8px_rgba(0,0,0,0.5)]" />
            <span className="font-display text-[10px] font-bold text-white arcade-text-shadow -mt-1 tracking-wide">
              Shop
            </span>
          </button>
        </div>

        {/* Top Center: Stage & Squad Count */}
        <div className="rounded-2xl bg-[#091734]/85 border-2 border-sky-300/60 px-3 py-1 shadow-md text-center">
          <span className="font-display text-xs font-bold text-amber-300 tracking-wider">
            STAGE {stage}
          </span>
          <span className="block text-[10px] font-bold text-sky-100 tabular-nums">
            Squad: {activeSquadCount}
          </span>
        </div>

        {/* Top-Right: Gold Coins pill & Blue Gems pill (exact match to video!) */}
        <div className="flex flex-col items-end gap-1.5">
          {/* Gold Coin Pill */}
          <div className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#0284c7] to-[#0369a1] border-2 border-white/85 pl-1 pr-1.5 py-0.5 shadow-lg min-w-[98px] justify-between">
            <CoinEmblem className="w-6 h-6 shrink-0" />
            <span className="font-display text-sm font-bold text-white arcade-text-shadow tabular-nums pr-1">
              {formatCompactCoins(totalCoins)}
            </span>
            <span className="w-4 h-4 rounded-full bg-emerald-500 border border-emerald-950 flex items-center justify-center font-bold text-[11px] text-white leading-none shadow">
              +
            </span>
          </div>

          {/* Blue Gem Pill */}
          <div className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#0284c7] to-[#0369a1] border-2 border-white/85 pl-1.5 pr-1.5 py-0.5 shadow-lg min-w-[98px] justify-between">
            <GemEmblem className="w-5 h-5 shrink-0" />
            <span className="font-display text-sm font-bold text-white arcade-text-shadow tabular-nums pr-1">
              {gems}
            </span>
            <span className="w-4 h-4 rounded-full bg-emerald-500 border border-emerald-950 flex items-center justify-center font-bold text-[11px] text-white leading-none shadow">
              +
            </span>
          </div>
        </div>

        {/* Settings Dropdown */}
        {showSettingsMenu && (
          <div
            className="absolute top-12 left-0 z-40 w-48 rounded-2xl border-2 border-amber-300 bg-[#0d1f44] p-2 shadow-2xl flex flex-col gap-1.5"
            role="menu"
          >
            <button
              type="button"
              onClick={() => {
                setShowSettingsMenu(false);
                onOpenCamera();
              }}
              className="flex items-center gap-2 rounded-xl bg-sky-700/60 hover:bg-sky-600/80 px-3 py-2 text-xs font-bold text-white cursor-pointer min-h-[40px]"
            >
              <CameraEmblem className="w-4 h-4" />
              <span>Camera Settings</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowSettingsMenu(false);
                onOpenSprites();
              }}
              className="flex items-center gap-2 rounded-xl bg-sky-700/60 hover:bg-sky-600/80 px-3 py-2 text-xs font-bold text-white cursor-pointer min-h-[40px]"
            >
              <GridEmblem className="w-4 h-4" />
              <span>Sprite Sheets</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleMute()}
              className="flex items-center gap-2 rounded-xl bg-sky-700/60 hover:bg-sky-600/80 px-3 py-2 text-xs font-bold text-white cursor-pointer min-h-[40px]"
            >
              <SoundEmblem muted={muted} className="w-4 h-4" />
              <span>{muted ? 'Unmute Sound' : 'Mute Sound'}</span>
            </button>
          </div>
        )}
      </div>

      {/* ---------------- CENTER STAGE IS 100% 3D ROAD! (transparent for direct pointer interaction) ---------------- */}
      <div className="flex-1 pointer-events-none" />

      {/* ---------------- BOTTOM CONTROLS: 3 ACTION BUTTONS + 3 UPGRADE CARDS (exact video match!) ---------------- */}
      <div className="pointer-events-auto flex flex-col gap-2">
        {/* Upcoming Crate Addons Pill Strip */}
        <div
          key={rerollCount}
          className="mx-auto flex items-center gap-1.5 rounded-full bg-[#091734]/85 border border-sky-300/45 px-3 py-0.5 shadow-md"
        >
          <span className="text-[10px] font-extrabold uppercase tracking-wide text-sky-200">
            Next Crates:
          </span>
          {laneDeck.slice(0, 4).map((item, i) => (
            <span
              key={`${item.kind}-${i}`}
              className="rounded-md bg-sky-600/90 border border-sky-200/70 px-1.5 py-0.5 font-display text-[10px] font-bold text-amber-200 leading-none"
            >
              {item.label}
            </span>
          ))}
        </div>

        {/* 3 Middle Action Buttons: REROLL · BATTLE · MERGE */}
        <div className="grid grid-cols-12 gap-2 items-center">
          {/* REROLL (silver/grey bevel button on left) */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onReroll();
            }}
            className="col-span-3 h-[46px] rounded-xl bg-gradient-to-b from-[#94a3b8] via-[#64748b] to-[#475569] border-2 border-white/90 shadow-[0_4px_0_#334155,0_6px_12px_rgba(0,0,0,0.45)] active:translate-y-0.5 flex items-center justify-center cursor-pointer hover:brightness-110"
          >
            <span className="font-display text-sm font-bold tracking-wide text-white arcade-text-shadow">
              REROLL
            </span>
          </button>

          {/* BATTLE (Large glowing gold/yellow button in center with swords!) */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onBattle();
            }}
            className="col-span-6 h-[52px] rounded-2xl bg-gradient-to-b from-[#fde047] via-[#f59e0b] to-[#d97706] border-2 border-white shadow-[0_5px_0_#92400e,0_8px_16px_rgba(0,0,0,0.5)] active:translate-y-0.5 flex items-center justify-center gap-2 cursor-pointer hover:brightness-105"
          >
            <SwordsEmblem className="w-6 h-6" />
            <span className="font-display text-2xl font-bold tracking-wider text-white arcade-text-shadow">
              BATTLE
            </span>
          </button>

          {/* MERGE (Bright blue button on right) */}
          <button
            type="button"
            onClick={() => {
              if (!canMergeAny) return;
              onMergeAll();
            }}
            disabled={!canMergeAny}
            className={`col-span-3 h-[46px] rounded-xl bg-gradient-to-b from-[#38bdf8] via-[#0284c7] to-[#1d4ed8] border-2 border-white/90 shadow-[0_4px_0_#1e3a8a,0_6px_12px_rgba(0,0,0,0.45)] flex items-center justify-center transition-all ${
              canMergeAny
                ? 'cursor-pointer hover:brightness-110 active:translate-y-0.5'
                : 'opacity-55 cursor-not-allowed'
            }`}
          >
            <span className="font-display text-sm font-bold tracking-wide text-white arcade-text-shadow">
              MERGE
            </span>
          </button>
        </div>

        {/* 3 Bottom Cards: DAMAGE (Green) · DUCK (Purple) · INCOME (Amber) */}
        <div className="grid grid-cols-3 gap-2">
          {/* LEFT: DAMAGE */}
          <button
            type="button"
            onClick={() => {
              if (totalCoins < dmgCost) return;
              soundEngine.playUpgrade();
              onUpgradeDamage();
            }}
            disabled={totalCoins < dmgCost}
            className={`rounded-2xl border-2 border-emerald-300/80 bg-gradient-to-b from-[#15803d] via-[#166534] to-[#14532d] p-1.5 shadow-[0_5px_0_#052e16] flex flex-col items-center justify-between gap-1 transition-all ${
              totalCoins >= dmgCost
                ? 'cursor-pointer hover:brightness-105 active:translate-y-0.5'
                : 'opacity-65 cursor-not-allowed'
            }`}
          >
            <span className="font-display text-[11px] font-bold tracking-wider text-white arcade-text-shadow">
              DAMAGE
            </span>
            <div className="relative flex flex-col items-center">
              <BlasterEmblem className="w-10 h-10" />
              <span className="font-display text-sm font-bold text-white arcade-text-shadow tabular-nums -mt-1">
                x{damageMult.toFixed(2)}
              </span>
            </div>
            <div className="w-full rounded-xl bg-[#052e16]/80 border border-emerald-300/60 py-1 px-1 flex flex-col items-center">
              <span className="font-display text-[10px] font-bold text-white leading-none">
                UPGRADE
              </span>
              <span className="mt-0.5 flex items-center gap-0.5 text-[11px] font-bold text-amber-200 tabular-nums leading-none">
                <CoinEmblem className="w-3.5 h-3.5" />
                {formatCompactCoins(dmgCost)}
              </span>
            </div>
          </button>

          {/* CENTER: DUCK (Spawns Lv1 duck onto 3D road slot!) */}
          <button
            type="button"
            onClick={() => {
              if (totalCoins < chickenCost || !hasEmptySlot) return;
              onBuyChicken();
            }}
            disabled={totalCoins < chickenCost || !hasEmptySlot}
            className={`rounded-2xl border-2 border-fuchsia-300/80 bg-gradient-to-b from-[#9333ea] via-[#7e22ce] to-[#581c87] p-1.5 shadow-[0_5px_0_#3b0764] flex flex-col items-center justify-between gap-1 transition-all ${
              totalCoins >= chickenCost && hasEmptySlot
                ? 'cursor-pointer hover:brightness-105 active:translate-y-0.5'
                : 'opacity-65 cursor-not-allowed'
            }`}
          >
            <span className="font-display text-[11px] font-bold tracking-wider text-white arcade-text-shadow">
              DUCK
            </span>
            <div className="relative flex items-center justify-center">
              <BabyDuckEmblem className="w-12 h-12 drop-shadow" />
            </div>
            <div
              className={`w-full rounded-xl border py-1 px-1 flex flex-col items-center ${
                totalCoins >= chickenCost && hasEmptySlot
                  ? 'bg-emerald-500 border-emerald-950 shadow'
                  : 'bg-purple-950/75 border-fuchsia-300/60'
              }`}
            >
              <span className="font-display text-[10px] font-bold text-white leading-none">
                {hasEmptySlot ? 'UPGRADE' : 'GRID FULL'}
              </span>
              <span className="mt-0.5 flex items-center gap-0.5 text-[11px] font-bold text-amber-200 tabular-nums leading-none">
                <CoinEmblem className="w-3.5 h-3.5" />
                {formatCompactCoins(chickenCost)}
              </span>
            </div>
          </button>

          {/* RIGHT: INCOME */}
          <button
            type="button"
            onClick={() => {
              if (totalCoins < incomeCost) return;
              soundEngine.playUpgrade();
              onUpgradeIncome();
            }}
            disabled={totalCoins < incomeCost}
            className={`rounded-2xl border-2 border-amber-300/80 bg-gradient-to-b from-[#d97706] via-[#b45309] to-[#78350f] p-1.5 shadow-[0_5px_0_#451a03] flex flex-col items-center justify-between gap-1 transition-all ${
              totalCoins >= incomeCost
                ? 'cursor-pointer hover:brightness-105 active:translate-y-0.5'
                : 'opacity-65 cursor-not-allowed'
            }`}
          >
            <span className="font-display text-[11px] font-bold tracking-wider text-white arcade-text-shadow">
              INCOME
            </span>
            <div className="relative flex flex-col items-center">
              <CoinStackEmblem className="w-10 h-10" />
              <span className="font-display text-sm font-bold text-white arcade-text-shadow tabular-nums -mt-1">
                x{incomeMult.toFixed(1)}
              </span>
            </div>
            <div className="w-full rounded-xl bg-[#451a03]/80 border border-amber-300/60 py-1 px-1 flex flex-col items-center">
              <span className="font-display text-[10px] font-bold text-white leading-none">
                UPGRADE
              </span>
              <span className="mt-0.5 flex items-center gap-0.5 text-[11px] font-bold text-amber-200 tabular-nums leading-none">
                <CoinEmblem className="w-3.5 h-3.5" />
                {formatCompactCoins(incomeCost)}
              </span>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
