import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from '../game/audio';
import { PuppetRigTextures, SpriteAtlasPack, SpriteSheetAtlas } from '../game/spriteSheets';
import {
  CameraConfig,
  CHICKEN_TIERS,
  CrateRewardKind,
  GameState,
  getSlotUnlockCost,
  getTierMeta,
  GridChickenUnit,
  HudSnapshot,
  LaneCrateSpec,
  MetaUpgrades,
  StageResult,
  TOTAL_GRID_SLOTS,
} from '../game/types';

interface GameCanvasProps {
  gameState: GameState;
  stage: number;
  runToken: number;
  upgrades: MetaUpgrades;
  squadUnits: GridChickenUnit[];
  gridSlots: (GridChickenUnit | null)[];
  unlockedSlots: number;
  hiredCaptain: boolean;
  laneDeck: LaneCrateSpec[];
  incomeMult: number;
  totalCoins: number;
  gems: number;
  atlases: SpriteAtlasPack;
  atlasRevision: number;
  cameraConfig: CameraConfig;
  onHudUpdate: (hud: HudSnapshot) => void;
  onCoinsEarned: (delta: number) => void;
  onStageEnd: (result: StageResult) => void;
  onUnlockSlot: () => void;
  onSwapOrMerge: (fromIdx: number, toIdx: number) => void;
  onHireCaptain: () => void;
}

const TRACER_COLORS = [0x38bdf8, 0xfde047, 0xf472b6, 0xfb923c, 0x4ade80];
const LANE_MIN_X = -2.75;
const LANE_MAX_X = 2.65;
const LEFT_PROP_X = -2.25;
const PLAYER_Z = 4.1;

// 16 Squad Slots placed on the 3D road in 4 columns
export interface RoadSlotCoord {
  idx: number;
  x: number;
  z: number;
  isTopRow: boolean;
}

export const ROAD_SLOT_COORDS: RoadSlotCoord[] = Array.from({ length: TOTAL_GRID_SLOTS }, (_, idx) => {
  const col = idx % 4; // 0, 1, 2, 3
  const row = Math.floor(idx / 4); // 0, 1, 2, 3
  return {
    idx,
    x: -1.5 + col * 1.0, // -1.5, -0.5, 0.5, 1.5
    z: -4.3 + row * 1.2, // -4.3 (yellow dashed), -3.1, -1.9, -0.7
    isTopRow: row === 0,
  };
});

export const HIRE_SLOT_COORD = { x: 0, z: -5.8 };

function createStationaryRoadTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d')!;

  const roadGrad = ctx.createLinearGradient(0, 0, 512, 0);
  roadGrad.addColorStop(0, '#465a78');
  roadGrad.addColorStop(0.12, '#556a8b');
  roadGrad.addColorStop(0.5, '#5a7092');
  roadGrad.addColorStop(0.88, '#556a8b');
  roadGrad.addColorStop(1, '#465a78');
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, 0, 512, 1024);

  for (let i = 0; i < 1600; i++) {
    const gx = (i * 73) % 490 + 11;
    const gy = (i * 197) % 1024;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(15,23,42,0.06)';
    ctx.fillRect(gx, gy, 3, 4);
  }

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(10, 0, 14, 1024);
  ctx.fillRect(488, 0, 14, 1024);

  // Center dashed yellow line
  ctx.fillStyle = '#fde047';
  for (let y = 28; y < 1024; y += 156) {
    ctx.fillRect(248, y, 16, 96);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 5);
  return tex;
}

function createSidewalkTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ede3d5';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#d6c8b6';
  ctx.lineWidth = 4;
  for (let y = 0; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 18);
  return tex;
}

function createSoftShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(15, 23, 42, 0.45)');
  g.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTracerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 192);

  // Outer vibrant energy bloom
  const aura = ctx.createLinearGradient(0, 10, 0, 190);
  aura.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  aura.addColorStop(0.3, 'rgba(255, 255, 255, 0.7)');
  aura.addColorStop(0.8, 'rgba(255, 255, 255, 0.18)');
  aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.ellipse(32, 28, 22, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(10, 28);
  ctx.lineTo(54, 28);
  ctx.lineTo(39, 190);
  ctx.lineTo(25, 190);
  ctx.closePath();
  ctx.fill();

  // Intense hot white core
  const core = ctx.createLinearGradient(0, 12, 0, 140);
  core.addColorStop(0, 'rgba(255, 255, 255, 1)');
  core.addColorStop(0.4, 'rgba(255, 255, 255, 0.95)');
  core.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.ellipse(32, 24, 12, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(20, 24);
  ctx.lineTo(44, 24);
  ctx.lineTo(35, 140);
  ctx.lineTo(29, 140);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSmokePuffTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  // Volumetric puffy cartoon smoke with multi-lobed soft shading
  const lobes = [
    { x: 64, y: 64, r: 38, col: '#f1f5f9', shade: '#cbd5e1' },
    { x: 42, y: 70, r: 28, col: '#e2e8f0', shade: '#94a3b8' },
    { x: 86, y: 70, r: 28, col: '#e2e8f0', shade: '#94a3b8' },
    { x: 48, y: 46, r: 26, col: '#f8fafc', shade: '#cbd5e1' },
    { x: 80, y: 46, r: 26, col: '#f8fafc', shade: '#cbd5e1' },
    { x: 64, y: 38, r: 24, col: '#ffffff', shade: '#e2e8f0' },
  ];

  for (const l of lobes) {
    const g = ctx.createRadialGradient(l.x - l.r * 0.15, l.y - l.r * 0.25, l.r * 0.1, l.x, l.y, l.r);
    g.addColorStop(0, l.col);
    g.addColorStop(0.7, l.shade);
    g.addColorStop(1, 'rgba(148, 163, 184, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFireSparkTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);

  // Hot fiery combustion spark with intense white/yellow core
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.28, 'rgba(254, 240, 138, 0.95)');
  g.addColorStop(0.65, 'rgba(249, 115, 22, 0.85)');
  g.addColorStop(1, 'rgba(220, 38, 38, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(32, 32, 30, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMuzzleFlashTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);

  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.35, 'rgba(254, 240, 138, 0.95)');
  g.addColorStop(0.72, 'rgba(249, 115, 22, 0.6)');
  g.addColorStop(1, 'rgba(239, 68, 68, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(32, 32, 28, 0, Math.PI * 2);
  ctx.fill();

  // 4-point star flare
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(32, 32, 28, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(32, 32, 4.5, 28, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlitterTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 32, 32);

  const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.4, 'rgba(254, 240, 138, 0.85)');
  g.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(16, 16, 14, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCratePlaqueTexture(text: string): { texture: THREE.CanvasTexture; update: (text: string) => void } {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 144;
  const ctx = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const update = (nextText: string) => {
    ctx.clearRect(0, 0, 256, 144);

    // Glossy royal blue gradient with rounded corners
    const g = ctx.createLinearGradient(0, 8, 0, 136);
    g.addColorStop(0, '#0284c7');
    g.addColorStop(0.5, '#0369a1');
    g.addColorStop(1, '#075985');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(8, 8, 240, 128, 22);
    ctx.fill();

    // Metallic golden / cyan border
    const borderGrad = ctx.createLinearGradient(8, 8, 248, 136);
    borderGrad.addColorStop(0, '#fef08a');
    borderGrad.addColorStop(0.4, '#38bdf8');
    borderGrad.addColorStop(1, '#fde047');
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 6;
    ctx.stroke();

    // Glossy top specular highlight
    const specGrad = ctx.createLinearGradient(0, 14, 0, 70);
    specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
    specGrad.addColorStop(1, 'rgba(255, 255, 255, 0.05)');
    ctx.fillStyle = specGrad;
    ctx.beginPath();
    ctx.roundRect(14, 14, 228, 52, [16, 16, 6, 6]);
    ctx.fill();

    // Text (e.g. +1, +2, +3, +RATE, x2)
    ctx.font = '900 66px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#082f49';
    ctx.strokeText(nextText, 128, 74);

    const textGrad = ctx.createLinearGradient(0, 40, 0, 105);
    textGrad.addColorStop(0, '#ffffff');
    textGrad.addColorStop(0.45, '#fef08a');
    textGrad.addColorStop(1, '#facc15');
    ctx.fillStyle = textGrad;
    ctx.fillText(nextText, 128, 74);

    tex.needsUpdate = true;
  };

  update(text);
  return { texture: tex, update };
}

function createStarTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 3;
  ctx.beginPath();
  const cx = 32;
  const cy = 32;
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 24 : 10;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSpriteSheetTexture(atlas: SpriteSheetAtlas): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(atlas.canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.repeat.set(1 / atlas.cols, 1 / atlas.rows);
  return tex;
}

function setAtlasFrame(
  tex: THREE.CanvasTexture,
  atlas: SpriteSheetAtlas,
  row: number,
  col: number,
  flipX = false
) {
  const c = ((col % atlas.cols) + atlas.cols) % atlas.cols;
  const rx = flipX ? -1 / atlas.cols : 1 / atlas.cols;
  if (tex.repeat.x !== rx) {
    tex.repeat.x = rx;
  }
  const ox = flipX ? (c + 1) / atlas.cols : c / atlas.cols;
  tex.offset.set(ox, 1 - (row + 1) / atlas.rows);
}

function makeLabelTexture(
  text: string,
  bg: string | null,
  stroke: string,
  fill: string,
  w = 256,
  h = 128,
  withBadgeIcon = false
) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const update = (nextText: string) => {
    ctx.clearRect(0, 0, w, h);
    if (bg) {
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(12, 16, w - 24, h - 32, 18);
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    if (withBadgeIcon) {
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(26, h / 2 - 19, 38, 38, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      const cx = 45;
      const cy = h / 2;
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 11 : 5;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.font = `700 ${Math.round(h * 0.56)}px Fredoka, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = stroke;
    const tx = withBadgeIcon ? w / 2 + 18 : w / 2;
    ctx.strokeText(nextText, tx, h / 2 + 2);
    ctx.fillStyle = fill;
    ctx.fillText(nextText, tx, h / 2 + 2);
    tex.needsUpdate = true;
  };

  update(text);
  return { texture: tex, update };
}

// ---------------- 3D ROAD SLOT TILE TEXTURE GENERATORS ----------------
function createRoadSlotPadTexture(
  kind: 'empty' | 'yellowDashed' | 'greenUnlock' | 'hireCaptain',
  tierColor?: string,
  costText?: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 256);

  if (kind === 'hireCaptain') {
    // Yellow dashed border with dark translucent center on road
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.beginPath();
    ctx.roundRect(14, 14, 228, 228, 36);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 12;
    ctx.setLineDash([20, 14]);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (kind === 'yellowDashed') {
    // Top squad row: yellow dashed rounded border
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.beginPath();
    ctx.roundRect(14, 14, 228, 228, 36);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 12;
    ctx.setLineDash([20, 14]);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (kind === 'greenUnlock') {
    // The NEXT unlockable slot: green dashed border + glowing + + coin cost pill!
    ctx.fillStyle = 'rgba(5, 46, 22, 0.75)';
    ctx.beginPath();
    ctx.roundRect(14, 14, 228, 228, 36);
    ctx.fill();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 12;
    ctx.setLineDash([20, 14]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Bright green 3D + cross in center
    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#052e16';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(108, 48, 40, 96, 12);
    ctx.roundRect(80, 76, 96, 40, 12);
    ctx.fill();
    ctx.stroke();

    // Cost Pill at bottom
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(32, 172, 192, 60, 30);
    ctx.fill();
    ctx.stroke();

    // Small coin icon
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(68, 202, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px Fredoka, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(costText ?? '2000', 100, 204);
  } else {
    // Regular squad slot: If chicken is on it, render glowing neon border matching its tier!
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.beginPath();
    ctx.roundRect(14, 14, 228, 228, 36);
    ctx.fill();

    const borderColor = tierColor ?? 'rgba(148, 163, 184, 0.55)';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = tierColor ? 14 : 7;
    ctx.stroke();

    if (tierColor) {
      // Soft ambient glow ring inside
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(26, 26, 204, 204, 28);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  gameState,
  stage,
  runToken,
  upgrades,
  squadUnits,
  gridSlots,
  unlockedSlots,
  hiredCaptain,
  laneDeck,
  incomeMult,
  totalCoins,
  gems,
  atlases,
  atlasRevision,
  cameraConfig,
  onHudUpdate,
  onCoinsEarned,
  onStageEnd,
  onUnlockSlot,
  onSwapOrMerge,
  onHireCaptain,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const gameStateRef = useRef(gameState);
  const stageRef = useRef(stage);
  const upgradesRef = useRef(upgrades);
  const squadUnitsRef = useRef(squadUnits);
  const gridSlotsRef = useRef(gridSlots);
  const unlockedSlotsRef = useRef(unlockedSlots);
  const hiredCaptainRef = useRef(hiredCaptain);
  const laneDeckRef = useRef(laneDeck);
  const incomeMultRef = useRef(incomeMult);
  const totalCoinsRef = useRef(totalCoins);
  const gemsRef = useRef(gems);
  const cameraConfigRef = useRef(cameraConfig);
  const callbacksRef = useRef({
    onHudUpdate,
    onCoinsEarned,
    onStageEnd,
    onUnlockSlot,
    onSwapOrMerge,
    onHireCaptain,
  });
  const studioTexSetRef = useRef<Set<THREE.CanvasTexture>>(new Set());

  useEffect(() => {
    if (atlasRevision === 0) return;
    for (const tex of studioTexSetRef.current) {
      tex.needsUpdate = true;
    }
  }, [atlasRevision]);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  useEffect(() => {
    upgradesRef.current = upgrades;
  }, [upgrades]);

  useEffect(() => {
    squadUnitsRef.current = squadUnits;
  }, [squadUnits]);

  useEffect(() => {
    gridSlotsRef.current = gridSlots;
  }, [gridSlots]);

  useEffect(() => {
    unlockedSlotsRef.current = unlockedSlots;
  }, [unlockedSlots]);

  useEffect(() => {
    hiredCaptainRef.current = hiredCaptain;
  }, [hiredCaptain]);

  useEffect(() => {
    laneDeckRef.current = laneDeck;
  }, [laneDeck]);

  useEffect(() => {
    incomeMultRef.current = incomeMult;
  }, [incomeMult]);

  useEffect(() => {
    totalCoinsRef.current = totalCoins;
  }, [totalCoins]);

  useEffect(() => {
    gemsRef.current = gems;
  }, [gems]);

  useEffect(() => {
    cameraConfigRef.current = cameraConfig;
  }, [cameraConfig]);

  useEffect(() => {
    callbacksRef.current = {
      onHudUpdate,
      onCoinsEarned,
      onStageEnd,
      onUnlockSlot,
      onSwapOrMerge,
      onHireCaptain,
    };
  }, [onHudUpdate, onCoinsEarned, onStageEnd, onUnlockSlot, onSwapOrMerge, onHireCaptain]);

  const resetSignalRef = useRef(0);
  useEffect(() => {
    resetSignalRef.current += 1;
  }, [runToken, stage]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x7dd3fc);
    scene.fog = new THREE.Fog(0x93c5fd, 36, 90);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const width = container.clientWidth || 540;
    const height = container.clientHeight || 960;
    const initCam = cameraConfigRef.current;
    const camera = new THREE.PerspectiveCamera(initCam.fov, width / height, 0.2, 130);
    camera.position.set(0, 8.8, 6.4);
    camera.lookAt(0, 0, -1.4);
    renderer.setSize(width, height, false);

    // 3-Point Studio Coastal Daylight Lighting
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x475569, 1.25);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff6e5, 1.95);
    sun.position.set(-10, 18, 12);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 2.6;
    sun.shadow.camera.left = -12;
    sun.shadow.camera.right = 12;
    sun.shadow.camera.top = 18;
    sun.shadow.camera.bottom = -16;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 48;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);

    const rim = new THREE.DirectionalLight(0x7dd3fc, 0.85);
    rim.position.set(10, 7, -14);
    scene.add(rim);

    // ==================== 100% STATIONARY ROAD & SCENERY ====================
    const disposables: Array<{ dispose: () => void }> = [];
    const roadTex = createStationaryRoadTexture();
    const sidewalkTex = createSidewalkTexture();
    const shadowTex = createSoftShadowTexture();
    const tracerTex = createTracerTexture();
    const starTex = createStarTexture();
    const smokePuffTex = createSmokePuffTexture();
    const fireSparkTex = createFireSparkTexture();
    const muzzleFlashTex = createMuzzleFlashTexture();
    const glitterTex = createGlitterTexture();
    roadTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    disposables.push(
      roadTex,
      sidewalkTex,
      shadowTex,
      tracerTex,
      starTex,
      smokePuffTex,
      fireSparkTex,
      muzzleFlashTex,
      glitterTex
    );

    // Main Road Asphalt (Stationary!)
    const roadGeo = new THREE.PlaneGeometry(8.2, 100);
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.76,
      metalness: 0.05,
    });
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(0, 0, -34);
    roadMesh.receiveShadow = true;
    scene.add(roadMesh);
    disposables.push(roadGeo, roadMat);

    // Left & Right Sidewalks (Stationary!)
    const swGeo = new THREE.BoxGeometry(3.8, 0.34, 100);
    const swMat = new THREE.MeshStandardMaterial({
      map: sidewalkTex,
      roughness: 0.8,
      metalness: 0.04,
    });
    const leftSidewalk = new THREE.Mesh(swGeo, swMat);
    leftSidewalk.position.set(-6.0, 0.14, -34);
    leftSidewalk.receiveShadow = true;
    scene.add(leftSidewalk);

    const rightSidewalk = new THREE.Mesh(swGeo, swMat);
    rightSidewalk.position.set(6.0, 0.14, -34);
    rightSidewalk.receiveShadow = true;
    scene.add(rightSidewalk);
    disposables.push(swGeo, swMat);

    // Left Park Grass & Right Sparkling Sea
    const grassGeo = new THREE.PlaneGeometry(40, 110);
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.9 });
    const grass = new THREE.Mesh(grassGeo, grassMat);
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(-24, -0.05, -34);
    scene.add(grass);

    const seaGeo = new THREE.PlaneGeometry(60, 110);
    const seaMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      roughness: 0.18,
      metalness: 0.08,
    });
    const sea = new THREE.Mesh(seaGeo, seaMat);
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(36, -0.2, -34);
    scene.add(sea);
    disposables.push(grassGeo, grassMat, seaGeo, seaMat);

    // Center Orange & White Highway Barriers (grouped so we can hide during TITLE_MENU!)
    const barrierGroup = new THREE.Group();
    scene.add(barrierGroup);
    const barBaseGeo = new THREE.BoxGeometry(0.42, 0.72, 1.38);
    const barStripeGeo = new THREE.BoxGeometry(0.45, 0.22, 0.56);
    const barOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42 });
    const barWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38 });
    disposables.push(barBaseGeo, barStripeGeo, barOrangeMat, barWhiteMat);

    for (let z = -0.5; z >= -46; z -= 1.65) {
      const g = new THREE.Group();
      const base = new THREE.Mesh(barBaseGeo, barOrangeMat);
      base.position.y = 0.36;
      base.castShadow = !isSoftwareGl;
      const stripe = new THREE.Mesh(barStripeGeo, barWhiteMat);
      stripe.position.y = 0.52;
      g.add(base, stripe);
      g.position.set(-0.95, 0, z);
      barrierGroup.add(g);
    }

    // ---------------- 3D PROP GEOMETRIES & MATERIALS ----------------
    const barrelBodyGeo = new THREE.CylinderGeometry(0.82, 0.82, 1.62, 20);
    const barrelRimGeo = new THREE.TorusGeometry(0.84, 0.08, 10, 24);
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.18 });
    const barrelRimMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.3, metalness: 0.35 });

    // Slim, sleek arcade gate geometries (depth 0.34, matching authentic reference video!)
    const cratePillarGeo = new THREE.CylinderGeometry(0.12, 0.12, 1.34, 16);
    const crateCapGeo = new THREE.BoxGeometry(0.30, 0.12, 0.34);
    const crateTopArchGeo = new THREE.BoxGeometry(1.44, 0.22, 0.32);
    const crateGoldTrimGeo = new THREE.BoxGeometry(1.50, 0.08, 0.36);
    const crateBackPlateGeo = new THREE.BoxGeometry(1.20, 1.08, 0.16);
    const crateInnerPlateGeo = new THREE.BoxGeometry(1.10, 0.98, 0.18);

    const cratePillarMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.18,
      metalness: 0.35,
    });
    const crateCapMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      roughness: 0.22,
      metalness: 0.3,
    });
    const cratePlateMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.24,
      metalness: 0.15,
    });
    const crateInnerMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.28,
      metalness: 0.2,
    });
    const crateGoldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.25,
      metalness: 0.5,
    });

    const minionHpBgGeo = new THREE.PlaneGeometry(0.58, 0.105);
    const minionHpFillGeo = new THREE.PlaneGeometry(0.52, 0.065);
    const bossHpBgGeo = new THREE.PlaneGeometry(1.72, 0.18);
    const bossHpFillGeo = new THREE.PlaneGeometry(1.62, 0.12);
    const bossHpBgMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const bossHpFillMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const flatRingGeo = new THREE.PlaneGeometry(1, 1);
    const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
    const shadowPlaneGeo = new THREE.PlaneGeometry(1.3, 1.3);

    // Aerodynamic plasma energy capsule bullet
    const bulletGeo = new THREE.PlaneGeometry(0.34, 1.15);
    bulletGeo.rotateX(-Math.PI / 2);
    const bulletMats = TRACER_COLORS.map(
      (c) =>
        new THREE.MeshBasicMaterial({
          color: c,
          map: tracerTex,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
    );

    // Hit particle shared materials
    const smokePuffMat = new THREE.SpriteMaterial({
      map: smokePuffTex,
      transparent: true,
      depthWrite: false,
    });
    const fireSparkMat = new THREE.SpriteMaterial({
      map: fireSparkTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const muzzleFlashMat = new THREE.SpriteMaterial({
      map: muzzleFlashTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glitterMat = new THREE.SpriteMaterial({
      map: glitterTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    disposables.push(
      barrelBodyGeo,
      barrelRimGeo,
      barrelMat,
      barrelRimMat,
      cratePillarGeo,
      crateCapGeo,
      crateTopArchGeo,
      crateGoldTrimGeo,
      crateBackPlateGeo,
      crateInnerPlateGeo,
      cratePillarMat,
      crateCapMat,
      cratePlateMat,
      crateInnerMat,
      crateGoldTrimMat,
      minionHpBgGeo,
      minionHpFillGeo,
      bossHpBgGeo,
      bossHpFillGeo,
      bossHpBgMat,
      bossHpFillMat,
      flatRingGeo,
      shadowMat,
      shadowPlaneGeo,
      bulletGeo,
      ...bulletMats,
      smokePuffMat,
      fireSparkMat,
      muzzleFlashMat,
      glitterMat
    );

    // ==================== 60FPS ARTICULATED STUDIO PUPPET RIGS ====================
    const puppetPlaneGeo = new THREE.PlaneGeometry(1, 1);
    disposables.push(puppetPlaneGeo);

    const makePuppetTex = (canvas: HTMLCanvasElement) => {
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      studioTexSetRef.current.add(tex);
      disposables.push(tex);
      return tex;
    };

    interface PuppetTexSet {
      bodyTex: THREE.CanvasTexture;
      footLTex: THREE.CanvasTexture;
      footRTex: THREE.CanvasTexture;
    }

    const tierTexSets: Record<number, PuppetTexSet> = {};
    for (const tier of CHICKEN_TIERS) {
      const tRig = atlases.puppets.tiers[tier.level] || atlases.puppets.trooper;
      tierTexSets[tier.level] = {
        bodyTex: makePuppetTex(tRig.bodyCanvas),
        footLTex: makePuppetTex(tRig.footLCanvas),
        footRTex: makePuppetTex(tRig.footRCanvas),
      };
    }

    const puppetTexSets = {
      trooper: tierTexSets[2] || {
        bodyTex: makePuppetTex(atlases.puppets.trooper.bodyCanvas),
        footLTex: makePuppetTex(atlases.puppets.trooper.footLCanvas),
        footRTex: makePuppetTex(atlases.puppets.trooper.footRCanvas),
      },
      captain: tierTexSets[3] || {
        bodyTex: makePuppetTex(atlases.puppets.captain.bodyCanvas),
        footLTex: makePuppetTex(atlases.puppets.captain.footLCanvas),
        footRTex: makePuppetTex(atlases.puppets.captain.footRCanvas),
      },
      minion: {
        bodyTex: makePuppetTex(atlases.puppets.minion.bodyCanvas),
        footLTex: makePuppetTex(atlases.puppets.minion.footLCanvas),
        footRTex: makePuppetTex(atlases.puppets.minion.footRCanvas),
      },
      boss: {
        bodyTex: makePuppetTex(atlases.puppets.boss.bodyCanvas),
        footLTex: makePuppetTex(atlases.puppets.boss.footLCanvas),
        footRTex: makePuppetTex(atlases.puppets.boss.footRCanvas),
      },
      tiers: tierTexSets,
    };

    interface PuppetVisual {
      root: THREE.Group;
      rigGroup: THREE.Group;
      footLPivot: THREE.Group;
      footLMesh: THREE.Mesh;
      footRPivot: THREE.Group;
      footRMesh: THREE.Mesh;
      bodyPivot: THREE.Group;
      bodyMesh: THREE.Mesh;
      mats: [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial, THREE.MeshBasicMaterial];
      rig: PuppetRigTextures;
      baseSize: number;
      dispose: () => void;
    }

    const createPuppetVisual = (
      rig: PuppetRigTextures,
      texs: PuppetTexSet,
      baseSize: number,
      shadowScale: number
    ): PuppetVisual => {
      const root = new THREE.Group();

      const shadow = new THREE.Mesh(shadowPlaneGeo, shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.02;
      shadow.scale.setScalar(shadowScale);
      root.add(shadow);

      const rigGroup = new THREE.Group();
      rigGroup.rotation.x = -0.22;
      root.add(rigGroup);

      const mkMat = (map: THREE.CanvasTexture) =>
        new THREE.MeshBasicMaterial({
          map,
          transparent: true,
          alphaTest: 0.22,
          depthWrite: true,
          side: THREE.DoubleSide,
        });

      const bodyMat = mkMat(texs.bodyTex);
      const footLMat = mkMat(texs.footLTex);
      const footRMat = mkMat(texs.footRTex);

      const footLPivot = new THREE.Group();
      const footLMesh = new THREE.Mesh(puppetPlaneGeo, footLMat);
      footLMesh.scale.set(baseSize, baseSize, 1);
      footLPivot.add(footLMesh);

      const footRPivot = new THREE.Group();
      const footRMesh = new THREE.Mesh(puppetPlaneGeo, footRMat);
      footRMesh.scale.set(baseSize, baseSize, 1);
      footRPivot.add(footRMesh);

      const bodyPivot = new THREE.Group();
      const bodyMesh = new THREE.Mesh(puppetPlaneGeo, bodyMat);
      bodyMesh.scale.set(baseSize, baseSize, 1);
      bodyMesh.position.set(0, 0.19 * baseSize, 0);
      bodyPivot.add(bodyMesh);

      rigGroup.add(footLPivot, footRPivot, bodyPivot);

      return {
        root,
        rigGroup,
        footLPivot,
        footLMesh,
        footRPivot,
        footRMesh,
        bodyPivot,
        bodyMesh,
        mats: [bodyMat, footLMat, footRMat],
        rig,
        baseSize,
        dispose: () => {
          bodyMat.dispose();
          footLMat.dispose();
          footRMat.dispose();
        },
      };
    };

    const animatePuppetVisual = (
      vis: PuppetVisual,
      phase: number,
      strideAmp: number,
      liftAmp: number,
      waddleAmp: number,
      bobAmp: number,
      squashAmp: number,
      recoilKick: number,
      steerBank: number,
      yawAngle: number,
      hitTilt: number,
      popScale: number,
      colorHex: number
    ) => {
      const s = vis.baseSize;
      const flX = vis.rig.footLNormX * s;
      const frX = vis.rig.footRNormX * s;
      const ankleY = vis.rig.ankleNormY * s;
      const meshOffY = (0.44 - vis.rig.ankleNormY) * s;

      const liftL = Math.max(0, Math.sin(phase)) * liftAmp * s;
      const strideL = Math.cos(phase) * strideAmp * s * 0.45;
      const liftR = Math.max(0, Math.sin(phase + Math.PI)) * liftAmp * s;
      const strideR = Math.cos(phase + Math.PI) * strideAmp * s * 0.45;

      vis.footLPivot.position.set(flX, ankleY + liftL, -0.025 + strideL);
      vis.footLPivot.rotation.x = -Math.cos(phase) * 0.34;
      vis.footLMesh.position.set(-flX, meshOffY, 0);

      vis.footRPivot.position.set(frX, ankleY + liftR, -0.015 + strideR);
      vis.footRPivot.rotation.x = -Math.cos(phase + Math.PI) * 0.34;
      vis.footRMesh.position.set(-frX, meshOffY, 0);

      const bob = Math.abs(Math.sin(phase)) * bobAmp * s;
      const waddleRoll = Math.sin(phase) * waddleAmp;
      const stepSquash = Math.sin(phase * 2) * squashAmp;

      vis.bodyPivot.position.set(0, 0.25 * s + bob, 0.055 + recoilKick * 0.06);
      vis.bodyPivot.rotation.z = waddleRoll + steerBank;
      vis.bodyPivot.rotation.x = -0.04 + recoilKick * 0.14 + hitTilt;
      vis.bodyPivot.scale.set(
        popScale * (1 + stepSquash + recoilKick * 0.04),
        popScale * (1 - stepSquash - recoilKick * 0.045),
        1
      );

      vis.rigGroup.rotation.y = yawAngle;
      for (const m of vis.mats) {
        if (m.color.getHex() !== colorHex) {
          m.color.setHex(colorHex);
        }
      }
    };

    // ==================== 3D ROAD MERGE BOARD (exact frame_01!) ====================
    const homeBoardGroup = new THREE.Group();
    scene.add(homeBoardGroup);

    interface RoadSlotMeshItem {
      slotIdx: number;
      padMesh: THREE.Mesh;
      tex: THREE.CanvasTexture;
      mat: THREE.MeshBasicMaterial;
      chickenVis: PuppetVisual | null;
      badgeSprite: THREE.Sprite | null;
      badgeTexture: THREE.CanvasTexture | null;
      level: number;
      scalePop: number;
      curY: number;
      dropVy: number;
    }

    const slotMeshItems: RoadSlotMeshItem[] = [];
    const slotPlaneGeo = new THREE.PlaneGeometry(0.92, 0.92);
    slotPlaneGeo.rotateX(-Math.PI / 2);
    disposables.push(slotPlaneGeo);

    // Build the 16 squad slot tiles on the road
    for (let i = 0; i < TOTAL_GRID_SLOTS; i++) {
      const coord = ROAD_SLOT_COORDS[i];
      const tex = createRoadSlotPadTexture(coord.isTopRow ? 'yellowDashed' : 'empty');
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
      const padMesh = new THREE.Mesh(slotPlaneGeo, mat);
      padMesh.position.set(coord.x, 0.025, coord.z);
      padMesh.userData = { isSlot: true, slotIdx: i };
      homeBoardGroup.add(padMesh);
      disposables.push(tex, mat);

      slotMeshItems.push({
        slotIdx: i,
        padMesh,
        tex,
        mat,
        chickenVis: null,
        badgeSprite: null,
        badgeTexture: null,
        level: 0,
        scalePop: 1,
        curY: 0,
        dropVy: 0,
      });
    }

    // Top HIRE Slot on the road at x = 0, z = -5.8
    const hireTex = createRoadSlotPadTexture('hireCaptain');
    const hireMat = new THREE.MeshBasicMaterial({ map: hireTex, transparent: true, depthWrite: false });
    const hirePadMesh = new THREE.Mesh(slotPlaneGeo, hireMat);
    hirePadMesh.position.set(HIRE_SLOT_COORD.x, 0.025, HIRE_SLOT_COORD.z);
    hirePadMesh.userData = { isHireSlot: true };
    homeBoardGroup.add(hirePadMesh);
    disposables.push(hireTex, hireMat);

    // Captain Chicken standing on the HIRE slot (compact cute proportion)
    const hireCaptainVis = createPuppetVisual(atlases.puppets.captain, puppetTexSets.captain, 0.92, 0.65);
    hireCaptainVis.root.position.set(HIRE_SLOT_COORD.x, 0, HIRE_SLOT_COORD.z);
    homeBoardGroup.add(hireCaptainVis.root);
    disposables.push(hireCaptainVis);

    const hireBadge = makeLabelTexture('HIRE', '#f59e0b', '#78350f', '#ffffff', 180, 70);
    const hireBadgeSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: hireBadge.texture, transparent: true, depthTest: false })
    );
    hireBadgeSprite.scale.set(0.68, 0.26, 1);
    hireBadgeSprite.position.set(HIRE_SLOT_COORD.x, 1.15, HIRE_SLOT_COORD.z - 0.1);
    homeBoardGroup.add(hireBadgeSprite);
    disposables.push(hireBadge.texture);

    const hireLvBadge = makeLabelTexture('Lv3', 'rgba(15,23,42,0.9)', '#fbbf24', '#ffffff', 140, 65);
    const hireLvSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: hireLvBadge.texture, transparent: true, depthTest: false })
    );
    hireLvSprite.scale.set(0.5, 0.23, 1);
    hireLvSprite.position.set(HIRE_SLOT_COORD.x + 0.36, 0.88, HIRE_SLOT_COORD.z);
    homeBoardGroup.add(hireLvSprite);
    disposables.push(hireLvBadge.texture);

    // ==================== BATTLE SQUAD DUCK POOL ====================
    interface PlayerChickenUnit {
      vis: PuppetVisual;
      isLeader: boolean;
      targetOffsetX: number;
      targetOffsetZ: number;
      curX: number;
      curZ: number;
      velX: number;
      scalePop: number;
    }

    const duckPool: PlayerChickenUnit[] = [];
    const HUDDLE_OFFSETS: Array<[number, number]> = [
      [0.34, -0.18],
      [-0.36, -0.14],
      [-0.02, 0.22],
      [-0.58, 0.24],
      [0.56, 0.22],
      [0.24, 0.56],
      [-0.28, 0.56],
      [-0.78, -0.02],
      [0.78, -0.02],
      [0.0, -0.5],
      [-0.5, -0.46],
      [0.5, -0.46],
      [-0.64, 0.58],
      [0.64, 0.58],
      [0.0, 0.86],
      [-0.42, 0.84],
      [0.42, 0.84],
      [-0.9, 0.34],
      [0.9, 0.34],
      [0.0, -0.8],
    ];

    const ensureDuckVisuals = (squadLevels: number[], popNew = false) => {
      const activeLevels = squadLevels.slice(0, HUDDLE_OFFSETS.length);
      const target = activeLevels.length;
      while (duckPool.length < target) {
        const idx = duckPool.length;
        const unitLevel = Math.min(6, Math.max(1, activeLevels[idx] ?? 1));
        const isLeader = unitLevel >= 3 || idx === 0;
        const baseScale = unitLevel >= 3 ? 0.98 : 0.86;
        const rig = atlases.puppets.tiers[unitLevel] || atlases.puppets.trooper;
        const texs = puppetTexSets.tiers[unitLevel] || puppetTexSets.trooper;
        const vis = createPuppetVisual(rig, texs, baseScale, unitLevel >= 3 ? 0.72 : 0.62);
        const [ox, oz] = HUDDLE_OFFSETS[idx];
        vis.root.position.set(w.playerX + ox, 0, PLAYER_Z + oz);
        scene.add(vis.root);
        disposables.push(vis);
        duckPool.push({
          vis,
          isLeader,
          targetOffsetX: ox,
          targetOffsetZ: oz,
          curX: w.playerX + ox,
          curZ: PLAYER_Z + oz,
          velX: 0,
          scalePop: popNew ? 1.38 : 1.0,
        });
      }

      for (let i = 0; i < duckPool.length; i++) {
        const d = duckPool[i];
        const active = i < target;
        const wasHidden = !d.vis.root.visible;
        d.vis.root.visible = active;
        if (active) {
          const unitLevel = Math.min(6, Math.max(1, activeLevels[i] ?? 1));
          const desiredRig = atlases.puppets.tiers[unitLevel] || atlases.puppets.trooper;
          const desiredTexs = puppetTexSets.tiers[unitLevel] || puppetTexSets.trooper;
          const desiredScale = unitLevel >= 3 ? 0.98 : 0.86;

          d.vis.rig = desiredRig;
          d.vis.baseSize = desiredScale;
          d.vis.bodyMesh.scale.set(desiredScale, desiredScale, 1);
          d.vis.bodyMesh.position.set(0, 0.19 * desiredScale, 0);
          d.vis.footLMesh.scale.set(desiredScale, desiredScale, 1);
          d.vis.footRMesh.scale.set(desiredScale, desiredScale, 1);
          if (d.vis.mats[0].map !== desiredTexs.bodyTex) {
            d.vis.mats[0].map = desiredTexs.bodyTex;
            d.vis.mats[0].needsUpdate = true;
          }
          if (d.vis.mats[1].map !== desiredTexs.footLTex) {
            d.vis.mats[1].map = desiredTexs.footLTex;
            d.vis.mats[1].needsUpdate = true;
          }
          if (d.vis.mats[2].map !== desiredTexs.footRTex) {
            d.vis.mats[2].map = desiredTexs.footRTex;
            d.vis.mats[2].needsUpdate = true;
          }
          d.isLeader = unitLevel >= 3 || i === 0;

          const [ox, oz] = HUDDLE_OFFSETS[i];
          d.targetOffsetX = ox;
          d.targetOffsetZ = oz;
          if (!popNew || wasHidden) {
            d.curX = w.playerX + ox;
            d.curZ = PLAYER_Z + oz;
            d.velX = 0;
            d.vis.root.position.set(d.curX, 0, d.curZ);
          }
          if (popNew && wasHidden) {
            d.scalePop = 1.38;
          }
        }
      }
    };

    const lvLabel = makeLabelTexture('Lv3', 'rgba(15, 23, 42, 0.88)', '#fbbf24', '#ffffff', 256, 84, true);
    const lvSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: lvLabel.texture, transparent: true, depthTest: false })
    );
    lvSprite.scale.set(1.06, 0.34, 1);
    lvSprite.position.set(0.34, 1.72, PLAYER_Z - 0.15);
    scene.add(lvSprite);

    // ==================== 3D STAR BURST VFX SYSTEM (exact frame_07!) ====================
    interface ActiveStarParticle {
      sprite: THREE.Sprite;
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      vz: number;
      rot: number;
      vRot: number;
      elapsed: number;
      duration: number;
    }

    const starParticles: ActiveStarParticle[] = [];

    const spawnMergeStarBurst = (x: number, y: number, z: number) => {
      soundEngine.playUpgrade();
      for (let s = 0; s < 4; s++) {
        const spMat = new THREE.SpriteMaterial({ map: starTex, transparent: true, depthWrite: false });
        const sp = new THREE.Sprite(spMat);
        sp.scale.set(0.65, 0.65, 1);
        sp.position.set(x, y + 0.4, z);
        scene.add(sp);
        starParticles.push({
          sprite: sp,
          x,
          y: y + 0.4,
          z,
          vx: (Math.random() - 0.5) * 2.4,
          vy: 3.8 + Math.random() * 1.5,
          vz: (Math.random() - 0.5) * 1.6,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 8.0,
          elapsed: 0,
          duration: 0.85,
        });
      }
    };

    // ==================== 3D SLIDING MERGE ANIMATIONS ====================
    interface ActiveMergeGlide {
      fromX: number;
      fromZ: number;
      toX: number;
      toZ: number;
      targetIdx: number;
      newLevel: number;
      elapsed: number;
      duration: number;
      movingVis: PuppetVisual;
    }

    const mergeGlides: ActiveMergeGlide[] = [];

    // ==================== GAMEPLAY STATE ====================
    interface ActiveProp {
      id: number;
      pairId: number;
      kind: 'barrel' | 'crate';
      x: number;
      z: number;
      hp: number;
      maxHp: number;
      rewardKind?: CrateRewardKind;
      rewardLabel?: string;
      lockedByBarrelId?: number;
      group: THREE.Group;
      updateLabel: (txt: string) => void;
      dispose: () => void;
      hitFlash: number;
    }

    interface ActiveEnemy {
      id: number;
      isBoss: boolean;
      x: number;
      z: number;
      yaw: number;
      speed: number;
      hp: number;
      maxHp: number;
      hitTimer: number;
      animTime: number;
      coinValue: number;
      group: THREE.Group;
      vis: PuppetVisual;
      hpBarGroup: THREE.Group;
      hpBarFill: THREE.Mesh;
      hpBarHalfWidth: number;
      dispose: () => void;
    }

    interface ActiveBullet {
      x: number;
      z: number;
      vx: number;
      damage: number;
      mesh: THREE.Mesh;
    }

    interface ActiveSmokePuff {
      sprite: THREE.Sprite;
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      vz: number;
      rot: number;
      rotSpeed: number;
      scaleStart: number;
      scaleEnd: number;
      elapsed: number;
      duration: number;
    }

    interface ActiveFireSpark {
      sprite: THREE.Sprite;
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      vz: number;
      elapsed: number;
      duration: number;
    }

    interface ActiveGlitterParticle {
      sprite: THREE.Sprite;
      vx: number;
      vy: number;
      vz: number;
      elapsed: number;
      duration: number;
    }

    interface ActiveMuzzleFlash {
      sprite: THREE.Sprite;
      elapsed: number;
      duration: number;
    }

    interface ActiveVfx {
      atlas: SpriteSheetAtlas;
      row: number;
      frames: number;
      obj: THREE.Object3D;
      tex: THREE.CanvasTexture;
      mat: THREE.Material;
      elapsed: number;
      duration: number;
    }

    interface ActiveCoin {
      sprite: THREE.Sprite;
      tex: THREE.CanvasTexture;
      vx: number;
      vy: number;
      elapsed: number;
    }

    interface FloatingText {
      sprite: THREE.Sprite;
      tex: THREE.CanvasTexture;
      vy: number;
      elapsed: number;
      duration: number;
    }

    const w = {
      playerX: 0,
      prevPlayerX: 0,
      targetX: 0,
      facingDir: 1,
      squadLevels: [1, 1, 1] as number[],
      squadCount: 3,
      squadLevel: 1,
      bonusDamageMult: 1,
      bonusRateMult: 1,
      duckAnimTime: 0,
      fireAccum: 0,
      firePulse: 0,
      playerFlash: 0,

      progress: 0,
      bossSpawned: false,
      bossDefeated: false,
      stageEnded: false,
      stageCoins: 0,
      enemiesDefeated: 0,
      barrelsSmashed: 0,
      cratesClaimed: 0,

      nextId: 1,
      nextPairId: 1,
      props: [] as ActiveProp[],
      enemies: [] as ActiveEnemy[],
      bullets: [] as ActiveBullet[],
      smokePuffs: [] as ActiveSmokePuff[],
      fireSparks: [] as ActiveFireSpark[],
      glitterParticles: [] as ActiveGlitterParticle[],
      muzzleFlashes: [] as ActiveMuzzleFlash[],
      vfx: [] as ActiveVfx[],
      coins: [] as ActiveCoin[],
      floatingTexts: [] as FloatingText[],

      spawnHordeAccum: 0.3,
      barrelTierSpawned: 0,
      bannerText: null as string | null,
      bannerTimer: 0,
      shakeTimer: 0,
      keys: new Set<string>(),
      dragging: false,
      lastClientX: 0,
      lastResetSeen: -1,

      // 3D Home Board Drag State
      draggedSlotIdx: null as number | null,
      draggedUnit: null as GridChickenUnit | null,
      draggedVis: null as PuppetVisual | null,
      hoveredSlotIdx: null as number | null,
      isHomeDragging: false,
    };

    const clearDynamicEntities = () => {
      for (const p of w.props) {
        scene.remove(p.group);
        p.dispose();
      }
      for (const e of w.enemies) {
        scene.remove(e.group);
        e.dispose();
      }
      for (const b of w.bullets) scene.remove(b.mesh);
      for (const s of w.smokePuffs) {
        scene.remove(s.sprite);
        (s.sprite.material as THREE.Material).dispose();
      }
      for (const f of w.fireSparks) {
        scene.remove(f.sprite);
        (f.sprite.material as THREE.Material).dispose();
      }
      for (const g of w.glitterParticles) {
        scene.remove(g.sprite);
        (g.sprite.material as THREE.Material).dispose();
      }
      for (const m of w.muzzleFlashes) {
        scene.remove(m.sprite);
        (m.sprite.material as THREE.Material).dispose();
      }
      for (const v of w.vfx) {
        scene.remove(v.obj);
        v.tex.dispose();
        v.mat.dispose();
      }
      for (const c of w.coins) {
        scene.remove(c.sprite);
        c.tex.dispose();
        (c.sprite.material as THREE.SpriteMaterial).dispose();
      }
      for (const f of w.floatingTexts) {
        scene.remove(f.sprite);
        f.tex.dispose();
        (f.sprite.material as THREE.SpriteMaterial).dispose();
      }
      w.props = [];
      w.enemies = [];
      w.bullets = [];
      w.smokePuffs = [];
      w.fireSparks = [];
      w.glitterParticles = [];
      w.muzzleFlashes = [];
      w.vfx = [];
      w.coins = [];
      w.floatingTexts = [];
    };

    const spawnBarrelGroup = (x: number, z: number, hp: number) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(barrelBodyGeo, barrelMat);
      body.position.y = 0.85;
      body.castShadow = !isSoftwareGl;
      const rimTop = new THREE.Mesh(barrelRimGeo, barrelRimMat);
      rimTop.rotation.x = Math.PI / 2;
      rimTop.position.y = 1.42;
      const rimBot = new THREE.Mesh(barrelRimGeo, barrelRimMat);
      rimBot.rotation.x = Math.PI / 2;
      rimBot.position.y = 0.28;

      const lbl = makeLabelTexture(String(hp), null, '#450a0a', '#ffffff', 256, 128);
      const lblMat = new THREE.SpriteMaterial({ map: lbl.texture, transparent: true });
      const lblSprite = new THREE.Sprite(lblMat);
      lblSprite.scale.set(1.55, 0.78, 1);
      lblSprite.position.set(0, 0.92, 0.92);

      g.add(body, rimTop, rimBot, lblSprite);
      g.position.set(x, 0, z);
      scene.add(g);
      return {
        group: g,
        updateLabel: lbl.update,
        dispose: () => {
          lbl.texture.dispose();
          lblMat.dispose();
        },
      };
    };

    const spawnCrateGroup = (x: number, z: number, label: string, rewardKind?: CrateRewardKind) => {
      const g = new THREE.Group();

      // Slim arcade portal structure (total depth ~0.34, height ~1.44, width ~1.48)
      // Left and Right glossy cyan pillars
      const leftPillar = new THREE.Mesh(cratePillarGeo, cratePillarMat);
      leftPillar.position.set(-0.62, 0.68, 0);
      leftPillar.castShadow = !isSoftwareGl;

      const rightPillar = new THREE.Mesh(cratePillarGeo, cratePillarMat);
      rightPillar.position.set(0.62, 0.68, 0);
      rightPillar.castShadow = !isSoftwareGl;

      // Base pedestals
      const leftBase = new THREE.Mesh(crateCapGeo, crateCapMat);
      leftBase.position.set(-0.62, 0.06, 0);
      const rightBase = new THREE.Mesh(crateCapGeo, crateCapMat);
      rightBase.position.set(0.62, 0.06, 0);

      // Top pillar caps
      const leftCap = new THREE.Mesh(crateCapGeo, crateCapMat);
      leftCap.position.set(-0.62, 1.35, 0);
      const rightCap = new THREE.Mesh(crateCapGeo, crateCapMat);
      rightCap.position.set(0.62, 1.35, 0);

      // Top lintel / header beam
      const topArch = new THREE.Mesh(crateTopArchGeo, cratePillarMat);
      topArch.position.set(0, 1.35, 0);

      const topGoldTrim = new THREE.Mesh(crateGoldTrimGeo, crateGoldTrimMat);
      topGoldTrim.position.set(0, 1.48, 0);

      // Recessed back display plate (slim depth 0.16)
      const backPlate = new THREE.Mesh(crateBackPlateGeo, cratePlateMat);
      backPlate.position.set(0, 0.70, -0.02);
      backPlate.castShadow = !isSoftwareGl;

      // Inner beveled display panel
      const innerPlate = new THREE.Mesh(crateInnerPlateGeo, crateInnerMat);
      innerPlate.position.set(0, 0.70, 0.02);

      g.add(
        leftPillar,
        rightPillar,
        leftBase,
        rightBase,
        leftCap,
        rightCap,
        topArch,
        topGoldTrim,
        backPlate,
        innerPlate
      );

      // Cute perched mini ducks on top
      const cratePuppets: PuppetVisual[] = [];
      const isDuckReward = !rewardKind || rewardKind.startsWith('duck');
      const duckCount = rewardKind === 'duck3' ? 3 : rewardKind === 'duck2' ? 2 : isDuckReward ? 1 : 0;
      for (let d = 0; d < duckCount; d++) {
        const mini = createPuppetVisual(atlases.puppets.trooper, puppetTexSets.trooper, 0.58, 0.28);
        const xOff = duckCount === 1 ? 0 : (d - (duckCount - 1) / 2) * 0.38;
        mini.root.position.set(xOff, 1.54, 0.04);
        animatePuppetVisual(mini, 0.2 + d * 0.45, 0, 0, 0, 0, 0, 0, 0, (d - 1) * 0.06, 0, 1, 0xffffff);
        g.add(mini.root);
        cratePuppets.push(mini);
      }

      // Crisp glossy arcade badge plaque
      const plaque = makeCratePlaqueTexture(label);
      const plaqueMat = new THREE.SpriteMaterial({ map: plaque.texture, transparent: true });
      const plaqueSprite = new THREE.Sprite(plaqueMat);
      plaqueSprite.scale.set(1.42, 0.8, 1);
      plaqueSprite.position.set(0, 0.72, 0.22);
      g.add(plaqueSprite);

      g.position.set(x, 0, z);
      scene.add(g);
      return {
        group: g,
        updateLabel: plaque.update,
        dispose: () => {
          plaque.texture.dispose();
          plaqueMat.dispose();
          for (const cp of cratePuppets) cp.dispose();
        },
      };
    };

    const FRONT_BARREL_Z = -2.2;
    const CRATE_BEHIND_OFFSET = -1.85;
    const PAIR_SPACING = 5.0;

    const spawnBarrelAndCratePair = (zPos: number, barrelHp: number, reward: CrateRewardKind, label: string) => {
      const pairId = w.nextPairId++;
      const barrelId = w.nextId++;
      const crateId = w.nextId++;
      const bVis = spawnBarrelGroup(LEFT_PROP_X, zPos, barrelHp);
      w.props.push({
        id: barrelId,
        pairId,
        kind: 'barrel',
        x: LEFT_PROP_X,
        z: zPos,
        hp: barrelHp,
        maxHp: barrelHp,
        group: bVis.group,
        updateLabel: bVis.updateLabel,
        dispose: bVis.dispose,
        hitFlash: 0,
      });

      const cVis = spawnCrateGroup(LEFT_PROP_X, zPos + CRATE_BEHIND_OFFSET, label, reward);
      w.props.push({
        id: crateId,
        pairId,
        kind: 'crate',
        x: LEFT_PROP_X,
        z: zPos + CRATE_BEHIND_OFFSET,
        hp: 18 + stageRef.current * 4,
        maxHp: 18 + stageRef.current * 4,
        rewardKind: reward,
        rewardLabel: label,
        lockedByBarrelId: barrelId,
        group: cVis.group,
        updateLabel: cVis.updateLabel,
        dispose: cVis.dispose,
        hitFlash: 0,
      });
    };

    const spawnEnemy = (x: number, z: number, isBoss: boolean) => {
      const stageNum = stageRef.current;
      const rig = isBoss ? atlases.puppets.boss : atlases.puppets.minion;
      const texs = isBoss ? puppetTexSets.boss : puppetTexSets.minion;
      const baseSize = isBoss ? 2.2 : 0.88;
      const g = new THREE.Group();

      const vis = createPuppetVisual(rig, texs, baseSize, isBoss ? 1.5 : 0.65);
      g.add(vis.root);

      const hpBarHalfWidth = isBoss ? 0.62 : 0.22;
      const barY = isBoss ? 2.2 : 0.98;
      const hpBarGroup = new THREE.Group();
      hpBarGroup.position.set(0, barY, 0.04);
      hpBarGroup.rotation.x = -0.32;
      hpBarGroup.visible = isBoss;
      const bgBar = new THREE.Mesh(isBoss ? bossHpBgGeo : minionHpBgGeo, bossHpBgMat);
      const hpBarFill = new THREE.Mesh(isBoss ? bossHpFillGeo : minionHpFillGeo, bossHpFillMat);
      hpBarFill.position.z = 0.02;
      hpBarGroup.add(bgBar, hpBarFill);
      g.add(hpBarGroup);

      g.position.set(x, 0, z);
      scene.add(g);

      const hp = isBoss
        ? Math.round(980 + stageNum * 460)
        : Math.round((34 + stageNum * 12) * (1 + w.progress * 0.006));

      w.enemies.push({
        id: w.nextId++,
        isBoss,
        x,
        z,
        yaw: 0,
        speed: isBoss ? 1.55 : 2.15 + stageNum * 0.14,
        hp,
        maxHp: hp,
        hitTimer: 0,
        animTime: Math.random() * 6,
        coinValue: isBoss ? 400 + stageNum * 150 : 46,
        group: g,
        vis,
        hpBarGroup,
        hpBarFill,
        hpBarHalfWidth,
        dispose: () => {
          vis.dispose();
        },
      });
    };

    const spawnVfx = (
      animKey: 'explosion' | 'levelUp' | 'hitSpark',
      x: number,
      y: number,
      z: number,
      scale: number,
      duration: number,
      flatOnGround = false
    ) => {
      const spec = atlases.vfx.animations[animKey];
      const tex = makeSpriteSheetTexture(atlases.vfx);
      setAtlasFrame(tex, atlases.vfx, spec.row, 0);

      let obj: THREE.Object3D;
      let mat: THREE.Material;
      if (flatOnGround) {
        mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
        const mesh = new THREE.Mesh(flatRingGeo, mat);
        mesh.scale.set(scale, scale, 1);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(x, 0.06, z);
        obj = mesh;
      } else {
        mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
        const sp = new THREE.Sprite(mat as THREE.SpriteMaterial);
        sp.scale.set(scale, scale, 1);
        sp.position.set(x, y, z);
        obj = sp;
      }
      scene.add(obj);

      w.vfx.push({
        atlas: atlases.vfx,
        row: spec.row,
        frames: spec.frames,
        obj,
        tex,
        mat,
        elapsed: 0,
        duration,
      });
    };

    const spawnFloatingValue = (x: number, y: number, z: number, text: string, color = '#fde047') => {
      const lbl = makeLabelTexture(text, null, '#0f172a', color, 160, 80);
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: lbl.texture, transparent: true, depthTest: false })
      );
      sp.scale.set(1.1, 0.55, 1);
      sp.position.set(x, y, z);
      scene.add(sp);
      w.floatingTexts.push({
        sprite: sp,
        tex: lbl.texture,
        vy: 1.8,
        elapsed: 0,
        duration: 0.72,
      });
    };

    const spawnCombatHitFx = (x: number, y: number, z: number, isBarrel = false, isLethal = false) => {
      // 1. Fiery Combustion Sparks
      const sparkCount = isLethal ? (isBarrel ? 8 : 6) : isBarrel ? 4 : 3;
      for (let i = 0; i < sparkCount; i++) {
        const spMat = fireSparkMat.clone();
        const sp = new THREE.Sprite(spMat);
        const sz = 0.22 + Math.random() * 0.16;
        sp.scale.set(sz, sz, 1);
        sp.position.set(x, y, z);
        scene.add(sp);

        const speed = 2.4 + Math.random() * 3.6;
        const ang = Math.random() * Math.PI * 2;
        const elev = (Math.random() - 0.2) * 2.2;
        w.fireSparks.push({
          sprite: sp,
          x,
          y,
          z,
          vx: Math.cos(ang) * speed,
          vy: 1.2 + Math.abs(elev) * 2.0,
          vz: Math.sin(ang) * speed,
          elapsed: 0,
          duration: 0.15 + Math.random() * 0.1,
        });
      }

      // 2. Volumetric Billowing Cartoon Smoke Puffs ("dhowa")
      const smokeCount = isLethal ? (isBarrel ? 6 : 3) : isBarrel ? 2 : 1;
      for (let i = 0; i < smokeCount; i++) {
        const smMat = smokePuffMat.clone();
        smMat.opacity = 0.78;
        const sp = new THREE.Sprite(smMat);
        const scaleStart = isBarrel && isLethal ? 0.42 : 0.26 + Math.random() * 0.12;
        const scaleEnd = isBarrel && isLethal ? 1.85 + Math.random() * 0.45 : 0.82 + Math.random() * 0.25;
        sp.scale.set(scaleStart, scaleStart, 1);

        const ox = (Math.random() - 0.5) * (isBarrel ? 0.35 : 0.18);
        const oy = (Math.random() - 0.5) * 0.18;
        const oz = (Math.random() - 0.5) * (isBarrel ? 0.35 : 0.18);
        sp.position.set(x + ox, y + oy, z + oz);
        scene.add(sp);

        w.smokePuffs.push({
          sprite: sp,
          x: x + ox,
          y: y + oy,
          z: z + oz,
          vx: (Math.random() - 0.5) * 0.65,
          vy: 0.85 + Math.random() * 0.95,
          vz: (Math.random() - 0.5) * 0.65,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 2.6,
          scaleStart,
          scaleEnd,
          elapsed: 0,
          duration: isBarrel && isLethal ? 0.54 + Math.random() * 0.16 : 0.36 + Math.random() * 0.12,
        });
      }
    };

    const resetStageWorld = (isHomeMode: boolean) => {
      clearDynamicEntities();
      const up = upgradesRef.current;

      const sortedLevels = squadUnitsRef.current
        .map((u) => u.level)
        .sort((a, b) => b - a);
      if (hiredCaptainRef.current) {
        const capLvl = Math.max(3, sortedLevels[0] ?? 3);
        sortedLevels.unshift(capLvl);
      }
      if (sortedLevels.length === 0) {
        sortedLevels.push(1);
      }

      w.playerX = 0;
      w.prevPlayerX = 0;
      w.targetX = 0;
      w.squadLevels = sortedLevels;
      w.squadCount = sortedLevels.length;
      w.squadLevel = Math.max(...sortedLevels);
      w.bonusDamageMult = 1 + up.damageLevel * 0.18;
      w.bonusRateMult = 1 + up.fireRateLevel * 0.14;
      w.duckAnimTime = 0;
      w.fireAccum = 0;
      w.firePulse = 0;
      w.playerFlash = 0;

      w.progress = 0;
      w.bossSpawned = false;
      w.bossDefeated = false;
      w.stageEnded = false;
      w.stageCoins = 0;
      w.enemiesDefeated = 0;
      w.barrelsSmashed = 0;
      w.cratesClaimed = 0;
      w.spawnHordeAccum = 0.6;
      w.nextPairId = 1;
      w.barrelTierSpawned = 4;
      w.bannerText = null;
      w.bannerTimer = 0;
      w.shakeTimer = 0;

      barrierGroup.visible = !isHomeMode;
      homeBoardGroup.visible = isHomeMode;

      if (isHomeMode) {
        ensureDuckVisuals([]);
        lvSprite.visible = false;
        return;
      }

      lvSprite.visible = true;
      ensureDuckVisuals(w.squadLevels);
      lvLabel.update(`Lv${w.squadLevel}`);

      const deck = laneDeckRef.current;
      const baseHps = [100, 1200, 3000, 5000];
      for (let i = 0; i < 4; i++) {
        const spec = deck[i % deck.length] ?? { kind: 'duck1', label: '+1' };
        const hp = baseHps[i] + (stageRef.current - 1) * 250;
        spawnBarrelAndCratePair(FRONT_BARREL_Z - PAIR_SPACING * i, hp, spec.kind, spec.label);
      }

      for (let row = 0; row < 6; row++) {
        for (let col = 0; col < 3; col++) {
          spawnEnemy(0.48 + col * 1.06, -12 - row * 2.2, false);
        }
      }

      callbacksRef.current.onHudUpdate({
        stage: stageRef.current,
        progressPct: 0,
        stageCoins: 0,
        totalCoins: totalCoinsRef.current,
        squadCount: w.squadCount,
        squadLevel: w.squadLevel,
        bossActive: false,
        bossHpPct: null,
        bannerText: null,
      });
    };

    resetStageWorld(gameStateRef.current === 'TITLE_MENU');
    w.lastResetSeen = resetSignalRef.current;

    // ---------------- 3D HOME ROAD SLOTS SYNC & UPDATE ----------------
    let prevGridSnapshot: Array<number | null> = [];

    const syncHomeBoardTilesAndChickens = (time: number, dtStep: number) => {
      const activeSlotsCount = unlockedSlotsRef.current;
      const currentGrid = gridSlotsRef.current;
      const isHired = hiredCaptainRef.current;

      // Update HIRE slot visual
      hireLvBadge.update(`Lv${Math.max(3, ...currentGrid.map((u) => u?.level || 0))}`);
      hireBadge.update(isHired ? 'CAPTAIN ON' : 'HIRE');

      // Check for merges that happened outside to trigger sliding star bursts
      if (prevGridSnapshot.length === TOTAL_GRID_SLOTS) {
        for (let i = 0; i < TOTAL_GRID_SLOTS; i++) {
          const oldLvl = prevGridSnapshot[i];
          const newUnit = currentGrid[i];
          if (newUnit && oldLvl !== null && newUnit.level > oldLvl) {
            // This slot was upgraded via merge!
            const coord = ROAD_SLOT_COORDS[i];
            spawnMergeStarBurst(coord.x, 0.4, coord.z);
            spawnVfx('levelUp', coord.x, 0.06, coord.z, 2.2, 0.45, true);
          }
        }
      }
      prevGridSnapshot = currentGrid.map((u) => (u ? u.level : null));

      // Sync 16 road slots
      for (let i = 0; i < TOTAL_GRID_SLOTS; i++) {
        const item = slotMeshItems[i];
        const coord = ROAD_SLOT_COORDS[i];
        const unit = currentGrid[i];
        const isUnlocked = i < activeSlotsCount;
        const isNextUnlock = i === activeSlotsCount;

        // Visibility
        item.padMesh.visible = isUnlocked || isNextUnlock;

        if (isNextUnlock) {
          // Render the GREEN DASHED UNLOCK PAD with cost!
          const cost = getSlotUnlockCost(activeSlotsCount);
          const nextTex = createRoadSlotPadTexture('greenUnlock', undefined, String(cost));
          item.mat.map = nextTex;
          item.mat.needsUpdate = true;
          if (item.chickenVis) {
            item.chickenVis.root.visible = false;
          }
          if (item.badgeSprite) {
            item.badgeSprite.visible = false;
          }
          continue;
        }

        if (!isUnlocked) {
          if (item.chickenVis) item.chickenVis.root.visible = false;
          if (item.badgeSprite) item.badgeSprite.visible = false;
          continue;
        }

        // Unlocked slot
        if (!unit) {
          // Empty pad
          const emptyTex = createRoadSlotPadTexture(coord.isTopRow ? 'yellowDashed' : 'empty');
          item.mat.map = emptyTex;
          item.mat.needsUpdate = true;
          if (item.chickenVis) item.chickenVis.root.visible = false;
          if (item.badgeSprite) item.badgeSprite.visible = false;
        } else {
          // Slot has chicken: glowing neon border matching tier color!
          const meta = getTierMeta(unit.level);
          const neonTex = createRoadSlotPadTexture('empty', meta.helmetHex);
          item.mat.map = neonTex;
          item.mat.needsUpdate = true;

          // Ensure 3D Chicken Visual on this slot (compact cute proportion fitting tile pad)
          if (!item.chickenVis) {
            const rig = atlases.puppets.tiers[unit.level] || atlases.puppets.trooper;
            const texs = puppetTexSets.tiers[unit.level] || puppetTexSets.trooper;
            const vis = createPuppetVisual(rig, texs, 0.86, 0.62);
            homeBoardGroup.add(vis.root);
            item.chickenVis = vis;
            disposables.push(vis);

            const badge = makeLabelTexture(`Lv${unit.level}`, meta.badgeBg, '#0f172a', '#ffffff', 140, 65);
            const badgeSp = new THREE.Sprite(
              new THREE.SpriteMaterial({ map: badge.texture, transparent: true, depthTest: false })
            );
            badgeSp.scale.set(0.48, 0.22, 1);
            homeBoardGroup.add(badgeSp);
            item.badgeSprite = badgeSp;
            item.badgeTexture = badge.texture;
            disposables.push(badge.texture);
          }

          // Update chicken visual textures if level changed
          if (item.level !== unit.level) {
            item.level = unit.level;
            const desiredTexs = puppetTexSets.tiers[unit.level] || puppetTexSets.trooper;
            item.chickenVis.mats[0].map = desiredTexs.bodyTex;
            item.chickenVis.mats[0].needsUpdate = true;
            item.chickenVis.mats[1].map = desiredTexs.footLTex;
            item.chickenVis.mats[1].needsUpdate = true;
            item.chickenVis.mats[2].map = desiredTexs.footRTex;
            item.chickenVis.mats[2].needsUpdate = true;
            item.scalePop = 1.45;

            // Re-render badge
            const bCtx = (item.badgeTexture?.image as HTMLCanvasElement)?.getContext('2d');
            if (bCtx && item.badgeTexture) {
              bCtx.clearRect(0, 0, 140, 65);
              bCtx.fillStyle = meta.badgeBg;
              bCtx.beginPath();
              bCtx.roundRect(8, 8, 124, 49, 14);
              bCtx.fill();
              bCtx.strokeStyle = '#0f172a';
              bCtx.lineWidth = 4;
              bCtx.stroke();
              bCtx.fillStyle = '#ffffff';
              bCtx.font = 'bold 32px Fredoka, sans-serif';
              bCtx.textAlign = 'center';
              bCtx.textBaseline = 'middle';
              bCtx.fillText(`Lv${unit.level}`, 70, 33);
              item.badgeTexture.needsUpdate = true;
            }
          }

          item.chickenVis.root.visible = true;
          if (item.badgeSprite) item.badgeSprite.visible = true;

          // Drag or normal position
          const isBeingDragged = w.draggedSlotIdx === i && w.isHomeDragging;
          if (!isBeingDragged) {
            item.scalePop = THREE.MathUtils.damp(item.scalePop, 1.0, 10, dtStep);
            item.chickenVis.root.position.set(coord.x, item.curY, coord.z);
            if (item.badgeSprite) {
              item.badgeSprite.position.set(coord.x + 0.32, item.curY + 0.82, coord.z);
            }
          }

          // 60FPS idle breathing + gentle waddle animation
          animatePuppetVisual(
            item.chickenVis,
            time * 3.2 + i * 1.1,
            0.02,
            0.02,
            0.035,
            0.018,
            0.012,
            0,
            0,
            0,
            0,
            item.scalePop,
            0xffffff
          );
        }
      }

      // Animate Top HIRE captain chicken waddle
      animatePuppetVisual(
        hireCaptainVis,
        time * 2.8,
        0.02,
        0.02,
        0.035,
        0.02,
        0.015,
        0,
        0,
        0,
        0,
        1,
        0xffffff
      );
    };

    // ---------------- RAYCASTING INTERACTION FOR DRAGGING & MERGING ----------------
    const raycaster = new THREE.Raycaster();
    const mouseNorm = new THREE.Vector2();
    const roadPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    const onKeyDown = (e: KeyboardEvent) => w.keys.add(e.code);
    const onKeyUp = (e: KeyboardEvent) => w.keys.delete(e.code);
    const onBlur = () => w.keys.clear();

    const onPointerDown = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouseNorm.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseNorm.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (gameStateRef.current === 'TITLE_MENU') {
        raycaster.setFromCamera(mouseNorm, camera);

        // 1. Check if clicked on HIRE Captain slot
        const hireHit = raycaster.intersectObject(hirePadMesh);
        if (hireHit.length > 0) {
          callbacksRef.current.onHireCaptain();
          return;
        }

        // 2. Check if clicked on Next Unlock Slot (+ 2000)
        const nextUnlockSlot = slotMeshItems[unlockedSlotsRef.current];
        if (nextUnlockSlot) {
          const unlockHit = raycaster.intersectObject(nextUnlockSlot.padMesh);
          if (unlockHit.length > 0) {
            callbacksRef.current.onUnlockSlot();
            return;
          }
        }

        // 3. Check if clicked on a chicken slot to drag/merge
        for (let i = 0; i < unlockedSlotsRef.current; i++) {
          const item = slotMeshItems[i];
          const unit = gridSlotsRef.current[i];
          if (!unit || !item.chickenVis) continue;

          const hits = raycaster.intersectObjects([item.padMesh, item.chickenVis.bodyMesh], true);
          if (hits.length > 0) {
            soundEngine.playClick();
            w.draggedSlotIdx = i;
            w.draggedUnit = unit;
            w.draggedVis = item.chickenVis;
            w.isHomeDragging = true;
            item.curY = 0.35;
            break;
          }
        }
        return;
      }

      // Battle Drag Steer
      w.dragging = true;
      w.lastClientX = e.clientX;
      const norm = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      w.targetX = THREE.MathUtils.clamp(norm * 2.75, LANE_MIN_X, LANE_MAX_X);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouseNorm.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseNorm.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (gameStateRef.current === 'TITLE_MENU') {
        if (w.isHomeDragging && w.draggedVis) {
          raycaster.setFromCamera(mouseNorm, camera);
          const hitPoint = new THREE.Vector3();
          if (raycaster.ray.intersectPlane(roadPlane, hitPoint)) {
            w.draggedVis.root.position.set(hitPoint.x, 0.45, hitPoint.z);

            // Find closest hovered slot
            let closestDist = 999;
            let closestIdx: number | null = null;
            for (let i = 0; i < unlockedSlotsRef.current; i++) {
              const coord = ROAD_SLOT_COORDS[i];
              const d = Math.hypot(hitPoint.x - coord.x, hitPoint.z - coord.z);
              if (d < closestDist) {
                closestDist = d;
                closestIdx = i;
              }
            }
            w.hoveredSlotIdx = closestDist < 0.65 ? closestIdx : null;
          }
        }
        return;
      }

      // Battle Steer
      if (!w.dragging) return;
      const dx = (e.clientX - w.lastClientX) / rect.width;
      w.lastClientX = e.clientX;
      w.targetX = THREE.MathUtils.clamp(w.targetX + dx * 6.2, LANE_MIN_X, LANE_MAX_X);
    };

    const onPointerUp = () => {
      if (gameStateRef.current === 'TITLE_MENU') {
        if (w.isHomeDragging && w.draggedSlotIdx !== null) {
          const fromIdx = w.draggedSlotIdx;
          const targetIdx = w.hoveredSlotIdx;

          if (targetIdx !== null && targetIdx !== fromIdx) {
            callbacksRef.current.onSwapOrMerge(fromIdx, targetIdx);
          }

          // Return dragged chicken to resting height
          const item = slotMeshItems[fromIdx];
          if (item) {
            item.curY = 0;
            const coord = ROAD_SLOT_COORDS[fromIdx];
            if (item.chickenVis) {
              item.chickenVis.root.position.set(coord.x, 0, coord.z);
            }
          }
        }
        w.isHomeDragging = false;
        w.draggedSlotIdx = null;
        w.draggedUnit = null;
        w.draggedVis = null;
        w.hoveredSlotIdx = null;
        return;
      }

      w.dragging = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const cw = container.clientWidth || 540;
      const ch = container.clientHeight || 960;
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch, false);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let rafId = 0;
    let lastTime = performance.now();
    let hudAccum = 0;
    let disposed = false;
    let contextLost = false;

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      cancelAnimationFrame(rafId);
      clearTimeout(rafId);
    };
    const onContextRestored = () => {
      contextLost = false;
      lastTime = performance.now();
      if (isSoftwareGl) {
        rafId = window.setTimeout(tick, 16);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          rafId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          rafId = window.setTimeout(cb, 80);
        }
      };
      rafId = window.setTimeout(poll, 5);
    }

    const claimCrate = (crate: ActiveProp) => {
      w.cratesClaimed += 1;
      soundEngine.playUpgrade();

      if (crate.rewardKind === 'duck1') {
        w.squadLevels.push(1);
      } else if (crate.rewardKind === 'duck2') {
        w.squadLevels.push(1, 1);
      } else if (crate.rewardKind === 'duck3') {
        w.squadLevels.push(2, 1, 1);
      } else if (crate.rewardKind === 'rate') {
        w.bonusRateMult += 0.28;
      } else {
        w.bonusDamageMult += 0.4;
      }

      w.squadCount = w.squadLevels.length;
      w.squadLevel = Math.max(1, ...w.squadLevels);
      ensureDuckVisuals(w.squadLevels, true);
      lvLabel.update(`Lv${w.squadLevel}`);

      spawnVfx('levelUp', w.playerX, 0.06, PLAYER_Z + 0.15, 4.3, 0.55, true);
    };

    const tick = () => {
      if (disposed || contextLost) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const activeState = gameStateRef.current;
      const isHomeMode = activeState === 'TITLE_MENU';

      if (w.lastResetSeen !== resetSignalRef.current) {
        w.lastResetSeen = resetSignalRef.current;
        resetStageWorld(isHomeMode);
      }

      const camCfg = cameraConfigRef.current;

      // Smooth Camera Glide: Top-down Home View vs Battle View
      if (isHomeMode) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, 0, 8, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, 8.8, 8, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, 6.4, 8, dt);
        camera.fov = THREE.MathUtils.damp(camera.fov, 46, 8, dt);
        camera.updateProjectionMatrix();
        camera.lookAt(0, 0, -1.4);
      } else {
        if (camera.fov !== camCfg.fov) {
          camera.fov = THREE.MathUtils.damp(camera.fov, camCfg.fov, 8, dt);
          camera.updateProjectionMatrix();
        }
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camCfg.camY, 8, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, camCfg.camZ, 8, dt);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, w.playerX * 0.28, 8, dt);
        camera.lookAt(camera.position.x * 0.45, camCfg.lookY, camCfg.lookZ);
      }

      // Update Star Particles (Merge VFX)
      for (let s = starParticles.length - 1; s >= 0; s--) {
        const star = starParticles[s];
        star.elapsed += dt;
        if (star.elapsed >= star.duration) {
          scene.remove(star.sprite);
          (star.sprite.material as THREE.SpriteMaterial).dispose();
          starParticles.splice(s, 1);
          continue;
        }
        star.x += star.vx * dt;
        star.y += star.vy * dt;
        star.z += star.vz * dt;
        star.vy -= 9.8 * dt; // gravity
        star.rot += star.vRot * dt;
        star.sprite.position.set(star.x, star.y, star.z);
        const p = star.elapsed / star.duration;
        (star.sprite.material as THREE.SpriteMaterial).opacity = 1 - p;
        star.sprite.scale.setScalar(0.65 * (1 - p * 0.35));
      }

      // Update Sliding Merge Glides
      for (let m = mergeGlides.length - 1; m >= 0; m--) {
        const g = mergeGlides[m];
        g.elapsed += dt;
        const p = Math.min(1, g.elapsed / g.duration);
        const curX = THREE.MathUtils.lerp(g.fromX, g.toX, p);
        const curZ = THREE.MathUtils.lerp(g.fromZ, g.toZ, p);
        const curY = Math.sin(p * Math.PI) * 0.45;
        g.movingVis.root.position.set(curX, curY, curZ);

        if (p >= 1) {
          scene.remove(g.movingVis.root);
          g.movingVis.dispose();
          spawnMergeStarBurst(g.toX, 0.4, g.toZ);
          spawnVfx('levelUp', g.toX, 0.06, g.toZ, 2.4, 0.45, true);
          mergeGlides.splice(m, 1);
        }
      }

      if (isHomeMode) {
        w.duckAnimTime += dt * 0.9;
        syncHomeBoardTilesAndChickens(w.duckAnimTime, dt);
      } else {
        // PLAYING BATTLE LOOP
        let moveDir = 0;
        if (w.keys.has('KeyA') || w.keys.has('ArrowLeft')) moveDir -= 1;
        if (w.keys.has('KeyD') || w.keys.has('ArrowRight')) moveDir += 1;
        if (moveDir !== 0) {
          w.targetX = THREE.MathUtils.clamp(w.targetX + moveDir * 7.2 * dt, LANE_MIN_X, LANE_MAX_X);
        }
        w.prevPlayerX = w.playerX;
        w.playerX = THREE.MathUtils.damp(w.playerX, w.targetX, 15, dt);

        if (w.shakeTimer > 0) {
          w.shakeTimer -= dt;
          camera.position.y += (Math.random() - 0.5) * 0.2;
        }

        // Progress & Boss
        if (!w.bossSpawned) {
          w.progress = Math.min(86, w.progress + dt * 2.4);
          if (w.progress >= 86) {
            w.bossSpawned = true;
            spawnEnemy(1.55, -28, true);
            w.bannerText = 'Boss Incoming!';
            w.bannerTimer = 1.8;
          }
        } else if (w.bossDefeated) {
          w.progress = Math.min(100, w.progress + dt * 36);
        }

        if (w.bannerTimer > 0) {
          w.bannerTimer -= dt;
          if (w.bannerTimer <= 0) w.bannerText = null;
        }

        // Dense Rainbow Tracer Fire Streams scaled by merged squad power
        const fireRate = (11 + Math.min(16, w.squadCount * 1.5)) * w.bonusRateMult;
        w.fireAccum += dt * fireRate;
        w.firePulse = Math.max(0, w.firePulse - dt * 6.5);
        const totalSquadPower = w.squadLevels.reduce((acc, lvl) => acc + 3.2 + lvl * 3.8, 0);
        const streams = Math.min(4, 1 + Math.floor((w.squadCount - 1) / 3));
        const bulletDmg = Math.max(
          8,
          Math.round(((7 + totalSquadPower * 0.45) * w.bonusDamageMult) / Math.max(1, streams * 0.55))
        );

        while (w.fireAccum >= 1) {
          w.fireAccum -= 1;
          w.firePulse = 1.0;
          soundEngine.playPopShot();
          for (let s = 0; s < streams; s++) {
            const ox = streams === 1 ? 0 : (s - (streams - 1) / 2) * 0.36;
            const matIdx = Math.floor(Math.random() * bulletMats.length);
            const bMesh = new THREE.Mesh(bulletGeo, bulletMats[matIdx]);
            const bx = w.playerX + ox + (Math.random() - 0.5) * 0.18;
            bMesh.position.set(bx, 0.56, PLAYER_Z - 0.65);
            scene.add(bMesh);
            w.bullets.push({
              x: bx,
              z: PLAYER_Z - 0.65,
              vx: (Math.random() - 0.5) * 0.35,
              damage: bulletDmg,
              mesh: bMesh,
            });

            // Muzzle flash pop at blaster nozzle
            if (w.muzzleFlashes.length < 12) {
              const mMat = muzzleFlashMat.clone();
              const mSp = new THREE.Sprite(mMat);
              const mSz = 0.42 + Math.random() * 0.14;
              mSp.scale.set(mSz, mSz, 1);
              mSp.position.set(bx, 0.58, PLAYER_Z - 0.75);
              scene.add(mSp);
              w.muzzleFlashes.push({ sprite: mSp, elapsed: 0, duration: 0.055 });
            }
          }
        }

        // Battle flock animation
        w.duckAnimTime += dt * 1.25;
        w.playerFlash = Math.max(0, w.playerFlash - dt);

        const flashHex = w.playerFlash > 0 ? 0xfca5a5 : 0xffffff;
        for (let i = 0; i < duckPool.length; i++) {
          const d = duckPool[i];
          if (!d.vis.root.visible) continue;
          d.scalePop = THREE.MathUtils.damp(d.scalePop, 1.0, 12, dt);
          const followRate = i === 0 ? 18 : Math.max(9.5, 14.5 - (i % 5) * 0.9);
          const prevX = d.curX;
          d.curX = THREE.MathUtils.damp(d.curX, w.playerX + d.targetOffsetX, followRate, dt);
          d.curZ = THREE.MathUtils.damp(d.curZ, PLAYER_Z + d.targetOffsetZ, followRate * 0.9, dt);
          d.velX = (d.curX - prevX) / Math.max(0.001, dt);
          d.vis.root.position.set(d.curX, 0, d.curZ);

          const phase = w.duckAnimTime * 11.5 + i * 1.15;
          const steerBank = THREE.MathUtils.clamp(-d.velX * 0.036, -0.22, 0.22);
          const aimYaw = THREE.MathUtils.clamp(
            -d.velX * 0.045 + (d.curX < -0.5 ? 0.16 : d.curX > 0.5 ? -0.14 : 0),
            -0.34,
            0.34
          );

          animatePuppetVisual(
            d.vis,
            phase,
            0.095,
            0.105,
            0.088,
            0.06,
            0.024,
            w.firePulse,
            steerBank,
            aimYaw,
            0,
            d.scalePop,
            flashHex
          );
        }

        if (duckPool.length > 0 && duckPool[0].vis.root.visible) {
          lvSprite.position.set(duckPool[0].curX, 1.72, duckPool[0].curZ - 0.1);
        }

        // Keep Left-Lane Queue Replenished & Spawn Right-Lane Villains
        if (!w.bossSpawned) {
          const activePairsCount = new Set(w.props.filter((p) => p.hp > 0).map((p) => p.pairId)).size;
          if (activePairsCount < 4) {
            const hpChoices = [100, 1200, 3000, 5000, 7500, 10000];
            const bHp =
              hpChoices[Math.min(hpChoices.length - 1, w.barrelTierSpawned)] +
              (stageRef.current - 1) * 400;
            const deck = laneDeckRef.current;
            const pick = deck[w.barrelTierSpawned % deck.length] ?? { kind: 'duck1', label: '+1' };
            w.barrelTierSpawned += 1;
            spawnBarrelAndCratePair(
              FRONT_BARREL_Z - activePairsCount * PAIR_SPACING - 3.5,
              bHp,
              pick.kind,
              pick.label
            );
          }

          w.spawnHordeAccum -= dt;
          if (w.spawnHordeAccum <= 0) {
            for (let col = 0; col < 3; col++) {
              spawnEnemy(0.48 + col * 1.06 + (Math.random() - 0.5) * 0.14, -28, false);
            }
            w.spawnHordeAccum = Math.max(0.85, 1.35 - stageRef.current * 0.08);
          }
        }

        // Bullets & Collisions
        const nextBullets: ActiveBullet[] = [];
        for (const b of w.bullets) {
          b.z -= 35 * dt;
          b.x += b.vx * dt;
          b.mesh.position.set(b.x, 0.65, b.z);
          if (b.z < -34) {
            scene.remove(b.mesh);
            continue;
          }

          // Sparkling stardust glitter trail in wake of bullet
          if (Math.random() < 0.32 && w.glitterParticles.length < 35) {
            const gMat = glitterMat.clone();
            const colors = [0x38bdf8, 0xfde047, 0xf472b6, 0x4ade80, 0xffffff];
            gMat.color.setHex(colors[Math.floor(Math.random() * colors.length)]);
            const gSp = new THREE.Sprite(gMat);
            const gsz = 0.16 + Math.random() * 0.12;
            gSp.scale.set(gsz, gsz, 1);
            gSp.position.set(b.x + (Math.random() - 0.5) * 0.08, 0.58 + (Math.random() - 0.5) * 0.06, b.z + 0.32);
            scene.add(gSp);
            w.glitterParticles.push({
              sprite: gSp,
              vx: (Math.random() - 0.5) * 0.25,
              vy: (Math.random() - 0.5) * 0.25,
              vz: 1.5 + Math.random() * 0.8,
              elapsed: 0,
              duration: 0.12 + Math.random() * 0.05,
            });
          }

          let hit = false;
          const hitEnemy = (e: ActiveEnemy) => {
            e.hp -= b.damage;
            e.hitTimer = 0.12;
            hit = true;

            e.hpBarGroup.visible = true;
            const pct = Math.max(0.001, e.hp / e.maxHp);
            e.hpBarFill.scale.x = pct;
            e.hpBarFill.position.x = -(1 - pct) * e.hpBarHalfWidth;

            // Fiery kinetic sparks & billowing smoke puffs ("dhowa")
            spawnCombatHitFx(b.x, 0.75, b.z, false, e.hp <= 0);
            spawnVfx('hitSpark', b.x, 0.85, b.z, 0.95, 0.16);

            if (e.hp <= 0) {
              scene.remove(e.group);
              e.dispose();
              const gainedCoins = Math.round(e.coinValue * incomeMultRef.current);
              w.enemiesDefeated += 1;
              w.stageCoins += gainedCoins;
              callbacksRef.current.onCoinsEarned(gainedCoins);
              soundEngine.playCoin();

              spawnCombatHitFx(e.x, 0.9, e.z, false, true);
              spawnVfx('explosion', e.x, 0.9, e.z, e.isBoss ? 3.5 : 1.5, 0.3);
              spawnFloatingValue(e.x, 1.5, e.z, `${gainedCoins}`, '#fef08a');

              const coinCount = e.isBoss ? 8 : 1;
              for (let c = 0; c < coinCount; c++) {
                const cTex = makeSpriteSheetTexture(atlases.coin);
                setAtlasFrame(cTex, atlases.coin, 0, 0);
                const cSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cTex, transparent: true }));
                cSp.scale.set(0.78, 0.78, 1);
                cSp.position.set(e.x, 0.9, e.z);
                scene.add(cSp);
                w.coins.push({
                  sprite: cSp,
                  tex: cTex,
                  vx: (Math.random() - 0.5) * 2.2,
                  vy: 4.2 + Math.random() * 1.8,
                  elapsed: 0,
                });
              }

              if (e.isBoss) {
                w.bossDefeated = true;
                soundEngine.playStageClear();
              }
            }
          };

          for (const e of w.enemies) {
            if (e.hp <= 0 || e.z < -1.1) continue;
            const hitR = e.isBoss ? 1.55 : 0.78;
            if (Math.abs(e.z - b.z) < 1.05 && Math.abs(e.x - b.x) < hitR) {
              hitEnemy(e);
              break;
            }
          }

          if (!hit && b.x < -0.55) {
            for (const prop of w.props) {
              if (prop.hp <= 0) continue;
              if (prop.kind === 'crate' && prop.lockedByBarrelId) {
                const blocked = w.props.some((p) => p.id === prop.lockedByBarrelId && p.hp > 0);
                if (blocked) continue;
              }
              if (Math.abs(prop.z - b.z) < 1.15 && Math.abs(prop.x - b.x) < 1.25) {
                prop.hp -= b.damage;
                prop.hitFlash = 0.1;
                prop.updateLabel(
                  prop.kind === 'barrel'
                    ? String(Math.max(0, Math.ceil(prop.hp)))
                    : prop.rewardLabel ?? '+1'
                );
                hit = true;

                // Fire & smoke impact VFX on props
                spawnCombatHitFx(b.x, 0.65, b.z + 0.2, prop.kind === 'barrel', prop.hp <= 0);
                spawnVfx('explosion', b.x, 0.35, b.z + 0.35, 1.15, 0.18);

                if (prop.hp <= 0) {
                  scene.remove(prop.group);
                  prop.dispose();
                  if (prop.kind === 'barrel') {
                    w.barrelsSmashed += 1;
                    soundEngine.playBarrelBoom();
                    w.shakeTimer = 0.15;
                    // Massive fireball and dark combustion smoke plumes on barrel boom!
                    spawnCombatHitFx(prop.x, 0.9, prop.z, true, true);
                    spawnVfx('explosion', prop.x, 0.9, prop.z, 2.8, 0.38);
                  } else {
                    claimCrate(prop);
                  }
                }
                break;
              }
            }
          }

          if (!hit) {
            for (const e of w.enemies) {
              if (e.hp <= 0 || e.z >= -1.1) continue;
              const hitR = e.isBoss ? 1.55 : 0.75;
              if (Math.abs(e.z - b.z) < 1.05 && Math.abs(e.x - b.x) < hitR) {
                hitEnemy(e);
                break;
              }
            }
          }

          if (hit) {
            scene.remove(b.mesh);
          } else {
            nextBullets.push(b);
          }
        }
        w.bullets = nextBullets;

        // Props movement
        const nextProps: ActiveProp[] = [];
        const activePairOrder: number[] = [];
        for (const p of w.props) {
          if (p.hp <= 0) continue;
          nextProps.push(p);
          if (!activePairOrder.includes(p.pairId)) {
            activePairOrder.push(p.pairId);
          }
        }
        activePairOrder.sort((a, b) => a - b);

        for (const p of nextProps) {
          const slotIdx = activePairOrder.indexOf(p.pairId);
          let targetZ = FRONT_BARREL_Z - slotIdx * PAIR_SPACING;
          if (p.kind === 'crate') {
            const frontBarrelAlive = nextProps.some(
              (other) => other.pairId === p.pairId && other.kind === 'barrel'
            );
            targetZ = frontBarrelAlive ? targetZ + CRATE_BEHIND_OFFSET : targetZ;
          }

          if (p.z < targetZ) {
            p.z = Math.min(targetZ, p.z + 9.5 * dt);
          } else {
            p.z = targetZ;
          }
          p.group.position.z = p.z;
          if (p.kind === 'crate') {
            p.group.position.y = Math.sin(now * 0.0035 + p.id * 1.5) * 0.045;
          }
          p.hitFlash = Math.max(0, p.hitFlash - dt);
          p.group.scale.setScalar(p.hitFlash > 0 ? 1.06 : 1.0);
        }
        w.props = nextProps;

        // Enemies Advance & Attack
        const nextEnemies: ActiveEnemy[] = [];
        for (const e of w.enemies) {
          if (e.hp <= 0) continue;

          let targetYaw = 0;
          if (e.z < -0.6) {
            e.z += e.speed * dt;
          } else {
            const dx = w.playerX - e.x;
            const dz = PLAYER_Z - e.z;
            const dist = Math.hypot(dx, dz);
            if (dist > 0.05) {
              const chaseSpeed = e.speed * 1.15;
              e.x += (dx / dist) * chaseSpeed * dt;
              e.z += (dz / dist) * chaseSpeed * dt;
              targetYaw = THREE.MathUtils.clamp(Math.atan2(dx, dz) * 0.55, -0.5, 0.5);
            }
          }

          e.yaw = THREE.MathUtils.damp(e.yaw, targetYaw, 10, dt);
          e.group.position.set(e.x, 0, e.z);
          e.hitTimer = Math.max(0, e.hitTimer - dt);
          e.animTime += dt * (e.isBoss ? 1.05 : 1.3);

          const isHit = e.hitTimer > 0;
          const phase = e.animTime * (e.isBoss ? 6.5 : 10.5);
          animatePuppetVisual(
            e.vis,
            phase,
            e.isBoss ? 0.085 : 0.11,
            e.isBoss ? 0.10 : 0.11,
            e.isBoss ? 0.06 : 0.09,
            e.isBoss ? 0.06 : 0.065,
            e.isBoss ? 0.042 : 0.032,
            0,
            0,
            e.yaw,
            isHit ? -0.18 : 0,
            isHit ? 1.07 : 1.0,
            isHit ? 0xfef08a : 0xffffff
          );

          const distToPlayer = Math.hypot(e.x - w.playerX, e.z - PLAYER_Z);
          if (distToPlayer < (e.isBoss ? 1.65 : 0.95)) {
            const loss = e.isBoss ? 2 : 1;
            for (let l = 0; l < loss && w.squadLevels.length > 0; l++) {
              w.squadLevels.pop();
            }
            w.squadCount = w.squadLevels.length;
            ensureDuckVisuals(w.squadLevels);
            w.playerFlash = 0.35;
            w.shakeTimer = 0.22;
            soundEngine.playHitHurt();
            spawnVfx('hitSpark', w.playerX, 0.9, PLAYER_Z, 1.45, 0.22);

            if (w.squadCount <= 0 && !w.stageEnded) {
              w.stageEnded = true;
              callbacksRef.current.onStageEnd({
                stage: stageRef.current,
                cleared: false,
                coinsEarned: w.stageCoins,
                gemsEarned: 0,
                enemiesDefeated: w.enemiesDefeated,
                barrelsSmashed: w.barrelsSmashed,
                cratesClaimed: w.cratesClaimed,
                finalSquad: 0,
              });
            }

            if (!e.isBoss) {
              scene.remove(e.group);
              e.dispose();
              continue;
            } else {
              e.z = PLAYER_Z - 3.6;
              e.group.position.set(e.x, 0, e.z);
            }
          }

          nextEnemies.push(e);
        }
        w.enemies = nextEnemies;

        // Billowing Cartoon Smoke Puffs ("dhowa")
        w.smokePuffs = w.smokePuffs.filter((sp) => {
          sp.elapsed += dt;
          if (sp.elapsed >= sp.duration) {
            scene.remove(sp.sprite);
            (sp.sprite.material as THREE.Material).dispose();
            return false;
          }
          const p = sp.elapsed / sp.duration;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.z += sp.vz * dt;
          sp.rot += sp.rotSpeed * dt;
          sp.sprite.material.rotation = sp.rot;
          sp.sprite.position.set(sp.x, sp.y, sp.z);
          const curScale = THREE.MathUtils.lerp(sp.scaleStart, sp.scaleEnd, Math.sqrt(p));
          sp.sprite.scale.set(curScale, curScale, 1);
          sp.sprite.material.opacity = Math.max(0, 0.78 * (1 - p));
          return true;
        });

        // Fiery Combustion Sparks
        w.fireSparks = w.fireSparks.filter((fs) => {
          fs.elapsed += dt;
          if (fs.elapsed >= fs.duration) {
            scene.remove(fs.sprite);
            (fs.sprite.material as THREE.Material).dispose();
            return false;
          }
          const p = fs.elapsed / fs.duration;
          fs.x += fs.vx * dt;
          fs.y += fs.vy * dt;
          fs.z += fs.vz * dt;
          fs.vy -= 14 * dt;
          fs.sprite.position.set(fs.x, fs.y, fs.z);
          const curSz = (1 - p) * 0.32;
          fs.sprite.scale.set(curSz, curSz, 1);
          fs.sprite.material.opacity = 1 - p * p;
          return true;
        });

        // Stardust Glitter Trail
        w.glitterParticles = w.glitterParticles.filter((g) => {
          g.elapsed += dt;
          if (g.elapsed >= g.duration) {
            scene.remove(g.sprite);
            (g.sprite.material as THREE.Material).dispose();
            return false;
          }
          const p = g.elapsed / g.duration;
          g.sprite.position.x += g.vx * dt;
          g.sprite.position.y += g.vy * dt;
          g.sprite.position.z += g.vz * dt;
          const curScale = (1 - p) * 0.22;
          g.sprite.scale.set(curScale, curScale, 1);
          g.sprite.material.opacity = 1 - p;
          return true;
        });

        // Gun Muzzle Flashes
        w.muzzleFlashes = w.muzzleFlashes.filter((m) => {
          m.elapsed += dt;
          if (m.elapsed >= m.duration) {
            scene.remove(m.sprite);
            (m.sprite.material as THREE.Material).dispose();
            return false;
          }
          const p = m.elapsed / m.duration;
          m.sprite.material.opacity = 1 - p;
          return true;
        });

        // VFX
        w.vfx = w.vfx.filter((v) => {
          v.elapsed += dt;
          if (v.elapsed >= v.duration) {
            scene.remove(v.obj);
            v.tex.dispose();
            v.mat.dispose();
            return false;
          }
          const f = Math.floor((v.elapsed / v.duration) * v.frames);
          setAtlasFrame(v.tex, v.atlas, v.row, f);
          return true;
        });

        // Coins
        w.coins = w.coins.filter((c) => {
          c.elapsed += dt;
          if (c.elapsed >= 0.6) {
            scene.remove(c.sprite);
            c.tex.dispose();
            (c.sprite.material as THREE.SpriteMaterial).dispose();
            return false;
          }
          c.sprite.position.x += c.vx * dt;
          c.sprite.position.y += c.vy * dt;
          c.vy -= 14 * dt;
          setAtlasFrame(c.tex, atlases.coin, 0, Math.floor(c.elapsed * 16) % atlases.coin.cols);
          return true;
        });

        // Floating texts
        w.floatingTexts = w.floatingTexts.filter((ft) => {
          ft.elapsed += dt;
          if (ft.elapsed >= ft.duration) {
            scene.remove(ft.sprite);
            ft.tex.dispose();
            (ft.sprite.material as THREE.SpriteMaterial).dispose();
            return false;
          }
          ft.sprite.position.y += ft.vy * dt;
          (ft.sprite.material as THREE.SpriteMaterial).opacity = 1 - ft.elapsed / ft.duration;
          return true;
        });

        // Stage Clear Check
        if (w.bossDefeated && w.progress >= 100 && !w.stageEnded) {
          w.stageEnded = true;
          callbacksRef.current.onStageEnd({
            stage: stageRef.current,
            cleared: true,
            coinsEarned: w.stageCoins,
            gemsEarned: 2 + Math.floor((stageRef.current + 1) / 2),
            enemiesDefeated: w.enemiesDefeated,
            barrelsSmashed: w.barrelsSmashed,
            cratesClaimed: w.cratesClaimed,
            finalSquad: w.squadCount,
          });
        }

        // Sync HUD ~15Hz
        hudAccum += dt;
        if (hudAccum >= 0.065) {
          hudAccum = 0;
          const activeBoss = w.enemies.find((e) => e.isBoss);
          callbacksRef.current.onHudUpdate({
            stage: stageRef.current,
            progressPct: Math.min(100, Math.floor(w.progress)),
            stageCoins: w.stageCoins,
            totalCoins: totalCoinsRef.current,
            squadCount: w.squadCount,
            squadLevel: w.squadLevel,
            bossActive: Boolean(activeBoss),
            bossHpPct: activeBoss ? Math.max(0, activeBoss.hp / activeBoss.maxHp) : null,
            bannerText: w.bannerText,
          });
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      rafId = window.setTimeout(tick, 16);
    } else {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(rafId);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      clearDynamicEntities();
      studioTexSetRef.current.clear();
      lvLabel.texture.dispose();
      for (const d of disposables) d.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [atlases]);

  return <div ref={mountRef} className="w-full h-full relative" />;
};
