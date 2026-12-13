import {
  BASE_BLOCKS,
  BLOCKS,
  BlockDefinition,
  BlockId,
  SoundCategory,
  TILE_MOD_BASE,
} from './blocks';
import { ModBlockPattern, clearPreviewCache, paintModTile } from './textures';

export interface ModCustomBlock {
  name: string;
  color: string;
  pattern: ModBlockPattern;
  hardness?: number;
  emissive?: boolean;
  sound?: SoundCategory;
}

export interface ModEffects {
  gravityMultiplier?: number;
  jumpMultiplier?: number;
  speedMultiplier?: number;
  miningSpeedMultiplier?: number;
  reachDistance?: number;
  tntRadiusMultiplier?: number;
  peaceful?: boolean;
  warmShader?: boolean;
  regenHealth?: boolean;
}

export interface GameMod {
  id: string;
  name: string;
  author: string;
  version: string;
  description: string;
  enabled: boolean;
  builtIn?: boolean;
  effects: ModEffects;
  blocks?: ModCustomBlock[];
}

export interface ResolvedModRuntime {
  gravityMultiplier: number;
  jumpMultiplier: number;
  speedMultiplier: number;
  miningSpeedMultiplier: number;
  reachDistance: number;
  tntRadiusMultiplier: number;
  peaceful: boolean;
  warmShader: boolean;
  regenHealth: boolean;
  activeModNames: string[];
}

export const BUILT_IN_MODS: GameMod[] = [
  {
    id: 'mod_emerald_crystal',
    name: 'Paket Blok Zamrud & Obsidian',
    author: 'VoxelForge',
    version: '1.2',
    description: 'Menambahkan 4 blok baru: Blok Zamrud, Obsidian Gelap, Lampu Neon Biru, dan Batu Magma.',
    enabled: true,
    builtIn: true,
    effects: {},
    blocks: [
      {
        name: 'Blok Zamrud',
        color: '#10b981',
        pattern: 'crystal',
        hardness: 1.4,
        emissive: false,
        sound: 'stone',
      },
      {
        name: 'Obsidian Gelap',
        color: '#2e1d4a',
        pattern: 'obsidian',
        hardness: 2.8,
        emissive: false,
        sound: 'stone',
      },
      {
        name: 'Lampu Neon Biru',
        color: '#38bdf8',
        pattern: 'lamp',
        hardness: 0.4,
        emissive: true,
        sound: 'glass',
      },
      {
        name: 'Blok Magma',
        color: '#f97316',
        pattern: 'obsidian',
        hardness: 1.1,
        emissive: true,
        sound: 'stone',
      },
    ],
  },
  {
    id: 'mod_moon_gravity',
    name: 'Gravitasi Bulan',
    author: 'AstroCraft',
    version: '1.0',
    description: 'Mengurangi gravitasi hingga 38% dan meningkatkan daya lompat agar bisa melompat tinggi.',
    enabled: false,
    builtIn: true,
    effects: {
      gravityMultiplier: 0.38,
      jumpMultiplier: 1.35,
    },
  },
  {
    id: 'mod_super_miner',
    name: 'Penambang Super & Mega TNT',
    author: 'QuarryLab',
    version: '2.0',
    description: 'Menambang 4x lebih cepat, jangkauan blok lebih jauh (8 blok), dan ledakan TNT 2x lebih dahsyat.',
    enabled: false,
    builtIn: true,
    effects: {
      miningSpeedMultiplier: 4.0,
      reachDistance: 8.0,
      tntRadiusMultiplier: 1.8,
    },
  },
  {
    id: 'mod_speed_boost',
    name: 'Sepatu Kilat (Speed Boost)',
    author: 'VelocityMod',
    version: '1.1',
    description: 'Meningkatkan kecepatan jalan, lari, dan terbang sebesar 1.7x.',
    enabled: false,
    builtIn: true,
    effects: {
      speedMultiplier: 1.7,
    },
  },
  {
    id: 'mod_peaceful_aura',
    name: 'Dunia Damai & Regenerasi',
    author: 'Serenity',
    version: '1.0',
    description: 'Menghilangkan monster malam hari dan memulihkan nyawa secara perlahan di mode Bertahan.',
    enabled: false,
    builtIn: true,
    effects: {
      peaceful: true,
      regenHealth: true,
    },
  },
  {
    id: 'mod_golden_shader',
    name: 'Shader Cahaya Emas',
    author: 'LuminaFX',
    version: '1.3',
    description: 'Memberikan pencahayaan sinematik lebih hangat dan kontras warna lebih cerah.',
    enabled: false,
    builtIn: true,
    effects: {
      warmShader: true,
    },
  },
];

