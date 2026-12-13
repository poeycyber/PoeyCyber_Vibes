import * as THREE from 'three';
import { soundEngine } from './audio';
import { BlockId, getBlockDef } from './blocks';
import { Difficulty, GameMode } from './storage';
import { VoxelWorld, WATER_LEVEL } from './world';

export type MobKind =
  | 'creeper'
  | 'zombie'
  | 'skeleton'
  | 'cow'
  | 'pig'
  | 'sheep'
  | 'chicken'
  | 'iron_golem'
  | 'enderman'
  | 'breeze'
  | 'creaking'
  | 'copper_golem'
  | 'spider'
  | 'villager';

interface MobModelParts {
  group: THREE.Group;
  legs: THREE.Mesh[];
  arms: THREE.Mesh[];
  wings: THREE.Mesh[];
  head: THREE.Group;
  hitMeshes: THREE.Mesh[];
  textures: THREE.CanvasTexture[];
}

interface VoxelMob {
  id: number;
  group: THREE.Group;
  legs: THREE.Mesh[];
  arms: THREE.Mesh[];
  wings: THREE.Mesh[];
  head: THREE.Group;
  hitMeshes: THREE.Mesh[];
  textures: THREE.CanvasTexture[];
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  targetYaw: number;
  walkTimer: number;
  walking: boolean;
  stridePhase: number;
  ambientTimer: number;
  kind: MobKind;
  hp: number;
  hurtTimer: number;
  attackCooldown: number;
  fuseTimer: number;
  fuseStarted: boolean;
  provoked?: boolean;
}

interface SkeletonArrow {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

function makePixelTexture(
  width: number,
  height: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
): THREE.CanvasTexture {
  const scale = 4;
  const src = document.createElement('canvas');
  src.width = width;
  src.height = height;
  const sctx = src.getContext('2d')!;
  sctx.imageSmoothingEnabled = false;
  paint(sctx);

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function fillNoiseGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  palette: string[],
  seed = 1,
) {
  let s = seed * 9301 + 49297;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      ctx.fillStyle = palette[s % palette.length];
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

function createCreeperModel(): MobModelParts {
  const group = new THREE.Group();
  const textures: THREE.CanvasTexture[] = [];

  const skinTex = makePixelTexture(16, 16, (ctx) => {
    fillNoiseGrid(ctx, 16, 16, ['#3fa33a', '#48b843', '#318a2d', '#58c952', '#70d968', '#2a7826'], 11);
  });
  const footTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#379634', '#46ad41', '#2b7a28', '#56c250'], 13);
    // Iconic black Creeper toe pixels at foot bottom
    ctx.fillStyle = '#0e130e';
    ctx.fillRect(0, 6, 2, 2);
    ctx.fillRect(3, 6, 2, 2);
    ctx.fillRect(6, 6, 2, 2);
  });
  const faceTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#42ad3d', '#52c24c', '#359430', '#68d462'], 12);
    ctx.fillStyle = '#070a07';
    // Classic 2x2 eyes
    ctx.fillRect(1, 2, 2, 2);
    ctx.fillRect(5, 2, 2, 2);
    // Classic 2x1 nose bridge + 4x2 upper mouth + 1x1 fangs
    ctx.fillRect(3, 4, 2, 1);
    ctx.fillRect(2, 5, 4, 2);
    ctx.fillRect(2, 7, 1, 1);
    ctx.fillRect(5, 7, 1, 1);
  });
  textures.push(skinTex, footTex, faceTex);

  const skinMat = new THREE.MeshStandardMaterial({ map: skinTex, roughness: 0.82, metalness: 0.02 });
  const footMat = new THREE.MeshStandardMaterial({ map: footTex, roughness: 0.84, metalness: 0.02 });
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.8, metalness: 0.02 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.24), skinMat);
  torso.position.set(0, 0.68, 0);
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Group();
  head.position.set(0, 1.04, 0);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), [
    skinMat,
    skinMat,
    skinMat,
    skinMat,
    faceMat,
    skinMat,
  ]);
  skull.position.set(0, 0.22, 0);
  skull.castShadow = true;
  head.add(skull);
  group.add(head);

  const legGeo = new THREE.BoxGeometry(0.2, 0.34, 0.2);
  const legOffsets: [number, number][] = [
    [-0.12, 0.17],
    [0.12, 0.17],
    [-0.12, -0.17],
    [0.12, -0.17],
  ];
  const legs: THREE.Mesh[] = [];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(legGeo, footMat);
    leg.position.set(lx, 0.17, lz);
    leg.castShadow = true;
    group.add(leg);
    legs.push(leg);
  }

  return { group, legs, arms: [], wings: [], head, hitMeshes: [torso, skull], textures };
}

function createZombieModel(): MobModelParts {
  const group = new THREE.Group();
  const textures: THREE.CanvasTexture[] = [];

  const skinTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#4b8040', '#58934b', '#3f6e36', '#619e53'], 21);
  });
  const faceTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#528a46', '#5e9951', '#467a3b'], 22);
    // Dark green zombie hair fringe
    ctx.fillStyle = '#2d5026';
    ctx.fillRect(0, 0, 8, 2);
    ctx.fillRect(0, 2, 1, 1);
    ctx.fillRect(7, 2, 1, 1);
    // Classic hollow dark eye sockets
    ctx.fillStyle = '#0e140d';
    ctx.fillRect(1, 4, 2, 1);
    ctx.fillRect(5, 4, 2, 1);
    // Darker green nose + muted mouth
    ctx.fillStyle = '#36602d';
    ctx.fillRect(3, 5, 2, 1);
    ctx.fillStyle = '#25421f';
    ctx.fillRect(2, 6, 4, 1);
  });
  const shirtTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#167b89', '#1c8f9e', '#126975', '#229dad'], 23);
    // V-neck collar showing green skin
    ctx.fillStyle = '#4b8040';
    ctx.fillRect(3, 0, 2, 1);
    ctx.fillStyle = '#0f555e';
    ctx.fillRect(2, 0, 1, 1);
    ctx.fillRect(5, 0, 1, 1);
  });
  const armTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#4b8040', '#58934b', '#3f6e36'], 25);
    ctx.fillStyle = '#167b89';
    ctx.fillRect(0, 0, 8, 3);
    ctx.fillStyle = '#126975';
    ctx.fillRect(0, 2, 8, 1);
  });
  const pantsTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#2c3568', '#35407b', '#232a54'], 24);
    ctx.fillStyle = '#3c3e44';
    ctx.fillRect(0, 6, 8, 2);
  });
  textures.push(skinTex, faceTex, shirtTex, armTex, pantsTex);

  const skinMat = new THREE.MeshStandardMaterial({ map: skinTex, roughness: 0.82, metalness: 0.02 });
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.8, metalness: 0.02 });
  const shirtMat = new THREE.MeshStandardMaterial({ map: shirtTex, roughness: 0.88, metalness: 0.02 });
  const armMat = new THREE.MeshStandardMaterial({ map: armTex, roughness: 0.84, metalness: 0.02 });
  const pantsMat = new THREE.MeshStandardMaterial({ map: pantsTex, roughness: 0.9, metalness: 0.02 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.68, 0.24), shirtMat);
  torso.position.set(0, 1.02, 0);
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Group();
  head.position.set(0, 1.38, 0);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), [
    skinMat,
    skinMat,
    skinMat,
    skinMat,
    faceMat,
    skinMat,
  ]);
  skull.position.set(0, 0.22, 0);
  skull.castShadow = true;
  head.add(skull);
  group.add(head);

  const armGeo = new THREE.BoxGeometry(0.18, 0.58, 0.18);
  const armL = new THREE.Mesh(armGeo, armMat);
  armL.position.set(-0.34, 1.24, 0.24);
  armL.rotation.x = -Math.PI / 2.2;
  armL.castShadow = true;
  const armR = new THREE.Mesh(armGeo, armMat);
  armR.position.set(0.34, 1.24, 0.24);
  armR.rotation.x = -Math.PI / 2.2;
  armR.castShadow = true;
  group.add(armL, armR);

  const legGeo = new THREE.BoxGeometry(0.2, 0.68, 0.2);
  const legL = new THREE.Mesh(legGeo, pantsMat);
  legL.position.set(-0.12, 0.34, 0);
  legL.castShadow = true;
  const legR = new THREE.Mesh(legGeo, pantsMat);
  legR.position.set(0.12, 0.34, 0);
  legR.castShadow = true;
  group.add(legL, legR);

  return { group, legs: [legL, legR], arms: [armL, armR], wings: [], head, hitMeshes: [torso, skull], textures };
}

