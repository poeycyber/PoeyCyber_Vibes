import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Crown,
  Dices,
  RotateCcw,
  Shirt,
  Smile,
  User,
} from 'lucide-react';
import { ArmorTrimId, EquippedArmor } from '../game/armor';
import {
  AVATAR_PRESETS,
  AvatarAccessory,
  CLOTH_SWATCHES,
  DEFAULT_PLAYER_PROFILE,
  EYE_SWATCHES,
  HAIR_SWATCHES,
  HairStyle,
  PlayerProfile,
  SKIN_SWATCHES,
  sanitizePlayerProfile,
  shadeHex,
} from '../game/avatar';
import { soundEngine } from '../game/audio';
import { PlayerPaperdoll } from './PlayerPaperdoll';

interface AvatarCustomizerModalProps {
  profile: PlayerProfile;
  equippedArmor: EquippedArmor;
  armorTrim: ArmorTrimId;
  onSave: (nextProfile: PlayerProfile) => void;
  onClose: () => void;
}

type DressingTab = 'character' | 'body' | 'style' | 'accessory';

const DRESSING_TABS: { id: DressingTab; label: string; icon: React.ReactNode }[] = [
  { id: 'character', label: 'Karakter', icon: <User className="h-4 w-4" /> },
  { id: 'body', label: 'Tubuh', icon: <Smile className="h-4 w-4" /> },
  { id: 'style', label: 'Gaya', icon: <Shirt className="h-4 w-4" /> },
  { id: 'accessory', label: 'Aksesori', icon: <Crown className="h-4 w-4" /> },
];

const HAIR_STYLE_OPTIONS: { id: HairStyle; label: string }[] = [
  { id: 'classic', label: 'Klasik' },
  { id: 'spiky', label: 'Lancip' },
  { id: 'bob', label: 'Panjang' },
  { id: 'hood', label: 'Tudung' },
];

const ACCESSORY_OPTIONS: { id: AvatarAccessory; label: string }[] = [
  { id: 'none', label: 'Tanpa' },
  { id: 'cap', label: 'Topi' },
  { id: 'glasses', label: 'Kacamata' },
  { id: 'headband', label: 'Ikat Kepala' },
  { id: 'crown', label: 'Mahkota' },
];

const MC_PANEL =
  'border-2 border-black bg-[#2b2d31] shadow-[inset_2px_2px_0_#50535c,inset_-2px_-2px_0_#191a1d]';
const MC_STONE_BTN =
  'border-2 border-black bg-[#6d7076] text-white shadow-[inset_2px_2px_0_#9ea2ab,inset_-2px_-2px_0_#3f4147] hover:bg-[#5c72a8] hover:shadow-[inset_2px_2px_0_#8ca3df,inset_-2px_-2px_0_#354773] active:translate-y-px cursor-pointer';
const MC_GREEN_BTN =
  'border-2 border-black bg-[#3b8526] text-white shadow-[inset_2px_2px_0_#63ba45,inset_-2px_-2px_0_#245416] hover:bg-[#479c2e] hover:shadow-[inset_2px_2px_0_#76d055,inset_-2px_-2px_0_#2c661b] active:translate-y-px cursor-pointer';

