import * as THREE from 'three';
import {
  BLOCKS,
  BlockId,
  TILE_BEDROCK,
  TILE_BED_SIDE,
  TILE_BED_TOP,
  TILE_BIRCH_SIDE,
  TILE_BOOKSHELF,
  TILE_BRICK,
  TILE_CHEST_FRONT,
  TILE_CHEST_SIDE,
  TILE_CHEST_TOP,
  TILE_CHISELED_TUFF,
  TILE_COAL_ORE,
  TILE_COBBLESTONE,
  TILE_COPPER_BLOCK,
  TILE_COPPER_BULB,
  TILE_COPPER_ORE,
  TILE_CRAFTER_FRONT,
  TILE_CRAFTER_TOP,
  TILE_CRAFTING_SIDE,
  TILE_CRAFTING_TOP,
  TILE_DANDELION,
  TILE_DIAMOND_BLOCK,
  TILE_DIAMOND_ORE,
  TILE_DIRT,
  TILE_FURNACE_FRONT,
  TILE_FURNACE_SIDE,
  TILE_FURNACE_TOP,
  TILE_GLASS,
  TILE_GLOWSTONE,
  TILE_GOLD_BLOCK,
  TILE_GOLD_ORE,
  TILE_GRASS_SIDE,
  TILE_GRASS_TOP,
  TILE_IRON_ORE,
  TILE_JACK_FRONT,
  TILE_LEAVES,
  TILE_MOD_BASE,
  TILE_MOSSY_COBBLE,
  TILE_NETHERITE_BLOCK,
  TILE_OBSIDIAN,
  TILE_PALE_LEAVES,
  TILE_PALE_PLANKS,
  TILE_PALE_WOOD_SIDE,
  TILE_PALE_WOOD_TOP,
  TILE_PLANKS,
  TILE_POPPY,
  TILE_PUMPKIN_SIDE,
  TILE_PUMPKIN_TOP,
  TILE_RESIN_BRICK,
  TILE_SAND,
  TILE_SNOW,
  TILE_SNOW_SIDE,
  TILE_SOUL_LANTERN,
  TILE_STONE,
  TILE_SUGAR_CANE,
  TILE_TALL_GRASS,
  TILE_TNT_SIDE,
  TILE_TNT_TOP,
  TILE_TORCH,
  TILE_WATER,
  TILE_WHITE_WOOL,
  TILE_WOOD_SIDE,
  TILE_WOOD_TOP,
  getBlockDef,
} from './blocks';

export const ATLAS_COLS = 8;
export const ATLAS_ROWS = 10;
export const TILE_SIZE = 64; // 16x16 authentic Minecraft texels scaled 4x4

export type ModBlockPattern = 'crystal' | 'brick' | 'lamp' | 'ore' | 'obsidian' | 'checker';

interface CompanionCanvases {
  bumpCanvas: HTMLCanvasElement;
  roughCanvas: HTMLCanvasElement;
  emisCanvas: HTMLCanvasElement;
}

const companionMap = new WeakMap<HTMLCanvasElement, CompanionCanvases>();

function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [120, 200, 160];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

interface PixelSample {
  r: number;
  g: number;
  b: number;
  a?: number;
  bump?: number;
  rough?: number;
  emis?: [number, number, number];
}

function rgb(hex: string, bump = 128, rough = 220, a = 255, emis?: [number, number, number]): PixelSample {
  const [r, g, b] = hexToRgb(hex);
  return { r, g, b, a, bump, rough, emis };
}

function pick(palette: string[], gx: number, gy: number, seed: number): string {
  const idx = Math.floor(hash2(gx & 15, gy & 15, seed) * palette.length) % palette.length;
  return palette[idx];
}

/**
 * Draws an authentic 16x16 Minecraft block texture onto the 64x64 atlas tile
 * (each 16x16 texel occupies a sharp 4x4 block with PBR bump, roughness & emissive maps).
 */
function drawMc16(
  albedoCtx: CanvasRenderingContext2D,
  comp: CompanionCanvases | undefined,
  tileIdx: number,
  sampler16: (gx: number, gy: number) => PixelSample,
) {
  const col = tileIdx % ATLAS_COLS;
  const row = Math.floor(tileIdx / ATLAS_COLS);
  const ox = col * TILE_SIZE;
  const oy = row * TILE_SIZE;

  const albedoImg = albedoCtx.createImageData(TILE_SIZE, TILE_SIZE);
  const bumpCtx = comp?.bumpCanvas.getContext('2d');
  const roughCtx = comp?.roughCanvas.getContext('2d');
  const emisCtx = comp?.emisCanvas.getContext('2d');
  const bumpImg = bumpCtx?.createImageData(TILE_SIZE, TILE_SIZE);
  const roughImg = roughCtx?.createImageData(TILE_SIZE, TILE_SIZE);
  const emisImg = emisCtx?.createImageData(TILE_SIZE, TILE_SIZE);

  for (let gy = 0; gy < 16; gy++) {
    for (let gx = 0; gx < 16; gx++) {
      const p = sampler16(gx, gy);
      const r = clamp255(p.r);
      const g = clamp255(p.g);
      const b = clamp255(p.b);
      const a = p.a !== undefined ? clamp255(p.a) : 255;
      const bump = clamp255(p.bump ?? 128);
      const rough = clamp255(p.rough ?? 220);
      const em = p.emis;

      for (let sy = 0; sy < 4; sy++) {
        for (let sx = 0; sx < 4; sx++) {
          const px = gx * 4 + sx;
          const py = gy * 4 + sy;
          const idx = (py * TILE_SIZE + px) * 4;
          albedoImg.data[idx] = r;
          albedoImg.data[idx + 1] = g;
          albedoImg.data[idx + 2] = b;
          albedoImg.data[idx + 3] = a;

          if (bumpImg) {
            bumpImg.data[idx] = bump;
            bumpImg.data[idx + 1] = bump;
            bumpImg.data[idx + 2] = bump;
            bumpImg.data[idx + 3] = 255;
          }
          if (roughImg) {
            roughImg.data[idx] = rough;
            roughImg.data[idx + 1] = rough;
            roughImg.data[idx + 2] = rough;
            roughImg.data[idx + 3] = 255;
          }
          if (emisImg) {
            emisImg.data[idx] = em ? clamp255(em[0]) : 0;
            emisImg.data[idx + 1] = em ? clamp255(em[1]) : 0;
            emisImg.data[idx + 2] = em ? clamp255(em[2]) : 0;
            emisImg.data[idx + 3] = 255;
          }
        }
      }
    }
  }

  albedoCtx.putImageData(albedoImg, ox, oy);
  if (bumpCtx && bumpImg) bumpCtx.putImageData(bumpImg, ox, oy);
  if (roughCtx && roughImg) roughCtx.putImageData(roughImg, ox, oy);
  if (emisCtx && emisImg) emisCtx.putImageData(emisImg, ox, oy);
}

// Authentic Minecraft JAPPA 1.14+ palettes & 16x16 texel generators
const DIRT_PAL = ['#866043', '#79553a', '#8f6748', '#6e4d34', '#966d4d'];
const STONE_PAL = ['#7d7d7d', '#868686', '#747474', '#8e8e8e', '#6d6d6d'];
const GRASS_PAL = ['#63a835', '#70b83e', '#599b2e', '#7dc447', '#4e8a28'];

