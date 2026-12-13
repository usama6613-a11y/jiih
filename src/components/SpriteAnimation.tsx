import React, { useEffect, useRef } from 'react';
import { SpriteSheetAtlas } from '../game/spriteSheets';

interface SpriteAnimationProps {
  atlas: SpriteSheetAtlas;
  animationKey: string;
  size?: number;
  className?: string;
  flipX?: boolean;
  fpsOverride?: number;
}

export const SpriteAnimation: React.FC<SpriteAnimationProps> = ({
  atlas,
  animationKey,
  size = 64,
  className = '',
  flipX = false,
  fpsOverride,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const anim = atlas.animations[animationKey] || Object.values(atlas.animations)[0];
    const fps = fpsOverride ?? anim.fps;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let frame = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const draw = (f: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const sx = (f % anim.frames) * atlas.frameWidth;
      const sy = anim.row * atlas.frameHeight;

      ctx.save();
      if (flipX) {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(
        atlas.canvas,
        sx,
        sy,
        atlas.frameWidth,
        atlas.frameHeight,
        0,
        0,
        canvas.width,
        canvas.height
      );
      ctx.restore();
    };

    draw(0);
    if (prefersReduced || anim.frames <= 1) return;

    const step = (now: number) => {
      const interval = 1000 / fps;
      if (now - lastTime >= interval) {
        lastTime = now - ((now - lastTime) % interval);
        frame = (frame + 1) % anim.frames;
        draw(frame);
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [atlas, animationKey, flipX, fpsOverride]);

  const aspect = atlas.frameHeight / atlas.frameWidth;

  return (
    <canvas
      ref={canvasRef}
      width={atlas.frameWidth}
      height={atlas.frameHeight}
      style={{ width: size, height: Math.round(size * aspect) }}
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
    />
  );
};
