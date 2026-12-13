import * as THREE from 'three';
import { BlockId, getBlockDef } from './blocks';
import { SeededNoise, hashSeed } from './noise';
import { WorldType } from './storage';
import { ATLAS_COLS, ATLAS_ROWS, VoxelTextureBundle } from './textures';

export const CHUNK_SIZE = 16;
export const CHUNK_HEIGHT = 80;
export const WATER_LEVEL = 14;

export type BiomeId = 'plains' | 'forest' | 'pale_garden' | 'desert' | 'snow_peaks' | 'river';

export interface ChunkMeshes {
  opaque: THREE.Mesh | null;
  cutout: THREE.Mesh | null;
  water: THREE.Mesh | null;
}

export interface ChunkData {
  cx: number;
  cz: number;
  blocks: Uint8Array;
  meshes: ChunkMeshes;
  dirty: boolean;
}

function chunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

function blockKey(wx: number, wy: number, wz: number): string {
  return `${wx},${wy},${wz}`;
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

interface FaceDef {
  dir: [number, number, number];
  shade: number;
  corners: [number, number, number][];
  tileSlot: 'top' | 'side' | 'bottom';
  aoOffsets: [[number, number, number], [number, number, number], [number, number, number]][];
}

const FACES: FaceDef[] = [
  {
    dir: [0, 1, 0],
    shade: 1.0,
    tileSlot: 'top',
    corners: [
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
      [0, 1, 0],
    ],
    aoOffsets: [
      [[-1, 1, 0], [0, 1, 1], [-1, 1, 1]],
      [[1, 1, 0], [0, 1, 1], [1, 1, 1]],
      [[1, 1, 0], [0, 1, -1], [1, 1, -1]],
      [[-1, 1, 0], [0, 1, -1], [-1, 1, -1]],
    ],
  },
  {
    dir: [0, -1, 0],
    shade: 0.6,
    tileSlot: 'bottom',
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
    aoOffsets: [
      [[-1, -1, 0], [0, -1, -1], [-1, -1, -1]],
      [[1, -1, 0], [0, -1, -1], [1, -1, -1]],
      [[1, -1, 0], [0, -1, 1], [1, -1, 1]],
      [[-1, -1, 0], [0, -1, 1], [-1, -1, 1]],
    ],
  },
  {
    dir: [1, 0, 0],
    shade: 0.88,
    tileSlot: 'side',
    corners: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ],
    aoOffsets: [
      [[1, -1, 0], [1, 0, 1], [1, -1, 1]],
      [[1, -1, 0], [1, 0, -1], [1, -1, -1]],
      [[1, 1, 0], [1, 0, -1], [1, 1, -1]],
      [[1, 1, 0], [1, 0, 1], [1, 1, 1]],
    ],
  },
  {
    dir: [-1, 0, 0],
    shade: 0.84,
    tileSlot: 'side',
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
    aoOffsets: [
      [[-1, -1, 0], [-1, 0, -1], [-1, -1, -1]],
      [[-1, -1, 0], [-1, 0, 1], [-1, -1, 1]],
      [[-1, 1, 0], [-1, 0, 1], [-1, 1, 1]],
      [[-1, 1, 0], [-1, 0, -1], [-1, 1, -1]],
    ],
  },
  {
    dir: [0, 0, 1],
    shade: 0.78,
    tileSlot: 'side',
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
    aoOffsets: [
      [[-1, 0, 1], [0, -1, 1], [-1, -1, 1]],
      [[1, 0, 1], [0, -1, 1], [1, -1, 1]],
      [[1, 0, 1], [0, 1, 1], [1, 1, 1]],
      [[-1, 0, 1], [0, 1, 1], [-1, 1, 1]],
    ],
  },
  {
    dir: [0, 0, -1],
    shade: 0.74,
    tileSlot: 'side',
    corners: [
      [1, 0, 0],
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
    aoOffsets: [
      [[1, 0, -1], [0, -1, -1], [1, -1, -1]],
      [[-1, 0, -1], [0, -1, -1], [-1, -1, -1]],
      [[-1, 0, -1], [0, 1, -1], [-1, 1, -1]],
      [[1, 0, -1], [0, 1, -1], [1, 1, -1]],
    ],
  },
];

const AO_CURVE = [0.46, 0.68, 0.85, 1.0];

class MeshBuffers {
  positions: number[] = [];
  normals: number[] = [];
  uvs: number[] = [];
  colors: number[] = [];
  indices: number[] = [];
  vertexCount = 0;

  pushQuad(
    wx: number,
    wy: number,
    wz: number,
    face: FaceDef,
    tileIdx: number,
    aoLevels: [number, number, number, number],
    brightness: number,
    waterTopDrop = false,
  ) {
    const col = tileIdx % ATLAS_COLS;
    const row = Math.floor(tileIdx / ATLAS_COLS);
    const epsU = 0.0025;
    const epsV = 0.0025;
    const u0 = col / ATLAS_COLS + epsU;
    const u1 = (col + 1) / ATLAS_COLS - epsU;
    const v1 = 1 - row / ATLAS_ROWS - epsV;
    const v0 = 1 - (row + 1) / ATLAS_ROWS + epsV;

    const uvCoords: [number, number][] = [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ];

    for (let i = 0; i < 4; i++) {
      const c = face.corners[i];
      const yOffset = waterTopDrop && c[1] === 1 ? -0.14 : 0;
      this.positions.push(wx + c[0], wy + c[1] + yOffset, wz + c[2]);
      this.normals.push(face.dir[0], face.dir[1], face.dir[2]);
      this.uvs.push(uvCoords[i][0], uvCoords[i][1]);

      const shade = face.shade * AO_CURVE[aoLevels[i]] * brightness;
      this.colors.push(shade, shade, shade);
    }

    const base = this.vertexCount;
    if (aoLevels[0] + aoLevels[2] > aoLevels[1] + aoLevels[3]) {
      this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    } else {
      this.indices.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
    }
    this.vertexCount += 4;
  }

  pushCrossPlant(wx: number, wy: number, wz: number, tileIdx: number, brightness = 0.96) {
    const col = tileIdx % ATLAS_COLS;
    const row = Math.floor(tileIdx / ATLAS_COLS);
    const epsU = 0.0025;
    const epsV = 0.0025;
    const u0 = col / ATLAS_COLS + epsU;
    const u1 = (col + 1) / ATLAS_COLS - epsU;
    const v1 = 1 - row / ATLAS_ROWS - epsV;
    const v0 = 1 - (row + 1) / ATLAS_ROWS + epsV;

    const planes: [[number, number, number][], [number, number, number]][] = [
      [
        [
          [0.14, 0, 0.14],
          [0.86, 0, 0.86],
          [0.86, 0.94, 0.86],
          [0.14, 0.94, 0.14],
        ],
        [0.707, 0.2, -0.707],
      ],
      [
        [
          [0.14, 0, 0.86],
          [0.86, 0, 0.14],
          [0.86, 0.94, 0.14],
          [0.14, 0.94, 0.86],
        ],
        [0.707, 0.2, 0.707],
      ],
    ];

    const uvs: [number, number][] = [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ];

    for (const [verts, norm] of planes) {
      for (let i = 0; i < 4; i++) {
        this.positions.push(wx + verts[i][0], wy + verts[i][1], wz + verts[i][2]);
        this.normals.push(norm[0], norm[1], norm[2]);
        this.uvs.push(uvs[i][0], uvs[i][1]);
        this.colors.push(brightness, brightness, brightness);
      }
      const base = this.vertexCount;
      this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      this.vertexCount += 4;
    }
  }

  toGeometry(): THREE.BufferGeometry | null {
    if (this.vertexCount === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geo.setIndex(this.indices);
    geo.computeBoundingSphere();
    return geo;
  }
}

export class VoxelWorld {
  public seedStr: string;
  private noise: SeededNoise;
  private caveNoise: SeededNoise;
  private biomeNoise: SeededNoise;
  private moistureNoise: SeededNoise;
  private riverNoise: SeededNoise;
  private chunks = new Map<string, ChunkData>();
  private edits = new Map<string, BlockId>();
  private scene: THREE.Scene;
  private textures: VoxelTextureBundle;
  private worldGroup = new THREE.Group();
  private cabinOrigin: { x: number; y: number; z: number } | null = null;
  private worldType: WorldType;
  private bonusChest: boolean;

  constructor(
    scene: THREE.Scene,
    textures: VoxelTextureBundle,
    seedStr = 'Nusantara',
    savedEdits?: Record<string, number>,
    worldType: WorldType = 'default',
    bonusChest = false,
  ) {
    this.scene = scene;
    this.textures = textures;
    this.seedStr = seedStr;
    this.worldType = worldType;
    this.bonusChest = bonusChest;
    const seedNum = hashSeed(seedStr);
    this.noise = new SeededNoise(seedNum);
    this.caveNoise = new SeededNoise(seedNum ^ 0x9e3779b9);
    this.biomeNoise = new SeededNoise(seedNum ^ 0x85ebca6b);
    this.moistureNoise = new SeededNoise(seedNum ^ 0xc2b2ae35);
    this.riverNoise = new SeededNoise(seedNum ^ 0x27d4eb2f);

    if (savedEdits) {
      for (const [k, v] of Object.entries(savedEdits)) {
        this.edits.set(k, v as BlockId);
      }
    }

    this.scene.add(this.worldGroup);
    this.planStarterCabin();
  }

  private planStarterCabin() {
    if (this.worldType === 'superflat') {
      this.cabinOrigin = null;
      return;
    }
    // Find a dry spot in chunk (0, 0) for an authentic Minecraft Plains Village house
    const cx = 7;
    const cz = 7;
    const h = this.getTerrainHeight(cx, cz);
    if (h > WATER_LEVEL + 1 && h < 42) {
      this.cabinOrigin = { x: cx - 2, y: h, z: cz - 2 };
    }
  }

  public getEditsObject(): Record<string, number> {
    const out: Record<string, number> = {};
    this.edits.forEach((v, k) => {
      out[k] = v;
    });
    return out;
  }

  private getRiverFactor(wx: number, wz: number): number {
    if (this.worldType === 'superflat') return 1.0;
    // Keep spawn chunk (0, 0) safe from deep river carving
    if (wx >= -4 && wx <= 19 && wz >= -4 && wz <= 19) return 1.0;
    const warp = this.biomeNoise.noise2D(wx * 0.015, wz * 0.015) * 8;
    const val = Math.abs(this.riverNoise.fbm2D((wx + warp) * 0.0055, (wz - warp) * 0.0055, 2, 0.5, 2.0));
    return val;
  }

  public getBiomeAt(wx: number, wz: number, h?: number): BiomeId {
    if (this.worldType === 'superflat') return 'plains';
    const riverVal = this.getRiverFactor(wx, wz);
    if (riverVal < 0.052) return 'river';

    const temp = this.biomeNoise.fbm2D(wx * 0.0065 + 300, wz * 0.0065 - 200, 2, 0.5, 2.0);
    const moist = this.moistureNoise.fbm2D(wx * 0.007 - 150, wz * 0.007 + 260, 2, 0.5, 2.0);
    const elev = h ?? this.getTerrainHeight(wx, wz);

    if (elev >= (this.worldType === 'amplified' ? 38 : 30) || temp < -0.32) return 'snow_peaks';
    if (temp > 0.2 && moist < 0.08) return 'desert';
    if (temp < -0.1 && moist > 0.14) return 'pale_garden';
    if (moist > 0.06) return 'forest';
    return 'plains';
  }

  public getTerrainHeight(wx: number, wz: number): number {
    if (this.worldType === 'superflat') {
      return 11;
    }

    const continent = this.noise.fbm2D(wx * 0.0075, wz * 0.0075, 4, 0.5, 2.0);
    const detail = this.noise.fbm2D(wx * 0.03 + 120, wz * 0.03 - 80, 3, 0.45, 2.1);
    const ridgeRaw = Math.abs(this.biomeNoise.noise2D(wx * 0.012 - 40, wz * 0.012 + 70));

    let h = 17 + continent * 14 + detail * 4.5;
    if (ridgeRaw > 0.36) {
      h += (ridgeRaw - 0.36) * (this.worldType === 'amplified' ? 76 : 44);
    }
    if (this.worldType === 'amplified') {
      const ampPeak = this.noise.fbm2D(wx * 0.016 - 200, wz * 0.016 + 150, 3, 0.52, 2.0);
      if (ampPeak > 0.1) {
        h += (ampPeak - 0.1) * 34;
      }
      // Keep spawn area gentle enough for safe starting village
      if (wx >= 0 && wx <= 15 && wz >= 0 && wz <= 15) {
        h = Math.min(h, 24);
      }
    }

    // Smooth meandering Minecraft rivers carved to bed below WATER_LEVEL
    const riverVal = this.getRiverFactor(wx, wz);
    if (riverVal < 0.075) {
      const t = THREE.MathUtils.clamp((0.075 - riverVal) / 0.045, 0, 1);
      const riverBed = WATER_LEVEL - 3.5;
      h = h * (1 - t) + riverBed * t;
    }

    return Math.max(4, Math.min(CHUNK_HEIGHT - 12, Math.floor(h)));
  }

  private generateChunkBlocks(cx: number, cz: number): Uint8Array {
    const blocks = new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);
    const baseX = cx * CHUNK_SIZE;
    const baseZ = cz * CHUNK_SIZE;

    const heights = new Int16Array(CHUNK_SIZE * CHUNK_SIZE);
    const biomes: BiomeId[] = new Array(CHUNK_SIZE * CHUNK_SIZE);

    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wx = baseX + lx;
        const wz = baseZ + lz;
        const h = this.getTerrainHeight(wx, wz);
        heights[lx * CHUNK_SIZE + lz] = h;
        const biome = this.getBiomeAt(wx, wz, h);
        biomes[lx * CHUNK_SIZE + lz] = biome;

        // Steep slope detector for authentic exposed Minecraft stone cliffs
        const hN = this.getTerrainHeight(wx, wz - 1);
        const hS = this.getTerrainHeight(wx, wz + 1);
        const hE = this.getTerrainHeight(wx + 1, wz);
        const hW = this.getTerrainHeight(wx - 1, wz);
        const maxSlope = Math.max(
          Math.abs(h - hN),
          Math.abs(h - hS),
          Math.abs(h - hE),
          Math.abs(h - hW),
        );
        const isSteepCliff = maxSlope >= 3 || (h >= 29 && maxSlope >= 2);
        const isDesert = biome === 'desert';
        const isSnowPeak = biome === 'snow_peaks';
        const isPaleGarden = biome === 'pale_garden';
        const isShore = h <= WATER_LEVEL + 1;

        for (let y = 0; y < CHUNK_HEIGHT; y++) {
          let block = BlockId.AIR;

          if (this.worldType === 'superflat') {
            if (y === 0) block = BlockId.BEDROCK;
            else if (y <= 10) block = BlockId.DIRT;
            else if (y === 11) block = BlockId.GRASS;
            blocks[(y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx] = block;
            continue;
          }

          if (y === 0 || (y <= 2 && this.noise.hash2D(wx + y * 13, wz - y * 7) < (y === 1 ? 0.55 : 0.25))) {
            block = BlockId.BEDROCK;
          } else if (y <= h) {
            if (isSteepCliff && !isDesert && y >= h - 3) {
              block = BlockId.STONE;
            } else if (y === h) {
              if (isShore || (isDesert && h < 34)) {
                block = BlockId.SAND;
              } else if (isSnowPeak && h >= 28) {
                block = BlockId.SNOW;
              } else if (isPaleGarden && this.noise.hash2D(wx * 3, wz * 3) > 0.85) {
                block = BlockId.MOSSY_COBBLE;
              } else {
                block = BlockId.GRASS;
              }
            } else if (y >= h - 3) {
              if (isShore || (isDesert && h < 34)) {
                block = BlockId.SAND;
              } else {
                block = BlockId.DIRT;
              }
            } else {
              block = BlockId.STONE;
              // Realistic Minecraft depth-layered ore generation
              const oreA = this.caveNoise.noise3D(wx * 0.2, y * 0.2, wz * 0.2);
              const oreB = this.moistureNoise.noise3D(wx * 0.24 + 40, y * 0.24, wz * 0.24 - 40);
              if (y >= 2 && y <= 6 && oreA > 0.55) {
                block = BlockId.OBSIDIAN;
              } else if (y <= 11 && oreA > 0.48 && oreB > 0.1) {
                block = BlockId.DIAMOND_ORE;
              } else if (y <= 17 && oreB < -0.46) {
                block = BlockId.GOLD_ORE;
              } else if (y <= 34 && oreA > 0.41) {
                block = BlockId.IRON_ORE;
              } else if (y >= 8 && y <= 40 && oreB > 0.36 && oreB <= 0.43) {
                block = BlockId.COPPER_ORE;
              } else if (oreA < -0.37) {
                block = BlockId.COAL_ORE;
              }
            }

            // 3D Carved Minecraft caves (can open to surface slopes!)
            if (y > 2 && y <= h) {
              const c1 = this.caveNoise.noise3D(wx * 0.055, y * 0.08, wz * 0.055);
              const c2 = this.noise.noise3D(wx * 0.068 + 50, y * 0.088, wz * 0.068 + 50);
              const isNearWater = y >= WATER_LEVEL - 2 && (h <= WATER_LEVEL + 2 || biome === 'river');
              if (!isNearWater && Math.abs(c1) < 0.075 && Math.abs(c2) < 0.095) {
                block = BlockId.AIR;
              }
            }
          } else if (y <= WATER_LEVEL) {
            block = BlockId.WATER;
          }

          blocks[(y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx] = block;
        }
      }
    }

    const setLocal = (lx: number, y: number, lz: number, id: BlockId) => {
      if (lx >= 0 && lx < CHUNK_SIZE && lz >= 0 && lz < CHUNK_SIZE && y >= 1 && y < CHUNK_HEIGHT) {
        blocks[(y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx] = id;
      }
    };

    // Starter Plains Village House + Village Well in chunk (0, 0)
    if (cx === 0 && cz === 0 && this.cabinOrigin) {
      const { x: ox, y: oy, z: oz } = this.cabinOrigin;

      // 5x5 Village Cottage with pitched gabled roof
      for (let dx = 0; dx < 5; dx++) {
        for (let dz = 0; dz < 5; dz++) {
          const lx = ox + dx;
          const lz = oz + dz;
          for (let fy = oy - 3; fy <= oy; fy++) {
            setLocal(lx, fy, lz, BlockId.COBBLESTONE);
          }
          for (let dy = 1; dy <= 6; dy++) {
            const y = oy + dy;
            const isEdge = dx === 0 || dx === 4 || dz === 0 || dz === 4;
            const isCorner = (dx === 0 || dx === 4) && (dz === 0 || dz === 4);
            const isDoor = dx === 2 && dz === 0 && (dy === 1 || dy === 2);

            if (dy === 4) {
              setLocal(lx, y, lz, BlockId.PLANKS);
            } else if (dy === 5) {
              if (dz >= 1 && dz <= 3) setLocal(lx, y, lz, BlockId.BRICK);
              else setLocal(lx, y, lz, BlockId.AIR);
            } else if (dy === 6) {
              if (dz === 2 && dx >= 1 && dx <= 3) setLocal(lx, y, lz, BlockId.BRICK);
              else setLocal(lx, y, lz, BlockId.AIR);
            } else if (isDoor) {
              setLocal(lx, y, lz, BlockId.AIR);
            } else if (isCorner) {
              setLocal(lx, y, lz, BlockId.WOOD);
            } else if (isEdge) {
              if (dy === 2 && (dx === 2 || dz === 2)) {
                setLocal(lx, y, lz, BlockId.GLASS);
              } else {
                setLocal(lx, y, lz, BlockId.PLANKS);
              }
            } else {
              setLocal(lx, y, lz, BlockId.AIR);
            }
          }
        }
      }
      setLocal(ox + 2, oy + 3, oz + 2, BlockId.GLOWSTONE);
      setLocal(ox + 1, oy + 1, oz + 3, BlockId.CRAFTING_TABLE);
      setLocal(ox + 2, oy + 1, oz + 3, BlockId.FURNACE);
      setLocal(ox + 3, oy + 1, oz + 3, BlockId.CHEST);
      setLocal(ox + 3, oy + 1, oz + 1, BlockId.RED_BED);
      setLocal(ox + 1, oy + 1, oz + 1, BlockId.BOOKSHELF);
      setLocal(ox + 1, oy + 2, oz + 1, BlockId.BOOKSHELF);
      setLocal(ox + 2, oy, oz - 1, BlockId.MOSSY_COBBLE);
      setLocal(ox + 3, oy + 2, oz - 1, BlockId.TORCH);
      setLocal(ox + 1, oy + 1, oz - 1, BlockId.JACK_O_LANTERN);

      // Village Well right nearby at (lx=11..13, lz=11..13)
      const wx0 = 11;
      const wz0 = 11;
      const wy0 = heights[12 * CHUNK_SIZE + 12];
      if (wy0 > WATER_LEVEL + 1 && wy0 < 30) {
        for (let dx = 0; dx < 3; dx++) {
          for (let dz = 0; dz < 3; dz++) {
            const isCenter = dx === 1 && dz === 1;
            const isCorner = (dx === 0 || dx === 2) && (dz === 0 || dz === 2);
            for (let fy = wy0 - 3; fy <= wy0; fy++) {
              setLocal(wx0 + dx, fy, wz0 + dz, isCenter ? BlockId.WATER : BlockId.COBBLESTONE);
            }
            setLocal(wx0 + dx, wy0 + 1, wz0 + dz, isCenter ? BlockId.AIR : BlockId.COBBLESTONE);
            if (isCorner) {
              setLocal(wx0 + dx, wy0 + 2, wz0 + dz, BlockId.WOOD);
              setLocal(wx0 + dx, wy0 + 3, wz0 + dz, BlockId.WOOD);
            }
            setLocal(wx0 + dx, wy0 + 4, wz0 + dz, BlockId.PLANKS);
          }
        }
      }
      // Clear safe spawn landing pad right in front of cottage door
      const spawnLx = ox + 2;
      const spawnLz = oz - 2;
      const spawnGroundY = Math.max(oy, heights[spawnLx * CHUNK_SIZE + spawnLz]);
      for (let sy = spawnGroundY + 1; sy <= spawnGroundY + 3; sy++) {
        setLocal(spawnLx, sy, spawnLz, BlockId.AIR);
      }

      // Authentic Minecraft Bonus Chest + 4 Torches beside spawn if enabled
      if (this.bonusChest) {
        const bx = ox + 4;
        const bz = oz - 2;
        const bh = heights[bx * CHUNK_SIZE + bz];
        setLocal(bx, bh, bz, BlockId.GRASS);
        setLocal(bx, bh + 1, bz, BlockId.CHEST);
        setLocal(bx - 1, bh + 1, bz, BlockId.TORCH);
        setLocal(bx + 1, bh + 1, bz, BlockId.TORCH);
      }
    } else if (cx === 0 && cz === 0 && this.worldType === 'superflat') {
      if (this.bonusChest) {
        setLocal(10, 12, 8, BlockId.CHEST);
        setLocal(9, 12, 8, BlockId.TORCH);
        setLocal(11, 12, 8, BlockId.TORCH);
      }
    } else if (this.worldType !== 'superflat') {
      // Deterministic Overworld Landmarks in exploration chunks (kept strictly inside chunk 4..11)
      const structRoll = this.noise.hash2D(cx * 31 + 7, cz * 17 - 13);
      const centerBiome = biomes[8 * CHUNK_SIZE + 8];
      const ch = heights[8 * CHUNK_SIZE + 8];

      if (ch > WATER_LEVEL + 1 && ch < 36) {
        if (structRoll > 0.962 && (centerBiome === 'plains' || centerBiome === 'forest')) {
          // Ruined Nether Portal (Obsidian arch + Gold Block + Mossy Cobble + Resin/Glowstone + Chest)
          for (let dx = 5; dx <= 10; dx++) {
            for (let dz = 6; dz <= 9; dz++) {
              for (let fy = ch - 2; fy <= ch; fy++) {
                setLocal(dx, fy, dz, (dx + dz) % 2 === 0 ? BlockId.MOSSY_COBBLE : BlockId.CHISELED_TUFF);
              }
              for (let dy = 1; dy <= 5; dy++) setLocal(dx, ch + dy, dz, BlockId.AIR);
            }
          }
          for (let dx = 6; dx <= 9; dx++) setLocal(dx, ch + 1, 7, BlockId.OBSIDIAN);
          setLocal(6, ch + 2, 7, BlockId.OBSIDIAN);
          setLocal(6, ch + 3, 7, BlockId.OBSIDIAN);
          setLocal(6, ch + 4, 7, BlockId.OBSIDIAN);
          setLocal(7, ch + 4, 7, BlockId.OBSIDIAN);
          setLocal(9, ch + 2, 7, BlockId.OBSIDIAN);
          setLocal(9, ch + 3, 7, BlockId.GOLD_BLOCK);
          setLocal(8, ch + 1, 8, BlockId.CHEST);
          setLocal(7, ch + 1, 8, BlockId.RESIN_BRICK);
        } else if (structRoll < 0.036 && (centerBiome === 'forest' || centerBiome === 'pale_garden')) {
          // 2026 Trial Chamber Surface Ruin (Chiseled Tuff + Copper Block + Copper Bulb + Crafter + Chest)
          for (let dx = 5; dx <= 10; dx++) {
            for (let dz = 5; dz <= 10; dz++) {
              for (let fy = ch - 2; fy <= ch; fy++) {
                setLocal(
                  dx,
                  fy,
                  dz,
                  (dx + dz) % 3 === 0 ? BlockId.COPPER_BLOCK : BlockId.CHISELED_TUFF,
                );
              }
              for (let dy = 1; dy <= 4; dy++) setLocal(dx, ch + dy, dz, BlockId.AIR);
            }
          }
          for (const [px, pz] of [
            [5, 5],
            [10, 5],
            [5, 10],
            [10, 10],
          ]) {
            setLocal(px, ch + 1, pz, BlockId.CHISELED_TUFF);
            setLocal(px, ch + 2, pz, BlockId.COPPER_BLOCK);
            setLocal(px, ch + 3, pz, BlockId.COPPER_BULB);
          }
          setLocal(7, ch + 1, 7, BlockId.CRAFTER);
          setLocal(8, ch + 1, 7, BlockId.CHEST);
          setLocal(7, ch + 1, 8, BlockId.SOUL_LANTERN);
        } else if (structRoll > 0.945 && centerBiome === 'desert') {
          // Desert Oasis Well & Gold Shrine
          for (let dx = 6; dx <= 9; dx++) {
            for (let dz = 6; dz <= 9; dz++) {
              const inner = dx >= 7 && dx <= 8 && dz >= 7 && dz <= 8;
              setLocal(dx, ch, dz, inner ? BlockId.WATER : BlockId.CHISELED_TUFF);
              setLocal(dx, ch - 1, dz, BlockId.CHISELED_TUFF);
              for (let dy = 1; dy <= 4; dy++) setLocal(dx, ch + dy, dz, BlockId.AIR);
            }
          }
          setLocal(6, ch + 1, 6, BlockId.CHISELED_TUFF);
          setLocal(9, ch + 1, 6, BlockId.CHISELED_TUFF);
          setLocal(6, ch + 1, 9, BlockId.CHISELED_TUFF);
          setLocal(9, ch + 1, 9, BlockId.CHISELED_TUFF);
          setLocal(7, ch + 2, 7, BlockId.GOLD_BLOCK);
          setLocal(6, ch + 1, 7, BlockId.CHEST);
        }
      }
    }

    // Biome-driven Minecraft Trees, Sugar Cane, Pumpkins, Tall Grass, and Flowers (skipped in Superflat)
    if (this.worldType !== 'superflat') {
    for (let lx = 2; lx < CHUNK_SIZE - 2; lx++) {
      for (let lz = 2; lz < CHUNK_SIZE - 2; lz++) {
        const wx = baseX + lx;
        const wz = baseZ + lz;
        if (cx === 0 && cz === 0 && this.cabinOrigin) {
          if (
            (wx >= this.cabinOrigin.x - 2 &&
              wx <= this.cabinOrigin.x + 6 &&
              wz >= this.cabinOrigin.z - 2 &&
              wz <= this.cabinOrigin.z + 6) ||
            (lx >= 10 && lx <= 14 && lz >= 10 && lz <= 14)
          ) {
            continue;
          }
        }

        const h = heights[lx * CHUNK_SIZE + lz];
        const surface = blocks[(h * CHUNK_SIZE + lz) * CHUNK_SIZE + lx];
        const above = h + 1 < CHUNK_HEIGHT ? blocks[((h + 1) * CHUNK_SIZE + lz) * CHUNK_SIZE + lx] : BlockId.STONE;
        if (above !== BlockId.AIR) continue;

        const biome = biomes[lx * CHUNK_SIZE + lz];
        const roll = this.noise.hash2D(wx, wz);

        // Sugar Cane on shoreline sand next to water
        if (surface === BlockId.SAND && h === WATER_LEVEL + 1 && roll > 0.945) {
          const adjWater =
            blocks[(WATER_LEVEL * CHUNK_SIZE + lz) * CHUNK_SIZE + (lx - 1)] === BlockId.WATER ||
            blocks[(WATER_LEVEL * CHUNK_SIZE + lz) * CHUNK_SIZE + (lx + 1)] === BlockId.WATER ||
            blocks[(WATER_LEVEL * CHUNK_SIZE + (lz - 1)) * CHUNK_SIZE + lx] === BlockId.WATER ||
            blocks[(WATER_LEVEL * CHUNK_SIZE + (lz + 1)) * CHUNK_SIZE + lx] === BlockId.WATER;
          if (adjWater) {
            const caneH = 2 + Math.floor(this.noise.hash2D(wx + 3, wz - 5) * 2);
            for (let cy = 1; cy <= caneH; cy++) {
              setLocal(lx, h + cy, lz, BlockId.SUGAR_CANE);
            }
            continue;
          }
        }

        if (surface === BlockId.GRASS && h > WATER_LEVEL + 1 && h < 31) {
          const treeThreshold =
            biome === 'forest'
              ? 0.962
              : biome === 'pale_garden'
              ? 0.958
              : biome === 'plains'
              ? 0.991
              : 0.985;

          if (roll > treeThreshold) {
            const variantRoll = this.noise.hash2D(wx + 5, wz + 5);
            const isPale = biome === 'pale_garden' || (biome === 'forest' && variantRoll > 0.88);
            const isBirch = !isPale && (biome === 'forest' ? variantRoll > 0.45 : variantRoll > 0.7);
            const trunkId = isPale
              ? BlockId.PALE_WOOD
              : isBirch
              ? BlockId.BIRCH_WOOD
              : BlockId.WOOD;
            const leafId = isPale ? BlockId.PALE_LEAVES : BlockId.LEAVES;
            const trunkH = 4 + Math.floor(this.noise.hash2D(wx + 17, wz - 9) * 3);
            for (let ty = 1; ty <= trunkH; ty++) {
              setLocal(lx, h + ty, lz, trunkId);
            }
            const topY = h + trunkH;
            for (let dy = -2; dy <= 2; dy++) {
              const radius = dy === 2 ? 1 : 2;
              for (let dx = -radius; dx <= radius; dx++) {
                for (let dz = -radius; dz <= radius; dz++) {
                  if (
                    Math.abs(dx) === radius &&
                    Math.abs(dz) === radius &&
                    (dy === 2 || Math.abs(dx + dz) % 2 === 0)
                  ) {
                    continue;
                  }
                  const tx = lx + dx;
                  const tz = lz + dz;
                  const ty = topY + dy;
                  if (tx >= 0 && tx < CHUNK_SIZE && tz >= 0 && tz < CHUNK_SIZE && ty < CHUNK_HEIGHT) {
                    const idx = (ty * CHUNK_SIZE + tz) * CHUNK_SIZE + tx;
                    if (blocks[idx] === BlockId.AIR) {
                      blocks[idx] = leafId;
                    }
                  }
                }
              }
            }
          } else if (roll < 0.0035) {
            setLocal(lx, h + 1, lz, BlockId.JACK_O_LANTERN);
          } else if (biome === 'plains' || biome === 'forest') {
            // Natural Minecraft meadows: Tall Grass, Poppy, and Dandelion
            const floraNoise = this.moistureNoise.noise2D(wx * 0.14, wz * 0.14);
            if (roll > 0.82 && roll <= treeThreshold) {
              setLocal(lx, h + 1, lz, BlockId.TALL_GRASS);
            } else if (floraNoise > 0.25 && roll > 0.72 && roll <= 0.79) {
              setLocal(lx, h + 1, lz, roll > 0.755 ? BlockId.POPPY : BlockId.DANDELION);
            }
          }
        }
      }
    }
    }

    // Apply persisted edits
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wx = baseX + lx;
        const wz = baseZ + lz;
        for (let y = 0; y < CHUNK_HEIGHT; y++) {
          const edited = this.edits.get(blockKey(wx, y, wz));
          if (edited !== undefined) {
            blocks[(y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx] = edited;
          }
        }
      }
    }

    return blocks;
  }

  public ensureChunk(cx: number, cz: number): ChunkData {
    const key = chunkKey(cx, cz);
    let chunk = this.chunks.get(key);
    if (!chunk) {
      chunk = {
        cx,
        cz,
        blocks: this.generateChunkBlocks(cx, cz),
        meshes: { opaque: null, cutout: null, water: null },
        dirty: true,
      };
      this.chunks.set(key, chunk);
    }
    return chunk;
  }

  public getBlock(wx: number, wy: number, wz: number): BlockId {
    if (wy < 0 || wy >= CHUNK_HEIGHT) return BlockId.AIR;
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const chunk = this.chunks.get(chunkKey(cx, cz));
    if (!chunk) {
      const edited = this.edits.get(blockKey(wx, wy, wz));
      if (edited !== undefined) return edited;
      const h = this.getTerrainHeight(wx, wz);
      if (wy === 0) return BlockId.BEDROCK;
      if (wy <= h) return BlockId.STONE;
      if (wy <= WATER_LEVEL) return BlockId.WATER;
      return BlockId.AIR;
    }
    const lx = mod(wx, CHUNK_SIZE);
    const lz = mod(wz, CHUNK_SIZE);
    return chunk.blocks[(wy * CHUNK_SIZE + lz) * CHUNK_SIZE + lx] as BlockId;
  }

  public setBlock(wx: number, wy: number, wz: number, blockId: BlockId) {
    if (wy < 1 || wy >= CHUNK_HEIGHT) return;
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const chunk = this.ensureChunk(cx, cz);
    const lx = mod(wx, CHUNK_SIZE);
    const lz = mod(wz, CHUNK_SIZE);

    chunk.blocks[(wy * CHUNK_SIZE + lz) * CHUNK_SIZE + lx] = blockId;
    chunk.dirty = true;
    this.edits.set(blockKey(wx, wy, wz), blockId);

    if (lx === 0) this.markDirty(cx - 1, cz);
    if (lx === CHUNK_SIZE - 1) this.markDirty(cx + 1, cz);
    if (lz === 0) this.markDirty(cx, cz - 1);
    if (lz === CHUNK_SIZE - 1) this.markDirty(cx, cz + 1);
  }

  public markAllDirty() {
    for (const chunk of this.chunks.values()) {
      chunk.dirty = true;
    }
  }

  private markDirty(cx: number, cz: number) {
    const c = this.chunks.get(chunkKey(cx, cz));
    if (c) c.dirty = true;
  }

  private isOpaqueForAO(wx: number, wy: number, wz: number): number {
    const b = this.getBlock(wx, wy, wz);
    const def = getBlockDef(b);
    return def.solid && !def.transparent ? 1 : 0;
  }

  public findNearestEmissiveLights(
    px: number,
    py: number,
    pz: number,
    maxResults = 3,
  ): { x: number; y: number; z: number; color: string }[] {
    const found: { x: number; y: number; z: number; distSq: number; color: string }[] = [];
    const r = 12;
    const minX = Math.floor(px - r);
    const maxX = Math.floor(px + r);
    const minY = Math.max(1, Math.floor(py - 8));
    const maxY = Math.min(CHUNK_HEIGHT - 1, Math.floor(py + 8));
    const minZ = Math.floor(pz - r);
    const maxZ = Math.floor(pz + r);

    for (let x = minX; x <= maxX; x++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let y = minY; y <= maxY; y++) {
          const b = this.getBlock(x, y, z);
          if (b === BlockId.AIR) continue;
          const def = getBlockDef(b);
          if (def.emissive) {
            const dx = x + 0.5 - px;
            const dy = y + 0.5 - py;
            const dz = z + 0.5 - pz;
            found.push({
              x: x + 0.5,
              y: y + 0.5,
              z: z + 0.5,
              distSq: dx * dx + dy * dy + dz * dz,
              color: def.particleColor,
            });
          }
        }
      }
    }
    found.sort((a, b) => a.distSq - b.distSq);
    return found.slice(0, maxResults);
  }

  private rebuildChunkMesh(chunk: ChunkData) {
    chunk.dirty = false;

    const disposeMesh = (mesh: THREE.Mesh | null) => {
      if (mesh) {
        this.worldGroup.remove(mesh);
        mesh.geometry.dispose();
      }
    };
    disposeMesh(chunk.meshes.opaque);
    disposeMesh(chunk.meshes.cutout);
    disposeMesh(chunk.meshes.water);
    chunk.meshes.opaque = null;
    chunk.meshes.cutout = null;
    chunk.meshes.water = null;

    const opaqueBuf = new MeshBuffers();
    const cutoutBuf = new MeshBuffers();
    const waterBuf = new MeshBuffers();

    const baseX = chunk.cx * CHUNK_SIZE;
    const baseZ = chunk.cz * CHUNK_SIZE;

    for (let y = 0; y < CHUNK_HEIGHT; y++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const blockId = chunk.blocks[(y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx] as BlockId;
          if (blockId === BlockId.AIR) continue;

          const def = getBlockDef(blockId);
          const wx = baseX + lx;
          const wz = baseZ + lz;

          if (def.isPlant) {
            cutoutBuf.pushCrossPlant(wx, y, wz, def.tiles.top, def.emissive ? 1.35 : 0.96);
            continue;
          }

          const isWater = blockId === BlockId.WATER;
          const isCutout =
            blockId === BlockId.LEAVES ||
            blockId === BlockId.PALE_LEAVES ||
            blockId === BlockId.GLASS;
          const targetBuf = isWater ? waterBuf : isCutout ? cutoutBuf : opaqueBuf;

          for (let f = 0; f < FACES.length; f++) {
            const face = FACES[f];
            const nx = wx + face.dir[0];
            const ny = y + face.dir[1];
            const nz = wz + face.dir[2];

            const neighborId = this.getBlock(nx, ny, nz);
            const neighborDef = getBlockDef(neighborId);

            if (isWater) {
              if (neighborId === BlockId.WATER || !neighborDef.transparent) continue;
            } else if (blockId === BlockId.GLASS) {
              if (neighborId === BlockId.GLASS || !neighborDef.transparent) continue;
            } else {
              if (!neighborDef.transparent) continue;
            }

            const tileIdx =
              face.dir[2] === 1 && def.tiles.front !== undefined
                ? def.tiles.front
                : def.tiles[face.tileSlot];

            const aoLevels: [number, number, number, number] = [3, 3, 3, 3];
            if (!isWater && !def.emissive) {
              for (let c = 0; c < 4; c++) {
                const [s1, s2, corner] = face.aoOffsets[c];
                const b1 = this.isOpaqueForAO(wx + s1[0], y + s1[1], wz + s1[2]);
                const b2 = this.isOpaqueForAO(wx + s2[0], y + s2[1], wz + s2[2]);
                const bc = this.isOpaqueForAO(wx + corner[0], y + corner[1], wz + corner[2]);
                aoLevels[c] = b1 && b2 ? 0 : 3 - (b1 + b2 + bc);
              }
            }

            const waterTopDrop =
              isWater && face.dir[1] === 1 && this.getBlock(wx, y + 1, wz) !== BlockId.WATER;
            const brightness = def.emissive ? 1.35 : 1.0;

            targetBuf.pushQuad(wx, y, wz, face, tileIdx, aoLevels, brightness, waterTopDrop);
          }
        }
      }
    }

    const opaqueGeo = opaqueBuf.toGeometry();
    if (opaqueGeo) {
      const m = new THREE.Mesh(opaqueGeo, this.textures.opaqueMaterial);
      m.castShadow = true;
      m.receiveShadow = true;
      this.worldGroup.add(m);
      chunk.meshes.opaque = m;
    }

    const cutoutGeo = cutoutBuf.toGeometry();
    if (cutoutGeo) {
      const m = new THREE.Mesh(cutoutGeo, this.textures.cutoutMaterial);
      m.castShadow = true;
      m.receiveShadow = true;
      this.worldGroup.add(m);
      chunk.meshes.cutout = m;
    }

    const waterGeo = waterBuf.toGeometry();
    if (waterGeo) {
      const m = new THREE.Mesh(waterGeo, this.textures.waterMaterial);
      m.receiveShadow = true;
      m.renderOrder = 2;
      this.worldGroup.add(m);
      chunk.meshes.water = m;
    }
  }

  public updateAroundPlayer(px: number, pz: number, renderDistance: number, maxRebuildsPerFrame = 3) {
    const pcx = Math.floor(px / CHUNK_SIZE);
    const pcz = Math.floor(pz / CHUNK_SIZE);

    const unloadDist = renderDistance + 2;
    for (const [key, chunk] of this.chunks.entries()) {
      if (Math.abs(chunk.cx - pcx) > unloadDist || Math.abs(chunk.cz - pcz) > unloadDist) {
        if (chunk.meshes.opaque) {
          this.worldGroup.remove(chunk.meshes.opaque);
          chunk.meshes.opaque.geometry.dispose();
        }
        if (chunk.meshes.cutout) {
          this.worldGroup.remove(chunk.meshes.cutout);
          chunk.meshes.cutout.geometry.dispose();
        }
        if (chunk.meshes.water) {
          this.worldGroup.remove(chunk.meshes.water);
          chunk.meshes.water.geometry.dispose();
        }
        this.chunks.delete(key);
      }
    }

    const needed: { cx: number; cz: number; dist: number }[] = [];
    for (let dx = -renderDistance; dx <= renderDistance; dx++) {
      for (let dz = -renderDistance; dz <= renderDistance; dz++) {
        if (dx * dx + dz * dz > renderDistance * renderDistance + 1) continue;
        needed.push({ cx: pcx + dx, cz: pcz + dz, dist: dx * dx + dz * dz });
      }
    }
    needed.sort((a, b) => a.dist - b.dist);

    for (const item of needed) {
      this.ensureChunk(item.cx, item.cz);
    }

    let rebuilt = 0;
    for (const item of needed) {
      const chunk = this.chunks.get(chunkKey(item.cx, item.cz));
      if (chunk && chunk.dirty) {
        this.rebuildChunkMesh(chunk);
        rebuilt++;
        if (rebuilt >= maxRebuildsPerFrame) break;
      }
    }
  }

  public buildInitialSync(px: number, pz: number, renderDistance: number) {
    this.updateAroundPlayer(px, pz, renderDistance, 999);
  }

  public getSpawnPosition(): THREE.Vector3 {
    if (this.worldType === 'superflat') {
      return new THREE.Vector3(7.5, 12.1, 7.5);
    }
    if (this.cabinOrigin) {
      const sx = this.cabinOrigin.x + 2.5;
      const sz = this.cabinOrigin.z - 1.5;
      const groundY = Math.max(
        this.cabinOrigin.y,
        this.getTerrainHeight(Math.floor(sx), Math.floor(sz)),
      );
      return new THREE.Vector3(sx, groundY + 1.15, sz);
    }
    for (let r = 0; r < 24; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          const h = this.getTerrainHeight(dx, dz);
          if (h > WATER_LEVEL + 1 && h < 34) {
            return new THREE.Vector3(dx + 0.5, h + 1.25, dz + 0.5);
          }
        }
      }
    }
    const h = this.getTerrainHeight(0, 0);
    return new THREE.Vector3(0.5, Math.max(h, WATER_LEVEL) + 1.5, 0.5);
  }

  public dispose() {
    for (const chunk of this.chunks.values()) {
      if (chunk.meshes.opaque) {
        this.worldGroup.remove(chunk.meshes.opaque);
        chunk.meshes.opaque.geometry.dispose();
      }
      if (chunk.meshes.cutout) {
        this.worldGroup.remove(chunk.meshes.cutout);
        chunk.meshes.cutout.geometry.dispose();
      }
      if (chunk.meshes.water) {
        this.worldGroup.remove(chunk.meshes.water);
        chunk.meshes.water.geometry.dispose();
      }
    }
    this.chunks.clear();
    this.scene.remove(this.worldGroup);
  }
}