function createSkeletonModel(): MobModelParts {
  const group = new THREE.Group();
  const textures: THREE.CanvasTexture[] = [];

  const boneTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#d2d2ca', '#dfdfda', '#bdbdb5', '#cacac2'], 31);
  });
  const skullFaceTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#d8d8d0', '#e4e4dc', '#c6c6be'], 32);
    // Dark recessed eye sockets
    ctx.fillStyle = '#16181b';
    ctx.fillRect(1, 3, 2, 2);
    ctx.fillRect(5, 3, 2, 2);
    // Nose bridge cavity
    ctx.fillStyle = '#4c4f54';
    ctx.fillRect(3, 5, 2, 1);
    // Classic Minecraft Skeleton toothed mouth bar
    ctx.fillStyle = '#1d1f23';
    ctx.fillRect(1, 6, 6, 1);
    ctx.fillStyle = '#bdbdb5';
    ctx.fillRect(2, 7, 1, 1);
    ctx.fillRect(4, 7, 1, 1);
  });
  const ribTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#2d2f33', '#232528'], 33);
    ctx.fillStyle = '#dcdcd4';
    ctx.fillRect(3, 0, 2, 8);
    ctx.fillRect(0, 1, 8, 1);
    ctx.fillRect(0, 3, 8, 1);
    ctx.fillRect(0, 5, 8, 1);
    ctx.fillRect(1, 7, 6, 1);
  });
  textures.push(boneTex, skullFaceTex, ribTex);

  const boneMat = new THREE.MeshStandardMaterial({ map: boneTex, roughness: 0.72, metalness: 0.05 });
  const faceMat = new THREE.MeshStandardMaterial({ map: skullFaceTex, roughness: 0.72, metalness: 0.05 });
  const ribMat = new THREE.MeshStandardMaterial({ map: ribTex, roughness: 0.75, metalness: 0.05 });
  const bowWoodMat = new THREE.MeshStandardMaterial({ color: 0x7c532d, roughness: 0.8, metalness: 0.02 });
  const stringMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5, metalness: 0.05 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.66, 0.2), ribMat);
  torso.position.set(0, 1.01, 0);
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Group();
  head.position.set(0, 1.36, 0);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), [
    boneMat,
    boneMat,
    boneMat,
    boneMat,
    faceMat,
    boneMat,
  ]);
  skull.position.set(0, 0.21, 0);
  skull.castShadow = true;
  head.add(skull);
  group.add(head);

  const armGeo = new THREE.BoxGeometry(0.11, 0.6, 0.11);
  const armL = new THREE.Mesh(armGeo, boneMat);
  armL.position.set(-0.28, 1.18, 0.2);
  armL.rotation.x = -Math.PI / 2.4;
  armL.castShadow = true;

  const armR = new THREE.Mesh(armGeo, boneMat);
  armR.position.set(0.28, 1.18, 0.22);
  armR.rotation.x = -Math.PI / 2.1;
  armR.castShadow = true;

  const bowStave = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.56, 0.07), bowWoodMat);
  bowStave.position.set(0, -0.28, 0.08);
  const bowString = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.54, 0.02), stringMat);
  bowString.position.set(0, -0.28, 0.01);
  armR.add(bowStave, bowString);

  group.add(armL, armR);

  const legGeo = new THREE.BoxGeometry(0.11, 0.68, 0.11);
  const legL = new THREE.Mesh(legGeo, boneMat);
  legL.position.set(-0.11, 0.34, 0);
  legL.castShadow = true;
  const legR = new THREE.Mesh(legGeo, boneMat);
  legR.position.set(0.11, 0.34, 0);
  legR.castShadow = true;
  group.add(legL, legR);

  return { group, legs: [legL, legR], arms: [armL, armR], wings: [], head, hitMeshes: [torso, skull], textures };
}

function createCowModel(): MobModelParts {
  const group = new THREE.Group();
  const textures: THREE.CanvasTexture[] = [];

  const hideTex = makePixelTexture(16, 16, (ctx) => {
    fillNoiseGrid(ctx, 16, 16, ['#463122', '#523a29', '#3b281b'], 41);
    ctx.fillStyle = '#ece6db';
    ctx.fillRect(2, 2, 5, 4);
    ctx.fillRect(9, 7, 5, 5);
    ctx.fillRect(1, 10, 4, 4);
    ctx.fillStyle = '#dcd5c8';
    ctx.fillRect(3, 3, 2, 2);
    ctx.fillRect(10, 8, 2, 3);
  });
  const faceTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#4a3424', '#563d2b'], 42);
    // White forehead blaze
    ctx.fillStyle = '#ede7dc';
    ctx.fillRect(2, 0, 4, 3);
    ctx.fillRect(3, 3, 2, 1);
    // Wide-set Minecraft Cow eyes (sclera outer, pupil inner)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 3, 1, 1);
    ctx.fillRect(7, 3, 1, 1);
    ctx.fillStyle = '#121316';
    ctx.fillRect(1, 3, 1, 1);
    ctx.fillRect(6, 3, 1, 1);
    // Pinkish-grey Cow muzzle + nostrils
    ctx.fillStyle = '#d1b0a3';
    ctx.fillRect(1, 5, 6, 3);
    ctx.fillStyle = '#b89487';
    ctx.fillRect(2, 7, 4, 1);
    ctx.fillStyle = '#4f3a34';
    ctx.fillRect(2, 6, 1, 1);
    ctx.fillRect(5, 6, 1, 1);
  });
  textures.push(hideTex, faceTex);

  const hideMat = new THREE.MeshStandardMaterial({ map: hideTex, roughness: 0.85, metalness: 0.02 });
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.82, metalness: 0.02 });
  const hornMat = new THREE.MeshStandardMaterial({ color: 0xc9c4ba, roughness: 0.5, metalness: 0.08 });
  const udderMat = new THREE.MeshStandardMaterial({ color: 0xe6a5b0, roughness: 0.72, metalness: 0.02 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.58, 1.02), hideMat);
  torso.position.set(0, 0.72, 0);
  torso.castShadow = true;
  group.add(torso);

  const udder = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.34), udderMat);
  udder.position.set(0, 0.4, -0.2);
  group.add(udder);

  const head = new THREE.Group();
  head.position.set(0, 0.9, 0.54);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.4), [
    hideMat,
    hideMat,
    hideMat,
    hideMat,
    faceMat,
    hideMat,
  ]);
  skull.position.set(0, 0, 0.16);
  skull.castShadow = true;
  const hornL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.08), hornMat);
  hornL.position.set(-0.22, 0.25, 0.12);
  const hornR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.08), hornMat);
  hornR.position.set(0.22, 0.25, 0.12);
  head.add(skull, hornL, hornR);
  group.add(head);

  const legGeo = new THREE.BoxGeometry(0.2, 0.44, 0.2);
  const legOffsets: [number, number][] = [
    [-0.21, 0.34],
    [0.21, 0.34],
    [-0.21, -0.34],
    [0.21, -0.34],
  ];
  const legs: THREE.Mesh[] = [];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(legGeo, hideMat);
    leg.position.set(lx, 0.22, lz);
    leg.castShadow = true;
    group.add(leg);
    legs.push(leg);
  }

  return { group, legs, arms: [], wings: [], head, hitMeshes: [torso, skull], textures };
}

