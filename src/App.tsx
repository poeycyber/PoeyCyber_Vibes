import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Compass,
  Grid3x3,
  Hammer,
  Heart,
  Pause,
  Puzzle,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  Skull,
  SlidersHorizontal,
  Sun,
  Trash2,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ArmorIcon } from './components/ArmorIcon';
import { AvatarCustomizerModal } from './components/AvatarCustomizerModal';
import { BlockIcon } from './components/BlockIcon';
import { ModManagerModal } from './components/ModManagerModal';
import { PlayerPaperdoll } from './components/PlayerPaperdoll';
import {
  ARMOR_SLOTS,
  ARMOR_TIER_ORDER,
  ARMOR_TIERS,
  ARMOR_TRIMS,
  ArmorSlot,
  ArmorTierId,
  ArmorTrimId,
  EquippedArmor,
  computeArmorDefense,
} from './game/armor';
import { soundEngine } from './game/audio';
import { PlayerProfile } from './game/avatar';
import {
  BlockDefinition,
  BlockId,
  CRAFTING_RECIPES,
  getBlockDef,
  getPlaceableBlocks,
} from './game/blocks';
import { HudSnapshot, VoxelGameEngine } from './game/engine';
import { GameMod, loadInstalledMods, saveInstalledMods } from './game/mods';
import {
  DEFAULT_CHEST_ITEMS,
  EMPTY_HOTBAR,
  GameMode,
  SavedWorldState,
  SurvivalInventory,
  clearWorldState,
  loadWorldState,
} from './game/storage';
import { getAppleItemIconUrl } from './game/textures';

type OverlayScreen =
  | 'menu'
  | 'pause'
  | 'playing'
  | 'inventory'
  | 'furnace'
  | 'chest'
  | 'mods'
  | 'avatar'
  | 'dead';
type InvTab = 'all' | 'building' | 'nature' | 'functional' | 'armor' | 'crafting' | 'mods';

const SMELTING_RECIPES = [
  { id: 'smelt_glass', input: BlockId.SAND, output: BlockId.GLASS, outputCount: 1 },
  { id: 'smelt_stone', input: BlockId.COBBLESTONE, output: BlockId.STONE, outputCount: 1 },
  { id: 'smelt_brick', input: BlockId.DIRT, output: BlockId.BRICK, outputCount: 1 },
  { id: 'smelt_charcoal', input: BlockId.WOOD, output: BlockId.COAL_ORE, outputCount: 2 },
  { id: 'smelt_copper', input: BlockId.COPPER_ORE, output: BlockId.COPPER_BLOCK, outputCount: 1 },
  { id: 'smelt_gold', input: BlockId.GOLD_ORE, output: BlockId.GOLD_BLOCK, outputCount: 1 },
  { id: 'smelt_diamond', input: BlockId.DIAMOND_ORE, output: BlockId.DIAMOND_BLOCK, outputCount: 1 },
];

const SEED_PRESETS = ['Nusantara', 'Archipelago', 'PuncakSalju', 'LembahZamrud', 'SamudraBiru'];
const SPLASH_TEXTS = [
  'Edisi 2026 · Copper Age & Pale Garden!',
  'Awas Creaking & Breeze di Malam Hari!',
  'Tekstur & Suara Minecraft Asli!',
  'Dukung Mod Kustom & Ruang Ganti!',
];

const BUILDING_IDS = new Set<number>([
  BlockId.COBBLESTONE,
  BlockId.PLANKS,
  BlockId.PALE_PLANKS,
  BlockId.BRICK,
  BlockId.RESIN_BRICK,
  BlockId.CHISELED_TUFF,
  BlockId.WHITE_WOOL,
  BlockId.GLASS,
  BlockId.MOSSY_COBBLE,
  BlockId.BOOKSHELF,
  BlockId.OBSIDIAN,
  BlockId.DIAMOND_BLOCK,
  BlockId.GOLD_BLOCK,
  BlockId.COPPER_BLOCK,
  BlockId.NETHERITE_BLOCK,
]);

const NATURE_IDS = new Set<number>([
  BlockId.GRASS,
  BlockId.DIRT,
  BlockId.STONE,
  BlockId.WOOD,
  BlockId.BIRCH_WOOD,
  BlockId.PALE_WOOD,
  BlockId.LEAVES,
  BlockId.PALE_LEAVES,
  BlockId.TALL_GRASS,
  BlockId.POPPY,
  BlockId.DANDELION,
  BlockId.SUGAR_CANE,
  BlockId.SAND,
  BlockId.SNOW,
  BlockId.COAL_ORE,
  BlockId.COPPER_ORE,
  BlockId.IRON_ORE,
  BlockId.GOLD_ORE,
  BlockId.DIAMOND_ORE,
]);

const FUNCTIONAL_IDS = new Set<number>([
  BlockId.CRAFTING_TABLE,
  BlockId.CRAFTER,
  BlockId.FURNACE,
  BlockId.CHEST,
  BlockId.RED_BED,
  BlockId.TORCH,
  BlockId.GLOWSTONE,
  BlockId.COPPER_BULB,
  BlockId.SOUL_LANTERN,
  BlockId.JACK_O_LANTERN,
  BlockId.TNT,
]);

const MC_STONE_BTN =
  'border-2 border-black bg-[#6d7076] text-white shadow-[inset_2px_2px_0_#9ea2ab,inset_-2px_-2px_0_#3f4147] hover:bg-[#5c72a8] hover:shadow-[inset_2px_2px_0_#8ca3df,inset_-2px_-2px_0_#354773] active:translate-y-px transition-colors cursor-pointer';
const MC_GREEN_BTN =
  'border-2 border-black bg-[#3b8526] text-white shadow-[inset_2px_2px_0_#63ba45,inset_-2px_-2px_0_#245416] hover:bg-[#479c2e] hover:shadow-[inset_2px_2px_0_#76d055,inset_-2px_-2px_0_#2c661b] active:translate-y-px transition-colors cursor-pointer';
const MC_PANEL =
  'border-2 border-black bg-[#2b2d31] shadow-[inset_2px_2px_0_#50535c,inset_-2px_-2px_0_#191a1d]';
