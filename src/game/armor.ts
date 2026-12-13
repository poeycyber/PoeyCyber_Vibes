import * as THREE from 'three';
import { BlockId } from './blocks';

export type ArmorSlot = 'helmet' | 'chestplate' | 'leggings' | 'boots';

export type ArmorTierId =
  | 'leather'
  | 'copper'
  | 'iron'
  | 'gold'
  | 'diamond'
  | 'netherite';

export type ArmorTrimId = 'none' | 'emerald' | 'diamond' | 'gold' | 'amethyst';

export type EquippedArmor = Partial<Record<ArmorSlot, ArmorTierId>>;

export interface ArmorTierDef {
  id: ArmorTierId;
  name: string;
  badge: string;
  baseHex: string;
  lightHex: string;
  darkHex: string;
  accentHex: string;
  defensePerSlot: Record<ArmorSlot, number>;
  craftMaterial: { blockId: BlockId; label: string };
}

export const ARMOR_SLOTS: { slot: ArmorSlot; label: string; cost: number }[] = [
  { slot: 'helmet', label: 'Helm', cost: 2 },
  { slot: 'chestplate', label: 'Baju Zirah', cost: 4 },
  { slot: 'leggings', label: 'Celana', cost: 3 },
  { slot: 'boots', label: 'Sepatu', cost: 2 },
];

export const ARMOR_TIERS: Record<ArmorTierId, ArmorTierDef> = {
  leather: {
    id: 'leather',
    name: 'Kulit',
    badge: 'Klasik',
    baseHex: '#9c5a32',
    lightHex: '#c47a49',
    darkHex: '#63351a',
    accentHex: '#d4b48c',
    defensePerSlot: { helmet: 1, chestplate: 3, leggings: 2, boots: 1 },
    craftMaterial: { blockId: BlockId.WOOD, label: 'Kayu Ek' },
  },
  copper: {
    id: 'copper',
    name: 'Tembaga',
    badge: '2025/2026',
    baseHex: '#d67449',
    lightHex: '#f59c6e',
    darkHex: '#8d4324',
    accentHex: '#48b89b',
    defensePerSlot: { helmet: 2, chestplate: 4, leggings: 3, boots: 1 },
    craftMaterial: { blockId: BlockId.COPPER_ORE, label: 'Bijih Tembaga' },
  },
  iron: {
    id: 'iron',
    name: 'Besi',
    badge: 'Kuat',
    baseHex: '#cbd2d9',
    lightHex: '#f1f5f9',
    darkHex: '#7c848e',
    accentHex: '#94a3b8',
    defensePerSlot: { helmet: 2, chestplate: 6, leggings: 5, boots: 2 },
    craftMaterial: { blockId: BlockId.IRON_ORE, label: 'Bijih Besi' },
  },
  gold: {
    id: 'gold',
    name: 'Emas',
    badge: 'Mewah',
    baseHex: '#f5c433',
    lightHex: '#fff08a',
    darkHex: '#b87d14',
    accentHex: '#ffe066',
    defensePerSlot: { helmet: 2, chestplate: 5, leggings: 3, boots: 1 },
    craftMaterial: { blockId: BlockId.GOLD_ORE, label: 'Bijih Emas' },
  },
  diamond: {
    id: 'diamond',
    name: 'Berlian',
    badge: 'Elit',
    baseHex: '#3ce6de',
    lightHex: '#a5fcf8',
    darkHex: '#1c9698',
    accentHex: '#67f5ee',
    defensePerSlot: { helmet: 3, chestplate: 8, leggings: 6, boots: 3 },
    craftMaterial: { blockId: BlockId.DIAMOND_ORE, label: 'Bijih Berlian' },
  },
  netherite: {
    id: 'netherite',
    name: 'Netherite',
    badge: 'Terkuat',
    baseHex: '#4a434a',
    lightHex: '#6d646d',
    darkHex: '#282329',
    accentHex: '#b95c48',
    defensePerSlot: { helmet: 3, chestplate: 8, leggings: 6, boots: 3 },
    craftMaterial: { blockId: BlockId.OBSIDIAN, label: 'Obsidian' },
  },
};

export const ARMOR_TIER_ORDER: ArmorTierId[] = [
  'leather',
  'copper',
  'iron',
  'gold',
  'diamond',
  'netherite',
];

