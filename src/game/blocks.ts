export enum BlockId {
  AIR = 0,
  GRASS = 1,
  DIRT = 2,
  STONE = 3,
  COBBLESTONE = 4,
  WOOD = 5,
  PLANKS = 6,
  LEAVES = 7,
  SAND = 8,
  WATER = 9,
  GLASS = 10,
  BRICK = 11,
  COAL_ORE = 12,
  IRON_ORE = 13,
  GOLD_ORE = 14,
  DIAMOND_ORE = 15,
  GLOWSTONE = 16,
  SNOW = 17,
  BEDROCK = 18,
  TNT = 19,
  BIRCH_WOOD = 20,
  MOSSY_COBBLE = 21,
  CRAFTING_TABLE = 22,
  FURNACE = 23,
  CHEST = 24,
  BOOKSHELF = 25,
  JACK_O_LANTERN = 26,
  OBSIDIAN = 27,
  DIAMOND_BLOCK = 28,
  GOLD_BLOCK = 29,
  COPPER_ORE = 30,
  COPPER_BLOCK = 31,
  NETHERITE_BLOCK = 32,
  PALE_WOOD = 33,
  PALE_PLANKS = 34,
  PALE_LEAVES = 35,
  RESIN_BRICK = 36,
  COPPER_BULB = 37,
  CHISELED_TUFF = 38,
  CRAFTER = 39,
  SOUL_LANTERN = 50,
  TALL_GRASS = 51,
  POPPY = 52,
  DANDELION = 53,
  SUGAR_CANE = 54,
  TORCH = 55,
  RED_BED = 56,
  WHITE_WOOL = 57,
  // Modded dynamic block slots (IDs 40..49)
  MOD_BLOCK_0 = 40,
  MOD_BLOCK_1 = 41,
  MOD_BLOCK_2 = 42,
  MOD_BLOCK_3 = 43,
  MOD_BLOCK_4 = 44,
  MOD_BLOCK_5 = 45,
  MOD_BLOCK_6 = 46,
  MOD_BLOCK_7 = 47,
  MOD_BLOCK_8 = 48,
  MOD_BLOCK_9 = 49,
}

export type SoundCategory =
  | 'grass'
  | 'dirt'
  | 'stone'
  | 'wood'
  | 'sand'
  | 'glass'
  | 'leaves'
  | 'water';

export interface BlockDefinition {
  id: BlockId;
  name: string;
  hardness: number;
  solid: boolean;
  transparent: boolean;
  liquid: boolean;
  emissive: boolean;
  placeable: boolean;
  sound: SoundCategory;
  tiles: {
    top: number;
    side: number;
    bottom: number;
    front?: number;
  };
  particleColor: string;
  isModded?: boolean;
  isPlant?: boolean;
}

export const TILE_GRASS_TOP = 0;
export const TILE_GRASS_SIDE = 1;
export const TILE_DIRT = 2;
export const TILE_STONE = 3;
export const TILE_COBBLESTONE = 4;
export const TILE_WOOD_SIDE = 5;
export const TILE_WOOD_TOP = 6;
export const TILE_PLANKS = 7;
export const TILE_LEAVES = 8;
export const TILE_SAND = 9;
export const TILE_WATER = 10;
export const TILE_GLASS = 11;
export const TILE_BRICK = 12;
export const TILE_COAL_ORE = 13;
export const TILE_IRON_ORE = 14;
export const TILE_GOLD_ORE = 15;
export const TILE_DIAMOND_ORE = 16;
export const TILE_GLOWSTONE = 17;
export const TILE_SNOW = 18;
export const TILE_SNOW_SIDE = 19;
export const TILE_BEDROCK = 20;
export const TILE_TNT_SIDE = 21;
export const TILE_TNT_TOP = 22;
export const TILE_BIRCH_SIDE = 23;
export const TILE_MOSSY_COBBLE = 24;
export const TILE_CRAFTING_TOP = 25;
export const TILE_CRAFTING_SIDE = 26;
export const TILE_FURNACE_FRONT = 27;
export const TILE_FURNACE_SIDE = 28;
export const TILE_FURNACE_TOP = 29;
export const TILE_CHEST_FRONT = 30;
export const TILE_CHEST_SIDE = 31;
export const TILE_CHEST_TOP = 32;
export const TILE_BOOKSHELF = 33;
export const TILE_PUMPKIN_TOP = 34;
export const TILE_PUMPKIN_SIDE = 35;
export const TILE_JACK_FRONT = 36;
export const TILE_OBSIDIAN = 37;
export const TILE_DIAMOND_BLOCK = 38;
export const TILE_GOLD_BLOCK = 39;
export const TILE_COPPER_ORE = 40;
export const TILE_COPPER_BLOCK = 41;
export const TILE_NETHERITE_BLOCK = 42;
export const TILE_PALE_WOOD_SIDE = 43;
export const TILE_PALE_WOOD_TOP = 44;
export const TILE_PALE_PLANKS = 45;
export const TILE_PALE_LEAVES = 46;
export const TILE_RESIN_BRICK = 47;

