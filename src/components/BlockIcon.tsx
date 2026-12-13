import React, { useMemo } from 'react';
import { BlockId, getBlockDef } from '../game/blocks';
import { getBlockPreviewUrl } from '../game/textures';

interface BlockIconProps {
  blockId: BlockId;
  atlasCanvas: HTMLCanvasElement | null;
  size?: number;
  modSignature?: string;
}

export const BlockIcon: React.FC<BlockIconProps> = ({
  blockId,
  atlasCanvas,
  size = 36,
  modSignature = '',
}) => {
  const def = getBlockDef(blockId);
  const src = useMemo(() => {
    if (!atlasCanvas || blockId === BlockId.AIR) return '';
    return getBlockPreviewUrl(blockId, atlasCanvas);
  }, [blockId, atlasCanvas, modSignature, def.name, def.particleColor]);

  if (blockId === BlockId.AIR) {
    return null;
  }

  if (!src) {
    return (
      <div
        style={{ width: size, height: size, backgroundColor: def.particleColor }}
        className="rounded-sm border border-white/20"
      />
    );
  }

  return (
    <img
      src={src}
      alt={def.name}
      width={size}
      height={size}
      draggable={false}
      className="pixelated pointer-events-none select-none"
    />
  );
};
