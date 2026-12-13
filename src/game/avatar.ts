export type HairStyle = 'classic' | 'spiky' | 'bob' | 'hood';
export type AvatarAccessory = 'none' | 'cap' | 'glasses' | 'headband' | 'crown';

export interface PlayerProfile {
  name: string;
  skinColor: string;
  hairColor: string;
  hairStyle: HairStyle;
  eyeColor: string;
  shirtColor: string;
  pantsColor: string;
  shoesColor: string;
  accessory: AvatarAccessory;
}

export const DEFAULT_PLAYER_PROFILE: PlayerProfile = {
  name: 'Petualang',
  skinColor: '#dba982',
  hairColor: '#3b271a',
  hairStyle: 'classic',
  eyeColor: '#2563eb',
  shirtColor: '#129ca3',
  pantsColor: '#2f3d6e',
  shoesColor: '#27272a',
  accessory: 'none',
};

export const AVATAR_PRESETS: { id: string; label: string; profile: Omit<PlayerProfile, 'name'> }[] = [
  {
    id: 'classic',
    label: 'Klasik',
    profile: {
      skinColor: '#dba982',
      hairColor: '#3b271a',
      hairStyle: 'classic',
      eyeColor: '#2563eb',
      shirtColor: '#129ca3',
      pantsColor: '#2f3d6e',
      shoesColor: '#27272a',
      accessory: 'none',
    },
  },
  {
    id: 'miner',
    label: 'Penambang',
    profile: {
      skinColor: '#e6b89c',
      hairColor: '#5c3a21',
      hairStyle: 'spiky',
      eyeColor: '#16a34a',
      shirtColor: '#b45309',
      pantsColor: '#334155',
      shoesColor: '#1c1917',
      accessory: 'cap',
    },
  },
  {
    id: 'knight',
    label: 'Raja',
    profile: {
      skinColor: '#f1c7a6',
      hairColor: '#d97706',
      hairStyle: 'classic',
      eyeColor: '#0284c7',
      shirtColor: '#dc2626',
      pantsColor: '#1e293b',
      shoesColor: '#451a03',
      accessory: 'crown',
    },
  },
  {
    id: 'scholar',
    label: 'Ilmuwan',
    profile: {
      skinColor: '#c68b59',
      hairColor: '#1e1b4b',
      hairStyle: 'bob',
      eyeColor: '#4338ca',
      shirtColor: '#0f766e',
      pantsColor: '#1f2937',
      shoesColor: '#111827',
      accessory: 'glasses',
    },
  },
  {
    id: 'ninja',
    label: 'Pengembara',
    profile: {
      skinColor: '#e2ae86',
      hairColor: '#18181b',
      hairStyle: 'hood',
      eyeColor: '#dc2626',
      shirtColor: '#312e81',
      pantsColor: '#0f172a',
      shoesColor: '#09090b',
      accessory: 'headband',
    },
  },
  {
    id: 'emerald',
    label: 'Rimba',
    profile: {
      skinColor: '#8d5524',
      hairColor: '#1c1917',
      hairStyle: 'spiky',
      eyeColor: '#10b981',
      shirtColor: '#15803d',
      pantsColor: '#422006',
      shoesColor: '#292524',
      accessory: 'headband',
    },
  },
];

export const SKIN_SWATCHES = ['#f5d0b5', '#dba982', '#c68b59', '#a5693d', '#8d5524', '#5c3818'];
export const HAIR_SWATCHES = ['#18181b', '#3b271a', '#7c4a21', '#d97706', '#dc2626', '#6d28d9', '#e2e8f0', '#0ea5e9'];
export const EYE_SWATCHES = ['#2563eb', '#16a34a', '#78350f', '#dc2626', '#7c3aed', '#0f172a'];
export const CLOTH_SWATCHES = ['#129ca3', '#dc2626', '#2563eb', '#15803d', '#d97706', '#7c3aed', '#334155', '#e2e8f0'];

export function sanitizePlayerProfile(raw?: Partial<PlayerProfile> | null): PlayerProfile {
  const cleanName = typeof raw?.name === 'string' ? raw.name.trim().slice(0, 18) : '';
  const validHex = (val: unknown, fallback: string) =>
    typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val) ? val : fallback;
  const hairStyle: HairStyle =
    raw?.hairStyle === 'spiky' || raw?.hairStyle === 'bob' || raw?.hairStyle === 'hood'
      ? raw.hairStyle
      : 'classic';
  const accessory: AvatarAccessory =
    raw?.accessory === 'cap' ||
    raw?.accessory === 'glasses' ||
    raw?.accessory === 'headband' ||
    raw?.accessory === 'crown'
      ? raw.accessory
      : 'none';

  return {
    name: cleanName || DEFAULT_PLAYER_PROFILE.name,
    skinColor: validHex(raw?.skinColor, DEFAULT_PLAYER_PROFILE.skinColor),
    hairColor: validHex(raw?.hairColor, DEFAULT_PLAYER_PROFILE.hairColor),
    hairStyle,
    eyeColor: validHex(raw?.eyeColor, DEFAULT_PLAYER_PROFILE.eyeColor),
    shirtColor: validHex(raw?.shirtColor, DEFAULT_PLAYER_PROFILE.shirtColor),
    pantsColor: validHex(raw?.pantsColor, DEFAULT_PLAYER_PROFILE.pantsColor),
    shoesColor: validHex(raw?.shoesColor, DEFAULT_PLAYER_PROFILE.shoesColor),
    accessory,
  };
}

export function shadeHex(hex: string, factor: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}
