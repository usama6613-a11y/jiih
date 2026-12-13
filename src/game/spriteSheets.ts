import {
  buildPuppetCutoutFromFrame,
  extractChromaQuadrantFrames,
  extractSingleChromaFrame,
  GAME_ART,
  loadImage,
  recolorCutoutTier,
  StudioPuppetCutout,
} from './assets';
import { CHICKEN_TIERS } from './types';

export interface SpriteRowSpec {
  name: string;
  row: number;
  frames: number;
  fps: number;
  loop: boolean;
}

export interface SpriteSheetAtlas {
  id: string;
  title: string;
  description: string;
  canvas: HTMLCanvasElement;
  dataUrl: string;
  frameWidth: number;
  frameHeight: number;
  cols: number;
  rows: number;
  animations: Record<string, SpriteRowSpec>;
}

export interface PuppetRigTextures {
  bodyCanvas: HTMLCanvasElement;
  footLCanvas: HTMLCanvasElement;
  footRCanvas: HTMLCanvasElement;
  footLNormX: number;
  footRNormX: number;
  ankleNormY: number;
}

export interface SpriteAtlasPack {
  duckTrooper: SpriteSheetAtlas;
  gangsterMinion: SpriteSheetAtlas;
  gangsterBoss: SpriteSheetAtlas;
  props: SpriteSheetAtlas;
  vfx: SpriteSheetAtlas;
  coin: SpriteSheetAtlas;
  puppets: {
    trooper: PuppetRigTextures;
    captain: PuppetRigTextures;
    minion: PuppetRigTextures;
    boss: PuppetRigTextures;
    tiers: Record<number, PuppetRigTextures>;
  };
  tierPreviews: Record<number, string>;
  all: SpriteSheetAtlas[];
}