const MODS_STORAGE_KEY = 'voxelcraft_mods_v1';

export function loadInstalledMods(): GameMod[] {
  try {
    const raw = localStorage.getItem(MODS_STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as GameMod[];
      if (Array.isArray(saved) && saved.length > 0) {
        // Merge in any newly added built-in mods if missing
        const byId = new Map(saved.map((m) => [m.id, m]));
        const merged: GameMod[] = [...saved];
        for (const builtIn of BUILT_IN_MODS) {
          if (!byId.has(builtIn.id)) {
            merged.push(builtIn);
          }
        }
        return merged;
      }
    }
  } catch {
    // fallback
  }
  return BUILT_IN_MODS.map((m) => ({ ...m }));
}

export function saveInstalledMods(mods: GameMod[]) {
  try {
    localStorage.setItem(MODS_STORAGE_KEY, JSON.stringify(mods));
  } catch {
    // ignore storage errors
  }
}

export function applyModsToRegistry(
  mods: GameMod[],
  atlasCanvas: HTMLCanvasElement | null,
): ResolvedModRuntime {
  // Reset BLOCKS back to base definitions
  for (const key of Object.keys(BLOCKS)) {
    const numKey = Number(key);
    if (numKey >= BlockId.MOD_BLOCK_0) {
      delete BLOCKS[numKey];
    }
  }
  Object.assign(BLOCKS, BASE_BLOCKS);

  const runtime: ResolvedModRuntime = {
    gravityMultiplier: 1,
    jumpMultiplier: 1,
    speedMultiplier: 1,
    miningSpeedMultiplier: 1,
    reachDistance: 6.0,
    tntRadiusMultiplier: 1,
    peaceful: false,
    warmShader: false,
    regenHealth: false,
    activeModNames: [],
  };

  let modBlockSlot = 0;

  for (const mod of mods) {
    if (!mod.enabled) continue;
    runtime.activeModNames.push(mod.name);

    const fx = mod.effects || {};
    if (typeof fx.gravityMultiplier === 'number') {
      runtime.gravityMultiplier *= fx.gravityMultiplier;
    }
    if (typeof fx.jumpMultiplier === 'number') {
      runtime.jumpMultiplier *= fx.jumpMultiplier;
    }
    if (typeof fx.speedMultiplier === 'number') {
      runtime.speedMultiplier *= fx.speedMultiplier;
    }
    if (typeof fx.miningSpeedMultiplier === 'number') {
      runtime.miningSpeedMultiplier *= fx.miningSpeedMultiplier;
    }
    if (typeof fx.reachDistance === 'number') {
      runtime.reachDistance = Math.max(runtime.reachDistance, fx.reachDistance);
    }
    if (typeof fx.tntRadiusMultiplier === 'number') {
      runtime.tntRadiusMultiplier *= fx.tntRadiusMultiplier;
    }
    if (fx.peaceful) runtime.peaceful = true;
    if (fx.warmShader) runtime.warmShader = true;
    if (fx.regenHealth) runtime.regenHealth = true;

    if (Array.isArray(mod.blocks)) {
      for (const blk of mod.blocks) {
        if (modBlockSlot >= 10) break;
        const blockId = (BlockId.MOD_BLOCK_0 + modBlockSlot) as BlockId;
        const tileIdx = TILE_MOD_BASE + modBlockSlot;
        modBlockSlot++;

        if (atlasCanvas) {
          paintModTile(atlasCanvas, tileIdx, blk.color, blk.pattern);
        }

        const def: BlockDefinition = {
          id: blockId,
          name: blk.name,
          hardness: blk.hardness ?? 1.0,
          solid: true,
          transparent: false,
          liquid: false,
          emissive: Boolean(blk.emissive),
          placeable: true,
          sound: blk.sound ?? 'stone',
          tiles: { top: tileIdx, side: tileIdx, bottom: tileIdx },
          particleColor: blk.color,
          isModded: true,
        };
        BLOCKS[blockId] = def;
      }
    }
  }

  clearPreviewCache();
  return runtime;
}