function mcDirt(gx: number, gy: number): PixelSample {
  const h = hash2(gx, gy, 101);
  if (h > 0.91) return rgb('#6b6865', 165, 230); // classic grey dirt pebble
  if (h < 0.08) return rgb('#593d29', 96, 240);
  return rgb(pick(DIRT_PAL, gx, gy, 102), 115 + h * 35, 232);
}

function mcStone(gx: number, gy: number): PixelSample {
  // Subtle horizontal Minecraft stone streaks
  const streak = ((gx + gy * 2) % 5 === 0) ? 1 : 0;
  const h = hash2(gx, gy, 201);
  const col = streak && h > 0.45 ? '#8f8f8f' : h < 0.14 ? '#686868' : pick(STONE_PAL, gx, gy, 205);
  return rgb(col, 120 + h * 40, 212);
}

// Iconic 16x16 Cobblestone stone cell layout (matches real Minecraft cobble chunks!)
const COBBLE_ROWS = [
  '1111022222033330',
  '1551026662035530',
  '1511022622033530',
  '0000111000222000',
  '4401151022262203',
  '4501551026662203',
  '0000000022220003',
  '1111033300004440',
  '1551036302204540',
  '1111033302604440',
  '0000222202200000',
  '3330266200011110',
  '3530222204015510',
  '3330000004011110',
  '0022220334000000',
  '1026620353022201',
];

function mcCobble(gx: number, gy: number, mossy = false): PixelSample {
  const ch = COBBLE_ROWS[gy][gx];
  if (mossy) {
    const m = hash2(gx, gy, 331);
    if ((ch === '0' && m > 0.25) || m > 0.62) {
      return rgb(m > 0.78 ? '#689d3c' : '#4a7a2b', ch === '0' ? 95 : 148, 225);
    }
  }
  if (ch === '0') return rgb('#525252', 58, 240);
  if (ch === '5' || ch === '6') return rgb('#a6a6a6', 196, 195);
  if (ch === '1' || ch === '3') return rgb('#828282', 160, 205);
  return rgb('#747474', 148, 210);
}

function mcPlanks(gx: number, gy: number, colors: [string, string, string, string]): PixelSample {
  const ly = gy % 4;
  const row = Math.floor(gy / 4);
  const jointX = (row * 7 + 5) % 16;
  if (ly === 0 || gx === jointX) {
    return rgb(colors[3], 64, 235); // dark plank seam
  }
  if (ly === 1 && hash2(gx, gy, 405) > 0.35) {
    return rgb(colors[0], 165, 192); // top highlight edge
  }
  const grain = hash2(Math.floor(gx / 2), gy, 409 + row);
  return rgb(grain > 0.5 ? colors[1] : colors[2], 140, 202);
}

// 16x16 Ore nugget mask (authentic Minecraft 1.17+ unique shapes per ore)
function isOrePixel(gx: number, gy: number, kind: 'coal' | 'iron' | 'gold' | 'diamond' | 'copper'): number {
  // Returns 0 = stone, 1 = ore shadow/base, 2 = ore mid, 3 = ore highlight
  const masks: Record<string, string[]> = {
    coal: [
      '................',
      '....11..........',
      '...1221...11....',
      '...1231..1221...',
      '....11...121....',
      '..........1.....',
      '.11.............',
      '1221....111.....',
      '1231...12321....',
      '.11....1221.....',
      '........11......',
      '....11..........',
      '...1231...11....',
      '...1221..1221...',
      '....11....11....',
      '................',
    ],
    iron: [
      '................',
      '..111...........',
      '.12321....111...',
      '..121....12321..',
      '..........111...',
      '.....111........',
      '....12321.......',
      '....1221...11...',
      '.11..11...1231..',
      '1231......1221..',
      '1221.......11...',
      '.11...111.......',
      '.....12321......',
      '......121.......',
      '................',
      '................',
    ],
    gold: [
      '................',
      '...111..........',
      '..12331....11...',
      '...1221...1231..',
      '....11....121...',
      '................',
      '.111......111...',
      '12321....12321..',
      '.121......111...',
      '.....11.........',
      '....1231........',
      '....1221...111..',
      '.....11...12321.',
      '...........121..',
      '................',
      '................',
    ],
    diamond: [
      '................',
      '....11..........',
      '...1231....11...',
      '...1321...1231..',
      '....11.....11...',
      '................',
      '..11....111.....',
      '.1231..12321....',
      '.1321..13321....',
      '..11....111.....',
      '.............11.',
      '....111.....1231',
      '...12321....1321',
      '...13221.....11.',
      '....111.........',
      '................',
    ],
    copper: [
      '................',
      '..111...........',
      '.12321....111...',
      '.12231...12321..',
      '..111.....121...',
      '......11........',
      '.....1231.......',
      '.....1221..11...',
      '.111..11..1231..',
      '12321.....1221..',
      '1221.......11...',
      '.11...111.......',
      '.....12321......',
      '.....1221.......',
      '......11........',
      '................',
    ],
  };
  const ch = masks[kind][gy][gx];
  return ch === '3' ? 3 : ch === '2' ? 2 : ch === '1' ? 1 : 0;
}

export function paintModTile(
  atlasCanvas: HTMLCanvasElement,
  tileIdx: number,
  hexColor: string,
  pattern: ModBlockPattern,
  seed = 300,
) {
  const ctx = atlasCanvas.getContext('2d')!;
  const comp = companionMap.get(atlasCanvas);
  const [br, bg, bb] = hexToRgb(hexColor);

  drawMc16(ctx, comp, tileIdx, (gx, gy) => {
    const n = hash2(gx, gy, seed + tileIdx * 17);
    if (pattern === 'crystal') {
      const border = gx === 0 || gx === 15 || gy === 0 || gy === 15;
      const shift = border ? -34 : ((gx + gy) % 4 === 0 ? 28 : (n - 0.5) * 28);
      return { r: br + shift, g: bg + shift, b: bb + shift, bump: border ? 90 : 185 + shift, rough: 62 };
    }
    if (pattern === 'brick') {
      const ly = gy % 4;
      const row = Math.floor(gy / 4);
      const lx = (gx + (row % 2) * 4) % 8;
      if (ly === 0 || lx === 0) return { r: br * 0.45, g: bg * 0.45, b: bb * 0.45, bump: 58, rough: 235 };
      const d = (n - 0.5) * 26;
      return { r: br + d, g: bg + d, b: bb + d, bump: 170 + d, rough: 195 };
    }
    if (pattern === 'lamp') {
      const frame = gx === 0 || gx === 15 || gy === 0 || gy === 15;
      if (frame) return { r: 38, g: 42, b: 50, bump: 190, rough: 120 };
      const dist = Math.hypot(gx - 7.5, gy - 7.5) / 7;
      const glow = Math.max(0.25, 1 - dist * 0.5);
      return {
        r: br * glow + 40 * glow,
        g: bg * glow + 40 * glow,
        b: bb * glow + 40 * glow,
        bump: 145,
        rough: 55,
        emis: [br * 0.85 * glow, bg * 0.85 * glow, bb * 0.85 * glow],
      };
    }
    if (pattern === 'ore') {
      const m = isOrePixel(gx, gy, 'diamond');
      if (m > 0) {
        const lift = m === 3 ? 40 : m === 2 ? 12 : -22;
        return { r: br + lift, g: bg + lift, b: bb + lift, bump: 215, rough: 75 };
      }
      return mcStone(gx, gy);
    }
    if (pattern === 'obsidian') {
      const hot = n > 0.72;
      const shift = (n - 0.5) * 32 + (hot ? 22 : 0);
      return {
        r: br + shift,
        g: bg + shift * 0.8,
        b: bb + shift,
        bump: 135 + shift,
        rough: 92,
        emis: br > 180 && hot ? [br * 0.7, bg * 0.45, 10] : undefined,
      };
    }
    const chk = ((gx >> 2) + (gy >> 2)) % 2 === 0 ? 18 : -18;
    return { r: br + chk + (n - 0.5) * 18, g: bg + chk, b: bb + chk, bump: 145 + chk, rough: 165 };
  });
}