function createSheepModel(): MobModelParts {
  const group = new THREE.Group();
  const textures: THREE.CanvasTexture[] = [];

  const woolTex = makePixelTexture(16, 16, (ctx) => {
    fillNoiseGrid(ctx, 16, 16, ['#f3f2ec', '#e7e5dd', '#faf9f5', '#dcdad0'], 51);
  });
  const legTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#e6c2a3', '#dbb494'], 53);
    ctx.fillStyle = '#f2f0ea';
    ctx.fillRect(0, 0, 8, 3);
    ctx.fillStyle = '#403834';
    ctx.fillRect(0, 6, 8, 2);
  });
  const faceTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#e6c2a3', '#dbb494'], 52);
    // Fluffy wool bangs across forehead
    ctx.fillStyle = '#f4f2ec';
    ctx.fillRect(0, 0, 8, 2);
    ctx.fillRect(2, 2, 4, 1);
    // Derpy classic Minecraft Sheep eyes (white outer, black inner)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 3, 2, 1);
    ctx.fillRect(6, 3, 2, 1);
    ctx.fillStyle = '#151618';
    ctx.fillRect(1, 3, 1, 1);
    ctx.fillRect(6, 3, 1, 1);
    // Pink sheep muzzle
    ctx.fillStyle = '#e09a98';
    ctx.fillRect(2, 5, 4, 2);
    ctx.fillStyle = '#cf8381';
    ctx.fillRect(3, 6, 2, 1);
  });
  textures.push(woolTex, legTex, faceTex);

  const woolMat = new THREE.MeshStandardMaterial({ map: woolTex, roughness: 0.92, metalness: 0.0 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6c4a8, roughness: 0.7, metalness: 0.02 });
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.72, metalness: 0.02 });
  const legMat = new THREE.MeshStandardMaterial({ map: legTex, roughness: 0.75, metalness: 0.03 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.58, 0.96), woolMat);
  torso.position.set(0, 0.68, 0);
  torso.castShadow = true;
  group.add(torso);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.14), woolMat);
  tail.position.set(0, 0.7, -0.5);
  group.add(tail);

  const head = new THREE.Group();
  head.position.set(0, 0.84, 0.5);
  const headBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.46), [
    skinMat,
    skinMat,
    woolMat,
    skinMat,
    faceMat,
    skinMat,
  ]);
  headBase.position.set(0, 0, 0.14);
  headBase.castShadow = true;
  const woolCrown = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.42), woolMat);
  woolCrown.position.set(0, 0.2, 0.12);
  head.add(headBase, woolCrown);
  group.add(head);

  const legGeo = new THREE.BoxGeometry(0.18, 0.42, 0.18);
  const legOffsets: [number, number][] = [
    [-0.2, 0.32],
    [0.2, 0.32],
    [-0.2, -0.32],
    [0.2, -0.32],
  ];
  const legs: THREE.Mesh[] = [];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(lx, 0.21, lz);
    leg.castShadow = true;
    group.add(leg);
    legs.push(leg);
  }

  return { group, legs, arms: [], wings: [], head, hitMeshes: [torso, headBase], textures };
}

function createPigModel(): MobModelParts {
  const group = new THREE.Group();
  const textures: THREE.CanvasTexture[] = [];

  const pinkTex = makePixelTexture(16, 16, (ctx) => {
    fillNoiseGrid(ctx, 16, 16, ['#f19eaa', '#e78b98', '#f7abb6', '#de7f8d'], 61);
  });
  const faceTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#f2a1ac', '#ea929f', '#f7acb7'], 62);
    // Wide-set derpy Minecraft Pig eyes
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 3, 2, 1);
    ctx.fillRect(6, 3, 2, 1);
    ctx.fillStyle = '#141418';
    ctx.fillRect(0, 3, 1, 1);
    ctx.fillRect(7, 3, 1, 1);
  });
  const snoutTex = makePixelTexture(8, 6, (ctx) => {
    fillNoiseGrid(ctx, 8, 6, ['#f2a1ac', '#e68897'], 63);
    ctx.fillStyle = '#d47081';
    ctx.fillRect(0, 5, 8, 1);
    ctx.fillStyle = '#63252f';
    ctx.fillRect(1, 2, 2, 2);
    ctx.fillRect(5, 2, 2, 2);
  });
  textures.push(pinkTex, faceTex, snoutTex);

  const pinkMat = new THREE.MeshStandardMaterial({ map: pinkTex, roughness: 0.72, metalness: 0.02 });
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.7, metalness: 0.02 });
  const snoutMat = new THREE.MeshStandardMaterial({ map: snoutTex, roughness: 0.55, metalness: 0.04 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.5, 0.92), pinkMat);
  torso.position.set(0, 0.55, 0);
  torso.castShadow = true;
  group.add(torso);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.1), pinkMat);
  tail.position.set(0, 0.6, -0.49);
  group.add(tail);

  const head = new THREE.Group();
  head.position.set(0, 0.64, 0.48);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.46), [
    pinkMat,
    pinkMat,
    pinkMat,
    pinkMat,
    faceMat,
    pinkMat,
  ]);
  skull.position.set(0, 0, 0.16);
  skull.castShadow = true;
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.1), [
    pinkMat,
    pinkMat,
    pinkMat,
    pinkMat,
    snoutMat,
    pinkMat,
  ]);
  snout.position.set(0, -0.07, 0.42);
  const earL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.08), pinkMat);
  earL.position.set(-0.22, 0.18, 0.14);
  const earR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.08), pinkMat);
  earR.position.set(0.22, 0.18, 0.14);
  head.add(skull, snout, earL, earR);
  group.add(head);

  const legGeo = new THREE.BoxGeometry(0.18, 0.34, 0.18);
  const legOffsets: [number, number][] = [
    [-0.19, 0.3],
    [0.19, 0.3],
    [-0.19, -0.3],
    [0.19, -0.3],
  ];
  const legs: THREE.Mesh[] = [];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(legGeo, pinkMat);
    leg.position.set(lx, 0.17, lz);
    leg.castShadow = true;
    group.add(leg);
    legs.push(leg);
  }

  return { group, legs, arms: [], wings: [], head, hitMeshes: [torso, skull], textures };
}

function createChickenModel(): MobModelParts {
  const group = new THREE.Group();
  const textures: THREE.CanvasTexture[] = [];

  const featherTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#f8f8f5', '#edece6', '#ffffff', '#e0ded7'], 71);
  });
  const faceTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#f8f8f4', '#ecebe5', '#ffffff'], 72);
    // Classic 1x2 black eyes
    ctx.fillStyle = '#141418';
    ctx.fillRect(1, 2, 1, 2);
    ctx.fillRect(6, 2, 1, 2);
  });
  textures.push(featherTex, faceTex);

  const featherMat = new THREE.MeshStandardMaterial({ map: featherTex, roughness: 0.88, metalness: 0.0 });
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.85, metalness: 0.0 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf5b82e, roughness: 0.45, metalness: 0.05 });
  const wattleMat = new THREE.MeshStandardMaterial({ color: 0xd92e2e, roughness: 0.55, metalness: 0.04 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.5), featherMat);
  torso.position.set(0, 0.4, 0);
  torso.castShadow = true;
  group.add(torso);

  const wingGeo = new THREE.BoxGeometry(0.08, 0.24, 0.36);
  const wingL = new THREE.Mesh(wingGeo, featherMat);
  wingL.position.set(-0.23, 0.42, 0);
  const wingR = new THREE.Mesh(wingGeo, featherMat);
  wingR.position.set(0.23, 0.42, 0);
  group.add(wingL, wingR);

  const head = new THREE.Group();
  head.position.set(0, 0.58, 0.22);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.24), [
    featherMat,
    featherMat,
    featherMat,
    featherMat,
    faceMat,
    featherMat,
  ]);
  skull.position.set(0, 0.1, 0.06);
  skull.castShadow = true;
  const comb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.14), wattleMat);
  comb.position.set(0, 0.28, 0.04);
  const beak = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.14), beakMat);
  beak.position.set(0, 0.06, 0.22);
  const wattle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, 0.08), wattleMat);
  wattle.position.set(0, -0.04, 0.18);
  head.add(skull, comb, beak, wattle);
  group.add(head);

  const legGeo = new THREE.BoxGeometry(0.07, 0.24, 0.07);
  const legL = new THREE.Mesh(legGeo, beakMat);
  legL.position.set(-0.1, 0.12, 0);
  const legR = new THREE.Mesh(legGeo, beakMat);
  legR.position.set(0.1, 0.12, 0);
  group.add(legL, legR);

  return { group, legs: [legL, legR], arms: [], wings: [wingL, wingR], head, hitMeshes: [torso, skull], textures };
}