const MiniFaceIcon: React.FC<{
  skinColor: string;
  hairColor: string;
  eyeColor: string;
  hairStyle: HairStyle;
  accessory: AvatarAccessory;
  shirtColor: string;
}> = ({ skinColor, hairColor, eyeColor, hairStyle, accessory, shirtColor }) => (
  <div
    className="relative h-10 w-10 border-2 border-black shrink-0 overflow-hidden"
    style={{ backgroundColor: skinColor }}
  >
    {hairStyle === 'spiky' ? (
      <>
        <div className="h-2.5 w-full" style={{ backgroundColor: hairColor }} />
        <div className="flex justify-between px-0.5">
          <div className="h-1 w-1.5" style={{ backgroundColor: hairColor }} />
          <div className="h-1.5 w-1.5" style={{ backgroundColor: hairColor }} />
          <div className="h-1 w-1.5" style={{ backgroundColor: hairColor }} />
        </div>
      </>
    ) : hairStyle === 'bob' ? (
      <>
        <div className="h-3 w-full" style={{ backgroundColor: hairColor }} />
        <div className="absolute top-3 left-0 h-5 w-1" style={{ backgroundColor: hairColor }} />
        <div className="absolute top-3 right-0 h-5 w-1" style={{ backgroundColor: hairColor }} />
      </>
    ) : hairStyle === 'hood' ? (
      <div className="absolute inset-0 border-[3px]" style={{ borderColor: hairColor }} />
    ) : (
      <div className="h-3 w-full" style={{ backgroundColor: hairColor }} />
    )}

    {accessory === 'headband' && <div className="absolute top-2.5 inset-x-0 h-1 bg-[#dc2626]" />}
    {accessory === 'cap' && (
      <div
        className="absolute top-0 inset-x-0 h-3.5 border-b border-black"
        style={{ backgroundColor: shirtColor }}
      />
    )}
    {accessory === 'crown' && (
      <div className="absolute top-0 inset-x-0 h-2 bg-[#fbbf24] border-b border-black" />
    )}

    <div className="absolute top-4 inset-x-0 flex justify-between px-1.5">
      <div className="flex h-1.5 w-2">
        <div className="h-full w-1 bg-white" />
        <div className="h-full w-1" style={{ backgroundColor: eyeColor }} />
      </div>
      <div className="flex h-1.5 w-2">
        <div className="h-full w-1" style={{ backgroundColor: eyeColor }} />
        <div className="h-full w-1 bg-white" />
      </div>
    </div>

    {accessory === 'glasses' && (
      <div className="absolute top-3.5 inset-x-0.5 flex justify-between px-0.5">
        <div className="h-2.5 w-3 border border-black bg-sky-300/40" />
        <div className="h-2.5 w-3 border border-black bg-sky-300/40" />
      </div>
    )}

    <div
      className="absolute bottom-1 left-1/2 -translate-x-1/2 h-1 w-3"
      style={{ backgroundColor: shadeHex(skinColor, 0.56) }}
    />
  </div>
);