function createAtlasAndMaps(): {
  atlasCanvas: HTMLCanvasElement;
  bumpCanvas: HTMLCanvasElement;
  roughCanvas: HTMLCanvasElement;
  emisCanvas: HTMLCanvasElement;
} {
  const width = ATLAS_COLS * TILE_SIZE;
  const height = ATLAS_ROWS * TILE_SIZE;
  const atlasCanvas = document.createElement('canvas');
  atlasCanvas.width = width;
  atlasCanvas.height = height;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const emisCanvas = document.createElement('canvas');
  emisCanvas.width = width;
  emisCanvas.height = height;

  const comp: CompanionCanvases = { bumpCanvas, roughCanvas, emisCanvas };
  companionMap.set(atlasCanvas, comp);

  const ctx = atlasCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, width, height);

  const emisCtx = emisCanvas.getContext('2d')!;
  emisCtx.fillStyle = '#000000';
  emisCtx.fillRect(0, 0, width, height);

  // 0: Grass Top (16x16 lush Minecraft grass pixels)
  drawMc16(ctx, comp, TILE_GRASS_TOP, (gx, gy) => {
    const h = hash2(gx, gy, 11);
    return rgb(pick(GRASS_PAL, gx, gy, 13), 120 + h * 50, 220);
  });

  // 1: Grass Side (authentic Minecraft stepped green grass top overhang over 16x16 dirt)
  const grassEdge = [3, 4, 3, 2, 4, 5, 3, 3, 4, 3, 2, 3, 4, 5, 3, 3];
  drawMc16(ctx, comp, TILE_GRASS_SIDE, (gx, gy) => {
    const edge = grassEdge[gx];
    if (gy < edge) {
      return rgb(pick(GRASS_PAL, gx, gy, 29), 160, 215);
    }
    if (gy === edge) {
      return rgb('#4a7f24', 110, 225);
    }
    return mcDirt(gx, gy);
  });

  // 2: Dirt
  drawMc16(ctx, comp, TILE_DIRT, mcDirt);

  // 3: Stone
  drawMc16(ctx, comp, TILE_STONE, mcStone);

  // 4: Cobblestone
  drawMc16(ctx, comp, TILE_COBBLESTONE, (gx, gy) => mcCobble(gx, gy, false));

  // 5: Oak Log Side (classic vertical Minecraft oak bark stripes)
  drawMc16(ctx, comp, TILE_WOOD_SIDE, (gx, gy) => {
    const colSeed = hash2(gx, 0, 61);
    const h = hash2(gx, gy, 67);
    if (colSeed < 0.25 || h < 0.18) return rgb('#4e3a24', 96, 235);
    if (colSeed > 0.72 || h > 0.78) return rgb('#7c5e3c', 165, 225);
    return rgb('#674d31', 135, 230);
  });

  // 6: Oak Log Top (concentric Minecraft oak rings + dark bark border)
  drawMc16(ctx, comp, TILE_WOOD_TOP, (gx, gy) => {
    if (gx === 0 || gx === 15 || gy === 0 || gy === 15) return rgb('#594127', 145, 232);
    const d = Math.max(Math.abs(gx - 7.5), Math.abs(gy - 7.5));
    if (d > 5.8) return rgb('#8a6840', 130, 215);
    if (Math.round(d) % 2 === 0) return rgb('#b58d53', 135, 200);
    return rgb('#9a7342', 120, 205);
  });

  // 7: Oak Planks
  drawMc16(ctx, comp, TILE_PLANKS, (gx, gy) =>
    mcPlanks(gx, gy, ['#c29b61', '#af864e', '#9e7641', '#77562b']),
  );

  // 8: Oak Leaves (authentic 16x16 Minecraft leaf pattern with cutout gaps)
  drawMc16(ctx, comp, TILE_LEAVES, (gx, gy) => {
    const h = hash2(gx, gy, 83);
    if ((gx + gy * 3) % 5 === 0 && h < 0.52) {
      return { r: 0, g: 0, b: 0, a: 0, bump: 40, rough: 220 };
    }
    if (h > 0.7) return rgb('#62a834', 180, 195);
    if (h < 0.25) return rgb('#2f611b', 110, 215);
    return rgb('#458628', 148, 205);
  });

  // 9: Sand (classic warm cream-gold Minecraft sand)
  drawMc16(ctx, comp, TILE_SAND, (gx, gy) => {
    const sandPal = ['#e2d4a2', '#dbd09d', '#d3c28d', '#eae0b2', '#cbb880'];
    const h = hash2(gx, gy, 91);
    return rgb(pick(sandPal, gx, gy, 93), 120 + h * 30, 210);
  });

  // 10: Water (Minecraft deep-blue rippled water)
  drawMc16(ctx, comp, TILE_WATER, (gx, gy) => {
    const wave = ((gx + gy) % 4 === 0) ? 1 : 0;
    const h = hash2(gx, gy, 127);
    if (wave && h > 0.4) return rgb('#3d85e6', 148, 24, 202);
    return rgb(h > 0.5 ? '#2b6dd1' : '#245fc0', 120, 26, 196);
  });

  // 11: Glass (authentic Minecraft 1.14+ crisp pixel border + diagonal glint)
  drawMc16(ctx, comp, TILE_GLASS, (gx, gy) => {
    const border = gx === 0 || gx === 15 || gy === 0 || gy === 15;
    if (border) return rgb('#b8e2f0', 175, 70, 240);
    const glint =
      (gx === 3 && gy === 3) ||
      (gx === 4 && gy === 2) ||
      (gx === 2 && gy === 4) ||
      (gx === 11 && gy === 12) ||
      (gx === 12 && gy === 11);
    if (glint) return rgb('#ffffff', 140, 20, 220);
    return rgb('#a8dce8', 128, 20, 28);
  });

  // 12: Bricks (classic 16x16 terracotta red bricks & pale mortar)
  drawMc16(ctx, comp, TILE_BRICK, (gx, gy) => {
    const row = Math.floor(gy / 4);
    const ly = gy % 4;
    const lx = (gx + (row % 2) * 4) % 8;
    if (ly === 0 || lx === 0) return rgb('#bab4aa', 62, 238);
    const brickPal = ['#9a4939', '#a6503e', '#8c4031', '#ae5946'];
    return rgb(pick(brickPal, gx, gy, 131), ly === 1 ? 182 : 162, 204);
  });

  // 13..16 & 40: Iconic 16x16 Minecraft Ores
  const drawMcOre = (
    tileIdx: number,
    kind: 'coal' | 'iron' | 'gold' | 'diamond' | 'copper',
    colors: [string, string, string],
    roughness: number,
    isCopper = false,
  ) => {
    drawMc16(ctx, comp, tileIdx, (gx, gy) => {
      const m = isOrePixel(gx, gy, kind);
      if (m === 0) return mcStone(gx, gy);
      if (isCopper && m === 2 && hash2(gx, gy, 179) > 0.55) {
        return rgb('#4ba88e', 200, 95); // oxidized verdigris fleck on Copper Ore!
      }
      return rgb(colors[m - 1], 175 + m * 18, roughness);
    });
  };

  drawMcOre(TILE_COAL_ORE, 'coal', ['#1e1e22', '#2d2d32', '#424249'], 145);
  drawMcOre(TILE_IRON_ORE, 'iron', ['#9c755e', '#d6aa8c', '#f2d4bc'], 95);
  drawMcOre(TILE_GOLD_ORE, 'gold', ['#b87e14', '#f4c22c', '#fff494'], 52);
  drawMcOre(TILE_DIAMOND_ORE, 'diamond', ['#1d9492', '#3fe2dc', '#b8fffd'], 38);
  drawMcOre(TILE_COPPER_ORE, 'copper', ['#a6502c', '#df7643', '#ffac78'], 75, true);

  // 17: Glowstone (authentic Minecraft amber crystal clusters inside bronze frame)
  drawMc16(ctx, comp, TILE_GLOWSTONE, (gx, gy) => {
    const h = hash2(gx, gy, 181);
    const edge = gx === 0 || gx === 15 || gy === 0 || gy === 15;
    if (edge || h < 0.28) return rgb('#7b5324', 100, 185);
    if (h > 0.72) return rgb('#fff5b8', 210, 60, 255, [255, 225, 130]);
    return rgb('#f7bf4f', 175, 80, 255, [235, 165, 55]);
  });

  // 18: Snow
  drawMc16(ctx, comp, TILE_SNOW, (gx, gy) => {
    const h = hash2(gx, gy, 193);
    return rgb(h > 0.7 ? '#ffffff' : h < 0.2 ? '#ddebf4' : '#f1f8fc', 120 + h * 35, 175);
  });

  // 19: Snow Side
  drawMc16(ctx, comp, TILE_SNOW_SIDE, (gx, gy) => {
    const edge = grassEdge[gx] + 1;
    if (gy < edge) return rgb(hash2(gx, gy, 199) > 0.4 ? '#f4fafe' : '#e0eef7', 165, 175);
    return mcDirt(gx, gy);
  });

  // 20: Bedrock (classic Minecraft high-contrast black & grey speckled bedrock)
  drawMc16(ctx, comp, TILE_BEDROCK, (gx, gy) => {
    const pal = ['#1a1a1a', '#353535', '#545454', '#6b6b6b', '#262626'];
    const h = hash2(gx, gy, 213);
    return rgb(pick(pal, gx, gy, 215), 80 + h * 130, 225);
  });

  // 21: TNT Side (classic Minecraft red dynamite sticks + white band + crisp "TNT")
  drawMc16(ctx, comp, TILE_TNT_SIDE, (gx, gy) => {
    if (gy >= 5 && gy <= 10) {
      if (gy === 5 || gy === 10) return rgb('#d9d4cb', 155, 205);
      // 16x16 "TNT" pixel letters inside gy 6..9
      const inT1 = (gy === 6 && gx >= 2 && gx <= 4) || (gx === 3 && gy >= 6 && gy <= 9);
      const inN =
        ((gx === 6 || gx === 9) && gy >= 6 && gy <= 9) ||
        (gx === 7 && gy === 7) ||
        (gx === 8 && gy === 8);
      const inT2 = (gy === 6 && gx >= 11 && gx <= 13) || (gx === 12 && gy >= 6 && gy <= 9);
      if (inT1 || inN || inT2) return rgb('#18181c', 140, 190);
      return rgb('#f4f2ec', 150, 205);
    }
    const shade = gx % 2 === 0 ? '#c93428' : '#a8281f';
    return rgb(gy === 0 || gy === 15 ? '#7a1c15' : shade, gx % 2 === 0 ? 165 : 120, 188);
  });

  // 22: TNT Top (red sticks + black fuse dot)
  drawMc16(ctx, comp, TILE_TNT_TOP, (gx, gy) => {
    if (gx >= 6 && gx <= 9 && gy >= 6 && gy <= 9) {
      return rgb(gx >= 7 && gx <= 8 && gy >= 7 && gy <= 8 ? '#18181b' : '#4a4a50', 180, 185);
    }
    return rgb((gx + gy) % 2 === 0 ? '#c93428' : '#b22c22', 145, 190);
  });

  // 23: Birch Log Side (white papery bark + iconic black horizontal smudges)
  drawMc16(ctx, comp, TILE_BIRCH_SIDE, (gx, gy) => {
    const knots =
      (gy === 2 && gx >= 2 && gx <= 5) ||
      (gy === 5 && gx >= 10 && gx <= 14) ||
      (gy === 8 && gx >= 1 && gx <= 3) ||
      (gy === 10 && gx >= 6 && gx <= 10) ||
      (gy === 13 && gx >= 11 && gx <= 15) ||
      (gy === 14 && gx >= 3 && gx <= 5);
    if (knots) return rgb('#2b2c30', 92, 232);
    return rgb(hash2(gx, gy, 239) > 0.55 ? '#eceae4' : '#dcd8cf', 148, 212);
  });

  // 24: Mossy Cobblestone
  drawMc16(ctx, comp, TILE_MOSSY_COBBLE, (gx, gy) => mcCobble(gx, gy, true));

  // 25: Crafting Table Top (classic dark oak border + 3x3 grid!)
  drawMc16(ctx, comp, TILE_CRAFTING_TOP, (gx, gy) => {
    const border = gx === 0 || gx === 15 || gy === 0 || gy === 15;
    if (border) return rgb('#7d542d', 165, 200);
    const grid = gx === 5 || gx === 10 || gy === 5 || gy === 10;
    if (grid) return rgb('#593b1f', 82, 228);
    return rgb(hash2(gx, gy, 251) > 0.5 ? '#b3824c' : '#a17341', 145, 192);
  });

  // 26: Crafting Table Side (oak planks + saw & hammer tools)
  drawMc16(ctx, comp, TILE_CRAFTING_SIDE, (gx, gy) => {
    if (gy <= 1) return rgb('#825830', 170, 205);
    const hammerHead = gx >= 3 && gx <= 6 && gy >= 5 && gy <= 6;
    const hammerStick = gx === 4 && gy >= 7 && gy <= 11;
    const sawMetal = gx >= 10 && gx <= 12 && gy >= 7 && gy <= 11;
    const sawHandle = gx >= 10 && gx <= 12 && gy >= 5 && gy <= 6;
    if (hammerHead || sawMetal) return rgb('#bcc4cf', 210, 62);
    if (hammerStick || sawHandle) return rgb('#724824', 190, 190);
    return mcPlanks(gx, gy, ['#c29b61', '#af864e', '#9e7641', '#77562b']);
  });

  // 27: Furnace Front (classic Minecraft stone oven mouth + top hearth + warm embers)
  drawMc16(ctx, comp, TILE_FURNACE_FRONT, (gx, gy) => {
    const upperMouth = gx >= 4 && gx <= 11 && gy >= 3 && gy <= 6;
    const lowerMouth = gx >= 4 && gx <= 11 && gy >= 9 && gy <= 13;
    const rim = (gx >= 3 && gx <= 12 && gy >= 2 && gy <= 7) || (gx >= 3 && gx <= 12 && gy >= 8 && gy <= 14);
    if (upperMouth) {
      if (gy >= 5 && (gx + gy) % 2 === 0) return rgb('#f2781c', 75, 130, 255, [215, 92, 22]);
      return rgb('#1a1a1e', 50, 238);
    }
    if (lowerMouth) return rgb('#212126', 50, 238);
    if (rim) return rgb('#525459', 165, 210);
    return mcStone(gx, gy);
  });

  // 28: Furnace Side
  drawMc16(ctx, comp, TILE_FURNACE_SIDE, (gx, gy) => {
    if (gy === 7 || gy === 8) return rgb('#56585d', 82, 230);
    return mcStone(gx, gy);
  });

  // 29: Furnace Top
  drawMc16(ctx, comp, TILE_FURNACE_TOP, (gx, gy) => {
    if (gx === 0 || gx === 15 || gy === 0 || gy === 15) return rgb('#56585d', 155, 210);
    return mcStone(gx, gy);
  });

  // 30..32: Chest Front, Side, Top (authentic warm oak chest + black rim + silver-gold latch!)
  drawMc16(ctx, comp, TILE_CHEST_FRONT, (gx, gy) => {
    if (gx >= 7 && gx <= 8 && gy >= 4 && gy <= 7) return rgb('#d9dde6', 235, 55);
    if (gx === 0 || gx === 15 || gy === 0 || gy === 15 || gy === 5) return rgb('#3d2914', 175, 215);
    return rgb(hash2(gx, gy, 269) > 0.5 ? '#b27c38' : '#a16d2f', 148, 190);
  });
  drawMc16(ctx, comp, TILE_CHEST_SIDE, (gx, gy) => {
    if (gx === 0 || gx === 15 || gy === 0 || gy === 15 || gy === 5) return rgb('#3d2914', 175, 215);
    return rgb(hash2(gx, gy, 271) > 0.5 ? '#b27c38' : '#a16d2f', 148, 190);
  });
  drawMc16(ctx, comp, TILE_CHEST_TOP, (gx, gy) => {
    if (gx === 0 || gx === 15 || gy === 0 || gy === 15) return rgb('#3d2914', 175, 215);
    return rgb(hash2(gx, gy, 277) > 0.5 ? '#bc8540' : '#ab7635', 150, 185);
  });

  // 33: Bookshelf (oak top/middle/bottom shelves + colorful leather spines)
  drawMc16(ctx, comp, TILE_BOOKSHELF, (gx, gy) => {
    if (gy <= 1 || gy >= 14 || gy === 7 || gy === 8 || gx === 0 || gx === 15) {
      return mcPlanks(gx, gy, ['#c29b61', '#af864e', '#9e7641', '#77562b']);
    }
    const bookColors = ['#a82c28', '#2a62a8', '#38853e', '#bd8c2c', '#7c4296', '#d4c4a2'];
    const shelf = gy < 7 ? 0 : 1;
    const bookIdx = Math.floor(gx / 2);
    const col = bookColors[(bookIdx * 3 + shelf * 2) % bookColors.length];
    if (gy === 4 || gy === 11) return rgb('#e6c453', 180, 75);
    return rgb(gx % 2 === 0 ? col : '#3d2817', 155, 188);
  });

  // 34..36: Pumpkin Top, Side, Jack o'Lantern Front
  drawMc16(ctx, comp, TILE_PUMPKIN_TOP, (gx, gy) => {
    if (gx >= 6 && gx <= 9 && gy >= 6 && gy <= 9) return rgb('#5a7528', 225, 205);
    return rgb((gx + gy) % 3 === 0 ? '#bd6416' : '#d6781c', 148, 175);
  });
  drawMc16(ctx, comp, TILE_PUMPKIN_SIDE, (gx, gy) => {
    const rib = gx % 4 === 0 ? -24 : 0;
    return { r: 214 + rib, g: 118 + rib * 0.7, b: 24, bump: 145 + rib, rough: 175 };
  });
  drawMc16(ctx, comp, TILE_JACK_FRONT, (gx, gy) => {
    const leftEye = (gx === 3 || gx === 4 || gx === 5) && (gy === 4 || gy === 5) && !(gx === 3 && gy === 4);
    const rightEye = (gx === 10 || gx === 11 || gx === 12) && (gy === 4 || gy === 5) && !(gx === 12 && gy === 4);
    const nose = (gx === 7 || gx === 8) && (gy === 7 || gy === 8);
    const mouth =
      gy >= 10 &&
      gy <= 12 &&
      gx >= 3 &&
      gx <= 12 &&
      !((gx === 5 || gx === 10) && gy === 10) &&
      !(gx === 7 && gy === 12);
    if (leftEye || rightEye || nose || mouth) {
      return rgb('#ffe26a', 65, 85, 255, [245, 195, 58]);
    }
    const rib = gx % 4 === 0 ? -24 : 0;
    return { r: 214 + rib, g: 118 + rib * 0.7, b: 24, bump: 145 + rib, rough: 175 };
  });

  // 37: Obsidian (authentic dark indigo-black volcanic glass)
  drawMc16(ctx, comp, TILE_OBSIDIAN, (gx, gy) => {
    const pal = ['#100b1c', '#18102b', '#271942', '#39235c', '#0b0714'];
    const h = hash2(gx, gy, 337);
    return rgb(pick(pal, gx, gy, 341), 120 + h * 60, 52);
  });

  // 38: Diamond Block (iconic glowing cyan bevel square)
  drawMc16(ctx, comp, TILE_DIAMOND_BLOCK, (gx, gy) => {
    const d = Math.min(gx, gy, 15 - gx, 15 - gy);
    if (d === 0) return rgb('#2b9c9a', 105, 38);
    if (d === 1) return rgb('#a6fffd', 225, 32);
    return rgb((gx + gy) % 5 === 0 ? '#78f5f2' : '#4ce0dc', 175, 36);
  });

  // 39: Gold Block
  drawMc16(ctx, comp, TILE_GOLD_BLOCK, (gx, gy) => {
    const d = Math.min(gx, gy, 15 - gx, 15 - gy);
    if (d === 0) return rgb('#b87d14', 105, 42);
    if (d === 1) return rgb('#fff59c', 225, 36);
    return rgb((gx + gy) % 5 === 0 ? '#ffe159' : '#f5c433', 175, 42);
  });

  // 41: Copper Block (authentic Minecraft cut/riveted copper plates)
  drawMc16(ctx, comp, TILE_COPPER_BLOCK, (gx, gy) => {
    const d = Math.min(gx, gy, 15 - gx, 15 - gy);
    if ((gx === 2 || gx === 13) && (gy === 2 || gy === 13)) return rgb('#48b594', 220, 90);
    if (d === 0 || gx === 7 || gy === 7) return rgb('#8c4223', 85, 72);
    if (d === 1) return rgb('#f29c72', 195, 62);
    return rgb('#c9683c', 165, 68);
  });

  // 42: Netherite Block (forged dark charcoal-violet plates)
  drawMc16(ctx, comp, TILE_NETHERITE_BLOCK, (gx, gy) => {
    const d = Math.min(gx, gy, 15 - gx, 15 - gy);
    if (d === 0 || gx === 7 || gy === 7) return rgb('#282229', 75, 62);
    if (d === 1) return rgb('#6b5e6d', 195, 52);
    return rgb('#473f49', 165, 58);
  });

  // 43..46: Minecraft 1.21.4 Pale Garden (Pale Oak Log, Pale Planks, Pale Leaves)
  drawMc16(ctx, comp, TILE_PALE_WOOD_SIDE, (gx, gy) => {
    const colSeed = hash2(gx, 0, 401);
    const h = hash2(gx, gy, 409);
    if (colSeed < 0.25 || h < 0.2) return rgb('#73706e', 98, 222);
    if (colSeed > 0.7) return rgb('#c9c5c0', 168, 215);
    return rgb('#a8a39e', 138, 220);
  });
  drawMc16(ctx, comp, TILE_PALE_WOOD_TOP, (gx, gy) => {
    if (gx === 0 || gx === 15 || gy === 0 || gy === 15) return rgb('#8a8580', 155, 220);
    const d = Math.max(Math.abs(gx - 7.5), Math.abs(gy - 7.5));
    return rgb(Math.round(d) % 2 === 0 ? '#ded8d2' : '#c7c1ba', 135, 195);
  });
  drawMc16(ctx, comp, TILE_PALE_PLANKS, (gx, gy) =>
    mcPlanks(gx, gy, ['#ebe6e0', '#dcd6d0', '#ccc6bf', '#9e9891']),
  );
  drawMc16(ctx, comp, TILE_PALE_LEAVES, (gx, gy) => {
    const h = hash2(gx, gy, 431);
    if ((gx + gy * 3) % 5 === 0 && h < 0.5) {
      return { r: 0, g: 0, b: 0, a: 0, bump: 40, rough: 235 };
    }
    if (h > 0.68) return rgb('#aeb4ae', 175, 210);
    if (h < 0.28) return rgb('#797f79', 110, 220);
    return rgb('#939993', 145, 215);
  });

  // 47: Resin Bricks (1.21.4 Pale Garden warm orange bricks)
  drawMc16(ctx, comp, TILE_RESIN_BRICK, (gx, gy) => {
    const row = Math.floor(gy / 4);
    const ly = gy % 4;
    const lx = (gx + (row % 2) * 4) % 8;
    if (ly === 0 || lx === 0) return rgb('#7d3c16', 75, 215);
    return rgb(hash2(gx, gy, 439) > 0.5 ? '#eb7424' : '#d6601a', 170, 115);
  });

  // 64: Copper Bulb (1.21 Trial Chambers glowing copper lamp)
  drawMc16(ctx, comp, TILE_COPPER_BULB, (gx, gy) => {
    const dx = Math.abs(gx - 7.5);
    const dy = Math.abs(gy - 7.5);
    if (dx < 3 && dy < 3) return rgb('#ffe480', 165, 48, 255, [250, 180, 55]);
    if (dx < 5 && dy < 5 && (gx % 2 === 0 || gy % 2 === 0)) {
      return rgb('#f0a23a', 115, 78, 255, [190, 118, 32]);
    }
    return rgb((gx === 0 || gx === 15 || gy === 0 || gy === 15) ? '#8a4424' : '#be6d44', 175, 72);
  });

  // 65: Chiseled Tuff (1.21 carved slate-sage Trial Chambers stone)
  drawMc16(ctx, comp, TILE_CHISELED_TUFF, (gx, gy) => {
    const d = Math.min(gx, gy, 15 - gx, 15 - gy);
    const groove = d === 1 || d === 4 || (gx >= 6 && gx <= 9 && gy >= 6 && gy <= 9 && d === 6);
    if (groove) return rgb('#414a44', 70, 190);
    return rgb(hash2(gx, gy, 457) > 0.5 ? '#667068' : '#58625b', 165, 180);
  });

  // 66: Crafter Top (1.21 Redstone Crafter)
  drawMc16(ctx, comp, TILE_CRAFTER_TOP, (gx, gy) => {
    if (gx >= 2 && gx <= 13 && gy >= 2 && gy <= 13) {
      if ((gx - 2) % 4 === 0 || (gy - 2) % 4 === 0) return rgb('#32363a', 65, 160);
      return rgb('#73787d', 150, 145);
    }
    return rgb('#b26542', 170, 95);
  });

  // 67: Crafter Front
  drawMc16(ctx, comp, TILE_CRAFTER_FRONT, (gx, gy) => {
    if (gx >= 4 && gx <= 11 && gy >= 5 && gy <= 9) return rgb('#1b1d20', 45, 220);
    if (gx >= 7 && gx <= 8 && gy === 3) return rgb('#eb2d24', 180, 60, 255, [195, 28, 20]);
    return rgb(hash2(gx, gy, 463) > 0.5 ? '#72787a' : '#63696b', 158, 165);
  });

  // 68: Soul Lantern
  drawMc16(ctx, comp, TILE_SOUL_LANTERN, (gx, gy) => {
    if (gx <= 1 || gx >= 14 || gy <= 1 || gy >= 14 || gx === 7 || gy === 7) {
      return rgb('#353b42', 185, 75);
    }
    const core = Math.hypot(gx - 7.5, gy - 8.5) < 4;
    return rgb(core ? '#9af7ff' : '#28c2db', 135, 45, 255, [45, 215, 245]);
  });

  // 69: Tall Grass (authentic 16x16 Minecraft grass blades sprite)
  const TALL_GRASS_16 = [
    '................',
    '................',
    '...1.......1....',
    '..12.......21...',
    '..12..1....21.1.',
    '.12...21..12..21',
    '.12..12...12.12.',
    '.21..12.1.21.12.',
    '.21.12..2121.21.',
    '.21.12.12.21.21.',
    '..2121.12.2121..',
    '..2121.21.2121..',
    '..1212.21.1212..',
    '..121212121212..',
    '..112112112111..',
    '..111111111111..',
  ];
  drawMc16(ctx, comp, TILE_TALL_GRASS, (gx, gy) => {
    const ch = TALL_GRASS_16[gy][gx];
    if (ch === '.') return { r: 0, g: 0, b: 0, a: 0, bump: 0, rough: 240 };
    return rgb(ch === '2' ? '#6db83a' : '#4a8a26', 150, 205);
  });

  // 70: Poppy (authentic 16x16 Minecraft red Poppy sprite)
  const POPPY_16 = [
    '................',
    '................',
    '......RRRR......',
    '.....RRRRRR.....',
    '.....RRKKRR.....',
    '.....RRRRRR.....',
    '......RRRR......',
    '.......GG.......',
    '.......GG.......',
    '......GGG.......',
    '.....GGG........',
    '.......GG.GG....',
    '.......GGGG.....',
    '.......GG.......',
    '.......GG.......',
    '.......GG.......',
  ];
  drawMc16(ctx, comp, TILE_POPPY, (gx, gy) => {
    const ch = POPPY_16[gy][gx];
    if (ch === '.') return { r: 0, g: 0, b: 0, a: 0, bump: 0, rough: 240 };
    if (ch === 'R') return rgb(gy <= 3 ? '#e83838' : '#bd1c24', 175, 190);
    if (ch === 'K') return rgb('#241a18', 185, 210);
    return rgb(gx === 7 ? '#4ca834' : '#357c24', 140, 205);
  });

  // 71: Dandelion (authentic 16x16 Minecraft yellow Dandelion sprite)
  const DANDELION_16 = [
    '................',
    '................',
    '......YYYY......',
    '.....YYYYYY.....',
    '.....YYOOYY.....',
    '.....YYYYYY.....',
    '......YYYY......',
    '.......GG.......',
    '.......GG.......',
    '.....GGGG.......',
    '......GGG.......',
    '.......GG..GG...',
    '.......GGGG.....',
    '.......GG.......',
    '.......GG.......',
    '.......GG.......',
  ];
  drawMc16(ctx, comp, TILE_DANDELION, (gx, gy) => {
    const ch = DANDELION_16[gy][gx];
    if (ch === '.') return { r: 0, g: 0, b: 0, a: 0, bump: 0, rough: 240 };
    if (ch === 'Y') return rgb('#fce038', 175, 190);
    if (ch === 'O') return rgb('#e6a818', 185, 190);
    return rgb(gx === 7 ? '#4ea836' : '#398026', 140, 205);
  });

  // 72: Sugar Cane (authentic 16x16 Minecraft sugarcane stalks)
  drawMc16(ctx, comp, TILE_SUGAR_CANE, (gx, gy) => {
    const onStalk = gx === 3 || gx === 4 || gx === 8 || gx === 9 || gx === 12 || gx === 13;
    if (onStalk) {
      if (gy % 4 === 0) return rgb('#9ed664', 175, 190);
      return rgb(gx % 2 === 0 ? '#72ba44' : '#589c32', 150, 198);
    }
    if ((gy % 4 === 1) && (gx === 2 || gx === 7 || gx === 14)) {
      return rgb('#5fa336', 135, 205);
    }
    return { r: 0, g: 0, b: 0, a: 0, bump: 0, rough: 240 };
  });

  // 73: Torch (authentic 16x16 Minecraft wooden torch & bright flame!)
  drawMc16(ctx, comp, TILE_TORCH, (gx, gy) => {
    if ((gx === 7 || gx === 8) && gy >= 6 && gy <= 15) {
      if (gy === 6) return rgb('#ffd54f', 180, 45, 255, [255, 200, 70]);
      if (gy === 7) return rgb('#ff8c1a', 170, 55, 255, [245, 125, 20]);
      return rgb(gx === 7 ? '#8c5c30' : '#6e4520', 155, 210);
    }
    if ((gx === 6 || gx === 9) && gy >= 4 && gy <= 6) {
      return rgb('#ff9824', 165, 50, 255, [245, 130, 20]);
    }
    if ((gx === 7 || gx === 8) && gy >= 3 && gy <= 5) {
      return rgb(gy >= 4 ? '#fff9c4' : '#ffcf40', 185, 35, 255, [255, 235, 135]);
    }
    return { r: 0, g: 0, b: 0, a: 0, bump: 0, rough: 240 };
  });

  // 74: Red Bed Top (16x16 white pillow + classic Minecraft crimson blanket)
  drawMc16(ctx, comp, TILE_BED_TOP, (gx, gy) => {
    if (gy <= 4) {
      if (gx === 0 || gx === 15 || gy === 0) return rgb('#cfcfd4', 155, 230);
      return rgb(gy === 4 ? '#dad8de' : '#f5f5f7', 165, 228);
    }
    if (gy === 5) return rgb('#8c1b1b', 100, 235);
    return rgb(hash2(gx, gy, 521) > 0.5 ? '#b82525' : '#a61f1f', 150, 235);
  });

  // 75: Red Bed Side
  drawMc16(ctx, comp, TILE_BED_SIDE, (gx, gy) => {
    if (gy <= 5) return rgb('#b22424', 155, 235);
    if (gy <= 9 || gx <= 2 || gx >= 13) return rgb('#9e6e3f', 145, 205);
    return rgb('#4d341c', 95, 235);
  });

  // 76: White Wool (authentic soft woven 16x16 Minecraft wool)
  drawMc16(ctx, comp, TILE_WHITE_WOOL, (gx, gy) => {
    const weave = (gx + gy) % 2 === 0;
    const h = hash2(gx, gy, 541);
    return rgb(h > 0.68 ? '#ffffff' : weave ? '#eceae4' : '#e0ddd5', 145, 245);
  });

  for (let i = 0; i < 16; i++) {
    paintModTile(atlasCanvas, TILE_MOD_BASE + i, '#38bdf8', 'crystal');
  }

  return { atlasCanvas, bumpCanvas, roughCanvas, emisCanvas };
}