function createIronGolemModel(): MobModelParts {
  const group = new THREE.Group();
  const textures: THREE.CanvasTexture[] = [];

  const ironBodyTex = makePixelTexture(16, 16, (ctx) => {
    fillNoiseGrid(ctx, 16, 16, ['#cfc8be', '#dcd6cc', '#b8b0a5', '#c7c0b5'], 81);
    // Rivet seams & iconic mossy green vines across Iron Golem chest
    ctx.fillStyle = '#999187';
    ctx.fillRect(0, 7, 16, 1);
    ctx.fillStyle = '#4e8639';
    ctx.fillRect(2, 2, 2, 8);
    ctx.fillRect(3, 6, 3, 2);
    ctx.fillRect(11, 4, 2, 7);
    ctx.fillStyle = '#386327';
    ctx.fillRect(2, 5, 1, 3);
    ctx.fillRect(12, 7, 1, 3);
  });
  const golemFaceTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#d2cbc0', '#dfd9ce', '#bfb8ad'], 82);
    ctx.fillStyle = '#4e8639';
    ctx.fillRect(5, 0, 2, 2);
    // Heavy iron brow ridge
    ctx.fillStyle = '#7e766c';
    ctx.fillRect(1, 2, 6, 1);
    // Classic glowing crimson/dark iron golem eyes
    ctx.fillStyle = '#161311';
    ctx.fillRect(1, 3, 2, 1);
    ctx.fillRect(5, 3, 2, 1);
    ctx.fillStyle = '#e03c2b';
    ctx.fillRect(2, 3, 1, 1);
    ctx.fillRect(5, 3, 1, 1);
  });
  textures.push(ironBodyTex, golemFaceTex);

  const bodyMat = new THREE.MeshStandardMaterial({ map: ironBodyTex, roughness: 0.7, metalness: 0.18 });
  const faceMat = new THREE.MeshStandardMaterial({ map: golemFaceTex, roughness: 0.68, metalness: 0.18 });

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.72, 0.48), bodyMat);
  chest.position.set(0, 1.48, 0);
  chest.castShadow = true;
  const waist = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.34), bodyMat);
  waist.position.set(0, 0.96, 0);
  group.add(chest, waist);

  const head = new THREE.Group();
  head.position.set(0, 1.88, 0.04);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.54, 0.44), [
    bodyMat,
    bodyMat,
    bodyMat,
    bodyMat,
    faceMat,
    bodyMat,
  ]);
  skull.position.set(0, 0.25, 0);
  skull.castShadow = true;
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.12), bodyMat);
  nose.position.set(0, 0.14, 0.25);
  head.add(skull, nose);
  group.add(head);

  const armGeo = new THREE.BoxGeometry(0.24, 1.15, 0.26);
  const armL = new THREE.Mesh(armGeo, bodyMat);
  armL.position.set(-0.6, 1.24, 0);
  armL.castShadow = true;
  const armR = new THREE.Mesh(armGeo, bodyMat);
  armR.position.set(0.6, 1.24, 0);
  armR.castShadow = true;
  group.add(armL, armR);

  const legGeo = new THREE.BoxGeometry(0.28, 0.82, 0.28);
  const legL = new THREE.Mesh(legGeo, bodyMat);
  legL.position.set(-0.22, 0.41, 0);
  legL.castShadow = true;
  const legR = new THREE.Mesh(legGeo, bodyMat);
  legR.position.set(0.22, 0.41, 0);
  legR.castShadow = true;
  group.add(legL, legR);

  return { group, legs: [legL, legR], arms: [armL, armR], wings: [], head, hitMeshes: [chest, skull], textures };
}

function createEndermanModel(): MobModelParts {
  const group = new THREE.Group();
  const textures: THREE.CanvasTexture[] = [];

  const bodyTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#0d0b14', '#161221', '#09080f', '#1c1729'], 91);
  });
  const faceTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#0d0b14', '#161221', '#09080f'], 92);
    // Glowing purple Enderman eyes
    ctx.fillStyle = '#e066ff';
    ctx.fillRect(1, 4, 2, 1);
    ctx.fillRect(5, 4, 2, 1);
    ctx.fillStyle = '#f8c4ff';
    ctx.fillRect(2, 4, 1, 1);
    ctx.fillRect(5, 4, 1, 1);
  });
  textures.push(bodyTex, faceTex);

  const bodyMat = new THREE.MeshStandardMaterial({ map: bodyTex, roughness: 0.78, metalness: 0.08 });
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.55,
    emissive: new THREE.Color(0x551870),
    emissiveIntensity: 0.45,
  });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.74, 0.22), bodyMat);
  torso.position.set(0, 1.72, 0);
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Group();
  head.position.set(0, 2.1, 0);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), [
    bodyMat,
    bodyMat,
    bodyMat,
    bodyMat,
    faceMat,
    bodyMat,
  ]);
  skull.position.set(0, 0.21, 0);
  skull.castShadow = true;
  head.add(skull);
  group.add(head);

  const armGeo = new THREE.BoxGeometry(0.12, 1.38, 0.12);
  const armL = new THREE.Mesh(armGeo, bodyMat);
  armL.position.set(-0.29, 1.36, 0);
  armL.castShadow = true;
  const armR = new THREE.Mesh(armGeo, bodyMat);
  armR.position.set(0.29, 1.36, 0);
  armR.castShadow = true;
  group.add(armL, armR);

  const legGeo = new THREE.BoxGeometry(0.13, 1.35, 0.13);
  const legL = new THREE.Mesh(legGeo, bodyMat);
  legL.position.set(-0.11, 0.675, 0);
  legL.castShadow = true;
  const legR = new THREE.Mesh(legGeo, bodyMat);
  legR.position.set(0.11, 0.675, 0);
  legR.castShadow = true;
  group.add(legL, legR);

  return { group, legs: [legL, legR], arms: [armL, armR], wings: [], head, hitMeshes: [torso, skull], textures };
}

function createBreezeModel(): MobModelParts {
  // Minecraft 1.21 Tricky Trials Breeze with swirling wind rods
  const group = new THREE.Group();
  const textures: THREE.CanvasTexture[] = [];

  const hoodTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#8391be', '#97a7d6', '#6d7ba8', '#aebde8'], 101);
  });
  const faceTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#7382b0', '#8391be', '#5e6b96'], 102);
    // Breezy brow + glowing cyan eyes
    ctx.fillStyle = '#c9d7ff';
    ctx.fillRect(0, 0, 8, 2);
    ctx.fillStyle = '#3ef5ff';
    ctx.fillRect(1, 3, 2, 1);
    ctx.fillRect(5, 3, 2, 1);
    ctx.fillStyle = '#d4ffff';
    ctx.fillRect(2, 3, 1, 1);
    ctx.fillRect(5, 3, 1, 1);
  });
  const rodTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#7e95cc', '#9eb8f2', '#c8e4ff', '#627bb5'], 103);
  });
  textures.push(hoodTex, faceTex, rodTex);

  const hoodMat = new THREE.MeshStandardMaterial({ map: hoodTex, roughness: 0.55, metalness: 0.1 });
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.45,
    emissive: new THREE.Color(0x2899b8),
    emissiveIntensity: 0.35,
  });
  const rodMat = new THREE.MeshStandardMaterial({
    map: rodTex,
    roughness: 0.35,
    metalness: 0.18,
    emissive: new THREE.Color(0x46b8e8),
    emissiveIntensity: 0.3,
  });

  const core = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.62, 0.32), rodMat);
  core.position.set(0, 0.92, 0);
  core.castShadow = true;
  group.add(core);

  const head = new THREE.Group();
  head.position.set(0, 1.38, 0);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), [
    hoodMat,
    hoodMat,
    hoodMat,
    hoodMat,
    faceMat,
    hoodMat,
  ]);
  skull.position.set(0, 0.24, 0);
  skull.castShadow = true;
  head.add(skull);
  group.add(head);

  // 4 Orbiting wind rods (stored in arms so update() spins them around core)
  const rods: THREE.Mesh[] = [];
  const rodGeo = new THREE.BoxGeometry(0.11, 0.48, 0.11);
  for (let i = 0; i < 4; i++) {
    const rod = new THREE.Mesh(rodGeo, rodMat);
    const ang = (i * Math.PI) / 2;
    rod.position.set(Math.cos(ang) * 0.46, 0.72, Math.sin(ang) * 0.46);
    rod.castShadow = true;
    group.add(rod);
    rods.push(rod);
  }

  return { group, legs: [], arms: rods, wings: [], head, hitMeshes: [core, skull], textures };
}

function createCreakingModel(): MobModelParts {
  // Minecraft 1.21.4 The Garden Awakens Creaking with 3 glowing resin eyes
  const group = new THREE.Group();
  const textures: THREE.CanvasTexture[] = [];

  const barkTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#4e4a47', '#3f3b38', '#615c58', '#332f2c'], 111);
    ctx.fillStyle = '#ff7b1c';
    ctx.fillRect(3, 3, 2, 1); // Resin heart glow in chest
  });
  const faceTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#4e4a47', '#3f3b38', '#615c58'], 112);
    // 3 asymmetric glowing orange Creaking eyes
    ctx.fillStyle = '#ff8a24';
    ctx.fillRect(1, 2, 2, 1);
    ctx.fillRect(5, 3, 2, 1);
    ctx.fillRect(3, 5, 1, 1);
    ctx.fillStyle = '#ffe082';
    ctx.fillRect(2, 2, 1, 1);
    ctx.fillRect(5, 3, 1, 1);
  });
  textures.push(barkTex, faceTex);

  const barkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.92, metalness: 0.02 });
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.8,
    emissive: new THREE.Color(0x9a3a08),
    emissiveIntensity: 0.42,
  });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.88, 0.28), barkMat);
  torso.position.set(0, 1.38, 0);
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Group();
  head.position.set(0.06, 1.84, 0);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.38), [
    barkMat,
    barkMat,
    barkMat,
    barkMat,
    faceMat,
    barkMat,
  ]);
  skull.position.set(0, 0.28, 0);
  skull.castShadow = true;
  head.add(skull);
  group.add(head);

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 0.16), barkMat);
  armL.position.set(-0.33, 1.24, 0);
  armL.castShadow = true;
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.92, 0.16), barkMat);
  armR.position.set(0.33, 1.3, 0);
  armR.castShadow = true;
  group.add(armL, armR);

  const legGeo = new THREE.BoxGeometry(0.18, 0.94, 0.18);
  const legL = new THREE.Mesh(legGeo, barkMat);
  legL.position.set(-0.13, 0.47, 0);
  legL.castShadow = true;
  const legR = new THREE.Mesh(legGeo, barkMat);
  legR.position.set(0.13, 0.47, 0);
  legR.castShadow = true;
  group.add(legL, legR);

  return { group, legs: [legL, legR], arms: [armL, armR], wings: [], head, hitMeshes: [torso, skull], textures };
}