export const AvatarCustomizerModal: React.FC<AvatarCustomizerModalProps> = ({
  profile,
  equippedArmor,
  armorTrim,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<PlayerProfile>(() => ({ ...profile }));
  const [activeTab, setActiveTab] = useState<DressingTab>('character');

  const updateField = <K extends keyof PlayerProfile>(key: K, val: PlayerProfile[K]) => {
    setDraft((prev) => ({ ...prev, [key]: val }));
  };

  const handleRandomize = () => {
    soundEngine.playUiTick();
    const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
    setDraft((prev) => ({
      ...prev,
      skinColor: pick(SKIN_SWATCHES),
      hairColor: pick(HAIR_SWATCHES),
      hairStyle: pick(HAIR_STYLE_OPTIONS).id,
      eyeColor: pick(EYE_SWATCHES),
      shirtColor: pick(CLOTH_SWATCHES),
      pantsColor: pick(CLOTH_SWATCHES),
      shoesColor: pick(['#18181b', '#27272a', '#451a03', '#1e293b']),
      accessory: pick(ACCESSORY_OPTIONS).id,
    }));
  };

  const handleReset = () => {
    soundEngine.playUiTick();
    setDraft({ ...DEFAULT_PLAYER_PROFILE, name: draft.name || DEFAULT_PLAYER_PROFILE.name });
  };

  const handleApply = () => {
    soundEngine.playCraft();
    onSave(sanitizePlayerProfile(draft));
    onClose();
  };

  const renderSwatchBlock = (
    label: string,
    value: string,
    swatches: string[],
    onChange: (hex: string) => void,
  ) => (
    <div className="border-2 border-black bg-[#191b1f] p-3">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="text-xs font-bold text-slate-100">{label}</span>
        <label className="flex items-center gap-1.5 border border-black bg-[#262930] px-2 py-0.5 text-[11px] font-semibold text-slate-200 cursor-pointer hover:bg-[#323640]">
          <span>Warna Lain</span>
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="h-4 w-5 cursor-pointer border border-black bg-transparent p-0"
          />
        </label>
      </div>
      <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5">
        {swatches.map((hex) => {
          const active = value.toLowerCase() === hex.toLowerCase();
          return (
            <button
              key={hex}
              type="button"
              onClick={() => {
                soundEngine.playUiTick();
                onChange(hex);
              }}
              className={`h-8 w-full border-2 transition-transform ${
                active
                  ? 'border-white scale-105 shadow-[0_0_0_1px_#000]'
                  : 'border-black hover:border-slate-300'
              }`}
              style={{ backgroundColor: hex }}
              title={hex}
            />
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4">
      <div className={`w-full max-w-5xl h-[92vh] max-h-[720px] flex flex-col overflow-hidden ${MC_PANEL}`}>
        {/* Authentic Minecraft Top Dressing Room Header */}
        <div className="flex items-center justify-between gap-3 border-b-2 border-black bg-[#202226] px-4 py-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 ${MC_STONE_BTN}`}
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali</span>
          </button>

          <h2 className="text-base sm:text-lg font-extrabold tracking-wide text-white drop-shadow-[1px_1px_0_#000]">
            Ruang Ganti
          </h2>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRandomize}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold whitespace-nowrap ${MC_STONE_BTN}`}
            >
              <Dices className="h-3.5 w-3.5 text-amber-300" />
              <span className="hidden sm:inline">Acak</span>
            </button>
            <button
              type="button"
              onClick={handleApply}
              className={`flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold whitespace-nowrap ${MC_GREEN_BTN}`}
            >
              <Check className="h-4 w-4" />
              <span>Simpan & Pakai</span>
            </button>
          </div>
        </div>

        {/* 3-Column Minecraft Dressing Room Stage */}
        <div className="grid grid-cols-1 lg:grid-cols-[175px_1fr_340px] flex-1 min-h-0 overflow-hidden">
          {/* Left Category Rail */}
          <div className="flex lg:flex-col gap-1.5 border-b-2 lg:border-b-0 lg:border-r-2 border-black bg-[#1d1f23] p-2.5 overflow-x-auto shrink-0">
            {DRESSING_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playUiTick();
                    setActiveTab(tab.id);
                  }}
                  className={`flex items-center gap-2.5 px-3 py-3 text-xs font-bold border-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'border-white bg-[#3b8526] text-white shadow-[inset_2px_2px_0_#63ba45,inset_-2px_-2px_0_#245416]'
                      : 'border-black bg-[#31343b] text-slate-200 shadow-[inset_1px_1px_0_#4c505a,inset_-1px_-1px_0_#1c1d21] hover:bg-[#41454f]'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}

            <div className="hidden lg:block mt-auto pt-2 border-t border-black/60">
              <button
                type="button"
                onClick={handleReset}
                className={`flex w-full items-center justify-center gap-1.5 py-2 text-xs font-bold ${MC_STONE_BTN}`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Awal</span>
              </button>
            </div>
          </div>

          {/* Center 360° Turntable Character Stage on Grass Pedestal */}
          <div className="relative flex flex-col justify-between bg-gradient-to-b from-[#24364d] via-[#1c2838] to-[#17191d] p-4 min-h-[300px] overflow-hidden">
            {/* Subtle Minecraft Horizon Floor */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 border-t border-white/10 bg-[#14171c]" />

            <div className="relative z-10 flex-1 flex items-center justify-center">
              <PlayerPaperdoll
                equipped={equippedArmor}
                trim={armorTrim}
                profile={draft}
                large
                rotatable
                pedestal
              />
            </div>

            {/* Inline Player Nameplate Input directly beneath pedestal */}
            <div className="relative z-10 mx-auto mt-2 flex w-full max-w-sm items-center gap-2 border-2 border-black bg-[#1b1d21] p-1.5 shadow-[inset_1px_1px_0_#363a42]">
              <span className="px-2 text-xs font-bold text-slate-300 whitespace-nowrap">
                Nama:
              </span>
              <input
                type="text"
                maxLength={18}
                value={draft.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="Nama pemain..."
                className="min-w-0 flex-1 border border-black bg-[#101114] px-2.5 py-1.5 text-sm font-bold text-white focus:border-emerald-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Right Minecraft Item Tile Grid */}
          <div className="flex flex-col gap-3 border-t-2 lg:border-t-0 lg:border-l-2 border-black bg-[#222428] p-3.5 overflow-y-auto">
            {activeTab === 'character' && (
              <>
                <div className="text-xs font-bold text-slate-200">
                  Pilih Karakter Dasar
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {AVATAR_PRESETS.map((preset) => {
                    const isSelected =
                      draft.shirtColor.toLowerCase() === preset.profile.shirtColor.toLowerCase() &&
                      draft.hairStyle === preset.profile.hairStyle &&
                      draft.accessory === preset.profile.accessory;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playUiTick();
                          setDraft((prev) => ({ ...preset.profile, name: prev.name }));
                        }}
                        className={`flex items-center gap-2.5 border-2 p-2 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-emerald-400 bg-[#25362b]'
                            : 'border-black bg-[#18191d] hover:border-amber-400 hover:bg-[#26282e]'
                        }`}
                      >
                        <MiniFaceIcon
                          skinColor={preset.profile.skinColor}
                          hairColor={preset.profile.hairColor}
                          eyeColor={preset.profile.eyeColor}
                          hairStyle={preset.profile.hairStyle}
                          accessory={preset.profile.accessory}
                          shirtColor={preset.profile.shirtColor}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {preset.label}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            Set Karakter
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="border-2 border-black bg-[#191b1f] p-3">
                  <div className="text-xs font-bold text-slate-200 mb-1.5">
                    Pratinjau Baju & Celana
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-300">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-5 w-5 border border-black"
                        style={{ backgroundColor: draft.shirtColor }}
                      />
                      <span>Baju</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-5 w-5 border border-black"
                        style={{ backgroundColor: draft.pantsColor }}
                      />
                      <span>Celana</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-5 w-5 border border-black"
                        style={{ backgroundColor: draft.skinColor }}
                      />
                      <span>Kulit</span>
                    </div>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'body' && (
              <>
                <div className="border-2 border-black bg-[#191b1f] p-3">
                  <div className="text-xs font-bold text-slate-100 mb-2">Gaya Rambut</div>
                  <div className="grid grid-cols-2 gap-2">
                    {HAIR_STYLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playUiTick();
                          updateField('hairStyle', opt.id);
                        }}
                        className={`flex items-center gap-2 border-2 p-2 text-xs font-bold cursor-pointer ${
                          draft.hairStyle === opt.id
                            ? 'border-emerald-400 bg-[#25362b] text-white'
                            : 'border-black bg-[#141518] text-slate-300 hover:border-amber-400'
                        }`}
                      >
                        <MiniFaceIcon
                          skinColor={draft.skinColor}
                          hairColor={draft.hairColor}
                          eyeColor={draft.eyeColor}
                          hairStyle={opt.id}
                          accessory="none"
                          shirtColor={draft.shirtColor}
                        />
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {renderSwatchBlock('Warna Kulit', draft.skinColor, SKIN_SWATCHES, (hex) =>
                  updateField('skinColor', hex),
                )}
                {renderSwatchBlock('Warna Rambut', draft.hairColor, HAIR_SWATCHES, (hex) =>
                  updateField('hairColor', hex),
                )}
                {renderSwatchBlock('Warna Mata', draft.eyeColor, EYE_SWATCHES, (hex) =>
                  updateField('eyeColor', hex),
                )}
              </>
            )}

            {activeTab === 'style' && (
              <>
                {renderSwatchBlock('Warna Baju', draft.shirtColor, CLOTH_SWATCHES, (hex) =>
                  updateField('shirtColor', hex),
                )}
                {renderSwatchBlock('Warna Celana', draft.pantsColor, CLOTH_SWATCHES, (hex) =>
                  updateField('pantsColor', hex),
                )}
                {renderSwatchBlock(
                  'Warna Sepatu',
                  draft.shoesColor,
                  ['#18181b', '#27272a', '#451a03', '#1e293b', '#991b1b', '#e2e8f0'],
                  (hex) => updateField('shoesColor', hex),
                )}
              </>
            )}

            {activeTab === 'accessory' && (
              <>
                <div className="text-xs font-bold text-slate-200">
                  Pilih Aksesori Kepala
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {ACCESSORY_OPTIONS.map((opt) => {
                    const active = draft.accessory === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playUiTick();
                          updateField('accessory', opt.id);
                        }}
                        className={`flex items-center gap-2.5 border-2 p-2.5 text-xs font-bold cursor-pointer ${
                          active
                            ? 'border-amber-400 bg-[#3a3320] text-white'
                            : 'border-black bg-[#18191d] text-slate-300 hover:border-amber-400'
                        }`}
                      >
                        <MiniFaceIcon
                          skinColor={draft.skinColor}
                          hairColor={draft.hairColor}
                          eyeColor={draft.eyeColor}
                          hairStyle={draft.hairStyle}
                          accessory={opt.id}
                          shirtColor={draft.shirtColor}
                        />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