export const TILE_MOD_BASE = 48; // 48..63 reserved for modded blocks

export const TILE_COPPER_BULB = 64;
export const TILE_CHISELED_TUFF = 65;
export const TILE_CRAFTER_TOP = 66;
export const TILE_CRAFTER_FRONT = 67;
export const TILE_SOUL_LANTERN = 68;
export const TILE_TALL_GRASS = 69;
export const TILE_POPPY = 70;
export const TILE_DANDELION = 71;
export const TILE_SUGAR_CANE = 72;
export const TILE_TORCH = 73;
export const TILE_BED_TOP = 74;
export const TILE_BED_SIDE = 75;
export const TILE_WHITE_WOOL = 76;

export const BASE_BLOCKS: Record<number, BlockDefinition> = {
  [BlockId.AIR]: {
    id: BlockId.AIR,
    name: 'Udara',
    hardness: 0,
    solid: false,
    transparent: true,
    liquid: false,
    emissive: false,
    placeable: false,
    sound: 'grass',
    tiles: { top: 0, side: 0, bottom: 0 },
    particleColor: '#ffffff',
  },
  [BlockId.GRASS]: {
    id: BlockId.GRASS,
    name: 'Blok Rumput',
    hardness: 0.55,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'grass',
    tiles: { top: TILE_GRASS_TOP, side: TILE_GRASS_SIDE, bottom: TILE_DIRT },
    particleColor: '#5da130',
  },
  [BlockId.DIRT]: {
    id: BlockId.DIRT,
    name: 'Tanah',
    hardness: 0.45,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'dirt',
    tiles: { top: TILE_DIRT, side: TILE_DIRT, bottom: TILE_DIRT },
    particleColor: '#865a3b',
  },
  [BlockId.STONE]: {
    id: BlockId.STONE,
    name: 'Batu',
    hardness: 1.25,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'stone',
    tiles: { top: TILE_STONE, side: TILE_STONE, bottom: TILE_STONE },
    particleColor: '#7d8287',
  },
  [BlockId.COBBLESTONE]: {
    id: BlockId.COBBLESTONE,
    name: 'Batu Bulat',
    hardness: 1.35,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'stone',
    tiles: { top: TILE_COBBLESTONE, side: TILE_COBBLESTONE, bottom: TILE_COBBLESTONE },
    particleColor: '#6b7075',
  },
  [BlockId.WOOD]: {
    id: BlockId.WOOD,
    name: 'Kayu Ek',
    hardness: 0.85,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'wood',
    tiles: { top: TILE_WOOD_TOP, side: TILE_WOOD_SIDE, bottom: TILE_WOOD_TOP },
    particleColor: '#6e4e2e',
  },
  [BlockId.PLANKS]: {
    id: BlockId.PLANKS,
    name: 'Papan Kayu',
    hardness: 0.75,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'wood',
    tiles: { top: TILE_PLANKS, side: TILE_PLANKS, bottom: TILE_PLANKS },
    particleColor: '#b88c56',
  },
  [BlockId.LEAVES]: {
    id: BlockId.LEAVES,
    name: 'Dedaunan',
    hardness: 0.25,
    solid: true,
    transparent: true,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'leaves',
    tiles: { top: TILE_LEAVES, side: TILE_LEAVES, bottom: TILE_LEAVES },
    particleColor: '#3f7d24',
  },
  [BlockId.SAND]: {
    id: BlockId.SAND,
    name: 'Pasir',
    hardness: 0.4,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'sand',
    tiles: { top: TILE_SAND, side: TILE_SAND, bottom: TILE_SAND },
    particleColor: '#dfd195',
  },
  [BlockId.WATER]: {
    id: BlockId.WATER,
    name: 'Air',
    hardness: Infinity,
    solid: false,
    transparent: true,
    liquid: true,
    emissive: false,
    placeable: false,
    sound: 'water',
    tiles: { top: TILE_WATER, side: TILE_WATER, bottom: TILE_WATER },
    particleColor: '#2d76c4',
  },
  [BlockId.GLASS]: {
    id: BlockId.GLASS,
    name: 'Kaca',
    hardness: 0.3,
    solid: true,
    transparent: true,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'glass',
    tiles: { top: TILE_GLASS, side: TILE_GLASS, bottom: TILE_GLASS },
    particleColor: '#c8f0ff',
  },
  [BlockId.BRICK]: {
    id: BlockId.BRICK,
    name: 'Bata Merah',
    hardness: 1.35,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'stone',
    tiles: { top: TILE_BRICK, side: TILE_BRICK, bottom: TILE_BRICK },
    particleColor: '#9c4536',
  },
  [BlockId.COAL_ORE]: {
    id: BlockId.COAL_ORE,
    name: 'Bijih Batu Bara',
    hardness: 1.5,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'stone',
    tiles: { top: TILE_COAL_ORE, side: TILE_COAL_ORE, bottom: TILE_COAL_ORE },
    particleColor: '#2d2f33',
  },
  [BlockId.IRON_ORE]: {
    id: BlockId.IRON_ORE,
    name: 'Bijih Besi',
    hardness: 1.7,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'stone',
    tiles: { top: TILE_IRON_ORE, side: TILE_IRON_ORE, bottom: TILE_IRON_ORE },
    particleColor: '#c9a68b',
  },
  [BlockId.GOLD_ORE]: {
    id: BlockId.GOLD_ORE,
    name: 'Bijih Emas',
    hardness: 1.9,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'stone',
    tiles: { top: TILE_GOLD_ORE, side: TILE_GOLD_ORE, bottom: TILE_GOLD_ORE },
    particleColor: '#f2c94c',
  },
  [BlockId.DIAMOND_ORE]: {
    id: BlockId.DIAMOND_ORE,
    name: 'Bijih Berlian',
    hardness: 2.2,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'stone',
    tiles: { top: TILE_DIAMOND_ORE, side: TILE_DIAMOND_ORE, bottom: TILE_DIAMOND_ORE },
    particleColor: '#48e5e2',
  },
  [BlockId.GLOWSTONE]: {
    id: BlockId.GLOWSTONE,
    name: 'Glowstone',
    hardness: 0.45,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: true,
    placeable: true,
    sound: 'glass',
    tiles: { top: TILE_GLOWSTONE, side: TILE_GLOWSTONE, bottom: TILE_GLOWSTONE },
    particleColor: '#ffd975',
  },
  [BlockId.SNOW]: {
    id: BlockId.SNOW,
    name: 'Blok Salju',
    hardness: 0.35,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'grass',
    tiles: { top: TILE_SNOW, side: TILE_SNOW_SIDE, bottom: TILE_DIRT },
    particleColor: '#f2f7fc',
  },
  [BlockId.BEDROCK]: {
    id: BlockId.BEDROCK,
    name: 'Batuan Dasar',
    hardness: Infinity,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: false,
    sound: 'stone',
    tiles: { top: TILE_BEDROCK, side: TILE_BEDROCK, bottom: TILE_BEDROCK },
    particleColor: '#222428',
  },
  [BlockId.TNT]: {
    id: BlockId.TNT,
    name: 'Blok TNT',
    hardness: 0.3,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'wood',
    tiles: { top: TILE_TNT_TOP, side: TILE_TNT_SIDE, bottom: TILE_TNT_TOP },
    particleColor: '#d9483b',
  },
  [BlockId.BIRCH_WOOD]: {
    id: BlockId.BIRCH_WOOD,
    name: 'Kayu Birch',
    hardness: 0.85,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'wood',
    tiles: { top: TILE_WOOD_TOP, side: TILE_BIRCH_SIDE, bottom: TILE_WOOD_TOP },
    particleColor: '#e2dfd7',
  },
  [BlockId.MOSSY_COBBLE]: {
    id: BlockId.MOSSY_COBBLE,
    name: 'Batu Lumut',
    hardness: 1.35,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'stone',
    tiles: { top: TILE_MOSSY_COBBLE, side: TILE_MOSSY_COBBLE, bottom: TILE_MOSSY_COBBLE },
    particleColor: '#5c7c48',
  },
  [BlockId.CRAFTING_TABLE]: {
    id: BlockId.CRAFTING_TABLE,
    name: 'Crafting Table',
    hardness: 0.9,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'wood',
    tiles: {
      top: TILE_CRAFTING_TOP,
      side: TILE_CRAFTING_SIDE,
      bottom: TILE_PLANKS,
    },
    particleColor: '#a67642',
  },
  [BlockId.FURNACE]: {
    id: BlockId.FURNACE,
    name: 'Tungku (Furnace)',
    hardness: 1.5,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'stone',
    tiles: {
      top: TILE_FURNACE_TOP,
      side: TILE_FURNACE_SIDE,
      bottom: TILE_FURNACE_TOP,
      front: TILE_FURNACE_FRONT,
    },
    particleColor: '#7c7e82',
  },
  [BlockId.CHEST]: {
    id: BlockId.CHEST,
    name: 'Peti (Chest)',
    hardness: 0.95,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'wood',
    tiles: {
      top: TILE_CHEST_TOP,
      side: TILE_CHEST_SIDE,
      bottom: TILE_CHEST_TOP,
      front: TILE_CHEST_FRONT,
    },
    particleColor: '#b57b3b',
  },
  [BlockId.BOOKSHELF]: {
    id: BlockId.BOOKSHELF,
    name: 'Rak Buku',
    hardness: 0.85,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'wood',
    tiles: {
      top: TILE_PLANKS,
      side: TILE_BOOKSHELF,
      bottom: TILE_PLANKS,
    },
    particleColor: '#9c6f44',
  },
  [BlockId.JACK_O_LANTERN]: {
    id: BlockId.JACK_O_LANTERN,
    name: 'Jack o\'Lantern',
    hardness: 0.6,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: true,
    placeable: true,
    sound: 'wood',
    tiles: {
      top: TILE_PUMPKIN_TOP,
      side: TILE_PUMPKIN_SIDE,
      bottom: TILE_PUMPKIN_TOP,
      front: TILE_JACK_FRONT,
    },
    particleColor: '#e88225',
  },
  [BlockId.OBSIDIAN]: {
    id: BlockId.OBSIDIAN,
    name: 'Obsidian',
    hardness: 3.2,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'stone',
    tiles: {
      top: TILE_OBSIDIAN,
      side: TILE_OBSIDIAN,
      bottom: TILE_OBSIDIAN,
    },
    particleColor: '#251738',
  },
  [BlockId.DIAMOND_BLOCK]: {
    id: BlockId.DIAMOND_BLOCK,
    name: 'Blok Berlian',
    hardness: 2.4,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'stone',
    tiles: {
      top: TILE_DIAMOND_BLOCK,
      side: TILE_DIAMOND_BLOCK,
      bottom: TILE_DIAMOND_BLOCK,
    },
    particleColor: '#5ef2ea',
  },
  [BlockId.GOLD_BLOCK]: {
    id: BlockId.GOLD_BLOCK,
    name: 'Blok Emas',
    hardness: 2.0,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'stone',
    tiles: {
      top: TILE_GOLD_BLOCK,
      side: TILE_GOLD_BLOCK,
      bottom: TILE_GOLD_BLOCK,
    },
    particleColor: '#fad643',
  },
  [BlockId.COPPER_ORE]: {
    id: BlockId.COPPER_ORE,
    name: 'Bijih Tembaga',
    hardness: 1.6,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'stone',
    tiles: {
      top: TILE_COPPER_ORE,
      side: TILE_COPPER_ORE,
      bottom: TILE_COPPER_ORE,
    },
    particleColor: '#d67449',
  },
  [BlockId.COPPER_BLOCK]: {
    id: BlockId.COPPER_BLOCK,
    name: 'Blok Tembaga',
    hardness: 1.8,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'stone',
    tiles: {
      top: TILE_COPPER_BLOCK,
      side: TILE_COPPER_BLOCK,
      bottom: TILE_COPPER_BLOCK,
    },
    particleColor: '#dc784b',
  },
  [BlockId.NETHERITE_BLOCK]: {
    id: BlockId.NETHERITE_BLOCK,
    name: 'Blok Netherite',
    hardness: 3.4,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'stone',
    tiles: {
      top: TILE_NETHERITE_BLOCK,
      side: TILE_NETHERITE_BLOCK,
      bottom: TILE_NETHERITE_BLOCK,
    },
    particleColor: '#484148',
  },
  [BlockId.PALE_WOOD]: {
    id: BlockId.PALE_WOOD,
    name: 'Kayu Pale Oak',
    hardness: 1.25,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'wood',
    tiles: {
      top: TILE_PALE_WOOD_TOP,
      side: TILE_PALE_WOOD_SIDE,
      bottom: TILE_PALE_WOOD_TOP,
    },
    particleColor: '#c9c5c0',
  },
  [BlockId.PALE_PLANKS]: {
    id: BlockId.PALE_PLANKS,
    name: 'Papan Pale Oak',
    hardness: 1.0,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'wood',
    tiles: {
      top: TILE_PALE_PLANKS,
      side: TILE_PALE_PLANKS,
      bottom: TILE_PALE_PLANKS,
    },
    particleColor: '#dedad5',
  },
  [BlockId.PALE_LEAVES]: {
    id: BlockId.PALE_LEAVES,
    name: 'Daun Pale Oak',
    hardness: 0.25,
    solid: true,
    transparent: true,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'leaves',
    tiles: {
      top: TILE_PALE_LEAVES,
      side: TILE_PALE_LEAVES,
      bottom: TILE_PALE_LEAVES,
    },
    particleColor: '#9ca39e',
  },
  [BlockId.RESIN_BRICK]: {
    id: BlockId.RESIN_BRICK,
    name: 'Bata Resin',
    hardness: 1.5,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'stone',
    tiles: {
      top: TILE_RESIN_BRICK,
      side: TILE_RESIN_BRICK,
      bottom: TILE_RESIN_BRICK,
    },
    particleColor: '#e06e24',
  },
  [BlockId.COPPER_BULB]: {
    id: BlockId.COPPER_BULB,
    name: 'Lampu Tembaga',
    hardness: 1.6,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: true,
    placeable: true,
    sound: 'stone',
    tiles: {
      top: TILE_COPPER_BULB,
      side: TILE_COPPER_BULB,
      bottom: TILE_COPPER_BULB,
    },
    particleColor: '#f59e0b',
  },
  [BlockId.CHISELED_TUFF]: {
    id: BlockId.CHISELED_TUFF,
    name: 'Batu Tuff Ukir',
    hardness: 1.6,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'stone',
    tiles: {
      top: TILE_CHISELED_TUFF,
      side: TILE_CHISELED_TUFF,
      bottom: TILE_CHISELED_TUFF,
    },
    particleColor: '#677068',
  },
  [BlockId.CRAFTER]: {
    id: BlockId.CRAFTER,
    name: 'Perakit Otomatis',
    hardness: 1.3,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'stone',
    tiles: {
      top: TILE_CRAFTER_TOP,
      side: TILE_CRAFTER_FRONT,
      bottom: TILE_CHISELED_TUFF,
      front: TILE_CRAFTER_FRONT,
    },
    particleColor: '#7b8085',
  },
  [BlockId.SOUL_LANTERN]: {
    id: BlockId.SOUL_LANTERN,
    name: 'Lentera Jiwa',
    hardness: 0.7,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: true,
    placeable: true,
    sound: 'glass',
    tiles: {
      top: TILE_CHISELED_TUFF,
      side: TILE_SOUL_LANTERN,
      bottom: TILE_CHISELED_TUFF,
    },
    particleColor: '#22d3ee',
  },
  [BlockId.TALL_GRASS]: {
    id: BlockId.TALL_GRASS,
    name: 'Rumput Tinggi',
    hardness: 0.08,
    solid: false,
    transparent: true,
    liquid: false,
    emissive: false,
    placeable: true,
    isPlant: true,
    sound: 'leaves',
    tiles: {
      top: TILE_TALL_GRASS,
      side: TILE_TALL_GRASS,
      bottom: TILE_TALL_GRASS,
    },
    particleColor: '#4f9f38',
  },
  [BlockId.POPPY]: {
    id: BlockId.POPPY,
    name: 'Bunga Poppy',
    hardness: 0.08,
    solid: false,
    transparent: true,
    liquid: false,
    emissive: false,
    placeable: true,
    isPlant: true,
    sound: 'leaves',
    tiles: {
      top: TILE_POPPY,
      side: TILE_POPPY,
      bottom: TILE_POPPY,
    },
    particleColor: '#e12d39',
  },
  [BlockId.DANDELION]: {
    id: BlockId.DANDELION,
    name: 'Bunga Dandelion',
    hardness: 0.08,
    solid: false,
    transparent: true,
    liquid: false,
    emissive: false,
    placeable: true,
    isPlant: true,
    sound: 'leaves',
    tiles: {
      top: TILE_DANDELION,
      side: TILE_DANDELION,
      bottom: TILE_DANDELION,
    },
    particleColor: '#f6d32d',
  },
  [BlockId.SUGAR_CANE]: {
    id: BlockId.SUGAR_CANE,
    name: 'Tebu',
    hardness: 0.12,
    solid: false,
    transparent: true,
    liquid: false,
    emissive: false,
    placeable: true,
    isPlant: true,
    sound: 'leaves',
    tiles: {
      top: TILE_SUGAR_CANE,
      side: TILE_SUGAR_CANE,
      bottom: TILE_SUGAR_CANE,
    },
    particleColor: '#76b947',
  },
  [BlockId.TORCH]: {
    id: BlockId.TORCH,
    name: 'Obor',
    hardness: 0.1,
    solid: false,
    transparent: true,
    liquid: false,
    emissive: true,
    placeable: true,
    isPlant: true,
    sound: 'wood',
    tiles: {
      top: TILE_TORCH,
      side: TILE_TORCH,
      bottom: TILE_TORCH,
    },
    particleColor: '#ffaa33',
  },
  [BlockId.RED_BED]: {
    id: BlockId.RED_BED,
    name: 'Tempat Tidur',
    hardness: 0.5,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'wood',
    tiles: {
      top: TILE_BED_TOP,
      side: TILE_BED_SIDE,
      bottom: TILE_PLANKS,
      front: TILE_BED_SIDE,
    },
    particleColor: '#dc2626',
  },
  [BlockId.WHITE_WOOL]: {
    id: BlockId.WHITE_WOOL,
    name: 'Wol Putih',
    hardness: 0.65,
    solid: true,
    transparent: false,
    liquid: false,
    emissive: false,
    placeable: true,
    sound: 'leaves',
    tiles: {
      top: TILE_WHITE_WOOL,
      side: TILE_WHITE_WOOL,
      bottom: TILE_WHITE_WOOL,
    },
    particleColor: '#f1f5f9',
  },
};