function createCopperGolemModel(): MobModelParts {
  // Minecraft Copper Age 2025/2026 friendly Copper Golem with lightning-rod antenna
  const group = new THREE.Group();
  const textures: THREE.CanvasTexture[] = [];

  const bodyTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#c86e42', '#d97f50', '#54a386', '#b55d35', '#68b89b'], 121);
  });
  const faceTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#c86e42', '#d97f50', '#54a386'], 122);
    // Glowing cyan eyes
    ctx.fillStyle = '#3bf0ff';
    ctx.fillRect(1, 3, 2, 1);
    ctx.fillRect(5, 3, 2, 1);
    ctx.fillStyle = '#e0ffff';
    ctx.fillRect(2, 3, 1, 1);
    ctx.fillRect(5, 3, 1, 1);
  });
  textures.push(bodyTex, faceTex);

  const bodyMat = new THREE.MeshStandardMaterial({ map: bodyTex, roughness: 0.45, metalness: 0.62 });
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.4,
    metalness: 0.55,
    emissive: new THREE.Color(0x165e68),
    emissiveIntensity: 0.25,
  });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.34), bodyMat);
  torso.position.set(0, 0.52, 0);
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Group();
  head.position.set(0, 0.75, 0);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.34, 0.4), [
    bodyMat,
    bodyMat,
    bodyMat,
    bodyMat,
    faceMat,
    bodyMat,
  ]);
  skull.position.set(0, 0.17, 0);
  skull.castShadow = true;
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.1), bodyMat);
  nose.position.set(0, 0.12, 0.23);
  const rodStem = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.08), bodyMat);
  rodStem.position.set(0, 0.43, 0);
  const rodTip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.16), bodyMat);
  rodTip.position.set(0, 0.55, 0);
  head.add(skull, nose, rodStem, rodTip);
  group.add(head);

  const armGeo = new THREE.BoxGeometry(0.14, 0.46, 0.14);
  const armL = new THREE.Mesh(armGeo, bodyMat);
  armL.position.set(-0.31, 0.5, 0);
  armL.castShadow = true;
  const armR = new THREE.Mesh(armGeo, bodyMat);
  armR.position.set(0.31, 0.5, 0);
  armR.castShadow = true;
  group.add(armL, armR);

  const legGeo = new THREE.BoxGeometry(0.16, 0.3, 0.18);
  const legL = new THREE.Mesh(legGeo, bodyMat);
  legL.position.set(-0.12, 0.15, 0);
  legL.castShadow = true;
  const legR = new THREE.Mesh(legGeo, bodyMat);
  legR.position.set(0.12, 0.15, 0);
  legR.castShadow = true;
  group.add(legL, legR);

  return { group, legs: [legL, legR], arms: [armL, armR], wings: [], head, hitMeshes: [torso, skull], textures };
}

function createSpiderModel(): MobModelParts {
  // Authentic Minecraft Spider: dark chitin thorax, big abdomen, 8 splayed legs, glowing red eyes
  const group = new THREE.Group();
  const textures: THREE.CanvasTexture[] = [];

  const bodyTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#1f1c23', '#151218', '#2a2630', '#0e0c11'], 131);
  });
  const faceTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#1f1c23', '#151218', '#29252e'], 132);
    // 8 glowing crimson Minecraft Spider eyes
    ctx.fillStyle = '#ff1927';
    ctx.fillRect(1, 2, 2, 2);
    ctx.fillRect(5, 2, 2, 2);
    ctx.fillRect(2, 5, 1, 1);
    ctx.fillRect(5, 5, 1, 1);
    ctx.fillStyle = '#ff9ea3';
    ctx.fillRect(1, 2, 1, 1);
    ctx.fillRect(6, 2, 1, 1);
  });
  textures.push(bodyTex, faceTex);

  const bodyMat = new THREE.MeshStandardMaterial({ map: bodyTex, roughness: 0.72, metalness: 0.1 });
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.6,
    emissive: new THREE.Color(0x9a0b15),
    emissiveIntensity: 0.48,
  });

  const abdomen = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.44, 0.72), bodyMat);
  abdomen.position.set(0, 0.36, -0.42);
  abdomen.castShadow = true;
  const thorax = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.38), bodyMat);
  thorax.position.set(0, 0.32, 0.12);
  thorax.castShadow = true;
  group.add(abdomen, thorax);

  const head = new THREE.Group();
  head.position.set(0, 0.34, 0.42);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.36), [
    bodyMat,
    bodyMat,
    bodyMat,
    bodyMat,
    faceMat,
    bodyMat,
  ]);
  skull.position.set(0, 0, 0.08);
  skull.castShadow = true;
  head.add(skull);
  group.add(head);

  const legs: THREE.Mesh[] = [];
  const legGeo = new THREE.BoxGeometry(0.56, 0.1, 0.1);
  const zOffsets = [-0.2, 0.02, 0.22, 0.38];
  for (let i = 0; i < 4; i++) {
    const legL = new THREE.Mesh(legGeo, bodyMat);
    legL.position.set(-0.46, 0.2, zOffsets[i]);
    legL.rotation.z = 0.45;
    legL.castShadow = true;

    const legR = new THREE.Mesh(legGeo, bodyMat);
    legR.position.set(0.46, 0.2, zOffsets[i]);
    legR.rotation.z = -0.45;
    legR.castShadow = true;

    group.add(legL, legR);
    legs.push(legL, legR);
  }

  return { group, legs, arms: [], wings: [], head, hitMeshes: [abdomen, thorax, skull], textures };
}

function createVillagerModel(): MobModelParts {
  // Authentic Minecraft Villager: brown/emerald tunic, tall head, classic protruding nose, crossed arms
  const group = new THREE.Group();
  const textures: THREE.CanvasTexture[] = [];

  const robeTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#6d482f', '#5a3a24', '#7a5236'], 141);
    ctx.fillStyle = '#2d7d46';
    ctx.fillRect(2, 0, 4, 7);
    ctx.fillStyle = '#1e5b31';
    ctx.fillRect(3, 2, 2, 4);
    ctx.fillStyle = '#4a301e';
    ctx.fillRect(0, 5, 8, 1); // Belt
    ctx.fillStyle = '#d8b24a';
    ctx.fillRect(3, 5, 2, 1); // Gold buckle
  });
  const skinTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#b98463', '#ab7656', '#c58f6d'], 142);
  });
  const faceTex = makePixelTexture(8, 8, (ctx) => {
    fillNoiseGrid(ctx, 8, 8, ['#b98463', '#ab7656', '#c58f6d'], 143);
    // Iconic Villager unibrow
    ctx.fillStyle = '#3b2517';
    ctx.fillRect(1, 2, 6, 1);
    // Emerald eyes
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(1, 3, 2, 1);
    ctx.fillRect(5, 3, 2, 1);
    ctx.fillStyle = '#1f8f47';
    ctx.fillRect(2, 3, 1, 1);
    ctx.fillRect(5, 3, 1, 1);
  });
  textures.push(robeTex, skinTex, faceTex);

  const robeMat = new THREE.MeshStandardMaterial({ map: robeTex, roughness: 0.88 });
  const skinMat = new THREE.MeshStandardMaterial({ map: skinTex, roughness: 0.78 });
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.78 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.78, 0.3), robeMat);
  torso.position.set(0, 0.96, 0);
  torso.castShadow = true;
  group.add(torso);

  // Crossed Villager arms
  const armsBox = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.24), robeMat);
  armsBox.position.set(0, 1.05, 0.16);
  armsBox.rotation.x = -0.35;
  armsBox.castShadow = true;
  group.add(armsBox);

  const head = new THREE.Group();
  head.position.set(0, 1.36, 0);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.44), [
    skinMat,
    skinMat,
    skinMat,
    skinMat,
    faceMat,
    skinMat,
  ]);
  skull.position.set(0, 0.28, 0);
  skull.castShadow = true;
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.14), skinMat);
  nose.position.set(0, 0.17, 0.26);
  head.add(skull, nose);
  group.add(head);

  const legGeo = new THREE.BoxGeometry(0.2, 0.58, 0.22);
  const legL = new THREE.Mesh(legGeo, robeMat);
  legL.position.set(-0.12, 0.29, 0);
  legL.castShadow = true;
  const legR = new THREE.Mesh(legGeo, robeMat);
  legR.position.set(0.12, 0.29, 0);
  legR.castShadow = true;
  group.add(legL, legR);

  return { group, legs: [legL, legR], arms: [], wings: [], head, hitMeshes: [torso, skull], textures };
}