const MC_SLOT =
  'border border-t-[#0d0e10] border-l-[#0d0e10] border-b-[#4c4f57] border-r-[#4c4f57] bg-[#1a1b1f]';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<VoxelGameEngine | null>(null);

  const [initialState, setInitialState] = useState<SavedWorldState>(() => loadWorldState());
  const [worldVersion, setWorldVersion] = useState(0);

  const [mods, setMods] = useState<GameMod[]>(() => loadInstalledMods());
  const modSignature = useMemo(
    () => mods.map((m) => `${m.id}:${m.enabled}:${m.blocks?.length ?? 0}`).join('|'),
    [mods],
  );

  const [screen, setScreen] = useState<OverlayScreen>('menu');
  const screenRef = useRef<OverlayScreen>('menu');
  screenRef.current = screen;

  const [menuView, setMenuView] = useState<'main' | 'options'>('main');
  const [optionsReturnTo, setOptionsReturnTo] = useState<'menu' | 'pause'>('menu');
  const [avatarReturnTo, setAvatarReturnTo] = useState<'menu' | 'pause' | 'inventory'>('menu');
  const [modsReturnTo, setModsReturnTo] = useState<'menu' | 'pause' | 'playing'>('menu');
  const [splashIdx] = useState(() => Math.floor(Math.random() * SPLASH_TEXTS.length));

  const [invTab, setInvTab] = useState<InvTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredName, setHoveredName] = useState<string | null>(null);

  const [mode, setMode] = useState<GameMode>(initialState.mode);
  const [renderDistance, setRenderDistance] = useState<number>(initialState.renderDistance);
  const [hotbar, setHotbar] = useState<BlockId[]>(initialState.hotbar);
  const [selectedSlot, setSelectedSlot] = useState<number>(initialState.selectedSlot);
  const [inventory, setInventory] = useState<SurvivalInventory>(initialState.inventory);
  const [chestItems, setChestItems] = useState<SurvivalInventory>(
    initialState.chestItems || { ...DEFAULT_CHEST_ITEMS },
  );
  const [furnaceFuel, setFurnaceFuel] = useState<BlockId>(BlockId.COAL_ORE);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [equippedArmor, setEquippedArmor] = useState<EquippedArmor>(
    initialState.equippedArmor || {},
  );
  const [armorTrim, setArmorTrim] = useState<ArmorTrimId>(initialState.armorTrim || 'none');
  const [playerProfile, setPlayerProfile] = useState<PlayerProfile>(initialState.playerProfile);

  const [seedInput, setSeedInput] = useState<string>(initialState.seed);
  const [muted, setMuted] = useState<boolean>(false);
  const [showHudInfo, setShowHudInfo] = useState<boolean>(true);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [atlasCanvas, setAtlasCanvas] = useState<HTMLCanvasElement | null>(null);

  const [hud, setHud] = useState<HudSnapshot>({
    x: 0,
    y: 20,
    z: 0,
    biomeLabel: 'Padang Rumput',
    timeLabel: 'Siang',
    targetBlockName: null,
    targetIsTnt: false,
    miningProgress: 0,
    isFlying: false,
    isUnderwater: false,
    thirdPerson: false,
    pointerLocked: false,
    health: initialState.health,
    maxHealth: 20,
    hunger: initialState.hunger ?? 20,
    xp: initialState.xp ?? 0,
    xpMax: 10 + (initialState.xpLevel ?? 0) * 5,
    xpLevel: initialState.xpLevel ?? 0,
    apples: initialState.apples ?? 0,
    armorDefense: computeArmorDefense(initialState.equippedArmor || {}),
    oxygen: 10,
    hurtFlash: false,
    blocksBroken: initialState.stats.blocksBroken,
    blocksPlaced: initialState.stats.blocksPlaced,
  });

  const selectedSlotRef = useRef(selectedSlot);
  selectedSlotRef.current = selectedSlot;

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const stateToLoad = loadWorldState();
    const currentMods = loadInstalledMods();

    const engine = new VoxelGameEngine(mount, stateToLoad, currentMods, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onInventorySync: (inv) => {
        setInventory(inv);
      },
      onChestSync: (chest) => {
        setChestItems(chest);
      },
      onPlayerDied: () => {
        setScreen('dead');
      },
      onPauseRequest: () => {
        setScreen('pause');
        engine.setPlaying(false);
        engine.setMenuPanorama(false);
      },
      onInventoryToggle: () => {
        if (screenRef.current === 'playing') {
          setScreen('inventory');
          engine.setPlaying(false);
          engine.setMenuPanorama(false);
        } else if (screenRef.current === 'inventory') {
          setScreen('playing');
          engine.setPlaying(true, true);
        }
      },
      onFurnaceToggle: () => {
        if (screenRef.current === 'playing') {
          setScreen('furnace');
          engine.setPlaying(false);
          engine.setMenuPanorama(false);
        } else if (screenRef.current === 'furnace') {
          setScreen('playing');
          engine.setPlaying(true, true);
        }
      },
      onChestToggle: () => {
        if (screenRef.current === 'playing') {
          setScreen('chest');
          engine.setPlaying(false);
          engine.setMenuPanorama(false);
        } else if (screenRef.current === 'chest') {
          setScreen('playing');
          engine.setPlaying(true, true);
        }
      },
      onModsToggle: () => {
        if (screenRef.current === 'playing') {
          setModsReturnTo('playing');
          setScreen('mods');
          engine.setPlaying(false);
          engine.setMenuPanorama(false);
        } else if (screenRef.current === 'mods') {
          setScreen('playing');
          engine.setPlaying(true, true);
        }
      },
      onToast: (msg) => {
        setToastMessage(msg);
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 3200);
      },
      onHotbarSelect: (slot) => {
        setSelectedSlot(slot);
      },
      onHotbarSync: (nextHotbar, slot) => {
        setHotbar(nextHotbar);
        setSelectedSlot(slot);
      },
      onPickBlock: (blockId) => {
        setHotbar((prev) => {
          const existingIdx = prev.indexOf(blockId);
          if (existingIdx !== -1) {
            setSelectedSlot(existingIdx);
            engine.updateSettings({ selectedSlot: existingIdx });
            return prev;
          }
          const next = [...prev];
          next[selectedSlotRef.current] = blockId;
          engine.updateSettings({ hotbar: next });
          return next;
        });
      },
      onContextLost: (lost) => {
        setContextLost(lost);
      },
    });

    engineRef.current = engine;
    setAtlasCanvas(engine.getAtlasCanvas());
    engine.setPlaying(false);
    engine.setMenuPanorama(true);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [worldVersion]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyE' && screenRef.current === 'inventory') {
        e.preventDefault();
        setScreen('playing');
        engineRef.current?.setPlaying(true, true);
      } else if (e.code === 'KeyM' && screenRef.current === 'mods') {
        e.preventDefault();
        if (modsReturnTo === 'playing') {
          setScreen('playing');
          engineRef.current?.setPlaying(true, true);
        } else {
          setScreen(modsReturnTo);
        }
      } else if (
        e.code === 'Escape' &&
        (screenRef.current === 'pause' ||
          screenRef.current === 'inventory' ||
          screenRef.current === 'furnace' ||
          screenRef.current === 'chest' ||
          screenRef.current === 'mods' ||
          screenRef.current === 'avatar')
      ) {
        e.preventDefault();
        if (screenRef.current === 'avatar') {
          setScreen(avatarReturnTo);
        } else if (screenRef.current === 'mods') {
          if (modsReturnTo === 'playing') {
            setScreen('playing');
            engineRef.current?.setPlaying(true, true);
          } else {
            setScreen(modsReturnTo);
          }
        } else {
          setScreen('playing');
          engineRef.current?.setPlaying(true, true);
        }
      } else if (e.code === 'F3') {
        e.preventDefault();
        setShowHudInfo((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [avatarReturnTo, modsReturnTo]);

  const startOrResume = useCallback(() => {
    soundEngine.playUiTick();
    setScreen('playing');
    engineRef.current?.setPlaying(true, true);
  }, []);

  const handleModeChange = (nextMode: GameMode) => {
    soundEngine.playUiTick();
    setMode(nextMode);
    engineRef.current?.updateSettings({ mode: nextMode });
  };

  const handleRenderDistChange = (dist: number) => {
    soundEngine.playUiTick();
    setRenderDistance(dist);
    engineRef.current?.updateSettings({ renderDistance: dist });
  };

  const handleTimePreset = (timeVal: number) => {
    soundEngine.playUiTick();
    engineRef.current?.updateSettings({ timeOfDay: timeVal });
  };

  const handleSelectHotbar = (idx: number) => {
    soundEngine.playUiTick();
    setSelectedSlot(idx);
    engineRef.current?.updateSettings({ selectedSlot: idx });
  };

  const handleAssignBlockToHotbar = (blockId: BlockId) => {
    if (mode === 'survival' && (inventory[blockId] || 0) <= 0) {
      soundEngine.playUiTick();
      return;
    }
    soundEngine.playUiTick();
    const existingIdx = hotbar.indexOf(blockId);
    if (existingIdx !== -1) {
      setSelectedSlot(existingIdx);
      engineRef.current?.updateSettings({ selectedSlot: existingIdx });
    } else {
      const next = [...hotbar];
      const targetIdx =
        next[selectedSlot] === BlockId.AIR
          ? selectedSlot
          : next.indexOf(BlockId.AIR) !== -1
          ? next.indexOf(BlockId.AIR)
          : selectedSlot;
      next[targetIdx] = blockId;
      setHotbar(next);
      setSelectedSlot(targetIdx);
      engineRef.current?.updateSettings({ hotbar: next, selectedSlot: targetIdx });
    }
  };

  const handleClearHotbarSlot = (slotIdx: number) => {
    soundEngine.playUiTick();
    const next = [...hotbar];
    next[slotIdx] = BlockId.AIR;
    setHotbar(next);
    engineRef.current?.updateSettings({ hotbar: next });
  };

  const handleSaveProfile = (nextProfile: PlayerProfile) => {
    setPlayerProfile(nextProfile);
    engineRef.current?.setPlayerProfile(nextProfile);
  };

  const handleEquipFullArmorSet = (tierId: ArmorTierId) => {
    const next: EquippedArmor = {
      helmet: tierId,
      chestplate: tierId,
      leggings: tierId,
      boots: tierId,
    };
    setEquippedArmor(next);
    engineRef.current?.setEquippedArmor(next, armorTrim);
  };

  const handleCraftOrEquipPiece = (tierId: ArmorTierId, slot: ArmorSlot) => {
    const ok = engineRef.current?.craftAndEquipArmor(tierId, slot);
    if (ok) {
      setEquippedArmor((prev) => ({ ...prev, [slot]: tierId }));
    }
  };

  const handleUnequipArmorSlot = (slot: ArmorSlot) => {
    if (!equippedArmor[slot]) return;
    const next = { ...equippedArmor };
    delete next[slot];
    setEquippedArmor(next);
    engineRef.current?.setEquippedArmor(next, armorTrim);
  };

  const handleChangeTrim = (nextTrim: ArmorTrimId) => {
    setArmorTrim(nextTrim);
    engineRef.current?.setEquippedArmor(equippedArmor, nextTrim);
  };

  const applyModsUpdate = (nextMods: GameMod[]) => {
    setMods(nextMods);
    saveInstalledMods(nextMods);
    engineRef.current?.applyMods(nextMods);
  };

  const handleToggleMod = (id: string) => {
    soundEngine.playUiTick();
    const next = mods.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m));
    applyModsUpdate(next);
  };

  const handleAddMod = (newMod: GameMod) => {
    soundEngine.playCraft();
    const next = [...mods, newMod];
    applyModsUpdate(next);
    if (newMod.blocks && newMod.blocks.length > 0) {
      const placeables = getPlaceableBlocks();
      const newest = placeables.find((b) => b.name === newMod.blocks![0].name);
      if (newest) {
        const nextHotbar = [...hotbar];
        nextHotbar[selectedSlot] = newest.id;
        setHotbar(nextHotbar);
        engineRef.current?.updateSettings({ hotbar: nextHotbar });
      }
    }
  };

  const handleDeleteMod = (id: string) => {
    soundEngine.playUiTick();
    const next = mods.filter((m) => m.id !== id);
    applyModsUpdate(next);
  };

  const handleNewWorld = () => {
    soundEngine.playUiTick();
    const cleanSeed = seedInput.trim() || 'Nusantara';
    const fresh = clearWorldState(cleanSeed, mode, playerProfile);
    setInitialState(fresh);
    setHotbar([...EMPTY_HOTBAR]);
    setInventory({});
    setChestItems(fresh.chestItems || { ...DEFAULT_CHEST_ITEMS });
    setEquippedArmor({});
    setArmorTrim('none');
    setSelectedSlot(0);
    setWorldVersion((v) => v + 1);
    setMenuView('main');
    setScreen('menu');
  };

  const handleRandomSeed = () => {
    soundEngine.playUiTick();
    const pick = SEED_PRESETS[Math.floor(Math.random() * SEED_PRESETS.length)];
    const suffix = Math.floor(100 + Math.random() * 899);
    setSeedInput(`${pick}-${suffix}`);
  };

  const toggleMute = () => {
    const next = !muted;
    soundEngine.muted = next;
    setMuted(next);
    if (!next) soundEngine.playUiTick();
  };

  const activeBlockId = hotbar[selectedSlot] ?? BlockId.AIR;
  const activeBlockName =
    activeBlockId === BlockId.AIR ? 'Tangan Kosong' : getBlockDef(activeBlockId).name;
  const placeableBlocks = getPlaceableBlocks();
  const activeModCount = mods.filter((m) => m.enabled).length;
  const armorDefense = computeArmorDefense(equippedArmor);
  const ownedTotalCount = useMemo(
    () => Object.values(inventory).reduce((sum, n) => sum + (n > 0 ? n : 0), 0),
    [inventory],
  );

  const filteredBlocks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return placeableBlocks.filter((blk: BlockDefinition) => {
      if (q && !blk.name.toLowerCase().includes(q)) return false;
      if (invTab === 'building') return BUILDING_IDS.has(blk.id);
      if (invTab === 'nature') return NATURE_IDS.has(blk.id);
      if (invTab === 'functional') return FUNCTIONAL_IDS.has(blk.id);
      if (invTab === 'mods') return Boolean(blk.isModded);
      return true;
    });
  }, [placeableBlocks, invTab, searchQuery]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950 text-slate-100">
      {/* Dedicated WebGL Mount Container */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0" />

      {/* Underwater & Damage Screen Washes */}
      {hud.isUnderwater && (
        <div className="fixed inset-0 z-10 pointer-events-none bg-sky-700/35" />
      )}
      {hud.hurtFlash && (
        <div className="fixed inset-0 z-10 pointer-events-none bg-rose-600/35" />
      )}

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95 p-6">
          <div className={`max-w-md p-6 text-center ${MC_PANEL}`}>
            <h2 className="text-lg font-bold text-white">Koneksi Grafis Terputus</h2>
            <p className="mt-2 text-sm text-slate-300">
              Konteks WebGL sempat terhenti oleh peramban. Muat ulang halaman untuk melanjutkan pembangunan dunia Anda.
            </p>
            <button
              onClick={() => window.location.reload()}
              className={`mt-4 px-5 py-2 text-sm font-semibold ${MC_GREEN_BTN}`}
            >
              Muat Ulang Dunia
            </button>
          </div>
        </div>
      )}

      {/* In-Game HUD */}
      {screen === 'playing' && (
        <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4">
          {/* Top Bar */}
          <div className="flex items-start justify-between gap-4">
            {showHudInfo ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-black/60 px-3 py-1.5 border border-white/15 text-xs font-mono tabular-nums text-slate-100">
                <span className="font-semibold text-emerald-400">{playerProfile.name}</span>
                <span className="text-slate-500" aria-hidden="true">·</span>
                <span>XYZ {hud.x} / {hud.y} / {hud.z}</span>
                <span className="text-slate-500" aria-hidden="true">·</span>
                <span className="text-lime-300">{hud.biomeLabel}</span>
                <span className="text-slate-500" aria-hidden="true">·</span>
                <span>{hud.timeLabel}</span>
                <span className="text-slate-500" aria-hidden="true">·</span>
                <span>
                  {mode === 'creative' ? (hud.isFlying ? 'Terbang' : 'Kreatif') : 'Bertahan'}
                  {hud.thirdPerson ? ' (Orang Ke-3)' : ''}
                </span>
                {activeModCount > 0 && (
                  <>
                    <span className="text-slate-500" aria-hidden="true">·</span>
                    <span className="text-sky-300">{activeModCount} Mod</span>
                  </>
                )}
                {hud.targetBlockName && (
                  <>
                    <span className="text-slate-500" aria-hidden="true">·</span>
                    <span className="text-amber-300">{hud.targetBlockName}</span>
                  </>
                )}
              </div>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2 pointer-events-auto">
              <button
                type="button"
                onClick={toggleMute}
                title={muted ? 'Nyalakan Suara' : 'Bisukan Suara'}
                className={`flex h-9 w-9 items-center justify-center ${MC_STONE_BTN}`}
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiTick();
                  setModsReturnTo('playing');
                  setScreen('mods');
                  engineRef.current?.setPlaying(false);
                  engineRef.current?.setMenuPanorama(false);
                }}
                className={`flex h-9 items-center gap-1.5 px-3 text-xs font-semibold whitespace-nowrap shrink-0 ${MC_STONE_BTN}`}
              >
                <Puzzle className="h-3.5 w-3.5 text-emerald-300" />
                <span>Mod (M)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiTick();
                  setScreen('inventory');
                  engineRef.current?.setPlaying(false);
                  engineRef.current?.setMenuPanorama(false);
                }}
                className={`flex h-9 items-center gap-1.5 px-3 text-xs font-semibold whitespace-nowrap shrink-0 ${MC_STONE_BTN}`}
              >
                <Grid3x3 className="h-3.5 w-3.5 text-amber-300" />
                <span>Inventori (E)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiTick();
                  setScreen('pause');
                  engineRef.current?.setPlaying(false);
                  engineRef.current?.setMenuPanorama(false);
                }}
                className={`flex h-9 items-center gap-1.5 px-3 text-xs font-semibold whitespace-nowrap shrink-0 ${MC_STONE_BTN}`}
              >
                <Pause className="h-3.5 w-3.5" />
                <span>Jeda</span>
              </button>
            </div>
          </div>

          {/* Center Crosshair & Context Prompts */}
          <div className="fixed inset-0 pointer-events-none flex flex-col items-center justify-center">
            <div className="relative flex items-center justify-center">
              <div className="h-5 w-0.5 bg-white shadow-[0_0_2px_rgba(0,0,0,0.9)]" />
              <div className="absolute h-0.5 w-5 bg-white shadow-[0_0_2px_rgba(0,0,0,0.9)]" />
            </div>
            {hud.miningProgress > 0 && (
              <div className="mt-4 h-1.5 w-16 overflow-hidden border border-black bg-slate-900/80">
                <div
                  className="h-full bg-amber-400 transition-none"
                  style={{ width: `${Math.round(hud.miningProgress * 100)}%` }}
                />
              </div>
            )}
            {hud.targetIsTnt && (
              <div className="mt-5 bg-rose-950/90 border border-rose-500/50 px-2.5 py-1 text-[11px] font-semibold text-rose-200">
                Tekan G untuk meledakkan TNT
              </div>
            )}
            {!hud.pointerLocked && !hud.targetIsTnt && (
              <div className="mt-8 bg-black/65 px-3 py-1 text-[11px] text-slate-200 border border-white/15">
                Klik layar untuk kunci kursor atau seret untuk menoleh · V orang ke-3
              </div>
            )}
          </div>

          {/* Bottom Dock: Armor Defense Bar + Survival Hearts/Oxygen + Classic Hotbar */}
          <div className="flex flex-col items-center gap-1.5">
            {/* Mobile Touch Buttons */}
            <div className="flex md:hidden items-center gap-2 pointer-events-auto mb-1">
              <button
                type="button"
                onClick={() => engineRef.current?.triggerMobileAction('break')}
                className="flex items-center gap-1 border border-black bg-slate-900/90 px-3 py-2 text-xs font-semibold text-rose-300"
              >
                <Hammer className="h-3.5 w-3.5" /> Hancur
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.triggerMobileAction('jump')}
                className="border border-black bg-slate-900/90 px-4 py-2 text-xs font-semibold text-white"
              >
                Lompat
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.triggerMobileAction('place')}
                className="flex items-center gap-1 border border-black bg-slate-900/90 px-3 py-2 text-xs font-semibold text-emerald-300"
              >
                <Box className="h-3.5 w-3.5" /> Pasang
              </button>
            </div>

            {toastMessage && (
              <div className="border border-black bg-[#191b20]/90 px-3 py-1 text-xs font-semibold text-amber-200 shadow-[inset_1px_1px_0_#3f434e]">
                {toastMessage}
              </div>
            )}
            <div className="text-xs font-semibold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
              {activeBlockName}
            </div>

            {/* Armor Bar + Hearts + Oxygen + Hunger + XP Bar */}
            {(mode === 'survival' || hud.armorDefense > 0) && (
              <div className="flex flex-col gap-1 w-full max-w-[448px] px-1">
                <div className="flex items-center justify-between gap-2">
                  {hud.armorDefense > 0 ? (
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 10 }).map((_, i) => {
                        const armorPts = hud.armorDefense - i * 2;
                        const filled = armorPts >= 2;
                        const half = armorPts === 1;
                        return (
                          <Shield
                            key={i}
                            className={`h-3.5 w-3.5 ${
                              filled
                                ? 'fill-slate-200 text-slate-900'
                                : half
                                ? 'fill-slate-400/60 text-slate-700'
                                : 'fill-slate-900/75 text-slate-700'
                            }`}
                          />
                        );
                      })}
                    </div>
                  ) : (
                    <div />
                  )}

                  {mode === 'survival' && hud.isUnderwater && (
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 10 }).map((_, i) => (
                        <div
                          key={i}
                          className={`h-3 w-3 rounded-full border ${
                            i < Math.ceil(hud.oxygen)
                              ? 'bg-sky-400 border-sky-200'
                              : 'bg-slate-900/60 border-slate-600'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {mode === 'survival' && (
                  <div className="flex items-center justify-between gap-2">
                    {/* Left: 10 Hearts */}
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 10 }).map((_, i) => {
                        const heartHp = hud.health - i * 2;
                        const filled = heartHp >= 2;
                        const half = heartHp === 1;
                        return (
                          <Heart
                            key={i}
                            className={`h-4 w-4 ${
                              filled
                                ? 'fill-rose-500 text-rose-950'
                                : half
                                ? 'fill-rose-500/50 text-rose-900'
                                : 'fill-slate-950/80 text-slate-700'
                            }`}
                          />
                        );
                      })}
                    </div>

                    {/* Right: 10 Hunger Drumsticks + Quick Eat Apple */}
                    <div className="flex items-center gap-1.5">
                      {hud.apples > 0 && (
                        <button
                          type="button"
                          onClick={() => engineRef.current?.eatApple()}
                          title="Makan Apel (R)"
                          className="pointer-events-auto flex items-center gap-1 border border-black bg-[#45191c] px-1.5 py-0.5 text-[10px] font-bold text-rose-200 hover:bg-[#642228]"
                        >
                          <img
                            src={getAppleItemIconUrl()}
                            alt="Apel"
                            width={14}
                            height={14}
                            className="pixelated shrink-0"
                            draggable={false}
                          />
                          <span>{hud.apples} [R]</span>
                        </button>
                      )}
                      <div className="flex items-center gap-0.5" title={`Lapar: ${hud.hunger}/20`}>
                        {Array.from({ length: 10 }).map((_, i) => {
                          const pts = hud.hunger - (9 - i) * 2;
                          const filled = pts >= 2;
                          const half = pts === 1;
                          return (
                            <svg
                              key={i}
                              viewBox="0 0 12 12"
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            >
                              <path
                                d="M2 8 L4 10 L7 7 L9 7 L11 5 L11 2 L9 1 L6 1 L4 3 L4 6 Z"
                                fill={
                                  filled
                                    ? '#c96b2c'
                                    : half
                                    ? '#8a4a22'
                                    : '#17181c'
                                }
                                stroke="#090a0c"
                                strokeWidth="1.2"
                              />
                              <rect
                                x="1"
                                y="9"
                                width="2"
                                height="2"
                                fill={filled || half ? '#e8d5b7' : '#2f323a'}
                              />
                            </svg>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Classic Segmented Minecraft XP Bar */}
                {mode === 'survival' && (
                  <div className="relative mt-0.5 flex h-2 w-full border border-black bg-[#0d140e] overflow-hidden">
                    <div
                      className="h-full bg-[#80ff20] shadow-[inset_0_1px_0_#c4ff96] transition-all duration-150"
                      style={{
                        width: `${Math.min(100, Math.round((hud.xp / Math.max(1, hud.xpMax)) * 100))}%`,
                      }}
                    />
                    <div className="pointer-events-none absolute inset-0 grid grid-cols-[repeat(18,minmax(0,1fr))]">
                      {Array.from({ length: 18 }).map((_, idx) => (
                        <div key={idx} className="border-r border-black/45 last:border-r-0" />
                      ))}
                    </div>
                    {hud.xpLevel > 0 && (
                      <span className="pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 text-[11px] font-mono font-extrabold text-[#80ff20] drop-shadow-[1px_1px_0_#000,-1px_-1px_0_#000,1px_-1px_0_#000,-1px_1px_0_#000]">
                        {hud.xpLevel}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Authentic Minecraft 9-Slot Hotbar */}
            <div className="pointer-events-auto flex items-center gap-0.5 border-2 border-black bg-[#1e1f22]/90 p-1 shadow-[inset_1px_1px_0_#4a4d54,inset_-1px_-1px_0_#0e0f11]">
              {hotbar.map((blockId, idx) => {
                const isSelected = idx === selectedSlot;
                const isEmpty = blockId === BlockId.AIR;
                const count = !isEmpty && mode === 'survival' ? inventory[blockId] || 0 : null;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectHotbar(idx)}
                    title={isEmpty ? `${idx + 1}. Kosong` : `${idx + 1}. ${getBlockDef(blockId).name}`}
                    className={`relative flex h-12 w-12 items-center justify-center border-2 transition-transform ${
                      isSelected
                        ? 'border-white bg-[#4b4e57] shadow-[inset_0_0_0_1px_#000] -translate-y-0.5'
                        : 'border-t-[#111215] border-l-[#111215] border-b-[#4a4d54] border-r-[#4a4d54] bg-[#2a2c32] hover:bg-[#353840]'
                    }`}
                  >
                    <span className="absolute top-0.5 left-1 text-[9px] font-mono font-bold text-slate-400">
                      {idx + 1}
                    </span>
                    {!isEmpty && (
                      <BlockIcon
                        blockId={blockId}
                        atlasCanvas={atlasCanvas}
                        size={32}
                        modSignature={modSignature}
                      />
                    )}
                    {count !== null && (
                      <span
                        className={`absolute bottom-0 right-1 text-[10px] font-mono font-bold drop-shadow-[1px_1px_0_#000] ${
                          count === 0 ? 'text-rose-400' : 'text-white'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modern 2026 Minecraft Inventory & Crafting Screen (E) */}
      {screen === 'inventory' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-3 sm:p-4 overflow-y-auto">
          <div className={`w-full max-w-4xl p-4 sm:p-5 max-h-[94vh] flex flex-col ${MC_PANEL}`}>
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/60 pb-3 shrink-0">
              <div className="flex items-center gap-3">
                <h2 className="text-lg font-extrabold tracking-wide text-white drop-shadow-[1px_1px_0_#000]">
                  Inventori {mode === 'creative' ? 'Kreatif' : 'Bertahan'}
                </h2>
                <span className="border border-black bg-[#191a1e] px-2 py-0.5 text-xs font-mono text-amber-300">
                  {hoveredName || `Slot Hotbar #${selectedSlot + 1}`}
                </span>
              </div>
              <button
                type="button"
                onClick={startOrResume}
                className={`px-4 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 ${MC_STONE_BTN}`}
              >
                Tutup (E)
              </button>
            </div>

            {/* Body: Left Character Paperdoll + Armor Slots | Right Modern Catalog/Armor/Crafting */}
            <div className="mt-3 grid grid-cols-1 md:grid-cols-[230px_1fr] gap-4 min-h-0 flex-1 overflow-hidden">
              {/* Left Character & 2026 Armor Panel */}
              <div className="flex flex-col gap-3 border border-black/70 bg-[#222428] p-3 shrink-0">
                <div className="flex items-start gap-2.5">
                  {/* 4 Vertical Armor Slots */}
                  <div className="flex flex-col gap-1.5">
                    {ARMOR_SLOTS.map(({ slot, label }) => {
                      const tier = equippedArmor[slot];
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => handleUnequipArmorSlot(slot)}
                          onMouseEnter={() =>
                            setHoveredName(
                              tier ? `${ARMOR_TIERS[tier].name} · ${label} (Klik Lepas)` : `Slot ${label} Kosong`,
                            )
                          }
                          onMouseLeave={() => setHoveredName(null)}
                          title={tier ? `Lepas ${label}` : label}
                          className={`flex h-9 w-9 items-center justify-center ${MC_SLOT} hover:border-amber-400`}
                        >
                          <ArmorIcon tier={tier} slot={slot} trim={armorTrim} size={26} />
                        </button>
                      );
                    })}
                  </div>

                  {/* Interactive Minecraft Paperdoll */}
                  <PlayerPaperdoll
                    equipped={equippedArmor}
                    trim={armorTrim}
                    profile={playerProfile}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiTick();
                    setAvatarReturnTo('inventory');
                    setScreen('avatar');
                  }}
                  className={`flex items-center justify-center gap-1.5 py-1.5 text-xs font-bold ${MC_STONE_BTN}`}
                >
                  <User className="h-3.5 w-3.5 text-emerald-300" />
                  <span>Ruang Ganti</span>
                </button>

                {/* Armor Defense Meter */}
                <div className="flex items-center justify-between border border-black/60 bg-[#18191c] px-2.5 py-1.5 text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-slate-300">
                    <Shield className="h-3.5 w-3.5 text-sky-300" />
                    Pertahanan
                  </span>
                  <span className="font-mono font-bold text-white">{armorDefense} / 20</span>
                </div>

                {/* 2026 Modern Armor Trim Selector */}
                <div>
                  <div className="text-[11px] font-bold text-slate-300 mb-1.5">
                    Hiasan Trim Armor (2026)
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {(Object.keys(ARMOR_TRIMS) as ArmorTrimId[]).map((tid) => {
                      const t = ARMOR_TRIMS[tid];
                      const active = armorTrim === tid;
                      return (
                        <button
                          key={tid}
                          type="button"
                          onClick={() => handleChangeTrim(tid)}
                          title={t.name}
                          className={`flex h-7 items-center justify-center border text-[10px] font-bold ${
                            active
                              ? 'border-amber-400 bg-[#3a3d45] text-white'
                              : 'border-black bg-[#191a1d] text-slate-400 hover:border-slate-500'
                          }`}
                        >
                          {tid === 'none' ? (
                            '—'
                          ) : (
                            <span
                              className="h-3.5 w-3.5 border border-black"
                              style={{ backgroundColor: t.hex }}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Panel: Category Tabs + Search + Grid */}
              <div className="flex flex-col min-h-0 overflow-hidden border border-black/70 bg-[#222428] p-3">
                {/* Category Tabs + Search */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-black/60 shrink-0">
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        { id: 'all', label: 'Semua' },
                        { id: 'building', label: 'Bangunan' },
                        { id: 'nature', label: 'Alam' },
                        { id: 'functional', label: 'Fungsional' },
                        { id: 'armor', label: 'Zirah 2026' },
                        { id: 'crafting', label: 'Kerajinan' },
                        { id: 'mods', label: 'Mod' },
                      ] as { id: InvTab; label: string }[]
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playUiTick();
                          setInvTab(tab.id);
                        }}
                        className={`px-2.5 py-1 text-xs font-bold border border-black transition-colors ${
                          invTab === tab.id
                            ? tab.id === 'armor'
                              ? 'bg-[#2c7a7b] text-white'
                              : tab.id === 'crafting'
                              ? 'bg-[#b46927] text-white'
                              : 'bg-[#4d515c] text-white'
                            : 'bg-[#191a1d] text-slate-400 hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {invTab !== 'armor' && invTab !== 'crafting' && (
                    <div className="relative flex items-center">
                      <Search className="absolute left-2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Cari blok..."
                        className="w-36 sm:w-44 border border-black bg-[#141518] pl-7 pr-2 py-1 text-xs text-white focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                {/* Scrollable Content */}
                <div className="mt-3 flex-1 overflow-y-auto pr-1">
                  {invTab === 'armor' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {ARMOR_TIER_ORDER.map((tierId) => {
                        const tier = ARMOR_TIERS[tierId];
                        const matCount = inventory[tier.craftMaterial.blockId] || 0;
                        return (
                          <div
                            key={tierId}
                            className="border border-black bg-[#191a1d] p-3 flex flex-col gap-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className="h-3.5 w-3.5 border border-black shrink-0"
                                  style={{ backgroundColor: tier.baseHex }}
                                />
                                <div>
                                  <div className="text-xs font-bold text-white">
                                    Zirah {tier.name}
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    {tier.badge} · Bahan: {tier.craftMaterial.label}
                                    {mode === 'survival' ? ` (Punya ${matCount})` : ''}
                                  </div>
                                </div>
                              </div>
                              {mode === 'creative' && (
                                <button
                                  type="button"
                                  onClick={() => handleEquipFullArmorSet(tierId)}
                                  className={`px-2.5 py-1 text-[11px] font-bold ${MC_GREEN_BTN}`}
                                >
                                  Pasang Set
                                </button>
                              )}
                            </div>

                            <div className="grid grid-cols-4 gap-1.5">
                              {ARMOR_SLOTS.map(({ slot, label, cost }) => {
                                const isEquipped = equippedArmor[slot] === tierId;
                                const canCraft = mode === 'creative' || matCount >= cost;
                                return (
                                  <button
                                    key={slot}
                                    type="button"
                                    disabled={!canCraft}
                                    onClick={() => handleCraftOrEquipPiece(tierId, slot)}
                                    onMouseEnter={() =>
                                      setHoveredName(
                                        `${tier.name} ${label} (+${tier.defensePerSlot[slot]} Pertahanan)`,
                                      )
                                    }
                                    onMouseLeave={() => setHoveredName(null)}
                                    className={`flex flex-col items-center gap-1 p-1.5 border ${
                                      isEquipped
                                        ? 'border-emerald-400 bg-[#27392e]'
                                        : canCraft
                                        ? 'border-t-[#0d0e10] border-l-[#0d0e10] border-b-[#464950] border-r-[#464950] bg-[#24262b] hover:border-amber-400'
                                        : 'border-black bg-[#141518] opacity-50 cursor-not-allowed'
                                    }`}
                                  >
                                    <ArmorIcon tier={tierId} slot={slot} trim={armorTrim} size={28} />
                                    <span className="text-[10px] font-semibold text-slate-200 truncate w-full text-center">
                                      {label}
                                    </span>
                                    {mode === 'survival' && (
                                      <span className="text-[9px] font-mono text-amber-300">
                                        {cost} bahan
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : invTab === 'crafting' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {CRAFTING_RECIPES.map((recipe) => {
                        const outDef = getBlockDef(recipe.output);
                        const canCraft =
                          mode === 'creative' ||
                          recipe.ingredients.every(
                            (ing) => (inventory[ing.blockId] || 0) >= ing.count,
                          );
                        return (
                          <div
                            key={recipe.id}
                            className="flex items-center justify-between gap-2.5 border border-black bg-[#191a1d] p-2.5"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className={`flex h-11 w-11 shrink-0 items-center justify-center ${MC_SLOT}`}>
                                <BlockIcon
                                  blockId={recipe.output}
                                  atlasCanvas={atlasCanvas}
                                  size={30}
                                  modSignature={modSignature}
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate">
                                  {outDef.name} x{recipe.outputCount}
                                </div>
                                <div className="mt-0.5 text-[10px] text-slate-400 truncate">
                                  {recipe.ingredients
                                    .map((ing) => `${ing.count} ${getBlockDef(ing.blockId).name}`)
                                    .join(' + ')}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={!canCraft}
                              onClick={() =>
                                engineRef.current?.craftRecipe(
                                  recipe.ingredients,
                                  recipe.output,
                                  recipe.outputCount,
                                )
                              }
                              className={`px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 ${
                                canCraft
                                  ? MC_GREEN_BTN
                                  : 'border border-black bg-[#2b2d31] text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              Rakit
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {mode === 'survival' && ownedTotalCount === 0 && (
                        <div className="border border-amber-500/40 bg-amber-950/35 px-3 py-2 text-xs text-amber-200">
                          Tas masih kosong! Hancurkan blok di dunia untuk mengambilnya, atau pindah ke mode Kreatif untuk mengambil semua blok di inventori.
                        </div>
                      )}
                      <div className="grid grid-cols-4 sm:grid-cols-7 md:grid-cols-8 gap-1.5">
                        {filteredBlocks.map((blk) => {
                          const inHotbar = hotbar.includes(blk.id);
                          const count = mode === 'survival' ? inventory[blk.id] || 0 : null;
                          const isLocked = mode === 'survival' && (count ?? 0) <= 0;
                          return (
                            <button
                              key={blk.id}
                              type="button"
                              onClick={() => handleAssignBlockToHotbar(blk.id)}
                              onMouseEnter={() =>
                                setHoveredName(
                                  isLocked
                                    ? `${blk.name} (Kosong · Hancurkan di dunia)`
                                    : blk.name,
                                )
                              }
                              onMouseLeave={() => setHoveredName(null)}
                              title={isLocked ? `${blk.name} (Belum dimiliki)` : blk.name}
                              className={`relative flex aspect-square flex-col items-center justify-center p-1.5 transition-colors ${
                                isLocked
                                  ? 'border border-black bg-[#141518] opacity-40 cursor-not-allowed'
                                  : blk.isModded
                                  ? 'border border-sky-400/70 bg-[#1e2631] hover:border-sky-300'
                                  : inHotbar
                                  ? 'border border-emerald-400 bg-[#232f28] hover:border-amber-300'
                                  : `${MC_SLOT} hover:border-amber-400 hover:bg-[#2a2d34]`
                              }`}
                            >
                              <BlockIcon
                                blockId={blk.id}
                                atlasCanvas={atlasCanvas}
                                size={32}
                                modSignature={modSignature}
                              />
                              {count !== null && (
                                <span
                                  className={`absolute bottom-0.5 right-1 text-[10px] font-mono font-bold drop-shadow-[1px_1px_0_#000] ${
                                    count === 0 ? 'text-slate-500' : 'text-white'
                                  }`}
                                >
                                  {count}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom 9-Slot Hotbar Inside Inventory */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-black/60 pt-3 shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-300 font-semibold">
                  Klik blok untuk masuk ke Hotbar (#{selectedSlot + 1}) · Klik kanan slot untuk kosongkan:
                </span>
                {hotbar[selectedSlot] !== BlockId.AIR && (
                  <button
                    type="button"
                    onClick={() => handleClearHotbarSlot(selectedSlot)}
                    className={`flex items-center gap-1 px-2 py-1 text-[11px] font-bold ${MC_STONE_BTN}`}
                    title="Kosongkan Slot Aktif"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Kosongkan</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1 border border-black bg-[#16171a] p-1">
                {hotbar.map((id, idx) => {
                  const isEmpty = id === BlockId.AIR;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectHotbar(idx)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        handleClearHotbarSlot(idx);
                      }}
                      onMouseEnter={() =>
                        setHoveredName(isEmpty ? `Slot #${idx + 1} Kosong` : getBlockDef(id).name)
                      }
                      onMouseLeave={() => setHoveredName(null)}
                      className={`relative flex h-10 w-10 items-center justify-center border-2 ${
                        idx === selectedSlot
                          ? 'border-white bg-[#4b4e57]'
                          : 'border-t-[#0d0e10] border-l-[#0d0e10] border-b-[#464950] border-r-[#464950] bg-[#25272c]'
                      }`}
                    >
                      {!isEmpty && (
                        <BlockIcon
                          blockId={id}
                          atlasCanvas={atlasCanvas}
                          size={26}
                          modSignature={modSignature}
                        />
                      )}
                      {!isEmpty && mode === 'survival' && (
                        <span className="absolute bottom-0 right-0.5 text-[9px] font-mono font-bold text-white drop-shadow-[1px_1px_0_#000]">
                          {inventory[id] || 0}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Avatar & Name Customizer Modal */}
      {screen === 'avatar' && (
        <AvatarCustomizerModal
          profile={playerProfile}
          equippedArmor={equippedArmor}
          armorTrim={armorTrim}
          onSave={handleSaveProfile}
          onClose={() => {
            soundEngine.playUiTick();
            setScreen(avatarReturnTo);
          }}
        />
      )}

      {/* Furnace Smelting Modal */}
      {screen === 'furnace' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
          <div className={`w-full max-w-xl p-5 ${MC_PANEL}`}>
            <div className="flex items-center justify-between border-b border-black/60 pb-3">
              <div>
                <h2 className="text-lg font-extrabold text-white drop-shadow-[1px_1px_0_#000]">
                  Tungku Peleburan
                </h2>
                <p className="text-xs text-slate-400">
                  Pilih bahan bakar dan lebur bijih atau blok menjadi material matang (+2 XP).
                </p>
              </div>
              <button
                type="button"
                onClick={startOrResume}
                className={`px-4 py-1.5 text-xs font-bold ${MC_STONE_BTN}`}
              >
                Tutup (Esc)
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 border border-black bg-[#1a1b1f] p-2.5">
              <span className="text-xs font-bold text-amber-300">Bahan Bakar:</span>
              {(
                [
                  { id: BlockId.COAL_ORE, cost: 1, label: 'Batu Bara (1x)' },
                  { id: BlockId.WOOD, cost: 2, label: 'Kayu (2x)' },
                  { id: BlockId.PLANKS, cost: 2, label: 'Papan (2x)' },
                ] as const
              ).map((fuel) => {
                const active = furnaceFuel === fuel.id;
                const count = inventory[fuel.id] || 0;
                return (
                  <button
                    key={fuel.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playUiTick();
                      setFurnaceFuel(fuel.id);
                    }}
                    className={`flex items-center gap-1.5 border px-2.5 py-1 text-xs font-bold ${
                      active
                        ? 'border-amber-400 bg-[#3a2c1d] text-white'
                        : 'border-black bg-[#141518] text-slate-400 hover:text-white'
                    }`}
                  >
                    <BlockIcon
                      blockId={fuel.id}
                      atlasCanvas={atlasCanvas}
                      size={18}
                      modSignature={modSignature}
                    />
                    <span>{fuel.label}</span>
                    {mode === 'survival' && (
                      <span className="font-mono text-[10px] text-amber-300">({count})</span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
              {SMELTING_RECIPES.map((rec) => {
                const inDef = getBlockDef(rec.input);
                const outDef = getBlockDef(rec.output);
                const fuelCost = furnaceFuel === BlockId.COAL_ORE ? 1 : 2;
                const canSmelt =
                  mode === 'creative' ||
                  ((inventory[rec.input] || 0) >= 1 && (inventory[furnaceFuel] || 0) >= fuelCost);
                return (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between gap-2 border border-black bg-[#191a1d] p-2.5"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className={`flex h-9 w-9 shrink-0 items-center justify-center ${MC_SLOT}`}>
                        <BlockIcon
                          blockId={rec.input}
                          atlasCanvas={atlasCanvas}
                          size={24}
                          modSignature={modSignature}
                        />
                      </div>
                      <span className="text-xs font-bold text-amber-400">&rarr;</span>
                      <div className={`flex h-9 w-9 shrink-0 items-center justify-center ${MC_SLOT}`}>
                        <BlockIcon
                          blockId={rec.output}
                          atlasCanvas={atlasCanvas}
                          size={24}
                          modSignature={modSignature}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {outDef.name} x{rec.outputCount}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          1 {inDef.name}
                          {mode === 'survival' ? ` (Punya ${inventory[rec.input] || 0})` : ''}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!canSmelt}
                      onClick={() =>
                        engineRef.current?.smeltRecipe(
                          rec.input,
                          furnaceFuel,
                          fuelCost,
                          rec.output,
                          rec.outputCount,
                        )
                      }
                      className={`px-3 py-1.5 text-xs font-bold shrink-0 ${
                        canSmelt
                          ? MC_GREEN_BTN
                          : 'border border-black bg-[#2b2d31] text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      Lebur
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Chest Storage Modal */}
      {screen === 'chest' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
          <div className={`w-full max-w-2xl p-5 ${MC_PANEL}`}>
            <div className="flex items-center justify-between border-b border-black/60 pb-3">
              <div>
                <h2 className="text-lg font-extrabold text-white drop-shadow-[1px_1px_0_#000]">
                  Peti Penyimpanan
                </h2>
                <p className="text-xs text-slate-400">
                  Klik item di Peti untuk ambil ke Tas, atau simpan item dari Tas ke Peti.
                </p>
              </div>
              <button
                type="button"
                onClick={startOrResume}
                className={`px-4 py-1.5 text-xs font-bold ${MC_STONE_BTN}`}
              >
                Tutup (Esc)
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-black bg-[#1b1c20] p-3">
                <div className="text-xs font-bold text-amber-300 mb-2">Isi Peti</div>
                {Object.keys(chestItems).length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-500">Peti masih kosong.</div>
                ) : (
                  <div className="grid grid-cols-4 gap-1.5 max-h-60 overflow-y-auto">
                    {Object.entries(chestItems)
                      .filter(([, count]) => count > 0)
                      .map(([idStr, count]) => {
                        const id = Number(idStr) as BlockId;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => engineRef.current?.takeFromChest(id, 1)}
                            title={`Ambil 1 ${getBlockDef(id).name}`}
                            className={`relative flex aspect-square items-center justify-center ${MC_SLOT} hover:border-emerald-400`}
                          >
                            <BlockIcon
                              blockId={id}
                              atlasCanvas={atlasCanvas}
                              size={30}
                              modSignature={modSignature}
                            />
                            <span className="absolute bottom-0.5 right-1 text-[10px] font-mono font-bold text-white drop-shadow-[1px_1px_0_#000]">
                              {count}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                )}
              </div>

              <div className="border border-black bg-[#1b1c20] p-3">
                <div className="text-xs font-bold text-emerald-300 mb-2">Tas Anda (Klik Simpan)</div>
                {Object.entries(inventory).filter(([, c]) => c > 0).length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-500">
                    Tas kosong. Hancurkan blok atau ambil item dari Peti.
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-1.5 max-h-60 overflow-y-auto">
                    {Object.entries(inventory)
                      .filter(([, count]) => count > 0)
                      .map(([idStr, count]) => {
                        const id = Number(idStr) as BlockId;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => engineRef.current?.storeInChest(id, 1)}
                            title={`Simpan 1 ${getBlockDef(id).name}`}
                            className={`relative flex aspect-square items-center justify-center ${MC_SLOT} hover:border-amber-400`}
                          >
                            <BlockIcon
                              blockId={id}
                              atlasCanvas={atlasCanvas}
                              size={30}
                              modSignature={modSignature}
                            />
                            <span className="absolute bottom-0.5 right-1 text-[10px] font-mono font-bold text-white drop-shadow-[1px_1px_0_#000]">
                              {count}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mod Manager Modal (M) */}
      {screen === 'mods' && (
        <ModManagerModal
          mods={mods}
          onToggleMod={handleToggleMod}
          onAddMod={handleAddMod}
          onDeleteMod={handleDeleteMod}
          onClose={() => {
            soundEngine.playUiTick();
            if (modsReturnTo === 'playing') {
              setScreen('playing');
              engineRef.current?.setPlaying(true, true);
            } else {
              setScreen(modsReturnTo);
              if (modsReturnTo === 'menu') {
                engineRef.current?.setMenuPanorama(true);
              }
            }
          }}
        />
      )}

      {/* Authentic Minecraft In-Game Pause Menu (Esc) */}
      {screen === 'pause' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-sm flex flex-col items-center gap-3">
            <h2 className="mb-2 text-2xl font-extrabold tracking-wide text-white drop-shadow-[2px_2px_0_#000]">
              Permainan Dijeda
            </h2>

            <button
              type="button"
              onClick={startOrResume}
              className={`w-full py-3 text-sm font-extrabold drop-shadow-[1px_1px_0_#000] ${MC_GREEN_BTN}`}
            >
              Lanjutkan Permainan
            </button>

            <div className="grid w-full grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiTick();
                  setAvatarReturnTo('pause');
                  setScreen('avatar');
                }}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-bold drop-shadow-[1px_1px_0_#000] ${MC_STONE_BTN}`}
              >
                <User className="h-4 w-4 text-amber-300" />
                <span>Ruang Ganti</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiTick();
                  setModsReturnTo('pause');
                  setScreen('mods');
                }}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-bold drop-shadow-[1px_1px_0_#000] ${MC_STONE_BTN}`}
              >
                <Puzzle className="h-4 w-4 text-emerald-300" />
                <span>Mod ({activeModCount})</span>
              </button>
            </div>

            <div className="grid w-full grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiTick();
                  setOptionsReturnTo('pause');
                  setMenuView('options');
                  setScreen('menu');
                }}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-bold drop-shadow-[1px_1px_0_#000] ${MC_STONE_BTN}`}
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span>Pengaturan</span>
              </button>
              <button
                type="button"
                onClick={toggleMute}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-bold drop-shadow-[1px_1px_0_#000] ${MC_STONE_BTN}`}
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                <span>Suara: {muted ? 'Mati' : 'Aktif'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playUiTick();
                engineRef.current?.persistState();
                setMenuView('main');
                setOptionsReturnTo('menu');
                setScreen('menu');
                engineRef.current?.setMenuPanorama(true);
              }}
              className={`w-full py-2.5 text-xs font-bold drop-shadow-[1px_1px_0_#000] ${MC_STONE_BTN}`}
            >
              Simpan & Keluar ke Menu Utama
            </button>
          </div>
        </div>
      )}

      {/* Death / Respawn Overlay */}
      {screen === 'dead' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-rose-950/85 p-4">
          <div className={`w-full max-w-md p-7 text-center ${MC_PANEL}`}>
            <Skull className="mx-auto h-12 w-12 text-rose-400" />
            <h2 className="mt-3 text-2xl font-extrabold text-white drop-shadow-[2px_2px_0_#000]">
              Anda Gugur!
            </h2>
            <p className="mt-1.5 text-sm text-slate-300">
              Nyawa habis saat bertualang di dunia blok. Bangkit kembali di titik awal.
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiTick();
                  engineRef.current?.respawnPlayer();
                  startOrResume();
                }}
                className={`px-6 py-2.5 text-sm font-bold ${MC_GREEN_BTN}`}
              >
                Hidup Kembali
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiTick();
                  engineRef.current?.respawnPlayer();
                  setMenuView('main');
                  setScreen('menu');
                  engineRef.current?.setMenuPanorama(true);
                }}
                className={`px-5 py-2.5 text-sm font-semibold ${MC_STONE_BTN}`}
              >
                Menu Utama
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Authentic Minecraft-Style Title & Pause Menu over Live 3D Panorama */}
      {screen === 'menu' && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-between bg-black/30 p-4 sm:p-8 overflow-y-auto">
          <div />

          {menuView === 'main' ? (
            <div className="w-full max-w-3xl flex flex-col items-center">
              {/* Classic Blocky Minecraft Title Logo + Tilted Yellow Splash */}
              <div className="relative mb-8 text-center select-none">
                <div className="border-2 border-black bg-[#4f525a] px-6 py-3 shadow-[inset_3px_3px_0_#7f8491,inset_-3px_-3px_0_#2b2d33,0_8px_0_#191a1e]">
                  <h1 className="text-4xl sm:text-5xl font-black tracking-widest text-[#e9eaec] drop-shadow-[0_4px_0_#26282e]">
                    VOXELCRAFT
                  </h1>
                </div>
                <div className="mt-2 sm:absolute sm:-right-8 sm:-bottom-3 sm:-rotate-12 text-xs sm:text-sm font-extrabold text-[#fef04b] drop-shadow-[2px_2px_0_#3f3800]">
                  {SPLASH_TEXTS[splashIdx]}
                </div>
              </div>

              {/* Authentic Minecraft Title Menu: Stacked Buttons + Right-Side Character Showcase */}
              <div className="w-full flex flex-col md:flex-row items-center justify-center gap-6 md:gap-10">
                <div className="w-full max-w-md flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={startOrResume}
                    className={`w-full py-3.5 text-base font-extrabold tracking-wide drop-shadow-[1px_1px_0_#000] ${MC_GREEN_BTN}`}
                  >
                    {hud.blocksBroken + hud.blocksPlaced > 0
                      ? 'Lanjutkan Permainan'
                      : 'Mainkan Dunia'}
                  </button>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleModeChange(mode === 'creative' ? 'survival' : 'creative')}
                      className={`py-2.5 px-3 text-xs sm:text-sm font-bold drop-shadow-[1px_1px_0_#000] ${MC_STONE_BTN}`}
                    >
                      Mode: {mode === 'creative' ? 'Kreatif' : 'Bertahan'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playUiTick();
                        setModsReturnTo('menu');
                        setScreen('mods');
                      }}
                      className={`flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs sm:text-sm font-bold drop-shadow-[1px_1px_0_#000] ${MC_STONE_BTN}`}
                    >
                      <Puzzle className="h-4 w-4 text-emerald-300" />
                      <span>Mod ({activeModCount})</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playUiTick();
                        setOptionsReturnTo('menu');
                        setMenuView('options');
                      }}
                      className={`flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs sm:text-sm font-bold drop-shadow-[1px_1px_0_#000] ${MC_STONE_BTN}`}
                    >
                      <SlidersHorizontal className="h-4 w-4" />
                      <span>Pengaturan</span>
                    </button>
                    <button
                      type="button"
                      onClick={toggleMute}
                      className={`flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs sm:text-sm font-bold drop-shadow-[1px_1px_0_#000] ${MC_STONE_BTN}`}
                    >
                      {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                      <span>Suara: {muted ? 'Mati' : 'Aktif'}</span>
                    </button>
                  </div>
                </div>

                {/* Right-Side Minecraft Character Showcase & Ruang Ganti Button */}
                <div className="flex flex-col items-center gap-2 shrink-0">
                  <div className="border-2 border-black bg-[#191b20]/85 px-3 py-2 shadow-[inset_2px_2px_0_#393d47,inset_-2px_-2px_0_#0f1013]">
                    <PlayerPaperdoll
                      equipped={equippedArmor}
                      trim={armorTrim}
                      profile={playerProfile}
                      pedestal
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUiTick();
                      setAvatarReturnTo('menu');
                      setScreen('avatar');
                    }}
                    className={`flex w-full items-center justify-center gap-1.5 py-2 px-4 text-xs sm:text-sm font-bold drop-shadow-[1px_1px_0_#000] ${MC_STONE_BTN}`}
                  >
                    <User className="h-4 w-4 text-amber-300" />
                    <span>Ruang Ganti</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* World Options & Controls Panel */
            <div className={`w-full max-w-xl p-6 ${MC_PANEL}`}>
              <div className="flex items-center justify-between border-b border-black/60 pb-3">
                <h2 className="text-lg font-extrabold text-white drop-shadow-[1px_1px_0_#000]">
                  Pengaturan Dunia & Kontrol
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiTick();
                    setMenuView('main');
                    if (optionsReturnTo === 'pause') {
                      setScreen('pause');
                    }
                  }}
                  className={`px-4 py-1.5 text-xs font-bold ${MC_STONE_BTN}`}
                >
                  Kembali
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    Jarak Pandang
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { label: 'Dekat', val: 2 },
                      { label: 'Normal', val: 3 },
                      { label: 'Jauh', val: 4 },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => handleRenderDistChange(opt.val)}
                        className={`py-2 text-xs font-bold border border-black ${
                          renderDistance === opt.val
                            ? 'bg-[#3b8526] text-white'
                            : 'bg-[#191a1d] text-slate-300 hover:bg-[#2f3239]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-1.5">
                    <Sun className="h-3.5 w-3.5 text-amber-400" />
                    Waktu Dunia
                  </label>
                  <div className="grid grid-cols-4 gap-1">
                    {[
                      { label: 'Pagi', val: 0.05 },
                      { label: 'Siang', val: 0.25 },
                      { label: 'Senja', val: 0.5 },
                      { label: 'Malam', val: 0.75 },
                    ].map((t) => (
                      <button
                        key={t.label}
                        type="button"
                        onClick={() => handleTimePreset(t.val)}
                        className="border border-black bg-[#191a1d] py-2 text-[11px] font-bold text-slate-200 hover:bg-[#353840]"
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-4 border border-black bg-[#1a1b1f] p-3">
                <div className="text-xs font-bold text-slate-200 mb-2 flex items-center gap-1.5">
                  <Compass className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Panduan Kontrol</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1 text-xs text-slate-400">
                  <div><span className="font-mono text-white">WASD</span> · Gerak</div>
                  <div><span className="font-mono text-white">Spasi</span> · Lompat / Terbang</div>
                  <div><span className="font-mono text-white">Shift / C</span> · Lari / Jongkok</div>
                  <div><span className="font-mono text-white">Klik Kiri</span> · Hancur / Serang</div>
                  <div><span className="font-mono text-white">Klik Kanan / F</span> · Pasang</div>
                  <div><span className="font-mono text-white">G</span> · Ledakkan TNT</div>
                  <div><span className="font-mono text-white">R</span> · Makan Apel (Survival)</div>
                  <div><span className="font-mono text-white">V</span> · Orang Ke-3 (Lihat Armor)</div>
                  <div><span className="font-mono text-white">E</span> · Inventori & Armor 2026</div>
                  <div><span className="font-mono text-white">M</span> · Pengelola Mod</div>
                </div>
              </div>

              <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 border-t border-black/60 pt-4">
                <input
                  type="text"
                  value={seedInput}
                  onChange={(e) => setSeedInput(e.target.value)}
                  placeholder="Benih Dunia..."
                  className="flex-1 min-w-0 border border-black bg-[#141518] px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleRandomSeed}
                  title="Acak Benih"
                  className={`flex h-9 w-9 shrink-0 items-center justify-center ${MC_STONE_BTN}`}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleNewWorld}
                  className={`px-3 py-2 text-xs font-bold whitespace-nowrap shrink-0 ${MC_STONE_BTN}`}
                >
                  Dunia Baru
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiTick();
                    engineRef.current?.respawnPlayer();
                    startOrResume();
                  }}
                  className={`flex items-center justify-center gap-1 px-3 py-2 text-xs font-bold whitespace-nowrap shrink-0 ${MC_STONE_BTN}`}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Titik Awal</span>
                </button>
              </div>
            </div>
          )}

          {/* Classic Minecraft Footer Row */}
          <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-white/85 drop-shadow-[1px_1px_0_#000]">
            <span>VoxelCraft Edisi 2026</span>
            <span>
              Benih: {initialState.seed} · Hancur: {hud.blocksBroken} · Pasang: {hud.blocksPlaced}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
