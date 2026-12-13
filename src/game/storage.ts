import { ArmorTrimId, EquippedArmor } from './armor';
import { DEFAULT_PLAYER_PROFILE, PlayerProfile, sanitizePlayerProfile } from './avatar';
import { BlockId } from './blocks';

export type GameMode = 'creative' | 'survival';
export type WorldType = 'default' | 'superflat' | 'amplified';
export type Difficulty = 'peaceful' | 'easy' | 'normal' | 'hard';

export type SurvivalInventory = Record<number, number>;

export const EMPTY_HOTBAR: BlockId[] = [
  BlockId.AIR,
  BlockId.AIR,
  BlockId.AIR,
  BlockId.AIR,
  BlockId.AIR,
  BlockId.AIR,
  BlockId.AIR,
  BlockId.AIR,
  BlockId.AIR,
];

export const DEFAULT_CHEST_ITEMS: SurvivalInventory = {
  [BlockId.TORCH]: 6,
  [BlockId.PLANKS]: 8,
  [BlockId.WHITE_WOOL]: 3,
};

export const BONUS_CHEST_ITEMS: SurvivalInventory = {
  [BlockId.WOOD]: 6,
  [BlockId.PLANKS]: 12,
  [BlockId.COBBLESTONE]: 8,
  [BlockId.TORCH]: 8,
  [BlockId.CRAFTING_TABLE]: 1,
};

export interface SavedWorldState {
  worldId: string;
  worldName: string;
  seed: string;
  mode: GameMode;
  worldType: WorldType;
  difficulty: Difficulty;
  bonusChest: boolean;
  createdAt: number;
  lastPlayedAt: number;
  renderDistance: number;
  timeOfDay: number;
  hotbar: BlockId[];
  selectedSlot: number;
  health: number;
  hunger: number;
  xp: number;
  xpLevel: number;
  apples: number;
  inventory: SurvivalInventory;
  chestItems?: SurvivalInventory;
  customSpawn?: { x: number; y: number; z: number } | null;
  equippedArmor: EquippedArmor;
  armorTrim: ArmorTrimId;
  playerProfile: PlayerProfile;
  player: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
  } | null;
  edits: Record<string, number>;
  stats: {
    blocksBroken: number;
    blocksPlaced: number;
  };
}

const LEGACY_STORAGE_KEY = 'voxelcraft_world_v2';
const WORLDS_LIST_KEY = 'voxelcraft_worlds_v3';
const ACTIVE_WORLD_KEY = 'voxelcraft_active_world_v3';
const GLOBAL_PROFILE_KEY = 'voxelcraft_profile_v3';

export function loadGlobalProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(GLOBAL_PROFILE_KEY);
    if (raw) {
      return sanitizePlayerProfile(JSON.parse(raw));
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_PLAYER_PROFILE };
}

export function saveGlobalProfile(profile: PlayerProfile) {
  try {
    localStorage.setItem(GLOBAL_PROFILE_KEY, JSON.stringify(sanitizePlayerProfile(profile)));
  } catch {
    // ignore
  }
}