export function createCrackTextures(): THREE.CanvasTexture[] {
  const textures: THREE.CanvasTexture[] = [];
  for (let stage = 0; stage < 8; stage++) {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 16, 16);

    const branches = 3 + stage * 2;
    ctx.fillStyle = 'rgba(10, 12, 16, 0.85)';
    for (let b = 0; b < branches; b++) {
      const angle = (b / branches) * Math.PI * 2 + (b % 2) * 0.35;
      const steps = 2 + Math.floor(stage * 0.85);
      for (let s = 1; s <= steps; s++) {
        const cx = Math.round(8 + Math.cos(angle + Math.sin(s * 2.1 + b) * 0.35) * s * 0.9);
        const cy = Math.round(8 + Math.sin(angle + Math.cos(s * 1.7 + b) * 0.35) * s * 0.9);
        ctx.fillRect(cx, cy, 1, 1);
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    textures.push(tex);
  }
  return textures;
}

export interface VoxelTextureBundle {
  atlasTexture: THREE.CanvasTexture;
  bumpTexture: THREE.CanvasTexture;
  roughnessTexture: THREE.CanvasTexture;
  emissiveTexture: THREE.CanvasTexture;
  crackTextures: THREE.CanvasTexture[];
  opaqueMaterial: THREE.MeshStandardMaterial;
  cutoutMaterial: THREE.MeshStandardMaterial;
  waterMaterial: THREE.MeshStandardMaterial;
  atlasCanvas: HTMLCanvasElement;
}

export function createVoxelTextures(maxAnisotropy: number): VoxelTextureBundle {
  const { atlasCanvas, bumpCanvas, roughCanvas, emisCanvas } = createAtlasAndMaps();

  const aniso = Math.min(8, maxAnisotropy);

  const atlasTexture = new THREE.CanvasTexture(atlasCanvas);
  atlasTexture.colorSpace = THREE.SRGBColorSpace;
  atlasTexture.magFilter = THREE.NearestFilter;
  atlasTexture.minFilter = THREE.NearestMipmapLinearFilter;
  atlasTexture.generateMipmaps = true;
  atlasTexture.anisotropy = aniso;
  atlasTexture.needsUpdate = true;

  const bumpTexture = new THREE.CanvasTexture(bumpCanvas);
  bumpTexture.magFilter = THREE.NearestFilter;
  bumpTexture.minFilter = THREE.NearestMipmapLinearFilter;
  bumpTexture.generateMipmaps = true;
  bumpTexture.anisotropy = aniso;
  bumpTexture.needsUpdate = true;

  const roughnessTexture = new THREE.CanvasTexture(roughCanvas);
  roughnessTexture.magFilter = THREE.NearestFilter;
  roughnessTexture.minFilter = THREE.NearestMipmapLinearFilter;
  roughnessTexture.generateMipmaps = true;
  roughnessTexture.anisotropy = aniso;
  roughnessTexture.needsUpdate = true;

  const emissiveTexture = new THREE.CanvasTexture(emisCanvas);
  emissiveTexture.colorSpace = THREE.SRGBColorSpace;
  emissiveTexture.magFilter = THREE.NearestFilter;
  emissiveTexture.minFilter = THREE.NearestMipmapLinearFilter;
  emissiveTexture.generateMipmaps = true;
  emissiveTexture.anisotropy = aniso;
  emissiveTexture.needsUpdate = true;

  const crackTextures = createCrackTextures();

  const opaqueMaterial = new THREE.MeshStandardMaterial({
    map: atlasTexture,
    bumpMap: bumpTexture,
    bumpScale: 0.028,
    roughnessMap: roughnessTexture,
    roughness: 1.0,
    metalness: 0.06,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: emissiveTexture,
    emissiveIntensity: 0.95,
    vertexColors: true,
  });

  const cutoutMaterial = new THREE.MeshStandardMaterial({
    map: atlasTexture,
    bumpMap: bumpTexture,
    bumpScale: 0.02,
    vertexColors: true,
    alphaTest: 0.45,
    transparent: false,
    side: THREE.DoubleSide,
    roughness: 0.85,
    metalness: 0.02,
  });

  const waterMaterial = new THREE.MeshStandardMaterial({
    map: atlasTexture,
    bumpMap: bumpTexture,
    bumpScale: 0.035,
    vertexColors: true,
    transparent: true,
    opacity: 0.78,
    roughness: 0.12,
    metalness: 0.2,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  return {
    atlasTexture,
    bumpTexture,
    roughnessTexture,
    emissiveTexture,
    crackTextures,
    opaqueMaterial,
    cutoutMaterial,
    waterMaterial,
    atlasCanvas,
  };
}

const previewCache = new Map<string, string>();

export function clearPreviewCache() {
  previewCache.clear();
}

export function getBlockPreviewUrl(blockId: BlockId, atlasCanvas: HTMLCanvasElement): string {
  const def = getBlockDef(blockId);
  const cacheKey = `${blockId}_${def.name}_${def.particleColor}`;
  if (previewCache.has(cacheKey)) {
    return previewCache.get(cacheKey)!;
  }

  const size = 48;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const drawTilePart = (tileIdx: number, sx: number, sy: number, sw: number, sh: number) => {
    const col = tileIdx % ATLAS_COLS;
    const row = Math.floor(tileIdx / ATLAS_COLS);
    ctx.drawImage(
      atlasCanvas,
      col * TILE_SIZE,
      row * TILE_SIZE,
      TILE_SIZE,
      TILE_SIZE,
      sx,
      sy,
      sw,
      sh,
    );
  };

  // Authentic Minecraft flat 2D item sprite for plants/torches
  if (def.isPlant) {
    drawTilePart(def.tiles.top, 4, 4, 40, 40);
    const url = c.toDataURL();
    previewCache.set(cacheKey, url);
    void BLOCKS;
    return url;
  }

  // Low-profile isometric bed preview so Red Bed looks like a real Minecraft bed item
  if (blockId === BlockId.RED_BED) {
    ctx.save();
    ctx.translate(24, 14);
    ctx.transform(1, 0.5, -1, 0.5, 0, 0);
    drawTilePart(def.tiles.top, 0, 0, 16, 16);
    ctx.restore();

    ctx.save();
    ctx.translate(8, 22);
    ctx.transform(1, 0.5, 0, 0.65, 0, 0);
    drawTilePart(def.tiles.front ?? def.tiles.side, 0, 0, 16, 16);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, 0, 16, 16);
    ctx.restore();

    ctx.save();
    ctx.translate(24, 30);
    ctx.transform(1, -0.5, 0, 0.65, 0, 0);
    drawTilePart(def.tiles.side, 0, 0, 16, 16);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, 0, 16, 16);
    ctx.restore();

    const url = c.toDataURL();
    previewCache.set(cacheKey, url);
    void BLOCKS;
    return url;
  }

  ctx.save();
  ctx.translate(24, 6);
  ctx.transform(1, 0.5, -1, 0.5, 0, 0);
  drawTilePart(def.tiles.top, 0, 0, 16, 16);
  ctx.restore();

  ctx.save();
  ctx.translate(8, 14);
  ctx.transform(1, 0.5, 0, 1.15, 0, 0);
  drawTilePart(def.tiles.front ?? def.tiles.side, 0, 0, 16, 16);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, 0, 16, 16);
  ctx.restore();

  ctx.save();
  ctx.translate(24, 22);
  ctx.transform(1, -0.5, 0, 1.15, 0, 0);
  drawTilePart(def.tiles.side, 0, 0, 16, 16);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(0, 0, 16, 16);
  ctx.restore();

  const url = c.toDataURL();
  previewCache.set(cacheKey, url);
  void BLOCKS;
  return url;
}