function createMobModel(kind: MobKind): MobModelParts {
  switch (kind) {
    case 'creeper':
      return createCreeperModel();
    case 'zombie':
      return createZombieModel();
    case 'skeleton':
      return createSkeletonModel();
    case 'spider':
      return createSpiderModel();
    case 'cow':
      return createCowModel();
    case 'pig':
      return createPigModel();
    case 'chicken':
      return createChickenModel();
    case 'villager':
      return createVillagerModel();
    case 'iron_golem':
      return createIronGolemModel();
    case 'enderman':
      return createEndermanModel();
    case 'breeze':
      return createBreezeModel();
    case 'creaking':
      return createCreakingModel();
    case 'copper_golem':
      return createCopperGolemModel();
    case 'sheep':
    default:
      return createSheepModel();
  }
}

function isHostileMob(kind: MobKind): boolean {
  return (
    kind === 'creeper' ||
    kind === 'zombie' ||
    kind === 'skeleton' ||
    kind === 'spider' ||
    kind === 'breeze' ||
    kind === 'creaking'
  );
}

export class MobManager {
  private mobs: VoxelMob[] = [];
  private arrows: SkeletonArrow[] = [];
  private group = new THREE.Group();
  private nextId = 1;
  private arrowGeo = new THREE.BoxGeometry(0.08, 0.08, 0.45);
  private arrowMat = new THREE.MeshStandardMaterial({ color: 0x8b6b43, roughness: 0.7 });

  constructor(scene: THREE.Scene, world: VoxelWorld, spawnCenter: THREE.Vector3) {
    scene.add(this.group);

    // Passive & guardian Minecraft mobs
    const passiveKinds: MobKind[] = [
      'cow',
      'pig',
      'sheep',
      'chicken',
      'cow',
      'pig',
      'sheep',
      'chicken',
      'sheep',
    ];
    for (const kind of passiveKinds) {
      this.spawnMob(world, spawnCenter, kind, 9 + Math.random() * 19);
    }
    // Village protectors & Villagers near the Starter Village House
    this.spawnMob(world, spawnCenter, 'iron_golem', 6 + Math.random() * 5);
    this.spawnMob(world, spawnCenter, 'copper_golem', 5 + Math.random() * 5);
    this.spawnMob(world, spawnCenter, 'villager', 4 + Math.random() * 5);
    this.spawnMob(world, spawnCenter, 'villager', 6 + Math.random() * 6);

    // Hostile & neutral 2025/2026 Minecraft mobs
    const hostileKinds: MobKind[] = [
      'creeper',
      'zombie',
      'skeleton',
      'spider',
      'enderman',
      'breeze',
      'creaking',
    ];
    for (const kind of hostileKinds) {
      this.spawnMob(world, spawnCenter, kind, 18 + Math.random() * 15);
    }
  }

  private spawnMob(world: VoxelWorld, center: THREE.Vector3, kind: MobKind, dist: number) {
    const angle = Math.random() * Math.PI * 2;
    const mx = Math.floor(center.x + Math.cos(angle) * dist) + 0.5;
    const mz = Math.floor(center.z + Math.sin(angle) * dist) + 0.5;
    const h = world.getTerrainHeight(Math.floor(mx), Math.floor(mz));
    if (h <= WATER_LEVEL) return;

    const model = createMobModel(kind);
    model.group.position.set(mx, h + 1, mz);
    this.group.add(model.group);

    this.mobs.push({
      id: this.nextId++,
      group: model.group,
      legs: model.legs,
      arms: model.arms,
      wings: model.wings,
      head: model.head,
      hitMeshes: model.hitMeshes,
      textures: model.textures,
      x: mx,
      y: h + 1,
      z: mz,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.random() * Math.PI * 2,
      targetYaw: Math.random() * Math.PI * 2,
      walkTimer: 1 + Math.random() * 3,
      walking: Math.random() > 0.35,
      stridePhase: Math.random() * 6,
      ambientTimer: 4 + Math.random() * 10,
      kind,
      hp:
        kind === 'iron_golem'
          ? 40
          : kind === 'enderman' || kind === 'creaking'
          ? 20
          : kind === 'breeze'
          ? 16
          : kind === 'copper_golem'
          ? 14
          : kind === 'chicken'
          ? 4
          : isHostileMob(kind)
          ? 12
          : 8,
      hurtTimer: 0,
      attackCooldown: 0,
      fuseTimer: 0,
      fuseStarted: false,
      provoked: false,
    });
  }

  private isSolidAt(world: VoxelWorld, x: number, y: number, z: number): boolean {
    const b = world.getBlock(Math.floor(x), Math.floor(y), Math.floor(z));
    return getBlockDef(b).solid;
  }

  public tryHitMob(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist = 3.8,
  ): { hit: boolean; killed: boolean; pos?: THREE.Vector3; kind?: MobKind } {
    let closestMob: VoxelMob | null = null;
    let closestDist = maxDist;

    for (const mob of this.mobs) {
      const centerOffset =
        mob.kind === 'enderman'
          ? 1.45
          : mob.kind === 'iron_golem' || mob.kind === 'creaking'
          ? 1.25
          : mob.kind === 'copper_golem' || mob.kind === 'chicken' || mob.kind === 'spider'
          ? 0.55
          : mob.kind === 'villager'
          ? 0.95
          : isHostileMob(mob.kind)
          ? 0.95
          : 0.65;
      const cx = mob.x;
      const cy = mob.y + centerOffset;
      const cz = mob.z;
      const toMobX = cx - origin.x;
      const toMobY = cy - origin.y;
      const toMobZ = cz - origin.z;

      const proj = toMobX * dir.x + toMobY * dir.y + toMobZ * dir.z;
      if (proj < 0 || proj > closestDist) continue;

      const hitRadius =
        mob.kind === 'iron_golem'
          ? 0.95
          : mob.kind === 'enderman'
          ? 0.78
          : mob.kind === 'chicken' || mob.kind === 'copper_golem'
          ? 0.56
          : 0.68;
      const perpSq = toMobX * toMobX + toMobY * toMobY + toMobZ * toMobZ - proj * proj;
      if (perpSq < hitRadius * hitRadius) {
        closestDist = proj;
        closestMob = mob;
      }
    }

    if (!closestMob) return { hit: false, killed: false };

    closestMob.hp -= 4;
    closestMob.hurtTimer = 0.25;
    closestMob.provoked = true;
    closestMob.vx = dir.x * (closestMob.kind === 'iron_golem' ? 2.5 : 6.5);
    closestMob.vz = dir.z * (closestMob.kind === 'iron_golem' ? 2.5 : 6.5);
    closestMob.vy = closestMob.kind === 'iron_golem' ? 2.2 : 4.2;

    if (closestMob.kind === 'enderman' && closestMob.hp > 0) {
      const ang = Math.random() * Math.PI * 2;
      closestMob.x += Math.cos(ang) * 4.5;
      closestMob.z += Math.sin(ang) * 4.5;
      soundEngine.playMobAmbient('enderman');
    }

    const hitPos = new THREE.Vector3(closestMob.x, closestMob.y + 0.75, closestMob.z);
    const kind = closestMob.kind;

    if (closestMob.hp <= 0) {
      this.removeMob(closestMob);
      return { hit: true, killed: true, pos: hitPos, kind };
    }
    return { hit: true, killed: false, pos: hitPos, kind };
  }

  private removeMob(mob: VoxelMob) {
    this.group.remove(mob.group);
    this.disposeMobGroup(mob.group, mob.textures);
    this.mobs = this.mobs.filter((m) => m.id !== mob.id);
  }