function normalizeWorld(parsed: Partial<SavedWorldState>, fallbackProfile?: PlayerProfile): SavedWorldState {
  const now = Date.now();
  const profile = sanitizePlayerProfile(parsed.playerProfile ?? fallbackProfile);
  const bonusChest = Boolean(parsed.bonusChest);
  return {
    worldId: parsed.worldId || `world_${now}_${Math.floor(Math.random() * 1000)}`,
    worldName: (parsed.worldName || parsed.seed || 'Dunia Nusantara').trim(),
    seed: parsed.seed || 'Nusantara',
    mode: parsed.mode === 'survival' ? 'survival' : 'creative',
    worldType:
      parsed.worldType === 'superflat' || parsed.worldType === 'amplified'
        ? parsed.worldType
        : 'default',
    difficulty:
      parsed.difficulty === 'peaceful' ||
      parsed.difficulty === 'easy' ||
      parsed.difficulty === 'hard'
        ? parsed.difficulty
        : 'normal',
    bonusChest,
    createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : now,
    lastPlayedAt: typeof parsed.lastPlayedAt === 'number' ? parsed.lastPlayedAt : now,
    renderDistance:
      typeof parsed.renderDistance === 'number'
        ? Math.max(2, Math.min(4, parsed.renderDistance))
        : 3,
    timeOfDay: typeof parsed.timeOfDay === 'number' ? parsed.timeOfDay : 0.22,
    hotbar:
      Array.isArray(parsed.hotbar) && parsed.hotbar.length === 9
        ? (parsed.hotbar as BlockId[])
        : [...EMPTY_HOTBAR],
    selectedSlot: typeof parsed.selectedSlot === 'number' ? parsed.selectedSlot : 0,
    health: typeof parsed.health === 'number' ? Math.max(0, Math.min(20, parsed.health)) : 20,
    hunger: typeof parsed.hunger === 'number' ? Math.max(0, Math.min(20, parsed.hunger)) : 20,
    xp: typeof parsed.xp === 'number' ? Math.max(0, parsed.xp) : 0,
    xpLevel: typeof parsed.xpLevel === 'number' ? Math.max(0, parsed.xpLevel) : 0,
    apples: typeof parsed.apples === 'number' ? Math.max(0, parsed.apples) : 0,
    inventory: parsed.inventory || {},
    chestItems:
      parsed.chestItems || (bonusChest ? { ...BONUS_CHEST_ITEMS } : { ...DEFAULT_CHEST_ITEMS }),
    customSpawn: parsed.customSpawn || null,
    equippedArmor: parsed.equippedArmor || {},
    armorTrim: parsed.armorTrim || 'none',
    playerProfile: profile,
    player: parsed.player || null,
    edits: parsed.edits || {},
    stats: parsed.stats || { blocksBroken: 0, blocksPlaced: 0 },
  };
}

function writeWorldsList(worlds: SavedWorldState[]) {
  try {
    localStorage.setItem(WORLDS_LIST_KEY, JSON.stringify(worlds));
  } catch {
    // ignore
  }
}

export function loadWorldsList(): SavedWorldState[] {
  const globalProfile = loadGlobalProfile();
  try {
    const rawList = localStorage.getItem(WORLDS_LIST_KEY);
    if (rawList) {
      const parsed = JSON.parse(rawList);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((w) => normalizeWorld(w, globalProfile));
      }
    }
    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const legacyParsed = JSON.parse(legacyRaw) as Partial<SavedWorldState>;
      const migrated = normalizeWorld(
        {
          ...legacyParsed,
          worldId: 'world_default',
          worldName: legacyParsed.seed ? `Dunia ${legacyParsed.seed}` : 'Dunia Nusantara',
        },
        globalProfile,
      );
      if (legacyParsed.playerProfile) {
        saveGlobalProfile(migrated.playerProfile);
      }
      writeWorldsList([migrated]);
      localStorage.setItem(ACTIVE_WORLD_KEY, migrated.worldId);
      return [migrated];
    }
  } catch {
    // ignore
  }
  const starter = normalizeWorld(
    {
      worldId: 'world_default',
      worldName: 'Dunia Nusantara',
      seed: 'Nusantara',
      mode: 'survival',
      worldType: 'default',
      difficulty: 'normal',
      bonusChest: false,
    },
    globalProfile,
  );
  writeWorldsList([starter]);
  try {
    localStorage.setItem(ACTIVE_WORLD_KEY, starter.worldId);
  } catch {
    // ignore
  }
  return [starter];
}

export function getActiveWorldId(): string {
  try {
    const id = localStorage.getItem(ACTIVE_WORLD_KEY);
    if (id) return id;
  } catch {
    // ignore
  }
  const worlds = loadWorldsList();
  return worlds[0].worldId;
}

export function setActiveWorldId(worldId: string) {
  try {
    localStorage.setItem(ACTIVE_WORLD_KEY, worldId);
  } catch {
    // ignore
  }
}