export const BLOCKS: Record<number, BlockDefinition> = { ...BASE_BLOCKS };

export function getBlockDef(id: number): BlockDefinition {
  return BLOCKS[id] || BASE_BLOCKS[BlockId.STONE];
}

export function getPlaceableBlocks(): BlockDefinition[] {
  return Object.values(BLOCKS).filter((b) => b.placeable);
}

export const DEFAULT_HOTBAR: BlockId[] = [
  BlockId.GRASS,
  BlockId.COBBLESTONE,
  BlockId.PLANKS,
  BlockId.CRAFTING_TABLE,
  BlockId.FURNACE,
  BlockId.CHEST,
  BlockId.GLASS,
  BlockId.GLOWSTONE,
  BlockId.TNT,
];

export interface CraftingRecipe {
  id: string;
  output: BlockId;
  outputCount: number;
  ingredients: { blockId: BlockId; count: number }[];
}

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  {
    id: 'planks_from_oak',
    output: BlockId.PLANKS,
    outputCount: 4,
    ingredients: [{ blockId: BlockId.WOOD, count: 1 }],
  },
  {
    id: 'planks_from_birch',
    output: BlockId.PLANKS,
    outputCount: 4,
    ingredients: [{ blockId: BlockId.BIRCH_WOOD, count: 1 }],
  },
  {
    id: 'crafting_table_craft',
    output: BlockId.CRAFTING_TABLE,
    outputCount: 1,
    ingredients: [{ blockId: BlockId.PLANKS, count: 4 }],
  },
  {
    id: 'furnace_craft',
    output: BlockId.FURNACE,
    outputCount: 1,
    ingredients: [{ blockId: BlockId.COBBLESTONE, count: 8 }],
  },
  {
    id: 'chest_craft',
    output: BlockId.CHEST,
    outputCount: 1,
    ingredients: [{ blockId: BlockId.PLANKS, count: 8 }],
  },
  {
    id: 'bookshelf_craft',
    output: BlockId.BOOKSHELF,
    outputCount: 1,
    ingredients: [
      { blockId: BlockId.PLANKS, count: 6 },
      { blockId: BlockId.WOOD, count: 2 },
    ],
  },
  {
    id: 'brick_from_stone',
    output: BlockId.BRICK,
    outputCount: 4,
    ingredients: [
      { blockId: BlockId.COBBLESTONE, count: 2 },
      { blockId: BlockId.DIRT, count: 2 },
    ],
  },
  {
    id: 'glass_from_sand',
    output: BlockId.GLASS,
    outputCount: 4,
    ingredients: [
      { blockId: BlockId.SAND, count: 4 },
      { blockId: BlockId.COAL_ORE, count: 1 },
    ],
  },
  {
    id: 'diamond_block_craft',
    output: BlockId.DIAMOND_BLOCK,
    outputCount: 1,
    ingredients: [{ blockId: BlockId.DIAMOND_ORE, count: 4 }],
  },
  {
    id: 'gold_block_craft',
    output: BlockId.GOLD_BLOCK,
    outputCount: 1,
    ingredients: [{ blockId: BlockId.GOLD_ORE, count: 4 }],
  },
  {
    id: 'copper_block_craft',
    output: BlockId.COPPER_BLOCK,
    outputCount: 1,
    ingredients: [{ blockId: BlockId.COPPER_ORE, count: 4 }],
  },
  {
    id: 'netherite_block_craft',
    output: BlockId.NETHERITE_BLOCK,
    outputCount: 1,
    ingredients: [
      { blockId: BlockId.OBSIDIAN, count: 2 },
      { blockId: BlockId.GOLD_ORE, count: 2 },
    ],
  },
  {
    id: 'tnt_craft',
    output: BlockId.TNT,
    outputCount: 2,
    ingredients: [
      { blockId: BlockId.SAND, count: 2 },
      { blockId: BlockId.COAL_ORE, count: 2 },
    ],
  },
  {
    id: 'pale_planks_craft',
    output: BlockId.PALE_PLANKS,
    outputCount: 4,
    ingredients: [{ blockId: BlockId.PALE_WOOD, count: 1 }],
  },
  {
    id: 'copper_bulb_craft',
    output: BlockId.COPPER_BULB,
    outputCount: 2,
    ingredients: [
      { blockId: BlockId.COPPER_ORE, count: 3 },
      { blockId: BlockId.GLOWSTONE, count: 1 },
    ],
  },
  {
    id: 'chiseled_tuff_craft',
    output: BlockId.CHISELED_TUFF,
    outputCount: 4,
    ingredients: [{ blockId: BlockId.STONE, count: 4 }],
  },
  {
    id: 'resin_brick_craft',
    output: BlockId.RESIN_BRICK,
    outputCount: 4,
    ingredients: [
      { blockId: BlockId.BRICK, count: 2 },
      { blockId: BlockId.PALE_WOOD, count: 1 },
    ],
  },
  {
    id: 'crafter_craft',
    output: BlockId.CRAFTER,
    outputCount: 1,
    ingredients: [
      { blockId: BlockId.CRAFTING_TABLE, count: 1 },
      { blockId: BlockId.IRON_ORE, count: 3 },
    ],
  },
  {
    id: 'soul_lantern_craft',
    output: BlockId.SOUL_LANTERN,
    outputCount: 2,
    ingredients: [
      { blockId: BlockId.IRON_ORE, count: 2 },
      { blockId: BlockId.COAL_ORE, count: 1 },
    ],
  },
  {
    id: 'torch_craft',
    output: BlockId.TORCH,
    outputCount: 4,
    ingredients: [
      { blockId: BlockId.WOOD, count: 1 },
      { blockId: BlockId.COAL_ORE, count: 1 },
    ],
  },
  {
    id: 'bed_craft',
    output: BlockId.RED_BED,
    outputCount: 1,
    ingredients: [
      { blockId: BlockId.WHITE_WOOL, count: 3 },
      { blockId: BlockId.PLANKS, count: 3 },
    ],
  },
];