export const ARMOR_TRIMS: Record<
  ArmorTrimId,
  { id: ArmorTrimId; name: string; hex: string }
> = {
  none: { id: 'none', name: 'Tanpa Trim', hex: 'transparent' },
  emerald: { id: 'emerald', name: 'Trim Zamrud', hex: '#22d37a' },
  diamond: { id: 'diamond', name: 'Trim Berlian', hex: '#4cf4ec' },
  gold: { id: 'gold', name: 'Trim Emas', hex: '#fbcf38' },
  amethyst: { id: 'amethyst', name: 'Trim Ametis', hex: '#c06ef7' },
};

export function computeArmorDefense(equipped: EquippedArmor): number {
  let total = 0;
  (Object.keys(equipped) as ArmorSlot[]).forEach((slot) => {
    const tierId = equipped[slot];
    if (tierId && ARMOR_TIERS[tierId]) {
      total += ARMOR_TIERS[tierId].defensePerSlot[slot];
    }
  });
  return Math.min(20, total);
}

const armorIconCache = new Map<string, string>();

export function getArmorIconUrl(
  tierId: ArmorTierId,
  slot: ArmorSlot,
  trimId: ArmorTrimId = 'none',
): string {
  const key = `${tierId}_${slot}_${trimId}_mc16`;
  const cached = armorIconCache.get(key);
  if (cached) return cached;

  const tier = ARMOR_TIERS[tierId];
  const trimHex = trimId !== 'none' ? ARMOR_TRIMS[trimId].hex : null;
  const outline = '#111216';

  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const px = (x: number, y: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 1, 1);
  };

  const paintGrid = (rows: string[]) => {
    for (let y = 0; y < 16; y++) {
      const row = rows[y] || '';
      for (let x = 0; x < 16; x++) {
        const ch = row[x];
        if (!ch || ch === '.') continue;
        if (ch === '#') px(x, y, outline);
        else if (ch === 'L') px(x, y, tier.lightHex);
        else if (ch === 'B') px(x, y, tier.baseHex);
        else if (ch === 'D') px(x, y, tier.darkHex);
        else if (ch === 'A') px(x, y, tier.accentHex);
        else if (ch === 'T') px(x, y, trimHex || tier.lightHex);
      }
    }
  };

  if (slot === 'helmet') {
    paintGrid([
      '................',
      '................',
      '.....######.....',
      '...##LLLLLL##...',
      '..#LLBBBBBBBD#..',
      '..#LBBBBBBBBDD#.',
      '..#LBBBTTBBBDD#.',
      '..#DBB#TT#BBDD#.',
      '..#DB#....#BDD#.',
      '..#D#......#DD#.',
      '..#D#......#DD#.',
      '...#........#...',
      '................',
      '................',
      '................',
      '................',
    ]);
    if (!trimHex && (tierId === 'copper' || tierId === 'netherite')) {
      px(7, 5, tier.accentHex);
      px(8, 5, tier.accentHex);
    }
  } else if (slot === 'chestplate') {
    paintGrid([
      '................',
      '..###......###..',
      '.#LLL#....#LLL#.',
      '#LLBB######BBDD#',
      '#LBBBBBBBBBBBDD#',
      '#LBBBTTTTTTBBDD#',
      '#DBBB#TTTT#BBDD#',
      '.##DBBBBBBBBD##.',
      '...#DBBBBBBD#...',
      '...#LBBBBBBDD#..',
      '...#LBBBBBBDD#..',
      '...#DBBTTBBDD#..',
      '...#DDDDDDDD#...',
      '....########....',
      '................',
      '................',
    ]);
    if (!trimHex && (tierId === 'netherite' || tierId === 'copper')) {
      px(7, 5, tier.accentHex);
      px(8, 5, tier.accentHex);
    }
  } else if (slot === 'leggings') {
    paintGrid([
      '................',
      '...##########...',
      '..#LLLLLLLLDD#..',
      '..#BBBBTTTTBD#..',
      '..#LBBBBBBBDD#..',
      '..#LBBB##BBDD#..',
      '..#DBB#..#BDD#..',
      '..#LBB#..#BDD#..',
      '..#LBB#..#BDD#..',
      '..#DBT#..#TBD#..',
      '..#DBB#..#BDD#..',
      '..#DDD#..#DDD#..',
      '...###....###...',
      '................',
      '................',
      '................',
    ]);
  } else {
    paintGrid([
      '................',
      '................',
      '................',
      '................',
      '................',
      '..####....####..',
      '.#LLBD#..#LLBD#.',
      '.#LBTD#..#LBTD#.',
      '.#LBBB#..#LBBB#.',
      '.#DBBD#..#DBBD#.',
      '#LLBBBD##LLBBBD#',
      '#BBBBBD##BBBBBD#',
      '#DDDDDD##DDDDDD#',
      '.######..######.',
      '................',
      '................',
    ]);
  }

  const url = c.toDataURL();
  armorIconCache.set(key, url);
  return url;
}