export function validateImportedMod(raw: unknown): GameMod | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.name !== 'string' || !obj.name.trim()) return null;

  const fxRaw = (obj.effects && typeof obj.effects === 'object' ? obj.effects : {}) as Record<
    string,
    unknown
  >;

  const blocksRaw = Array.isArray(obj.blocks) ? obj.blocks : [];
  const cleanBlocks: ModCustomBlock[] = [];
  for (const b of blocksRaw) {
    if (b && typeof b === 'object') {
      const bo = b as Record<string, unknown>;
      if (typeof bo.name === 'string' && typeof bo.color === 'string') {
        cleanBlocks.push({
          name: bo.name.slice(0, 28),
          color: /^#[0-9a-fA-F]{3,6}$/.test(bo.color) ? bo.color : '#38bdf8',
          pattern: (['crystal', 'brick', 'lamp', 'ore', 'obsidian', 'checker'].includes(
            String(bo.pattern),
          )
            ? bo.pattern
            : 'crystal') as ModBlockPattern,
          hardness: typeof bo.hardness === 'number' ? Math.max(0.2, Math.min(5, bo.hardness)) : 1.0,
          emissive: Boolean(bo.emissive),
          sound: 'stone',
        });
      }
    }
  }

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id : `mod_custom_${Date.now()}`,
    name: obj.name.trim().slice(0, 48),
    author: typeof obj.author === 'string' && obj.author.trim() ? obj.author.slice(0, 24) : 'Komunitas',
    version: typeof obj.version === 'string' ? obj.version.slice(0, 10) : '1.0',
    description:
      typeof obj.description === 'string' && obj.description.trim()
        ? obj.description.slice(0, 140)
        : 'Mod kustom yang diimpor.',
    enabled: true,
    builtIn: false,
    effects: {
      gravityMultiplier:
        typeof fxRaw.gravityMultiplier === 'number'
          ? Math.max(0.15, Math.min(2.5, fxRaw.gravityMultiplier))
          : undefined,
      jumpMultiplier:
        typeof fxRaw.jumpMultiplier === 'number'
          ? Math.max(0.5, Math.min(3.0, fxRaw.jumpMultiplier))
          : undefined,
      speedMultiplier:
        typeof fxRaw.speedMultiplier === 'number'
          ? Math.max(0.5, Math.min(3.0, fxRaw.speedMultiplier))
          : undefined,
      miningSpeedMultiplier:
        typeof fxRaw.miningSpeedMultiplier === 'number'
          ? Math.max(0.5, Math.min(10, fxRaw.miningSpeedMultiplier))
          : undefined,
      reachDistance:
        typeof fxRaw.reachDistance === 'number'
          ? Math.max(4, Math.min(12, fxRaw.reachDistance))
          : undefined,
      tntRadiusMultiplier:
        typeof fxRaw.tntRadiusMultiplier === 'number'
          ? Math.max(0.5, Math.min(3, fxRaw.tntRadiusMultiplier))
          : undefined,
      peaceful: Boolean(fxRaw.peaceful),
      warmShader: Boolean(fxRaw.warmShader),
      regenHealth: Boolean(fxRaw.regenHealth),
    },
    blocks: cleanBlocks,
  };
}
