import React, { useRef, useState } from 'react';
import { RotateCcw, RotateCw } from 'lucide-react';
import { ARMOR_TIERS, ARMOR_TRIMS, ArmorTrimId, EquippedArmor } from '../game/armor';
import { DEFAULT_PLAYER_PROFILE, PlayerProfile, shadeHex } from '../game/avatar';

interface PlayerPaperdollProps {
  equipped: EquippedArmor;
  trim: ArmorTrimId;
  profile?: PlayerProfile;
  large?: boolean;
  rotatable?: boolean;
  pedestal?: boolean;
  compact?: boolean;
}

const BoxPart: React.FC<{
  w: number;
  h: number;
  d: number;
  x?: number;
  y?: number;
  z?: number;
  front?: React.ReactNode;
  back?: React.ReactNode;
  left?: React.ReactNode;
  right?: React.ReactNode;
  top?: React.ReactNode;
  bottom?: React.ReactNode;
  frontBg?: string;
  backBg?: string;
  sideBg?: string;
  topBg?: string;
  bottomBg?: string;
  borderColor?: string;
}> = ({
  w,
  h,
  d,
  x = 0,
  y = 0,
  z = 0,
  front,
  back,
  left,
  right,
  top,
  bottom,
  frontBg = '#ffffff',
  backBg,
  sideBg,
  topBg,
  bottomBg,
  borderColor = 'rgba(0,0,0,0.45)',
}) => {
  const sBg = sideBg || shadeHexSafe(frontBg, 0.88);
  const bBg = backBg || shadeHexSafe(frontBg, 0.82);
  const tBg = topBg || shadeHexSafe(frontBg, 1.08);
  const botBg = bottomBg || shadeHexSafe(frontBg, 0.72);

  const faceStyle = (bg: string, fw: number, fh: number, transform: string): React.CSSProperties => ({
    position: 'absolute',
    width: fw,
    height: fh,
    left: (w - fw) / 2,
    top: (h - fh) / 2,
    backgroundColor: bg,
    border: `1px solid ${borderColor}`,
    transform,
    backfaceVisibility: 'hidden',
    boxSizing: 'border-box',
  });

  return (
    <div
      style={{
        position: 'absolute',
        width: w,
        height: h,
        left: '50%',
        top: 0,
        marginLeft: -w / 2,
        transformStyle: 'preserve-3d',
        transform: `translate3d(${x}px, ${y}px, ${z}px)`,
      }}
    >
      <div style={faceStyle(frontBg, w, h, `translateZ(${d / 2}px)`)}>{front}</div>
      <div style={faceStyle(bBg, w, h, `rotateY(180deg) translateZ(${d / 2}px)`)}>{back}</div>
      <div style={faceStyle(sBg, d, h, `rotateY(-90deg) translateZ(${w / 2}px)`)}>{left}</div>
      <div style={faceStyle(sBg, d, h, `rotateY(90deg) translateZ(${w / 2}px)`)}>{right}</div>
      <div style={faceStyle(tBg, w, d, `rotateX(90deg) translateZ(${h / 2}px)`)}>{top}</div>
      <div style={faceStyle(botBg, w, d, `rotateX(-90deg) translateZ(${h / 2}px)`)}>{bottom}</div>
    </div>
  );
};

function shadeHexSafe(hex: string, factor: number): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return hex;
  return shadeHex(hex, factor);
}