function makeCanvas(cols: number, rows: number, fw: number, fh: number) {
  const canvas = document.createElement('canvas');
  canvas.width = cols * fw;
  canvas.height = rows * fh;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

function drawCapsule(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string | CanvasGradient,
  stroke = '#1e293b',
  lw = 3.2
) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (lw > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

/**
 * High-resolution 256x256 per-frame Chicken Trooper & Captain sprite sheet
 * with multi-stop volumetric shading, glossy helmet highlights, feathered contours,
 * detailed plasma blaster, and glowing muzzle bloom (matching the 3D AAAAA hero rig).
 */
function bakeDuckSheet(): SpriteSheetAtlas {
  const fw = 256;
  const fh = 256;
  const cols = 8;
  const rows = 2;
  const { canvas, ctx } = makeCanvas(cols, rows, fw, fh);

  const drawChickenTrooper = (col: number, row: number, isLeader: boolean) => {
    const t = (col / cols) * Math.PI * 2;
    const waddleTilt = Math.sin(t) * 0.095;
    const bob = Math.abs(Math.cos(t)) * -7;
    const leftFootY = Math.sin(t) > 0 ? -9 : 3;
    const rightFootY = Math.sin(t) < 0 ? -9 : 3;
    const recoil = col % 2 === 0 ? -6 : 0;

    const cx = col * fw + fw / 2 - 4;
    const cy = row * fh + fh / 2 + 24 + bob;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(waddleTilt);
    ctx.scale(1.88, 1.88);

    // Contact Shadow beneath chicken
    const groundShadow = ctx.createRadialGradient(0, 34, 2, 0, 34, 26);
    groundShadow.addColorStop(0, 'rgba(15, 23, 42, 0.35)');
    groundShadow.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = groundShadow;
    ctx.beginPath();
    ctx.ellipse(0, 34, 25, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sculpted 3-toed orange chicken feet with highlight
    const drawChickenFoot = (fx: number, fy: number) => {
      const fGrad = ctx.createLinearGradient(fx, fy - 5, fx, fy + 7);
      fGrad.addColorStop(0, '#fb923c');
      fGrad.addColorStop(1, '#ea580c');
      ctx.fillStyle = fGrad;
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(fx - 8.5, fy + 4.5);
      ctx.lineTo(fx - 2, fy - 4);
      ctx.lineTo(fx + 2, fy - 4);
      ctx.lineTo(fx + 8.5, fy + 4.5);
      ctx.lineTo(fx + 3, fy + 6.5);
      ctx.lineTo(fx, fy + 4.5);
      ctx.lineTo(fx - 3, fy + 6.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };
    drawChickenFoot(-10, 29 + leftFootY * 0.5);
    drawChickenFoot(11, 29 + rightFootY * 0.5);

    // Lush ruffled chicken tail feathers sticking out behind-left
    const tailGrad = ctx.createLinearGradient(-34, 0, -10, 24);
    tailGrad.addColorStop(0, '#ffffff');
    tailGrad.addColorStop(1, '#cbd5e1');
    ctx.beginPath();
    ctx.moveTo(-14, 6);
    ctx.quadraticCurveTo(-35, -4, -31, 10);
    ctx.quadraticCurveTo(-36, 17, -27, 20);
    ctx.quadraticCurveTo(-31, 28, -17, 25);
    ctx.lineTo(-10, 22);
    ctx.closePath();
    ctx.fillStyle = tailGrad;
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Plump volumetric white chicken body + warm rim highlight
    const bodyGrad = ctx.createRadialGradient(-6, -3, 3, 2, 11, 27);
    bodyGrad.addColorStop(0, '#ffffff');
    bodyGrad.addColorStop(0.68, '#f8fafc');
    bodyGrad.addColorStop(1, '#94a3b8');
    drawCapsule(ctx, 0, 10, 21.5, 20.5, bodyGrad, '#0f172a', 2.8);

    // Soft belly specular shine
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(5, 8, 9, 12, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Left tucked wing with shaded edge
    const wingLGrad = ctx.createLinearGradient(-24, 0, -10, 22);
    wingLGrad.addColorStop(0, '#ffffff');
    wingLGrad.addColorStop(1, '#cbd5e1');
    drawCapsule(ctx, -18, 10, 8, 12.5, wingLGrad, '#0f172a', 2.4);

    // Volumetric Chicken Head
    const headGrad = ctx.createRadialGradient(-4, -25, 2, 2, -19, 20);
    headGrad.addColorStop(0, '#ffffff');
    headGrad.addColorStop(0.7, '#f1f5f9');
    headGrad.addColorStop(1, '#94a3b8');
    drawCapsule(ctx, 1, -19, 17.5, 16, headGrad, '#0f172a', 2.8);

    // Rosy cheek blush
    ctx.fillStyle = 'rgba(251, 113, 133, 0.45)';
    ctx.beginPath();
    ctx.ellipse(7, -14, 4.5, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glossy Tactical Helmet Dome (Blue Trooper / Gold Captain)
    const helmGrad = ctx.createLinearGradient(-16, -35, 16, -24);
    if (isLeader) {
      helmGrad.addColorStop(0, '#fef08a');
      helmGrad.addColorStop(0.45, '#f59e0b');
      helmGrad.addColorStop(1, '#b45309');
    } else {
      helmGrad.addColorStop(0, '#60a5fa');
      helmGrad.addColorStop(0.45, '#2563eb');
      helmGrad.addColorStop(1, '#1e3a8a');
    }
    ctx.fillStyle = helmGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-16.5, -32.5, 34, 8, 4);
    ctx.fill();
    ctx.stroke();

    // Glossy rim streak across helmet
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.roundRect(-12, -31.2, 18, 2.2, 1.5);
    ctx.fill();

    // Prominent 4-lobe Bright Red Rooster Comb (Kalgi) with glossy specular
    const combGrad = ctx.createLinearGradient(-10, -52, 12, -31);
    combGrad.addColorStop(0, '#fca5a5');
    combGrad.addColorStop(0.35, '#ef4444');
    combGrad.addColorStop(1, '#991b1b');
    ctx.beginPath();
    ctx.moveTo(-11, -32);
    ctx.quadraticCurveTo(-15, -46, -7, -43);
    ctx.quadraticCurveTo(-3, -54, 3, -45);
    ctx.quadraticCurveTo(9, -55, 13, -42);
    ctx.quadraticCurveTo(20, -46, 14, -32);
    ctx.closePath();
    ctx.fillStyle = combGrad;
    ctx.fill();
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    if (isLeader) {
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-13, -32);
      ctx.lineTo(-15, -42);
      ctx.lineTo(-8, -37);
      ctx.lineTo(-3, -44);
      ctx.lineTo(1, -32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Glossy Expressive Eye + Double Catchlight
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(9.5, -21, 5.2, 5.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(11, -21, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(12, -22.4, 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Sculpted 3D-shaded Golden Yellow Beak + Red Wattle
    const beakGrad = ctx.createLinearGradient(15, -23, 30, -11);
    beakGrad.addColorStop(0, '#fef08a');
    beakGrad.addColorStop(0.55, '#facc15');
    beakGrad.addColorStop(1, '#ca8a04');
    ctx.beginPath();
    ctx.moveTo(15, -23);
    ctx.lineTo(32, -17);
    ctx.lineTo(15, -11);
    ctx.closePath();
    ctx.fillStyle = beakGrad;
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.3;
    ctx.stroke();

    drawCapsule(ctx, 18.5, -8.5, 4, 5, '#ef4444', '#7f1d1d', 2);

    // Right wing + Shaded Plasma Blaster + Glowing Muzzle Flare
    ctx.save();
    ctx.translate(16, 4 + recoil * 0.45);
    const gunGrad = ctx.createLinearGradient(-2, -16, 10, 6);
    if (isLeader) {
      gunGrad.addColorStop(0, '#fbbf24');
      gunGrad.addColorStop(1, '#92400e');
    } else {
      gunGrad.addColorStop(0, '#3b82f6');
      gunGrad.addColorStop(1, '#1e293b');
    }
    ctx.fillStyle = gunGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-2, -16, 12, 22, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(1, -22, 6, 7);
    if (col % 2 === 0) {
      const mGlow = ctx.createRadialGradient(4, -26, 1, 4, -26, 10);
      mGlow.addColorStop(0, '#ffffff');
      mGlow.addColorStop(0.45, '#fef08a');
      mGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = mGlow;
      ctx.beginPath();
      ctx.arc(4, -26, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    drawCapsule(ctx, -3, 3, 7, 9.5, '#ffffff', '#0f172a', 2.3);
    ctx.restore();

    ctx.restore();
  };

  for (let c = 0; c < cols; c++) {
    drawChickenTrooper(c, 0, false);
    drawChickenTrooper(c, 1, true);
  }

  return {
    id: 'duckTrooper',
    title: 'Chicken War Squad',
    description: '8x2 Studio 3D sprite sheet (256px): Back-view Chicken Troopers and Golden-crest Captain.',
    canvas,
    dataUrl: canvas.toDataURL('image/png'),
    frameWidth: fw,
    frameHeight: fh,
    cols,
    rows,
    animations: {
      trooper: { name: 'Chicken March', row: 0, frames: 8, fps: 14, loop: true },
      leader: { name: 'Captain Fire', row: 1, frames: 8, fps: 14, loop: true },
    },
  };
}

/**
 * High-resolution 256x256 per-frame Enemy Top-Hat Chicken Soldier sprite sheet
 * with volumetric shading, glossy shades, feathered V-shirt, purple tie, and hit-flinch frames.
 */
function bakeGangsterMinionSheet(): SpriteSheetAtlas {
  const fw = 256;
  const fh = 256;
  const cols = 8;
  const rows = 2;
  const { canvas, ctx } = makeCanvas(cols, rows, fw, fh);

  const drawEnemyChicken = (col: number, row: number, hitFlash: boolean) => {
    const t = (col / cols) * Math.PI * 2;
    const stride = Math.sin(t);
    const bob = Math.abs(Math.cos(t)) * -8;
    const cx = col * fw + fw / 2;
    const cy = row * fh + fh / 2 + 28 + bob;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(hitFlash ? -0.14 : stride * 0.085);
    ctx.scale(2.05, 2.05);

    // Contact shadow
    const gShadow = ctx.createRadialGradient(0, 29, 2, 0, 29, 24);
    gShadow.addColorStop(0, 'rgba(15, 23, 42, 0.36)');
    gShadow.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = gShadow;
    ctx.beginPath();
    ctx.ellipse(0, 29, 22, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3-toed orange chicken talons stepping forward
    const drawTalon = (tx: number, ty: number) => {
      const fGrad = ctx.createLinearGradient(tx, ty - 5, tx, ty + 6);
      fGrad.addColorStop(0, '#fb923c');
      fGrad.addColorStop(1, '#ea580c');
      ctx.fillStyle = fGrad;
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(tx - 7.5, ty + 4);
      ctx.lineTo(tx - 2, ty - 4);
      ctx.lineTo(tx + 2, ty - 4);
      ctx.lineTo(tx + 7.5, ty + 4);
      ctx.lineTo(tx + 2.5, ty + 6);
      ctx.lineTo(tx, ty + 4);
      ctx.lineTo(tx - 2.5, ty + 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };
    drawTalon(-8, 22 + stride * 4.5);
    drawTalon(8, 22 - stride * 4.5);

    // Volumetric dark gangster suit torso
    const suitGrad = ctx.createLinearGradient(-15, -4, 15, 22);
    if (hitFlash) {
      suitGrad.addColorStop(0, '#fef9c3');
      suitGrad.addColorStop(1, '#fde047');
    } else {
      suitGrad.addColorStop(0, '#3f3f46');
      suitGrad.addColorStop(0.5, '#27272a');
      suitGrad.addColorStop(1, '#09090b');
    }
    ctx.fillStyle = suitGrad;
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-15, -4, 30, 24, 9);
    ctx.fill();
    ctx.stroke();

    // White feathered shirt V & shaded purple silk tie
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(-6.5, -4);
    ctx.lineTo(0, 11);
    ctx.lineTo(6.5, -4);
    ctx.closePath();
    ctx.fill();

    const tieGrad = ctx.createLinearGradient(0, -2, 0, 11);
    tieGrad.addColorStop(0, '#c084fc');
    tieGrad.addColorStop(1, '#7e22ce');
    ctx.fillStyle = tieGrad;
    ctx.beginPath();
    ctx.moveTo(-2, -2);
    ctx.lineTo(2, -2);
    ctx.lineTo(2.4, 8);
    ctx.lineTo(0, 11.5);
    ctx.lineTo(-2.4, 8);
    ctx.closePath();
    ctx.fill();

    // Flapping chicken wings with highlight edge
    const wingGrad = ctx.createLinearGradient(-18, -4, -18, 16);
    wingGrad.addColorStop(0, hitFlash ? '#ffffff' : '#64748b');
    wingGrad.addColorStop(1, hitFlash ? '#fde047' : '#1e293b');
    drawCapsule(ctx, -18, 6 - stride * 5, 5.5, 10, wingGrad, '#09090b', 2.2);
    drawCapsule(ctx, 18, 6 + stride * 5, 5.5, 10, wingGrad, '#09090b', 2.2);

    // Volumetric Enemy Chicken Head
    const headGrad = ctx.createRadialGradient(-4, -21, 2, 0, -16, 17);
    headGrad.addColorStop(0, '#ffffff');
    headGrad.addColorStop(0.7, hitFlash ? '#fef9c3' : '#e2e8f0');
    headGrad.addColorStop(1, hitFlash ? '#fde047' : '#94a3b8');
    drawCapsule(ctx, 0, -16, 16, 14.5, headGrad, '#0f172a', 2.6);

    // Glossy wraparound sunglasses with sharp specular glint
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.roundRect(-12.5, -22.5, 10.5, 6.5, 2);
    ctx.roundRect(2, -22.5, 10.5, 6.5, 2);
    ctx.fill();
    ctx.fillRect(-2, -20.5, 4, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(-11, -21.5, 4.5, 1.4);
    ctx.fillRect(3.5, -21.5, 4.5, 1.4);

    // Red wattle + shaded pointed yellow chicken beak
    drawCapsule(ctx, 0, -8, 4.5, 4.5, '#ef4444', '#7f1d1d', 1.9);
    const beakGrad = ctx.createLinearGradient(-6, -15, 6, -6.5);
    beakGrad.addColorStop(0, '#fef08a');
    beakGrad.addColorStop(0.6, '#facc15');
    beakGrad.addColorStop(1, '#ca8a04');
    ctx.beginPath();
    ctx.moveTo(-6, -15);
    ctx.lineTo(6, -15);
    ctx.lineTo(0, -6.5);
    ctx.closePath();
    ctx.fillStyle = beakGrad;
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.1;
    ctx.stroke();

    // Shaded Red rooster comb peeking out from under the Top Hat
    const combGrad = ctx.createLinearGradient(-6, -38, 6, -27);
    combGrad.addColorStop(0, '#fca5a5');
    combGrad.addColorStop(0.45, '#ef4444');
    combGrad.addColorStop(1, '#991b1b');
    ctx.beginPath();
    ctx.moveTo(-6, -28);
    ctx.quadraticCurveTo(-7, -36, -1, -33);
    ctx.quadraticCurveTo(3, -38, 7, -32);
    ctx.lineTo(6, -27);
    ctx.closePath();
    ctx.fillStyle = combGrad;
    ctx.fill();
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 1.9;
    ctx.stroke();

    // Glossy Dark Top Hat with purple satin band
    const hatGrad = ctx.createLinearGradient(-12, -48, 12, -32);
    hatGrad.addColorStop(0, '#3f3f46');
    hatGrad.addColorStop(0.4, '#18181b');
    hatGrad.addColorStop(1, '#09090b');
    ctx.fillStyle = hatGrad;
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.roundRect(-18, -32, 36, 5.5, 3);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(-11, -48, 22, 17, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#a855f7';
    ctx.fillRect(-11, -35.5, 22, 3.8);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(-8, -46, 3, 10);

    ctx.restore();
  };

  for (let c = 0; c < cols; c++) drawEnemyChicken(c, 0, false);
  for (let c = 0; c < cols; c++) drawEnemyChicken(c, 1, c % 2 === 0);

  return {
    id: 'gangsterMinion',
    title: 'Enemy Chicken Soldiers',
    description: '8x2 Studio 3D sprite sheet (256px): Top-hat rooster soldiers marching and hit flinch.',
    canvas,
    dataUrl: canvas.toDataURL('image/png'),
    frameWidth: fw,
    frameHeight: fh,
    cols,
    rows,
    animations: {
      march: { name: 'Chicken March', row: 0, frames: 8, fps: 14, loop: true },
      hit: { name: 'Hit Flinch', row: 1, frames: 8, fps: 16, loop: false },
    },
  };
}

/**
 * High-resolution 320x320 per-frame Giant Flaming Rooster Syndicate Boss sprite sheet
 * with animated fiery shoulder plumes, glowing red eyes, gold-trimmed top hat, and stomp/hit frames.
 */
function bakeGangsterBossSheet(): SpriteSheetAtlas {
  const fw = 320;
  const fh = 320;
  const cols = 8;
  const rows = 2;
  const { canvas, ctx } = makeCanvas(cols, rows, fw, fh);

  const drawBossChicken = (col: number, row: number, hitFlash: boolean) => {
    const t = (col / cols) * Math.PI * 2;
    const stomp = Math.sin(t);
    const bob = Math.abs(Math.cos(t)) * -9;
    const cx = col * fw + fw / 2;
    const cy = row * fh + fh / 2 + 28 + bob;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(hitFlash ? -0.1 : stomp * 0.055);
    ctx.scale(1.75, 1.75);

    // Ground shadow
    const bShadow = ctx.createRadialGradient(0, 48, 4, 0, 48, 44);
    bShadow.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
    bShadow.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = bShadow;
    ctx.beginPath();
    ctx.ellipse(0, 48, 42, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated Fiery Shoulder Flame Plumes
    for (let f = -1; f <= 1; f += 2) {
      const fy = -10 + Math.sin(t + f) * 5;
      const flameGrad = ctx.createRadialGradient(f * 35, fy, 2, f * 35, fy, 20);
      flameGrad.addColorStop(0, '#fef08a');
      flameGrad.addColorStop(0.5, '#f97316');
      flameGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = flameGrad;
      ctx.beginPath();
      ctx.arc(f * 35, fy, 20, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.ellipse(f * 35, fy - 4, 6.5, 11, f * 0.15, 0, Math.PI * 2);
      ctx.fill();
    }

    // Heavy shaded orange chicken talons
    const drawBossTalon = (tx: number, ty: number) => {
      const tGrad = ctx.createLinearGradient(tx, ty - 9, tx, ty + 10);
      tGrad.addColorStop(0, '#fb923c');
      tGrad.addColorStop(1, '#c2410c');
      ctx.fillStyle = tGrad;
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(tx - 13, ty + 7);
      ctx.lineTo(tx - 4, ty - 8);
      ctx.lineTo(tx + 4, ty - 8);
      ctx.lineTo(tx + 13, ty + 7);
      ctx.lineTo(tx + 4, ty + 11);
      ctx.lineTo(tx, ty + 7);
      ctx.lineTo(tx - 4, ty + 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };
    drawBossTalon(-15, 38 + stomp * 6);
    drawBossTalon(15, 38 - stomp * 6);

    // Volumetric Boss Coat Body
    const coatGrad = ctx.createLinearGradient(-28, -10, 28, 34);
    if (hitFlash) {
      coatGrad.addColorStop(0, '#fef9c3');
      coatGrad.addColorStop(1, '#facc15');
    } else {
      coatGrad.addColorStop(0, '#334155');
      coatGrad.addColorStop(0.4, '#18181b');
      coatGrad.addColorStop(1, '#09090b');
    }
    ctx.fillStyle = coatGrad;
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-28, -10, 56, 44, 14);
    ctx.fill();
    ctx.stroke();

    // Feathered chest V & crimson tie
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(-12, -10);
    ctx.lineTo(0, 19);
    ctx.lineTo(12, -10);
    ctx.closePath();
    ctx.fill();

    const bossTieGrad = ctx.createLinearGradient(0, -6, 0, 18);
    bossTieGrad.addColorStop(0, '#f87171');
    bossTieGrad.addColorStop(1, '#b91c1c');
    ctx.fillStyle = bossTieGrad;
    ctx.beginPath();
    ctx.moveTo(-3.5, -6);
    ctx.lineTo(3.5, -6);
    ctx.lineTo(4.2, 13);
    ctx.lineTo(0, 19);
    ctx.lineTo(-4.2, 13);
    ctx.closePath();
    ctx.fill();

    // Giant feathered wings
    const bWingGrad = ctx.createLinearGradient(-35, -4, -35, 28);
    bWingGrad.addColorStop(0, hitFlash ? '#ffffff' : '#475569');
    bWingGrad.addColorStop(1, hitFlash ? '#fde047' : '#0f172a');
    drawCapsule(ctx, -35, 12 - stomp * 7, 11, 16, bWingGrad, '#09090b', 2.6);
    drawCapsule(ctx, 35, 12 + stomp * 7, 11, 16, bWingGrad, '#09090b', 2.6);

    // Boss Rooster Head
    const bHeadGrad = ctx.createRadialGradient(-6, -34, 4, 0, -28, 26);
    bHeadGrad.addColorStop(0, '#ffffff');
    bHeadGrad.addColorStop(0.7, hitFlash ? '#fef9c3' : '#e2e8f0');
    bHeadGrad.addColorStop(1, hitFlash ? '#fde047' : '#94a3b8');
    drawCapsule(ctx, 0, -28, 24, 21, bHeadGrad, '#0f172a', 2.8);

    // Angry shades with glowing crimson eyes
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.roundRect(-17.5, -36.5, 15.5, 9.5, 2.5);
    ctx.roundRect(2, -36.5, 15.5, 9.5, 2.5);
    ctx.fill();
    ctx.fillRect(-2, -33, 4, 3);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(-9.5, -31.8, 3, 0, Math.PI * 2);
    ctx.arc(9.5, -31.8, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-9.5, -31.8, 1.3, 0, Math.PI * 2);
    ctx.arc(9.5, -31.8, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Red rooster wattle & shaded sharp yellow beak
    drawCapsule(ctx, 0, -14, 6.5, 6.5, '#ef4444', '#7f1d1d', 2.2);
    const bBeakGrad = ctx.createLinearGradient(-10, -24, 10, -10);
    bBeakGrad.addColorStop(0, '#fef08a');
    bBeakGrad.addColorStop(0.55, '#facc15');
    bBeakGrad.addColorStop(1, '#ca8a04');
    ctx.beginPath();
    ctx.moveTo(-10, -24);
    ctx.lineTo(10, -24);
    ctx.lineTo(0, -10);
    ctx.closePath();
    ctx.fillStyle = bBeakGrad;
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Big shaded red rooster comb
    const bCombGrad = ctx.createLinearGradient(-10, -62, 12, -45);
    bCombGrad.addColorStop(0, '#fca5a5');
    bCombGrad.addColorStop(0.4, '#ef4444');
    bCombGrad.addColorStop(1, '#991b1b');
    ctx.beginPath();
    ctx.moveTo(-10, -45);
    ctx.quadraticCurveTo(-12, -57, -3, -53);
    ctx.quadraticCurveTo(2, -62, 7, -53);
    ctx.quadraticCurveTo(14, -57, 12, -45);
    ctx.closePath();
    ctx.fillStyle = bCombGrad;
    ctx.fill();
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Gold-trimmed Boss Top Hat
    const bHatGrad = ctx.createLinearGradient(-17, -75, 17, -49);
    bHatGrad.addColorStop(0, '#3f3f46');
    bHatGrad.addColorStop(0.35, '#18181b');
    bHatGrad.addColorStop(1, '#09090b');
    ctx.fillStyle = bHatGrad;
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-27, -49, 54, 7.5, 4);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-17, -75, 34, 27, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-17, -55, 34, 5.5);
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    ctx.fillRect(-13, -72, 4.5, 15);

    ctx.restore();
  };

  for (let c = 0; c < cols; c++) drawBossChicken(c, 0, false);
  for (let c = 0; c < cols; c++) drawBossChicken(c, 1, c % 2 === 0);

  return {
    id: 'gangsterBoss',
    title: 'Rooster Syndicate Boss',
    description: '8x2 Studio 3D boss sprite sheet (320px): Giant flaming Top-Hat Rooster Boss stomp and hit flinch.',
    canvas,
    dataUrl: canvas.toDataURL('image/png'),
    frameWidth: fw,
    frameHeight: fh,
    cols,
    rows,
    animations: {
      stomp: { name: 'Boss Stomp', row: 0, frames: 8, fps: 12, loop: true },
      hit: { name: 'Boss Hit', row: 1, frames: 8, fps: 16, loop: false },
    },
  };
}

function bakePropSheet(): SpriteSheetAtlas {
  const fw = 128;
  const fh = 128;
  const cols = 6;
  const rows = 2;
  const { canvas, ctx } = makeCanvas(cols, rows, fw, fh);

  for (let c = 0; c < 6; c++) {
    const cx = c * fw + fw / 2;
    const cy = fw / 2 + 6;
    ctx.save();
    ctx.translate(cx, cy);
    const bGrad = ctx.createLinearGradient(-34, 0, 34, 0);
    bGrad.addColorStop(0, '#b91c1c');
    bGrad.addColorStop(0.35, '#ef4444');
    bGrad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = bGrad;
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-32, -38, 64, 78, 12);
    ctx.fill();
    ctx.stroke();
    drawCapsule(ctx, 0, -35, 32, 10, '#f87171', '#450a0a', 2.8);
    ctx.restore();
  }

  for (let c = 0; c < 6; c++) {
    const cx = c * fw + fw / 2;
    const cy = fh + fw / 2 + 6;
    ctx.save();
    ctx.translate(cx, cy);
    const cGrad = ctx.createLinearGradient(-36, -36, 36, 36);
    cGrad.addColorStop(0, '#38bdf8');
    cGrad.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = cGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-36, -36, 72, 74, 12);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  return {
    id: 'props',
    title: 'Barrels & Upgrade Crates',
    description: '6x2 prop sprite sheet: Red Barrels and Blue Upgrade Crates.',
    canvas,
    dataUrl: canvas.toDataURL('image/png'),
    frameWidth: fw,
    frameHeight: fh,
    cols,
    rows,
    animations: {
      barrel: { name: 'Red Barrel', row: 0, frames: 6, fps: 12, loop: false },
      crate: { name: 'Blue Crate', row: 1, frames: 6, fps: 10, loop: true },
    },
  };
}

function bakeVfxSheet(): SpriteSheetAtlas {
  const fw = 128;
  const fh = 128;
  const cols = 8;
  const rows = 3;
  const { canvas, ctx } = makeCanvas(cols, rows, fw, fh);

  // Row 0: Barrel / Enemy Fireball Explosion
  for (let c = 0; c < 8; c++) {
    const p = c / 7;
    const cx = c * fw + fw / 2;
    const cy = fw / 2;
    const alpha = 1 - p * 0.9;
    const r = 18 + p * 44;
    ctx.save();
    ctx.translate(cx, cy);
    const grad = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r);
    grad.addColorStop(0, `rgba(254, 249, 195, ${alpha})`);
    grad.addColorStop(0.55, `rgba(251, 146, 60, ${alpha * 0.95})`);
    grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Row 1: Expanding Golden Floor Halo Ring (exact match to 00:06!)
  for (let c = 0; c < 8; c++) {
    const p = c / 7;
    const cx = c * fw + fw / 2;
    const cy = fh + fw / 2;
    const alpha = 1 - p * 0.85;
    const r = 16 + p * 44;
    ctx.save();
    ctx.translate(cx, cy);
    const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
    g.addColorStop(0, `rgba(254, 249, 195, ${alpha * 0.15})`);
    g.addColorStop(0.7, `rgba(253, 224, 71, ${alpha * 0.65})`);
    g.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(254, 240, 138, ${alpha})`;
    ctx.lineWidth = Math.max(2.5, 9 * (1 - p));
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Row 2: Rainbow Hit Sparks
  const sparkColors = ['#38bdf8', '#fde047', '#f472b6', '#fb923c', '#4ade80', '#ffffff'];
  for (let c = 0; c < 6; c++) {
    const p = c / 5;
    const cx = c * fw + fw / 2;
    const cy = fh * 2 + fw / 2;
    const alpha = 1 - p;
    ctx.save();
    ctx.translate(cx, cy);
    for (let s = 0; s < 6; s++) {
      const ang = (s / 6) * Math.PI * 2 + 0.3;
      const dist = 10 + p * 32;
      ctx.fillStyle = sparkColors[s];
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * dist, Math.sin(ang) * dist, 5 * (1 - p * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  return {
    id: 'vfx',
    title: 'Arcade VFX Sheet',
    description: '8x3 effects sprite sheet: Barrel Explosion, Golden Squad Ring, and Rainbow Hit Sparks.',
    canvas,
    dataUrl: canvas.toDataURL('image/png'),
    frameWidth: fw,
    frameHeight: fh,
    cols,
    rows,
    animations: {
      explosion: { name: 'Explosion', row: 0, frames: 8, fps: 20, loop: false },
      levelUp: { name: 'Squad Burst', row: 1, frames: 8, fps: 18, loop: false },
      hitSpark: { name: 'Hit Spark', row: 2, frames: 6, fps: 24, loop: false },
    },
  };
}

function bakeCoinSheet(): SpriteSheetAtlas {
  const fw = 64;
  const fh = 64;
  const cols = 8;
  const rows = 1;
  const { canvas, ctx } = makeCanvas(cols, rows, fw, fh);

  for (let c = 0; c < 8; c++) {
    const t = (c / 8) * Math.PI * 2;
    const scaleX = Math.max(0.22, Math.abs(Math.cos(t)));
    const cx = c * fw + fw / 2;
    const cy = fw / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scaleX, 1);

    const g = ctx.createRadialGradient(-4, -5, 2, 0, 0, 20);
    g.addColorStop(0, '#fef9c3');
    g.addColorStop(0.5, '#fbbf24');
    g.addColorStop(1, '#d97706');
    drawCapsule(ctx, 0, 0, 18, 18, g, '#78350f', 2.4);

    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#92400e';
    ctx.font = 'bold 16px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, 1);

    ctx.restore();
  }

  return {
    id: 'coin',
    title: 'Spinning Gold Coin',
    description: '8x1 collectible coin sprite sheet.',
    canvas,
    dataUrl: canvas.toDataURL('image/png'),
    frameWidth: fw,
    frameHeight: fh,
    cols,
    rows,
    animations: {
      spin: { name: 'Spin', row: 0, frames: 8, fps: 16, loop: true },
    },
  };
}

function makeInitialPuppet(sourceAtlas: SpriteSheetAtlas, row: number): PuppetRigTextures {
  const size = 512;
  const bodyCanvas = document.createElement('canvas');
  bodyCanvas.width = size;
  bodyCanvas.height = size;
  const footLCanvas = document.createElement('canvas');
  footLCanvas.width = size;
  footLCanvas.height = size;
  const footRCanvas = document.createElement('canvas');
  footRCanvas.width = size;
  footRCanvas.height = size;

  const bCtx = bodyCanvas.getContext('2d')!;
  bCtx.drawImage(
    sourceAtlas.canvas,
    0,
    row * sourceAtlas.frameHeight,
    sourceAtlas.frameWidth,
    sourceAtlas.frameHeight,
    0,
    0,
    size,
    size
  );

  return {
    bodyCanvas,
    footLCanvas,
    footRCanvas,
    footLNormX: -0.09,
    footRNormX: 0.09,
    ankleNormY: 0.1,
  };
}

let cachedPack: SpriteAtlasPack | null = null;

export function getSpriteAtlasPack(): SpriteAtlasPack {
  if (cachedPack) return cachedPack;
  const duckTrooper = bakeDuckSheet();
  const gangsterMinion = bakeGangsterMinionSheet();
  const gangsterBoss = bakeGangsterBossSheet();
  const props = bakePropSheet();
  const vfx = bakeVfxSheet();
  const coin = bakeCoinSheet();

  const trooperPuppet = makeInitialPuppet(duckTrooper, 0);
  const captainPuppet = makeInitialPuppet(duckTrooper, 1);

  const tiers: Record<number, PuppetRigTextures> = {};
  const tierPreviews: Record<number, string> = {};
  for (const tier of CHICKEN_TIERS) {
    const src = tier.level >= 3 ? captainPuppet : trooperPuppet;
    tiers[tier.level] = makeInitialPuppet(duckTrooper, tier.level >= 3 ? 1 : 0);
    tierPreviews[tier.level] = src.bodyCanvas.toDataURL('image/png');
  }

  cachedPack = {
    duckTrooper,
    gangsterMinion,
    gangsterBoss,
    props,
    vfx,
    coin,
    puppets: {
      trooper: trooperPuppet,
      captain: captainPuppet,
      minion: makeInitialPuppet(gangsterMinion, 0),
      boss: makeInitialPuppet(gangsterBoss, 0),
      tiers,
    },
    tierPreviews,
    all: [duckTrooper, gangsterMinion, gangsterBoss, props, vfx, coin],
  };
  return cachedPack;
}

function copyCanvasInPlace(target: HTMLCanvasElement, source: HTMLCanvasElement) {
  const ctx = target.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, target.width, target.height);
  ctx.drawImage(source, 0, 0, target.width, target.height);
}

function applyCutoutToPuppet(puppet: PuppetRigTextures, cutout: StudioPuppetCutout) {
  copyCanvasInPlace(puppet.bodyCanvas, cutout.bodyCanvas);
  copyCanvasInPlace(puppet.footLCanvas, cutout.footLCanvas);
  copyCanvasInPlace(puppet.footRCanvas, cutout.footRCanvas);
  puppet.footLNormX = cutout.footLNormX;
  puppet.footRNormX = cutout.footRNormX;
  puppet.ankleNormY = cutout.ankleNormY;
}

function bakeSmoothWaddleRowFromCutout(
  atlas: SpriteSheetAtlas,
  row: number,
  cutout: StudioPuppetCutout,
  tintHitRow = false
) {
  const ctx = atlas.canvas.getContext('2d');
  if (!ctx) return;
  const fw = atlas.frameWidth;
  const fh = atlas.frameHeight;
  ctx.clearRect(0, row * fh, atlas.cols * fw, fh);

  const cell = document.createElement('canvas');
  cell.width = fw;
  cell.height = fh;
  const cCtx = cell.getContext('2d')!;

  for (let c = 0; c < atlas.cols; c++) {
    const phase = (c / atlas.cols) * Math.PI * 2;
    const liftL = Math.max(0, Math.sin(phase)) * (fh * 0.045);
    const liftR = Math.max(0, Math.sin(phase + Math.PI)) * (fh * 0.045);
    const bobY = -Math.abs(Math.sin(phase)) * (fh * 0.032);
    const tilt = Math.sin(phase) * 0.075 + (tintHitRow && c % 2 === 0 ? -0.1 : 0);

    cCtx.clearRect(0, 0, fw, fh);
    cCtx.save();
    cCtx.imageSmoothingEnabled = true;
    cCtx.imageSmoothingQuality = 'high';

    cCtx.drawImage(cutout.footLCanvas, 0, -liftL, fw, fh);
    cCtx.drawImage(cutout.footRCanvas, 0, -liftR, fw, fh);

    cCtx.translate(fw / 2, fh * 0.72 + bobY);
    cCtx.rotate(tilt);
    cCtx.drawImage(cutout.bodyCanvas, -fw / 2, -fh * 0.72, fw, fh);
    cCtx.restore();

    if (tintHitRow && c % 2 === 0) {
      cCtx.save();
      cCtx.globalCompositeOperation = 'source-atop';
      cCtx.fillStyle = 'rgba(254, 240, 138, 0.56)';
      cCtx.fillRect(0, 0, fw, fh);
      cCtx.restore();
    }

    ctx.drawImage(cell, c * fw, row * fh);
  }
}

let studioAtlasLoadPromise: Promise<void> | null = null;

export function loadStudioCharacterAtlases(pack: SpriteAtlasPack): Promise<void> {
  if (studioAtlasLoadPromise) return studioAtlasLoadPromise;
  studioAtlasLoadPromise = (async () => {
    const [trooperRes, captainRes, enemyRes, bossRes] = await Promise.allSettled([
      loadImage(GAME_ART.chickenTrooperBack),
      loadImage(GAME_ART.chickenCaptainBack),
      loadImage(GAME_ART.chickenEnemySheet),
      loadImage(GAME_ART.chickenBossSheet),
    ]);

    let squadUpdated = false;
    let trooperCutout: StudioPuppetCutout | null = null;
    let captainCutout: StudioPuppetCutout | null = null;

    if (trooperRes.status === 'fulfilled') {
      const frame = extractSingleChromaFrame(trooperRes.value);
      trooperCutout = buildPuppetCutoutFromFrame(frame, 0.895, 0.45, 512);
      applyCutoutToPuppet(pack.puppets.trooper, trooperCutout);
      bakeSmoothWaddleRowFromCutout(pack.duckTrooper, 0, trooperCutout, false);
      squadUpdated = true;
    }
    if (captainRes.status === 'fulfilled') {
      const frame = extractSingleChromaFrame(captainRes.value);
      captainCutout = buildPuppetCutoutFromFrame(frame, 0.895, 0.46, 512);
      applyCutoutToPuppet(pack.puppets.captain, captainCutout);
      bakeSmoothWaddleRowFromCutout(pack.duckTrooper, 1, captainCutout, false);
      squadUpdated = true;
    }

    if (trooperCutout || captainCutout) {
      for (const tier of CHICKEN_TIERS) {
        let tierCutout: StudioPuppetCutout | null = null;
        if (tier.level === 1 && trooperCutout) {
          tierCutout = recolorCutoutTier(trooperCutout, '#bae6fd', 'trooper');
        } else if (tier.level === 2 && trooperCutout) {
          tierCutout = trooperCutout;
        } else if (tier.level === 3 && captainCutout) {
          tierCutout = captainCutout;
        } else if (tier.level >= 4 && captainCutout) {
          tierCutout = recolorCutoutTier(captainCutout, tier.helmetHex, 'captain');
        } else if (trooperCutout) {
          tierCutout = recolorCutoutTier(trooperCutout, tier.helmetHex, 'trooper');
        }
        if (tierCutout && pack.puppets.tiers[tier.level]) {
          applyCutoutToPuppet(pack.puppets.tiers[tier.level], tierCutout);
          pack.tierPreviews[tier.level] = tierCutout.fullCanvas.toDataURL('image/png');
        }
      }
    }

    if (squadUpdated) {
      pack.duckTrooper.dataUrl = pack.duckTrooper.canvas.toDataURL('image/png');
    }

    if (enemyRes.status === 'fulfilled') {
      const frames = extractChromaQuadrantFrames(enemyRes.value);
      const cleanPose = frames[3] || frames[0];
      if (cleanPose) {
        const cutout = buildPuppetCutoutFromFrame(cleanPose, 0.875, 0.5, 512);
        applyCutoutToPuppet(pack.puppets.minion, cutout);
        bakeSmoothWaddleRowFromCutout(pack.gangsterMinion, 0, cutout, false);
        bakeSmoothWaddleRowFromCutout(pack.gangsterMinion, 1, cutout, true);
        pack.gangsterMinion.dataUrl = pack.gangsterMinion.canvas.toDataURL('image/png');
      }
    }

    if (bossRes.status === 'fulfilled') {
      const frames = extractChromaQuadrantFrames(bossRes.value);
      const cleanPose = frames[0];
      if (cleanPose) {
        const cutout = buildPuppetCutoutFromFrame(cleanPose, 0.87, 0.5, 512);
        applyCutoutToPuppet(pack.puppets.boss, cutout);
        bakeSmoothWaddleRowFromCutout(pack.gangsterBoss, 0, cutout, false);
        bakeSmoothWaddleRowFromCutout(pack.gangsterBoss, 1, cutout, true);
        pack.gangsterBoss.dataUrl = pack.gangsterBoss.canvas.toDataURL('image/png');
      }
    }
  })();
  return studioAtlasLoadPromise;
}

export function drawSpriteFrame(
  ctx: CanvasRenderingContext2D,
  atlas: SpriteSheetAtlas,
  animKey: string,
  frameIndex: number,
  x: number,
  y: number,
  scale = 1,
  flipX = false,
  alpha = 1
) {
  const anim = atlas.animations[animKey] || Object.values(atlas.animations)[0];
  const safeFrame = anim.loop
    ? Math.floor(frameIndex) % anim.frames
    : Math.min(anim.frames - 1, Math.floor(frameIndex));

  const sx = safeFrame * atlas.frameWidth;
  const sy = anim.row * atlas.frameHeight;
  const dw = atlas.frameWidth * scale;
  const dh = atlas.frameHeight * scale;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  if (flipX) ctx.scale(-1, 1);
  ctx.drawImage(
    atlas.canvas,
    sx,
    sy,
    atlas.frameWidth,
    atlas.frameHeight,
    -dw / 2,
    -dh / 2,
    dw,
    dh
  );
  ctx.restore();
}