export function createArmorCanvasTexture(
  tierId: ArmorTierId,
  part: 'helmet' | 'chest' | 'legs' | 'boots',
  trimId: ArmorTrimId,
): THREE.CanvasTexture {
  const tier = ARMOR_TIERS[tierId];
  const trimHex = trimId !== 'none' ? ARMOR_TRIMS[trimId].hex : null;

  const pxSize = 16;
  const src = document.createElement('canvas');
  src.width = pxSize;
  src.height = pxSize;
  const sctx = src.getContext('2d')!;
  sctx.imageSmoothingEnabled = false;

  // Base 16x16 armor plating pixel pattern
  sctx.fillStyle = tier.baseHex;
  sctx.fillRect(0, 0, pxSize, pxSize);
  for (let y = 0; y < pxSize; y++) {
    for (let x = 0; x < pxSize; x++) {
      const n = (x * 13 + y * 29) % 11;
      if (n <= 1) {
        sctx.fillStyle = tier.lightHex;
        sctx.fillRect(x, y, 1, 1);
      } else if (n >= 9) {
        sctx.fillStyle = tier.darkHex;
        sctx.fillRect(x, y, 1, 1);
      }
    }
  }

  // Pixel-art plate edge bevels
  sctx.fillStyle = tier.lightHex;
  sctx.fillRect(0, 0, pxSize, 1);
  sctx.fillRect(0, 0, 1, pxSize);
  sctx.fillStyle = tier.darkHex;
  sctx.fillRect(0, pxSize - 1, pxSize, 1);
  sctx.fillRect(pxSize - 1, 0, 1, pxSize);

  if (part === 'helmet') {
    sctx.fillStyle = tier.darkHex;
    sctx.fillRect(2, 10, 12, 2);
    sctx.fillStyle = tier.lightHex;
    sctx.fillRect(3, 2, 10, 2);
    if (trimHex) {
      sctx.fillStyle = trimHex;
      sctx.fillRect(4, 4, 8, 1);
      sctx.fillRect(7, 2, 2, 2);
    }
  } else if (part === 'chest') {
    sctx.fillStyle = tier.lightHex;
    sctx.fillRect(3, 2, 10, 2);
    sctx.fillStyle = tier.darkHex;
    sctx.fillRect(2, 12, 12, 2);
    if (trimHex) {
      sctx.fillStyle = trimHex;
      sctx.fillRect(2, 6, 12, 2);
      sctx.fillRect(6, 4, 4, 6);
    } else if (tierId === 'netherite' || tierId === 'copper') {
      sctx.fillStyle = tier.accentHex;
      sctx.fillRect(6, 4, 4, 4);
    }
  } else if (part === 'legs') {
    sctx.fillStyle = tier.darkHex;
    sctx.fillRect(0, 2, pxSize, 2);
    sctx.fillStyle = tier.lightHex;
    sctx.fillRect(6, 2, 4, 1);
    if (trimHex) {
      sctx.fillStyle = trimHex;
      sctx.fillRect(2, 8, 12, 2);
    }
  } else if (part === 'boots') {
    sctx.fillStyle = tier.lightHex;
    sctx.fillRect(0, 2, pxSize, 2);
    sctx.fillStyle = tier.darkHex;
    sctx.fillRect(0, 12, pxSize, 4);
    if (trimHex) {
      sctx.fillStyle = trimHex;
      sctx.fillRect(2, 5, 12, 2);
    }
  }

  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}