export const PlayerPaperdoll: React.FC<PlayerPaperdollProps> = ({
  equipped,
  trim,
  profile = DEFAULT_PLAYER_PROFILE,
  large = false,
  rotatable = false,
  pedestal = false,
  compact = false,
}) => {
  const [rotY, setRotY] = useState(rotatable ? -18 : 0);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);

  const helm = equipped.helmet ? ARMOR_TIERS[equipped.helmet] : null;
  const chest = equipped.chestplate ? ARMOR_TIERS[equipped.chestplate] : null;
  const legs = equipped.leggings ? ARMOR_TIERS[equipped.leggings] : null;
  const boots = equipped.boots ? ARMOR_TIERS[equipped.boots] : null;
  const trimHex = trim !== 'none' ? ARMOR_TRIMS[trim].hex : null;

  const skinDark = shadeHexSafe(profile.skinColor, 0.85);
  const mouthHex = shadeHexSafe(profile.skinColor, 0.56);
  const scale = large ? 1.28 : compact ? 0.88 : 0.94;

  const renderFaceFront = () => (
    <div className="relative h-full w-full overflow-hidden">
      {/* Hair bangs */}
      {profile.hairStyle === 'spiky' ? (
        <>
          <div className="h-2 w-full" style={{ backgroundColor: profile.hairColor }} />
          <div className="flex justify-between px-0.5">
            <div className="h-1 w-1.5" style={{ backgroundColor: profile.hairColor }} />
            <div className="h-1.5 w-1.5" style={{ backgroundColor: profile.hairColor }} />
            <div className="h-1 w-1.5" style={{ backgroundColor: profile.hairColor }} />
          </div>
        </>
      ) : profile.hairStyle === 'bob' ? (
        <>
          <div className="h-2.5 w-full" style={{ backgroundColor: profile.hairColor }} />
          <div className="absolute top-2.5 left-0 h-5 w-1" style={{ backgroundColor: profile.hairColor }} />
          <div className="absolute top-2.5 right-0 h-5 w-1" style={{ backgroundColor: profile.hairColor }} />
        </>
      ) : profile.hairStyle === 'hood' ? (
        <div
          className="pointer-events-none absolute inset-0 border-[3px] border-b-2"
          style={{ borderColor: profile.hairColor }}
        />
      ) : (
        <div className="h-2.5 w-full" style={{ backgroundColor: profile.hairColor }} />
      )}

      {profile.accessory === 'headband' && (
        <div className="absolute top-2 left-0 right-0 h-1 bg-[#dc2626]" />
      )}

      {/* Eyes */}
      <div className="absolute top-[14px] left-0 right-0 flex justify-between px-1.5">
        <div className="flex h-1.5 w-2">
          <div className="h-full w-1 bg-white" />
          <div className="h-full w-1" style={{ backgroundColor: profile.eyeColor }} />
        </div>
        <div className="flex h-1.5 w-2">
          <div className="h-full w-1" style={{ backgroundColor: profile.eyeColor }} />
          <div className="h-full w-1 bg-white" />
        </div>
      </div>

      {/* Glasses */}
      {profile.accessory === 'glasses' && (
        <div className="absolute top-[12px] left-0.5 right-0.5 flex items-center justify-between px-0.5">
          <div className="h-2.5 w-3 border border-[#0f172a] bg-sky-300/40" />
          <div className="h-0.5 w-1 bg-[#0f172a]" />
          <div className="h-2.5 w-3 border border-[#0f172a] bg-sky-300/40" />
        </div>
      )}

      {/* Nose & Mouth */}
      <div
        className="absolute top-[22px] left-1/2 -translate-x-1/2 h-1 w-1.5"
        style={{ backgroundColor: skinDark }}
      />
      <div
        className="absolute bottom-1 left-1/2 -translate-x-1/2 h-1 w-2.5"
        style={{ backgroundColor: mouthHex }}
      />
    </div>
  );

  const renderArmFront = () => (
    <div className="relative h-full w-full">
      <div className="h-4 w-full" style={{ backgroundColor: profile.shirtColor }} />
      {chest && (
        <div
          className="absolute inset-x-0 top-0 h-5 border"
          style={{ backgroundColor: chest.baseHex, borderColor: chest.darkHex }}
        />
      )}
    </div>
  );

  const renderLegFront = () => (
    <div className="relative flex h-full w-full flex-col justify-end">
      <div className="h-2.5 w-full" style={{ backgroundColor: profile.shoesColor }} />
      {legs && (
        <div
          className="absolute inset-x-0 top-0 h-8 border"
          style={{ backgroundColor: legs.baseHex, borderColor: legs.darkHex }}
        >
          {trimHex && <div className="mt-3 h-1 w-full" style={{ backgroundColor: trimHex }} />}
        </div>
      )}
      {boots && (
        <div
          className="absolute inset-x-0 bottom-0 h-4 border"
          style={{ backgroundColor: boots.baseHex, borderColor: boots.darkHex }}
        >
          {trimHex && <div className="mt-1 h-0.5 w-full" style={{ backgroundColor: trimHex }} />}
        </div>
      )}
    </div>
  );

  return (
    <div
      onPointerDown={(e) => {
        if (!rotatable) return;
        draggingRef.current = true;
        lastXRef.current = e.clientX;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (rotatable) {
          if (!draggingRef.current) return;
          const dx = e.clientX - lastXRef.current;
          lastXRef.current = e.clientX;
          setRotY((prev) => prev + dx * 0.9);
        } else {
          const rect = e.currentTarget.getBoundingClientRect();
          const rel = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
          setRotY(Math.max(-24, Math.min(24, rel * 48)));
        }
      }}
      onPointerUp={(e) => {
        if (!rotatable) return;
        draggingRef.current = false;
        try {
          (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }}
      onMouseLeave={() => {
        if (!rotatable) setRotY(0);
      }}
      className={`relative flex flex-col items-center justify-center select-none overflow-hidden ${
        rotatable
          ? 'h-full min-h-[270px] w-full cursor-grab active:cursor-grabbing'
          : compact
          ? 'h-[164px] w-[112px] border border-t-[#0c0d0e] border-l-[#0c0d0e] border-b-[#4a4d54] border-r-[#4a4d54] bg-[#111215]'
          : 'h-[176px] w-[118px] border border-t-[#0c0d0e] border-l-[#0c0d0e] border-b-[#4a4d54] border-r-[#4a4d54] bg-[#111215]'
      }`}
    >
      {/* Floating Minecraft Nametag */}
      <div className="relative z-10 mb-2 max-w-[90%] truncate border border-black/80 bg-black/70 px-2.5 py-0.5 text-xs font-bold text-white shadow-[0_1px_0_rgba(255,255,255,0.12)]">
        {profile.name || 'Petualang'}
      </div>

      {/* 3D CSS Voxel Rig */}
      <div
        className="relative flex items-center justify-center"
        style={{
          width: 140,
          height: pedestal ? 172 : 138,
          perspective: 620,
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
        }}
      >
        <div
          style={{
            position: 'relative',
            width: 120,
            height: 132,
            transformStyle: 'preserve-3d',
            transform: `rotateX(-6deg) rotateY(${rotY}deg)`,
            transition: draggingRef.current ? 'none' : 'transform 120ms ease-out',
          }}
        >
          {/* Head (34x34x34) */}
          <BoxPart
            w={34}
            h={34}
            d={34}
            y={0}
            frontBg={profile.skinColor}
            backBg={profile.hairColor}
            topBg={profile.hairColor}
            sideBg={profile.skinColor}
            front={renderFaceFront()}
            left={
              <div className="h-full w-full">
                <div className="h-3 w-full" style={{ backgroundColor: profile.hairColor }} />
                {profile.accessory === 'headband' && <div className="h-1 w-full bg-[#dc2626]" />}
              </div>
            }
            right={
              <div className="h-full w-full">
                <div className="h-3 w-full" style={{ backgroundColor: profile.hairColor }} />
                {profile.accessory === 'headband' && <div className="h-1 w-full bg-[#dc2626]" />}
              </div>
            }
          />

          {/* 3D Accessories on Head */}
          {profile.accessory === 'cap' && !helm && (
            <>
              <BoxPart
                w={38}
                h={10}
                d={38}
                y={-5}
                frontBg={profile.shirtColor}
                borderColor="rgba(0,0,0,0.6)"
              />
              <BoxPart
                w={36}
                h={4}
                d={16}
                y={3}
                z={20}
                frontBg={shadeHexSafe(profile.shirtColor, 0.78)}
                borderColor="rgba(0,0,0,0.6)"
              />
            </>
          )}

          {profile.accessory === 'crown' && !helm && (
            <BoxPart
              w={36}
              h={9}
              d={36}
              y={-8}
              frontBg="#fbbf24"
              borderColor="rgba(0,0,0,0.65)"
              front={
                <div className="flex h-full items-center justify-center">
                  <div className="h-1.5 w-2 bg-[#ef4444]" />
                </div>
              }
            />
          )}

          {/* Helmet 3D layer */}
          {helm && (
            <BoxPart
              w={38}
              h={36}
              d={38}
              y={-1}
              frontBg="transparent"
              backBg={helm.baseHex}
              sideBg={helm.baseHex}
              topBg={helm.baseHex}
              bottomBg="transparent"
              borderColor={helm.darkHex}
              front={
                <div className="relative h-full w-full">
                  <div
                    className="h-3 w-full border-b"
                    style={{ backgroundColor: helm.baseHex, borderColor: helm.darkHex }}
                  >
                    {trimHex && <div className="mx-auto mt-1 h-1 w-4" style={{ backgroundColor: trimHex }} />}
                  </div>
                  <div className="absolute top-3 left-0 h-5 w-1" style={{ backgroundColor: helm.darkHex }} />
                  <div className="absolute top-3 right-0 h-5 w-1" style={{ backgroundColor: helm.darkHex }} />
                </div>
              }
            />
          )}

          {/* Torso (32x44x16) */}
          <BoxPart
            w={32}
            h={44}
            d={16}
            y={36}
            frontBg={chest ? chest.baseHex : profile.shirtColor}
            borderColor={chest ? chest.darkHex : 'rgba(0,0,0,0.55)'}
            front={
              chest ? (
                <div className="flex h-full items-start justify-center pt-2.5">
                  <div
                    className="h-2 w-4"
                    style={{ backgroundColor: trimHex || chest.accentHex }}
                  />
                </div>
              ) : null
            }
          />

          {/* Left Arm */}
          <BoxPart
            w={13}
            h={44}
            d={14}
            x={-24}
            y={36}
            frontBg={profile.skinColor}
            topBg={chest ? chest.baseHex : profile.shirtColor}
            front={renderArmFront()}
            back={renderArmFront()}
            left={renderArmFront()}
            right={renderArmFront()}
          />

          {/* Right Arm */}
          <BoxPart
            w={13}
            h={44}
            d={14}
            x={24}
            y={36}
            frontBg={profile.skinColor}
            topBg={chest ? chest.baseHex : profile.shirtColor}
            front={renderArmFront()}
            back={renderArmFront()}
            left={renderArmFront()}
            right={renderArmFront()}
          />

          {/* Left Leg */}
          <BoxPart
            w={15}
            h={44}
            d={15}
            x={-8}
            y={81}
            frontBg={profile.pantsColor}
            bottomBg={boots ? boots.darkHex : profile.shoesColor}
            front={renderLegFront()}
            back={renderLegFront()}
            left={renderLegFront()}
            right={renderLegFront()}
          />

          {/* Right Leg */}
          <BoxPart
            w={15}
            h={44}
            d={15}
            x={8}
            y={81}
            frontBg={profile.pantsColor}
            bottomBg={boots ? boots.darkHex : profile.shoesColor}
            front={renderLegFront()}
            back={renderLegFront()}
            left={renderLegFront()}
            right={renderLegFront()}
          />

          {/* Minecraft Grass Block Pedestal under feet */}
          {pedestal && (
            <BoxPart
              w={64}
              h={22}
              d={64}
              y={127}
              frontBg="#79553a"
              topBg="#5b9b3e"
              borderColor="rgba(0,0,0,0.6)"
              front={<div className="h-2 w-full bg-[#5b9b3e]" />}
              back={<div className="h-2 w-full bg-[#5b9b3e]" />}
              left={<div className="h-2 w-full bg-[#5b9b3e]" />}
              right={<div className="h-2 w-full bg-[#5b9b3e]" />}
            />
          )}
        </div>
      </div>

      {/* Rotate Controls like Minecraft Bedrock Dressing Room */}
      {rotatable && (
        <div className="relative z-10 mt-1 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRotY((r) => r - 45)}
            className="flex h-8 w-8 items-center justify-center border-2 border-black bg-[#4d515c] text-white shadow-[inset_1px_1px_0_#7d8392,inset_-1px_-1px_0_#2b2d34] hover:bg-[#5f6573]"
            title="Putar Kiri"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <span className="text-[11px] font-semibold text-slate-300">
            Seret untuk memutar 360°
          </span>
          <button
            type="button"
            onClick={() => setRotY((r) => r + 45)}
            className="flex h-8 w-8 items-center justify-center border-2 border-black bg-[#4d515c] text-white shadow-[inset_1px_1px_0_#7d8392,inset_-1px_-1px_0_#2b2d34] hover:bg-[#5f6573]"
            title="Putar Kanan"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