  private spawnArrow(x: number, y: number, z: number, tx: number, ty: number, tz: number) {
    const dx = tx - x;
    const dy = ty - y;
    const dz = tz - z;
    const len = Math.max(0.1, Math.hypot(dx, dy, dz));
    const speed = 18;
    const mesh = new THREE.Mesh(this.arrowGeo, this.arrowMat);
    mesh.position.set(x, y, z);
    mesh.lookAt(tx, ty, tz);
    this.group.add(mesh);
    this.arrows.push({
      mesh,
      x,
      y,
      z,
      vx: (dx / len) * speed,
      vy: (dy / len) * speed + 1.8,
      vz: (dz / len) * speed,
      life: 3.0,
    });
  }

  public update(
    dt: number,
    world: VoxelWorld,
    playerPos: THREE.Vector3,
    mode: GameMode,
    isNight: boolean,
    peaceful: boolean,
    playing: boolean,
    onPlayerAttacked: (damage: number, pushX: number, pushZ: number) => void,
    onCreeperExplode: (x: number, y: number, z: number) => void,
    difficulty: Difficulty = 'normal',
  ) {
    const clampedDt = Math.min(dt, 0.05);
    const isPeaceful = peaceful || difficulty === 'peaceful';
    const dmgScale = difficulty === 'easy' ? 0.6 : difficulty === 'hard' ? 1.5 : 1.0;

    if (!isPeaceful && isNight) {
      const hostiles = this.mobs.filter((m) => isHostileMob(m.kind));
      if (hostiles.length < 8) {
        const pool: MobKind[] = ['creeper', 'zombie', 'skeleton', 'spider', 'breeze', 'creaking'];
        this.spawnMob(world, playerPos, pool[Math.floor(Math.random() * pool.length)], 18 + Math.random() * 12);
      }
    }

    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i];
      a.life -= clampedDt;
      a.vy -= 9.5 * clampedDt;
      a.x += a.vx * clampedDt;
      a.y += a.vy * clampedDt;
      a.z += a.vz * clampedDt;
      a.mesh.position.set(a.x, a.y, a.z);

      const pdx = a.x - playerPos.x;
      const pdy = a.y - (playerPos.y + 0.9);
      const pdz = a.z - playerPos.z;
      const hitPlayer = pdx * pdx + pdy * pdy + pdz * pdz < 0.55 * 0.55;
      const hitWorld = this.isSolidAt(world, a.x, a.y, a.z);