export function loadWorldState(): SavedWorldState {
  const worlds = loadWorldsList();
  const activeId = getActiveWorldId();
  const found = worlds.find((w) => w.worldId === activeId) || worlds[0];
  const globalProfile = loadGlobalProfile();
  return {
    ...found,
    playerProfile: sanitizePlayerProfile(globalProfile),
  };
}

export function saveWorldState(state: SavedWorldState) {
  const worlds = loadWorldsList();
  const updated: SavedWorldState = {
    ...state,
    lastPlayedAt: Date.now(),
  };
  saveGlobalProfile(updated.playerProfile);
  const idx = worlds.findIndex((w) => w.worldId === updated.worldId);
  if (idx !== -1) {
    worlds[idx] = updated;
  } else {
    worlds.unshift(updated);
  }
  writeWorldsList(worlds);
  setActiveWorldId(updated.worldId);
}

export function createNewWorldState(opts: {
  name: string;
  seed: string;
  mode: GameMode;
  worldType: WorldType;
  difficulty: Difficulty;
  bonusChest: boolean;
  profile?: PlayerProfile;
}): SavedWorldState {
  const now = Date.now();
  const cleanName = opts.name.trim() || 'Dunia Baru';
  const cleanSeed = opts.seed.trim() || `${cleanName}-${Math.floor(100 + Math.random() * 899)}`;
  const profile = sanitizePlayerProfile(opts.profile ?? loadGlobalProfile());
  saveGlobalProfile(profile);

  const fresh = normalizeWorld(
    {
      worldId: `world_${now}_${Math.floor(Math.random() * 10000)}`,
      worldName: cleanName,
      seed: cleanSeed,
      mode: opts.mode,
      worldType: opts.worldType,
      difficulty: opts.difficulty,
      bonusChest: opts.bonusChest,
      createdAt: now,
      lastPlayedAt: now,
      renderDistance: 3,
      timeOfDay: 0.22,
      hotbar: [...EMPTY_HOTBAR],
      selectedSlot: 0,
      health: 20,
      hunger: 20,
      xp: 0,
      xpLevel: 0,
      apples: 0,
      inventory: {},
      chestItems: opts.bonusChest ? { ...BONUS_CHEST_ITEMS } : { ...DEFAULT_CHEST_ITEMS },
      customSpawn: null,
      equippedArmor: {},
      armorTrim: 'none',
      playerProfile: profile,
      player: null,
      edits: {},
      stats: { blocksBroken: 0, blocksPlaced: 0 },
    },
    profile,
  );

  const worlds = loadWorldsList();
  writeWorldsList([fresh, ...worlds]);
  setActiveWorldId(fresh.worldId);
  return fresh;
}

export function deleteWorldById(worldId: string): SavedWorldState {
  const worlds = loadWorldsList().filter((w) => w.worldId !== worldId);
  if (worlds.length === 0) {
    const profile = loadGlobalProfile();
    const fallback = normalizeWorld(
      {
        worldId: `world_${Date.now()}`,
        worldName: 'Dunia Nusantara',
        seed: 'Nusantara',
        mode: 'survival',
        worldType: 'default',
        difficulty: 'normal',
        bonusChest: false,
      },
      profile,
    );
    writeWorldsList([fallback]);
    setActiveWorldId(fallback.worldId);
    return fallback;
  }
  writeWorldsList(worlds);
  const currentActive = getActiveWorldId();
  const nextActive = worlds.find((w) => w.worldId === currentActive) || worlds[0];
  setActiveWorldId(nextActive.worldId);
  return nextActive;
}

export function clearWorldState(
  newSeed: string,
  mode: GameMode,
  existingProfile?: PlayerProfile,
): SavedWorldState {
  return createNewWorldState({
    name: `Dunia ${newSeed || 'Baru'}`,
    seed: newSeed || 'Nusantara',
    mode,
    worldType: 'default',
    difficulty: 'normal',
    bonusChest: false,
    profile: existingProfile,
  });
}