const appleIconCache = new Map<string, string>();

/**
 * Generates an authentic 16x16 Minecraft Red Apple item sprite data URL.
 */
export function getAppleItemIconUrl(): string {
  const cached = appleIconCache.get('apple_mc16');
  if (cached) return cached;

  const APPLE_16 = [
    '......###.......',
    '.....#GGG#......',
    '......##G##.....',
    '....####B####...',
    '...#RRRRBRRRR#..',
    '..#RRRRRBRRRRR#.',
    '.#RRRWWWRRRRRRD#',
    '.#RRRWWRRRRRRRD#',
    '.#RRRRRRRRRRRRD#',
    '.#RRRRRRRRRRRDD#',
    '.#RRRRRRRRRRRDD#',
    '..#RRRRRRRRRRD#.',
    '..#RRRRRRRRRD#..',
    '...#RRRRRRDD#...',
    '....##RR##DD#...',
    '......##..##....',
  ];

  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const ch = APPLE_16[y][x];
      if (ch === '.') continue;
      ctx.fillStyle =
        ch === '#'
          ? '#1a0a0c'
          : ch === 'G'
          ? '#4ea836'
          : ch === 'B'
          ? '#6d4423'
          : ch === 'W'
          ? '#ff9ea6'
          : ch === 'D'
          ? '#96121b'
          : '#dc1f2c';
      ctx.fillRect(x, y, 1, 1);
    }
  }

  const url = c.toDataURL();
  appleIconCache.set('apple_mc16', url);
  return url;
}
