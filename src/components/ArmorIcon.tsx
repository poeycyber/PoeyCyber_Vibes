import React, { useMemo } from 'react';
import { Shield } from 'lucide-react';
import { ArmorSlot, ArmorTierId, ArmorTrimId, getArmorIconUrl } from '../game/armor';

interface ArmorIconProps {
  tier?: ArmorTierId;
  slot: ArmorSlot;
  trim?: ArmorTrimId;
  size?: number;
}

export const ArmorIcon: React.FC<ArmorIconProps> = ({
  tier,
  slot,
  trim = 'none',
  size = 32,
}) => {
  const src = useMemo(() => {
    if (!tier) return '';
    return getArmorIconUrl(tier, slot, trim);
  }, [tier, slot, trim]);

  if (!tier || !src) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex items-center justify-center text-slate-600/70"
      >
        <Shield className="h-4 w-4 opacity-45" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${tier} ${slot}`}
      width={size}
      height={size}
      draggable={false}
      className="pixelated pointer-events-none select-none"
    />
  );
};
