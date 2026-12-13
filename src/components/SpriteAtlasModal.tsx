import React, { useState } from 'react';
import { ProcessedPlates } from '../game/assets';
import { SpriteAtlasPack, SpriteSheetAtlas } from '../game/spriteSheets';
import { ImageButton } from './ImageButton';
import { SpriteAnimation } from './SpriteAnimation';

interface SpriteAtlasModalProps {
  atlases: SpriteAtlasPack;
  plates: ProcessedPlates;
  onClose: () => void;
}

export const SpriteAtlasModal: React.FC<SpriteAtlasModalProps> = ({
  atlases,
  plates,
  onClose,
}) => {
  const [selectedAtlas, setSelectedAtlas] = useState<SpriteSheetAtlas>(atlases.duckTrooper);
  const animEntries = Object.entries(selectedAtlas.animations);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#091326]/88 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Sprite Sheet Atlas Viewer"
    >
      <div className="relative w-full max-w-5xl max-h-[90vh] flex flex-col rounded-3xl border-4 border-amber-300 bg-gradient-to-b from-[#1e3a8a] via-[#172554] to-[#0f172a] shadow-[0_24px_64px_rgba(0,0,0,0.85)] overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-sky-300/25 bg-[#0f1e42]/85">
          <div>
            <h2 className="font-display text-2xl font-bold text-white arcade-text-shadow">
              Sprite Sheet Atlases
            </h2>
            <p className="text-sm text-sky-100/85">
              Every chicken trooper, enemy chicken, rooster boss, barrel, crate, coin, and explosion uses multi-frame sprite sheets.
            </p>
          </div>
          <ImageButton
            label="Close"
            variant="orange"
            size="sm"
            plates={plates}
            onClick={onClose}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 px-6 py-3 border-b border-sky-300/15 bg-black/25">
          {atlases.all.map((atlas) => (
            <ImageButton
              key={atlas.id}
              label={atlas.title}
              variant={selectedAtlas.id === atlas.id ? 'orange' : 'blue'}
              size="sm"
              active={selectedAtlas.id === atlas.id}
              plates={plates}
              onClick={() => setSelectedAtlas(atlas)}
            />
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="rounded-2xl border-2 border-sky-400/35 bg-[#0d1936] p-4">
              <h3 className="font-display text-xl font-bold text-amber-300 mb-1">
                {selectedAtlas.title}
              </h3>
              <p className="text-xs text-sky-100/85 mb-3">
                {selectedAtlas.description}
              </p>
              <div className="text-xs font-mono-num text-amber-200 flex items-center gap-3">
                <span>Grid: {selectedAtlas.cols} × {selectedAtlas.rows}</span>
                <span aria-hidden="true">·</span>
                <span>Frame: {selectedAtlas.frameWidth} × {selectedAtlas.frameHeight}px</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {animEntries.map(([key, spec]) => (
                <div
                  key={key}
                  className="flex flex-col items-center justify-center rounded-2xl border-2 border-sky-400/25 bg-[#0a1329] p-3"
                >
                  <div className="h-24 flex items-center justify-center">
                    <SpriteAnimation
                      atlas={selectedAtlas}
                      animationKey={key}
                      size={selectedAtlas.frameHeight > 120 ? 88 : 76}
                    />
                  </div>
                  <div className="mt-1 text-center">
                    <div className="text-sm font-bold text-white">{spec.name}</div>
                    <div className="text-[11px] font-mono-num text-sky-200/75">
                      Row {spec.row + 1} · {spec.frames} frames · {spec.fps} fps
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-2">
            <div className="text-sm font-bold text-amber-200">
              Full Sprite Sheet Atlas ({selectedAtlas.canvas.width} × {selectedAtlas.canvas.height}px)
            </div>
            <div className="relative rounded-2xl border-2 border-sky-400/35 bg-[#070d1c] p-3 overflow-auto">
              <div
                className="relative inline-block"
                style={{
                  backgroundImage:
                    'linear-gradient(45deg, #122142 25%, transparent 25%), linear-gradient(-45deg, #122142 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #122142 75%), linear-gradient(-45deg, transparent 75%, #122142 75%)',
                  backgroundSize: '20px 20px',
                  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                }}
              >
                <img
                  src={selectedAtlas.dataUrl}
                  alt={`${selectedAtlas.title} sprite sheet`}
                  referrerPolicy="no-referrer"
                  className="max-w-full h-auto block"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 grid"
                  style={{
                    gridTemplateColumns: `repeat(${selectedAtlas.cols}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${selectedAtlas.rows}, minmax(0, 1fr))`,
                  }}
                >
                  {Array.from({ length: selectedAtlas.cols * selectedAtlas.rows }).map((_, idx) => (
                    <div key={idx} className="border border-sky-300/20" />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