      if (hitPlayer) {
        if (mode === 'survival' && !isPeaceful) {
          onPlayerAttacked(Math.max(1, Math.round(3 * dmgScale)), a.vx * 0.25, a.vz * 0.25);
        }
        this.group.remove(a.mesh);
        this.arrows.splice(i, 1);
      } else if (hitWorld || a.life <= 0) {
        this.group.remove(a.mesh);
        this.arrows.splice(i, 1);
      }
    }

    const toExplode: VoxelMob[] = [];

    for (const mob of this.mobs) {
      const hostile = isHostileMob(mob.kind) || (mob.kind === 'enderman' && !!mob.provoked);
      if ((isHostileMob(mob.kind) || mob.kind === 'enderman') && isPeaceful) {
        mob.group.visible = false;
        mob.fuseStarted = false;
        mob.fuseTimer = 0;
        continue;
      }
      mob.group.visible = true;

      if (mob.hurtTimer > 0) mob.hurtTimer = Math.max(0, mob.hurtTimer - clampedDt);
      if (mob.attackCooldown > 0) mob.attackCooldown = Math.max(0, mob.attackCooldown - clampedDt);

      const dxp = playerPos.x - mob.x;
      const dzp = playerPos.z - mob.z;
      const distSq = dxp * dxp + dzp * dzp;

      // Ambient authentic Minecraft mob sounds when nearby & playing
      if (playing && distSq < 18 * 18) {
        mob.ambientTimer -= clampedDt;
        if (mob.ambientTimer <= 0) {
          mob.ambientTimer = 6 + Math.random() * 11;
          if (mob.kind !== 'creeper') {
            soundEngine.playMobAmbient(mob.kind);
          }
        }
      }

      if (distSq > 60 * 60) {
        const ang = Math.random() * Math.PI * 2;
        const nx = Math.floor(playerPos.x + Math.cos(ang) * 24) + 0.5;
        const nz = Math.floor(playerPos.z + Math.sin(ang) * 24) + 0.5;
        const h = world.getTerrainHeight(Math.floor(nx), Math.floor(nz));
        if (h > WATER_LEVEL) {
          mob.x = nx;
          mob.z = nz;
          mob.y = h + 1.1;
          mob.vy = 0;
        }
      }

      // Iron Golem hunts nearby hostile mobs
      let golemTarget: VoxelMob | null = null;
      if (mob.kind === 'iron_golem' && !isPeaceful) {
        let bestDist = 14 * 14;
        for (const other of this.mobs) {
          if (!isHostileMob(other.kind) || !other.group.visible) continue;
          const d2 = (other.x - mob.x) ** 2 + (other.z - mob.z) ** 2;
          if (d2 < bestDist) {
            bestDist = d2;
            golemTarget = other;
          }
        }
      }

      const isChasing =
        hostile &&
        mode === 'survival' &&
        !isPeaceful &&
        (isNight || distSq < 13 * 13 || !!mob.provoked) &&
        distSq < 22 * 22;

      if (golemTarget) {
        const gx = golemTarget.x - mob.x;
        const gz = golemTarget.z - mob.z;
        const gDist = Math.hypot(gx, gz);
        mob.walking = gDist > 1.5;
        mob.targetYaw = Math.atan2(gx, gz);
        if (gDist < 2.1 && mob.attackCooldown <= 0) {
          mob.attackCooldown = 1.25;
          golemTarget.hp -= 7;
          golemTarget.hurtTimer = 0.25;
          golemTarget.vy = 6.8;
          golemTarget.vx = (gx / Math.max(0.2, gDist)) * 6;
          golemTarget.vz = (gz / Math.max(0.2, gDist)) * 6;
          soundEngine.playMobAmbient('iron_golem');
        }
      } else if (isChasing) {
        mob.targetYaw = Math.atan2(dxp, dzp);

        if (mob.kind === 'creeper') {
          const dist = Math.sqrt(distSq);
          if (dist < 3.2 && Math.abs(playerPos.y - mob.y) < 2.5) {
            if (!mob.fuseStarted) {
              mob.fuseStarted = true;
              soundEngine.playFuseHiss();
            }
            mob.walking = false;
            mob.fuseTimer += clampedDt;
            const pulse = Math.sin(mob.fuseTimer * 26) > 0;
            const swell = 1 + mob.fuseTimer * 0.18;
            mob.group.scale.set(swell, 1 + mob.fuseTimer * 0.08, swell);
            mob.hitMeshes.forEach((m) => {
              const mats = Array.isArray(m.material) ? m.material : [m.material];
              mats.forEach((mat) => {
                (mat as THREE.MeshStandardMaterial).emissive.setHex(
                  mob.hurtTimer > 0 ? 0xff4444 : pulse ? 0xffffff : 0x000000,
                );
                (mat as THREE.MeshStandardMaterial).emissiveIntensity = pulse ? 0.8 : 0.2;
              });
            });
            if (mob.fuseTimer >= 1.45) {
              toExplode.push(mob);
              continue;
            }
          } else {
            if (mob.fuseStarted && dist > 5.2) {
              mob.fuseStarted = false;
              mob.fuseTimer = 0;
              mob.group.scale.set(1, 1, 1);
            }
            mob.walking = !mob.fuseStarted;
          }
        } else if (mob.kind === 'skeleton') {
          const dist = Math.sqrt(distSq);
          mob.walking = dist > 7.5;
          if (dist < 14 && Math.abs(playerPos.y - mob.y) < 4 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 2.1;
            this.spawnArrow(mob.x, mob.y + 1.35, mob.z, playerPos.x, playerPos.y + 1.0, playerPos.z);
            soundEngine.playBowShoot();
          }
        } else if (mob.kind === 'breeze') {
          const dist = Math.sqrt(distSq);
          mob.walking = dist > 4.2;
          if (dist < 6.5 && Math.abs(playerPos.y - mob.y) < 3 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 2.2;
            const len = Math.max(0.1, dist);
            soundEngine.playMobAmbient('breeze');
            onPlayerAttacked(Math.max(1, Math.round(2 * dmgScale)), (dxp / len) * 9.5, (dzp / len) * 9.5);
          }
        } else {
          mob.walking = true;
          if (distSq < 1.45 * 1.45 && Math.abs(playerPos.y - mob.y) < 1.8 && mob.attackCooldown <= 0) {
            mob.attackCooldown = 1.1;
            const len = Math.max(0.1, Math.sqrt(distSq));
            const baseDmg = mob.kind === 'enderman' || mob.kind === 'creaking' ? 3 : 2;
            onPlayerAttacked(Math.max(1, Math.round(baseDmg * dmgScale)), (dxp / len) * 5.8, (dzp / len) * 5.8);
          }
        }
      } else {
        if (mob.fuseStarted) {
          mob.fuseStarted = false;
          mob.fuseTimer = 0;
          mob.group.scale.set(1, 1, 1);
        }
        mob.walkTimer -= clampedDt;
        if (mob.walkTimer <= 0) {
          mob.walking = !mob.walking;
          mob.walkTimer = mob.walking ? 2 + Math.random() * 3.5 : 1.5 + Math.random() * 3;
          if (mob.walking) {
            mob.targetYaw = mob.yaw + (Math.random() - 0.5) * 2.4;
          }
        }
      }

      // Authentic Minecraft Undead Sunlight Burn (Zombie & Skeleton burn under open daytime sky)
      const isUndead = mob.kind === 'zombie' || mob.kind === 'skeleton';
      const skyExposed =
        !isNight &&
        isUndead &&
        Math.floor(mob.y + 1.9) >= world.getTerrainHeight(Math.floor(mob.x), Math.floor(mob.z));
      if (skyExposed && mob.group.visible) {
        mob.hp -= 1.4 * clampedDt;
      }

      if (!mob.fuseStarted) {
        const firePulse = skyExposed && Math.sin(Date.now() * 0.02 + mob.id) > 0;
        const flash = mob.hurtTimer > 0 ? 0xff4444 : firePulse ? 0xff6b1a : 0x000000;
        mob.hitMeshes.forEach((m) => {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => {
            if (mob.hurtTimer > 0 || firePulse) {
              (mat as THREE.MeshStandardMaterial).emissive.setHex(flash);
              (mat as THREE.MeshStandardMaterial).emissiveIntensity = firePulse ? 0.72 : 1;
            } else if (
              mob.kind !== 'enderman' &&
              mob.kind !== 'breeze' &&
              mob.kind !== 'creaking' &&
              mob.kind !== 'copper_golem' &&
              mob.kind !== 'spider'
            ) {
              (mat as THREE.MeshStandardMaterial).emissive.setHex(0x000000);
              (mat as THREE.MeshStandardMaterial).emissiveIntensity = 1;
            }
          });
        });
      }

      let diff = mob.targetYaw - mob.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      mob.yaw += diff * Math.min(1, clampedDt * 5);

      if (Math.abs(mob.vx) > 0.05 || Math.abs(mob.vz) > 0.05) {
        const kx = mob.x + mob.vx * clampedDt;
        const kz = mob.z + mob.vz * clampedDt;
        if (!this.isSolidAt(world, kx, mob.y + 0.3, kz)) {
          mob.x = kx;
          mob.z = kz;
        }
        mob.vx *= 0.82;
        mob.vz *= 0.82;
      }

      if (mob.walking) {
        const speed =
          mob.kind === 'enderman' && isChasing
            ? 3.3
            : mob.kind === 'spider' && isChasing
            ? 3.1
            : mob.kind === 'breeze'
            ? 2.8
            : mob.kind === 'iron_golem'
            ? 2.1
            : mob.kind === 'copper_golem'
            ? 1.9
            : isChasing
            ? 2.45
            : mob.kind === 'chicken'
            ? 1.85
            : mob.kind === 'sheep'
            ? 1.5
            : 1.7;
        const nx = mob.x + Math.sin(mob.yaw) * speed * clampedDt;
        const nz = mob.z + Math.cos(mob.yaw) * speed * clampedDt;

        const blockAtFeet = this.isSolidAt(world, nx, mob.y + 0.1, nz);
        const blockAtHead = this.isSolidAt(world, nx, mob.y + 1.1, nz);
        const blockAbove = this.isSolidAt(world, nx, mob.y + 2.0, nz);
        const inWater =
          world.getBlock(Math.floor(nx), Math.floor(mob.y - 0.1), Math.floor(nz)) === BlockId.WATER;

        if (inWater && !isChasing && !golemTarget) {
          mob.targetYaw += Math.PI * 0.75;
        } else if (!blockAtFeet && !blockAtHead) {
          mob.x = nx;
          mob.z = nz;
        } else if (blockAtFeet && !blockAtHead && !blockAbove && mob.vy === 0) {
          mob.vy = mob.kind === 'spider' ? 6.5 : 5.5;
          mob.x = nx;
          mob.z = nz;
        } else if (!isChasing && !golemTarget) {
          mob.targetYaw += 1.5;
        }

        mob.stridePhase += clampedDt * (isChasing ? 10 : 8);
        const swing = Math.sin(mob.stridePhase) * 0.45;
        if (mob.kind === 'spider') {
          for (let li = 0; li < mob.legs.length; li++) {
            mob.legs[li].rotation.y = (li % 2 === 0 ? 1 : -1) * swing * 0.8;
          }
        } else if (mob.legs.length >= 4) {
          mob.legs[0].rotation.x = swing;
          mob.legs[1].rotation.x = -swing;
          mob.legs[2].rotation.x = -swing;
          mob.legs[3].rotation.x = swing;
        } else if (mob.legs.length === 2) {
          mob.legs[0].rotation.x = swing;
          mob.legs[1].rotation.x = -swing;
        }
        if ((mob.kind === 'iron_golem' || mob.kind === 'copper_golem' || mob.kind === 'creaking') && mob.arms.length === 2) {
          mob.arms[0].rotation.x = -swing * 0.85;
          mob.arms[1].rotation.x = swing * 0.85;
        }
        if (mob.wings.length === 2) {
          const flap = Math.abs(Math.sin(mob.stridePhase * 1.4)) * 0.45;
          mob.wings[0].rotation.z = flap;
          mob.wings[1].rotation.z = -flap;
        }
      } else {
        for (const leg of mob.legs) {
          leg.rotation.x *= 0.85;
        }
        for (const wing of mob.wings) {
          wing.rotation.z *= 0.85;
        }
        mob.head.rotation.x = Math.sin(Date.now() * 0.002 + mob.x) * 0.08;
      }

      // Breeze swirling wind rods animation
      if (mob.kind === 'breeze' && mob.arms.length === 4) {
        const spin = Date.now() * 0.0045 + mob.id;
        for (let r = 0; r < 4; r++) {
          const ang = spin + (r * Math.PI) / 2;
          mob.arms[r].position.set(
            Math.cos(ang) * 0.46,
            0.72 + Math.sin(spin * 1.6 + r) * 0.09,
            Math.sin(ang) * 0.46,
          );
          mob.arms[r].rotation.y = -ang;
        }
      }

      mob.vy -= (mob.kind === 'chicken' || mob.kind === 'breeze' ? 11 : 18) * clampedDt;
      const nextY = mob.y + mob.vy * clampedDt;
      if (mob.vy <= 0 && this.isSolidAt(world, mob.x, nextY, mob.z)) {
        mob.y = Math.floor(nextY) + 1;
        mob.vy = 0;
      } else {
        mob.y = nextY;
      }

      const hoverY = mob.kind === 'breeze' ? Math.sin(Date.now() * 0.004 + mob.id) * 0.16 + 0.18 : 0;
      mob.group.position.set(mob.x, mob.y + hoverY, mob.z);
      mob.group.rotation.y = mob.yaw;
    }

    // Remove hostile mobs defeated by Iron Golem
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      if (this.mobs[i].hp <= 0) {
        this.removeMob(this.mobs[i]);
      }
    }

    for (const c of toExplode) {
      const ex = Math.floor(c.x);
      const ey = Math.floor(c.y + 0.5);
      const ez = Math.floor(c.z);
      this.removeMob(c);
      onCreeperExplode(ex, ey, ez);
    }
  }

  private disposeMobGroup(grp: THREE.Group, textures?: THREE.CanvasTexture[]) {
    grp.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material.dispose();
        }
      }
    });
    if (textures) {
      textures.forEach((t) => t.dispose());
    }
  }

  public dispose(scene: THREE.Scene) {
    for (const mob of this.mobs) {
      this.disposeMobGroup(mob.group, mob.textures);
    }
    for (const a of this.arrows) {
      this.group.remove(a.mesh);
    }
    this.arrows = [];
    this.arrowGeo.dispose();
    this.arrowMat.dispose();
    scene.remove(this.group);
    this.mobs = [];
  }
}
