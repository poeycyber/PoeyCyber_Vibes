import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ARMOR_SLOTS,
  ARMOR_TIERS,
  ArmorSlot,
  ArmorTierId,
  ArmorTrimId,
  EquippedArmor,
  computeArmorDefense,
  createArmorCanvasTexture,
} from './armor';
import { WorldAtmosphere } from './atmosphere';
import { soundEngine } from './audio';
import { PlayerProfile, sanitizePlayerProfile, shadeHex } from './avatar';
import { BlockId, getBlockDef } from './blocks';
import { MobKind, MobManager } from './mobs';
import { GameMod, ResolvedModRuntime, applyModsToRegistry } from './mods';
import { BlockParticles } from './particles';
import { VoxelHit, raycastVoxel } from './raycast';
import {
  DEFAULT_CHEST_ITEMS,
  GameMode,
  SavedWorldState,
  SurvivalInventory,
  saveWorldState,
} from './storage';
import { ATLAS_COLS, ATLAS_ROWS, VoxelTextureBundle, createVoxelTextures } from './textures';
import { BiomeId, CHUNK_HEIGHT, VoxelWorld } from './world';

const BIOME_LABELS: Record<BiomeId, string> = {
  plains: 'Padang Rumput',
  forest: 'Hutan',
  pale_garden: 'Taman Pucat',
  desert: 'Gurun Pasir',
  snow_peaks: 'Puncak Salju',
  river: 'Sungai',
};

export interface HudSnapshot {
  x: number;
  y: number;
  z: number;
  biomeLabel: string;
  timeLabel: string;
  targetBlockName: string | null;
  targetIsTnt: boolean;
  miningProgress: number;
  isFlying: boolean;
  isUnderwater: boolean;
  thirdPerson: boolean;
  pointerLocked: boolean;
  health: number;
  maxHealth: number;
  hunger: number;
  xp: number;
  xpMax: number;
  xpLevel: number;
  apples: number;
  armorDefense: number;
  oxygen: number;
  hurtFlash: boolean;
  blocksBroken: number;
  blocksPlaced: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onInventorySync: (inv: SurvivalInventory) => void;
  onChestSync: (chest: SurvivalInventory) => void;
  onPlayerDied: () => void;
  onPauseRequest: () => void;
  onInventoryToggle: () => void;
  onFurnaceToggle: () => void;
  onChestToggle: () => void;
  onModsToggle: () => void;
  onToast: (msg: string) => void;
  onHotbarSelect: (slot: number) => void;
  onHotbarSync: (hotbar: BlockId[], selectedSlot: number) => void;
  onPickBlock: (blockId: BlockId) => void;
  onContextLost: (lost: boolean) => void;
}

interface ActiveTnt {
  x: number;
  y: number;
  z: number;
  timer: number;
  mesh: THREE.Mesh;
}

const PLAYER_RADIUS = 0.3;
const PLAYER_HEIGHT = 1.72;
const EYE_HEIGHT = 1.54;
const BASE_GRAVITY = 24;
const BASE_JUMP_SPEED = 8.4;

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _lookDir = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function makeAvatarTex(): { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return { canvas, tex };
}

function createNameTagSprite(name: string): {
  sprite: THREE.Sprite;
  canvas: HTMLCanvasElement;
  tex: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.position.set(0, 2.08, 0);
  sprite.scale.set(1.5, 0.375, 1);
  paintNameTagCanvas(canvas, tex, name);
  return { sprite, canvas, tex };
}

function paintNameTagCanvas(canvas: HTMLCanvasElement, tex: THREE.CanvasTexture, name: string) {
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const label = (name || 'Petualang').slice(0, 18);
  ctx.font = 'bold 26px sans-serif';
  const metrics = ctx.measureText(label);
  const boxW = Math.min(244, Math.max(84, metrics.width + 26));
  const boxX = (canvas.width - boxW) / 2;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(boxX, 12, boxW, 40);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(boxX, 12, boxW, 40);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, canvas.width / 2, 33);
  tex.needsUpdate = true;
}

function createPlayerAvatar(profile: PlayerProfile) {
  const group = new THREE.Group();

  const skin = makeAvatarTex();
  const face = makeAvatarTex();
  const hair = makeAvatarTex();
  const shirt = makeAvatarTex();
  const pants = makeAvatarTex();
  const armSkin = makeAvatarTex();
  const skinTextures = [skin.tex, face.tex, hair.tex, shirt.tex, pants.tex, armSkin.tex];

  const skinMat = new THREE.MeshStandardMaterial({ map: skin.tex, roughness: 0.72, metalness: 0.02 });
  const faceMat = new THREE.MeshStandardMaterial({ map: face.tex, roughness: 0.7, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ map: hair.tex, roughness: 0.86, metalness: 0.02 });
  const shirtMat = new THREE.MeshStandardMaterial({ map: shirt.tex, roughness: 0.84, metalness: 0.03 });
  const pantsMat = new THREE.MeshStandardMaterial({ map: pants.tex, roughness: 0.88, metalness: 0.02 });
  const armMat = new THREE.MeshStandardMaterial({ map: armSkin.tex, roughness: 0.76, metalness: 0.02 });

  const makeArmorMat = () =>
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.3 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.66, 0.24), shirtMat);
  torso.position.set(0, 1.0, 0);
  torso.castShadow = true;
  group.add(torso);

  const chestMesh = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.68, 0.3), makeArmorMat());
  chestMesh.position.set(0, 1.0, 0);
  chestMesh.visible = false;
  group.add(chestMesh);

  const head = new THREE.Group();
  head.position.set(0, 1.35, 0);
  // Avatar faces -Z in 3rd person, so faceMat goes on index 5 (-Z)
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), [
    skinMat,
    skinMat,
    hairMat,
    skinMat,
    hairMat,
    faceMat,
  ]);
  skull.position.set(0, 0.21, 0);
  skull.castShadow = true;

  const helmetMesh = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.46, 0.48), makeArmorMat());
  helmetMesh.position.set(0, 0.23, 0);
  helmetMesh.visible = false;

  // Avatar custom accessories on head
  const capMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.72 });
  const capGroup = new THREE.Group();
  const capTop = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.45), capMat);
  capTop.position.set(0, 0.4, 0);
  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.18), capMat);
  capBrim.position.set(0, 0.33, -0.26);
  capGroup.add(capTop, capBrim);
  capGroup.visible = false;

  const glassesMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.4 });
  const glassesMesh = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.09, 0.04), glassesMat);
  glassesMesh.position.set(0, 0.21, -0.215);
  glassesMesh.visible = false;

  const crownMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.75 });
  const crownMesh = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.44), crownMat);
  crownMesh.position.set(0, 0.46, 0);
  crownMesh.visible = false;

  head.add(skull, helmetMesh, capGroup, glassesMesh, crownMesh);
  group.add(head);

  const armGeo = new THREE.BoxGeometry(0.18, 0.62, 0.18);
  const pauldronGeo = new THREE.BoxGeometry(0.22, 0.28, 0.22);
  const leftArm = new THREE.Mesh(armGeo, armMat);
  leftArm.position.set(-0.34, 1.0, 0);
  leftArm.castShadow = true;
  const pauldronL = new THREE.Mesh(pauldronGeo, makeArmorMat());
  pauldronL.position.set(0, 0.17, 0);
  pauldronL.visible = false;
  leftArm.add(pauldronL);

  const rightArm = new THREE.Mesh(armGeo, armMat);
  rightArm.position.set(0.34, 1.0, 0);
  rightArm.castShadow = true;
  const pauldronR = new THREE.Mesh(pauldronGeo, makeArmorMat());
  pauldronR.position.set(0, 0.17, 0);
  pauldronR.visible = false;
  rightArm.add(pauldronR);
  group.add(leftArm, rightArm);

  const legGeo = new THREE.BoxGeometry(0.2, 0.66, 0.2);
  const legArmorGeo = new THREE.BoxGeometry(0.23, 0.48, 0.23);
  const bootGeo = new THREE.BoxGeometry(0.25, 0.22, 0.26);

  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.12, 0.33, 0);
  leftLeg.castShadow = true;
  const legArmorL = new THREE.Mesh(legArmorGeo, makeArmorMat());
  legArmorL.position.set(0, 0.08, 0);
  legArmorL.visible = false;
  const bootL = new THREE.Mesh(bootGeo, makeArmorMat());
  bootL.position.set(0, -0.22, -0.01);
  bootL.visible = false;
  leftLeg.add(legArmorL, bootL);

  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.12, 0.33, 0);
  rightLeg.castShadow = true;
  const legArmorR = new THREE.Mesh(legArmorGeo, makeArmorMat());
  legArmorR.position.set(0, 0.08, 0);
  legArmorR.visible = false;
  const bootR = new THREE.Mesh(bootGeo, makeArmorMat());
  bootR.position.set(0, -0.22, -0.01);
  bootR.visible = false;
  rightLeg.add(legArmorR, bootR);

  group.add(leftLeg, rightLeg);

  const nameTag = createNameTagSprite(profile.name);
  group.add(nameTag.sprite);

  const avatar = {
    group,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    helmetMesh,
    chestMesh,
    pauldronL,
    pauldronR,
    legArmorL,
    legArmorR,
    bootL,
    bootR,
    capGroup,
    capMat,
    glassesMesh,
    crownMesh,
    nameTag,
    canvases: { skin, face, hair, shirt, pants, armSkin },
    skinTextures,
    armorTextures: [] as THREE.CanvasTexture[],
  };

  paintPlayerAvatar(avatar, profile);
  return avatar;
}

function paintPlayerAvatar(
  avatar: ReturnType<typeof createPlayerAvatar>,
  profile: PlayerProfile,
) {
  const skinDark = shadeHex(profile.skinColor, 0.9);
  const hairLight = shadeHex(profile.hairColor, 1.15);
  const shirtDark = shadeHex(profile.shirtColor, 0.8);
  const shirtLight = shadeHex(profile.shirtColor, 1.18);
  const pantsDark = shadeHex(profile.pantsColor, 0.82);

  // Skin
  {
    const ctx = avatar.canvases.skin.canvas.getContext('2d')!;
    ctx.fillStyle = profile.skinColor;
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = skinDark;
    ctx.fillRect(2, 4, 4, 4);
    ctx.fillRect(10, 10, 4, 4);
    avatar.canvases.skin.tex.needsUpdate = true;
  }

  // Face (16x16 crisp voxel face)
  {
    const ctx = avatar.canvases.face.canvas.getContext('2d')!;
    ctx.fillStyle = profile.skinColor;
    ctx.fillRect(0, 0, 16, 16);

    // Hairline based on style
    ctx.fillStyle = profile.hairColor;
    if (profile.hairStyle === 'spiky') {
      ctx.fillRect(0, 0, 16, 3);
      ctx.fillRect(2, 3, 3, 2);
      ctx.fillRect(7, 3, 3, 2);
      ctx.fillRect(12, 3, 2, 2);
    } else if (profile.hairStyle === 'bob') {
      ctx.fillRect(0, 0, 16, 4);
      ctx.fillRect(0, 4, 2, 10);
      ctx.fillRect(14, 4, 2, 10);
    } else if (profile.hairStyle === 'hood') {
      ctx.fillRect(0, 0, 16, 4);
      ctx.fillRect(0, 0, 2, 16);
      ctx.fillRect(14, 0, 2, 16);
      ctx.fillRect(0, 14, 16, 2);
    } else {
      ctx.fillRect(0, 0, 16, 4);
    }

    if (profile.accessory === 'headband') {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, 3, 16, 2);
    }

    // Eyes
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2, 7, 4, 2);
    ctx.fillRect(10, 7, 4, 2);
    ctx.fillStyle = profile.eyeColor;
    ctx.fillRect(4, 7, 2, 2);
    ctx.fillRect(10, 7, 2, 2);

    // Nose & Mouth
    ctx.fillStyle = skinDark;
    ctx.fillRect(6, 10, 4, 2);
    ctx.fillStyle = shadeHex(profile.skinColor, 0.56);
    ctx.fillRect(6, 12, 4, 2);
    avatar.canvases.face.tex.needsUpdate = true;
  }

  // Hair / Hood
  {
    const ctx = avatar.canvases.hair.canvas.getContext('2d')!;
    ctx.fillStyle = profile.hairColor;
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = hairLight;
    ctx.fillRect(2, 2, 4, 4);
    ctx.fillRect(10, 6, 4, 4);
    if (profile.accessory === 'headband') {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, 4, 16, 2);
    }
    avatar.canvases.hair.tex.needsUpdate = true;
  }

  // Shirt
  {
    const ctx = avatar.canvases.shirt.canvas.getContext('2d')!;
    ctx.fillStyle = profile.shirtColor;
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = shirtDark;
    ctx.fillRect(0, 12, 16, 4);
    ctx.fillStyle = shirtLight;
    ctx.fillRect(5, 1, 6, 3);
    avatar.canvases.shirt.tex.needsUpdate = true;
  }

  // Arm skin + shirt sleeve
  {
    const ctx = avatar.canvases.armSkin.canvas.getContext('2d')!;
    ctx.fillStyle = profile.skinColor;
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = profile.shirtColor;
    ctx.fillRect(0, 0, 16, 6);
    ctx.fillStyle = shirtDark;
    ctx.fillRect(0, 5, 16, 1);
    avatar.canvases.armSkin.tex.needsUpdate = true;
  }

  // Pants + Shoes
  {
    const ctx = avatar.canvases.pants.canvas.getContext('2d')!;
    ctx.fillStyle = profile.pantsColor;
    ctx.fillRect(0, 0, 16, 12);
    ctx.fillStyle = pantsDark;
    ctx.fillRect(0, 9, 16, 3);
    ctx.fillStyle = profile.shoesColor;
    ctx.fillRect(0, 12, 16, 4);
    avatar.canvases.pants.tex.needsUpdate = true;
  }

  // Accessories
  avatar.capMat.color.set(profile.shirtColor);
  avatar.capGroup.visible = profile.accessory === 'cap';
  avatar.glassesMesh.visible = profile.accessory === 'glasses';
  avatar.crownMesh.visible = profile.accessory === 'crown';

  paintNameTagCanvas(avatar.nameTag.canvas, avatar.nameTag.tex, profile.name);
}

export class VoxelGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;

  private textures: VoxelTextureBundle;
  private world: VoxelWorld;
  private atmosphere: WorldAtmosphere;
  private particles: BlockParticles;
  private mobs: MobManager;
  private modRuntime: ResolvedModRuntime;

  private targetWireframe: THREE.LineSegments;
  private crackOverlay: THREE.Mesh;
  private crackMaterial: THREE.MeshBasicMaterial;
  private handMesh: THREE.Mesh;
  private firstPersonArm: THREE.Mesh;
  private swingTimer = 0;

  // Third-person avatar
  private avatar: ReturnType<typeof createPlayerAvatar>;
  private playerProfile: PlayerProfile;
  private thirdPerson = false;

  // Dynamic glowstone/neon point lights pool
  private localLights: THREE.PointLight[] = [];
  private lightScanTimer = 0;

  // Active TNT fuses
  private activeTnts: ActiveTnt[] = [];

  // Player state
  public playerPos = new THREE.Vector3();
  private playerVel = new THREE.Vector3();
  private yaw = Math.PI;
  private pitch = 0;
  private onGround = false;
  private isFlying = false;
  private lastSpacePress = 0;
  private walkBobPhase = 0;
  private footstepDist = 0;
  private currentFov = 72;

  // Survival vitals & armor
  private health = 20;
  private maxHealth = 20;
  private hunger = 20;
  private xp = 0;
  private xpLevel = 0;
  private apples = 0;
  private oxygen = 10;
  private fallPeakY = 0;
  private hurtTimer = 0;
  private regenTimer = 0;
  private hungerTimer = 0;
  private starveTimer = 0;
  private drownTimer = 0;
  private wasInWater = false;
  private inventory: SurvivalInventory;
  private chestItems: SurvivalInventory;
  private customSpawn: { x: number; y: number; z: number } | null;
  private equippedArmor: EquippedArmor;
  private armorTrim: ArmorTrimId;

  // Settings & gameplay state
  private mode: GameMode;
  private renderDistance: number;
  private hotbar: BlockId[];
  private selectedSlot: number;
  private seedStr: string;
  private blocksBroken = 0;
  private blocksPlaced = 0;
  private playing = false;
  private menuPanorama = true;
  private panoramaAngle = 0;
  private pointerLocked = false;

  // Input state
  private keys = new Set<string>();
  private mouseLeftDown = false;
  private mouseRightDown = false;
  private dragLooking = false;
  private dragMoved = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Mining state
  private currentTarget: VoxelHit | null = null;
  private miningBlockKey = '';
  private miningTime = 0;
  private placeCooldown = 0;

  // Loop & timers
  private clock = new THREE.Clock();
  private frameId = 0;
  private destroyed = false;
  private hudTimer = 0;
  private saveTimer = 0;
  private musicTimer = 6;
  private musicStep = 0;
  private envTarget: THREE.WebGLRenderTarget;

  constructor(
    container: HTMLElement,
    initialState: SavedWorldState,
    initialMods: GameMod[],
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.mode = initialState.mode;
    this.renderDistance = initialState.renderDistance;
    this.hotbar = [...initialState.hotbar];
    this.selectedSlot = initialState.selectedSlot;
    this.seedStr = initialState.seed;
    this.health = initialState.health;
    this.hunger = initialState.hunger ?? 20;
    this.xp = initialState.xp ?? 0;
    this.xpLevel = initialState.xpLevel ?? 0;
    this.apples = initialState.apples ?? 0;
    this.inventory = { ...initialState.inventory };
    this.chestItems = { ...(initialState.chestItems || DEFAULT_CHEST_ITEMS) };
    this.customSpawn = initialState.customSpawn || null;
    this.equippedArmor = { ...(initialState.equippedArmor || {}) };
    this.armorTrim = initialState.armorTrim || 'none';
    this.playerProfile = sanitizePlayerProfile(initialState.playerProfile);
    this.blocksBroken = initialState.stats.blocksBroken;
    this.blocksPlaced = initialState.stats.blocksPlaced;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const aspect =
      (container.clientWidth || window.innerWidth) /
      Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(72, aspect, 0.08, 220);
    this.camera.rotation.order = 'YXZ';
    this.camera.up.set(0, 1, 0);
    this.scene.add(this.camera);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envTarget.texture;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createVoxelTextures(maxAniso);
    this.modRuntime = applyModsToRegistry(initialMods, this.textures.atlasCanvas);
    this.textures.atlasTexture.needsUpdate = true;
    this.applyModVisuals();

    this.world = new VoxelWorld(
      this.scene,
      this.textures,
      initialState.seed,
      initialState.edits,
    );
    this.atmosphere = new WorldAtmosphere(this.scene, this.isSoftwareGl);
    this.atmosphere.timeOfDay = initialState.timeOfDay;
    this.particles = new BlockParticles(this.scene);

    if (initialState.player) {
      this.playerPos.set(initialState.player.x, initialState.player.y, initialState.player.z);
      this.yaw = initialState.player.yaw;
      this.pitch = THREE.MathUtils.clamp(initialState.player.pitch, -Math.PI / 2 + 0.02, Math.PI / 2 - 0.02);
    } else {
      this.playerPos.copy(this.world.getSpawnPosition());
      this.yaw = Math.PI;
      this.pitch = 0;
    }
    this.fallPeakY = this.playerPos.y;

    this.world.buildInitialSync(this.playerPos.x, this.playerPos.z, this.renderDistance);
    this.mobs = new MobManager(this.scene, this.world, this.playerPos);

    // Pooled dynamic lights for placed Glowstone / Neon lamps
    for (let i = 0; i < 3; i++) {
      const pl = new THREE.PointLight(0xffcf70, 0, 12, 1.6);
      this.scene.add(pl);
      this.localLights.push(pl);
    }

    // Target wireframe
    const boxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006));
    this.targetWireframe = new THREE.LineSegments(
      boxEdges,
      new THREE.LineBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.78 }),
    );
    this.targetWireframe.visible = false;
    this.scene.add(this.targetWireframe);

    // 8-stage textured mining crack overlay
    this.crackMaterial = new THREE.MeshBasicMaterial({
      map: this.textures.crackTextures[0],
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.crackOverlay = new THREE.Mesh(
      new THREE.BoxGeometry(1.012, 1.012, 1.012),
      this.crackMaterial,
    );
    this.crackOverlay.visible = false;
    this.scene.add(this.crackOverlay);

    // First-person held block & bare hand arm
    const handGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    const handMat = new THREE.MeshStandardMaterial({
      map: this.textures.atlasTexture,
      bumpMap: this.textures.bumpTexture,
      bumpScale: 0.03,
      roughnessMap: this.textures.roughnessTexture,
      roughness: 1.0,
      metalness: 0.08,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
    });
    this.handMesh = new THREE.Mesh(handGeo, handMat);
    this.handMesh.position.set(0.42, -0.34, -0.58);
    this.handMesh.rotation.set(0.18, -0.52, 0.1);
    this.camera.add(this.handMesh);

    // Third-person player avatar (constructed first so firstPersonArm can share arm skin texture)
    this.avatar = createPlayerAvatar(this.playerProfile);
    this.avatar.group.visible = false;
    this.scene.add(this.avatar.group);
    this.updateAvatarArmor();

    this.firstPersonArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.42, 0.15),
      new THREE.MeshStandardMaterial({
        map: this.avatar.canvases.armSkin.tex,
        roughness: 0.76,
        metalness: 0.02,
      }),
    );
    this.firstPersonArm.position.set(0.44, -0.38, -0.56);
    this.firstPersonArm.rotation.set(0.75, -0.25, 0.25);
    this.camera.add(this.firstPersonArm);

    this.updateHandTexture();

    this.syncCamera(0);
    this.atmosphere.update(0, this.playerPos, this.scene, false, this.renderDistance);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  public getAtlasCanvas(): HTMLCanvasElement {
    return this.textures.atlasCanvas;
  }

  public applyMods(mods: GameMod[]) {
    this.modRuntime = applyModsToRegistry(mods, this.textures.atlasCanvas);
    this.textures.atlasTexture.needsUpdate = true;
    this.textures.bumpTexture.needsUpdate = true;
    this.textures.roughnessTexture.needsUpdate = true;
    this.textures.emissiveTexture.needsUpdate = true;
    this.applyModVisuals();
    this.world.markAllDirty();
    this.updateHandTexture();
  }

  private applyModVisuals() {
    this.renderer.toneMappingExposure = this.modRuntime.warmShader ? 1.24 : 1.05;
  }

  public setMenuPanorama(active: boolean) {
    this.menuPanorama = active;
  }

  public setPlaying(active: boolean, lockPointer = true) {
    this.playing = active;
    if (active) {
      this.menuPanorama = false;
    }
    if (!active) {
      this.keys.clear();
      this.mouseLeftDown = false;
      this.mouseRightDown = false;
      this.dragLooking = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
      this.persistState();
    } else if (lockPointer) {
      this.requestLock();
    }
  }

  public requestLock() {
    try {
      const p = this.renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    } catch {
      // Fallback drag-to-look works automatically
    }
  }

  public updateSettings(opts: {
    mode?: GameMode;
    renderDistance?: number;
    hotbar?: BlockId[];
    selectedSlot?: number;
    timeOfDay?: number;
  }) {
    if (opts.mode !== undefined) {
      this.mode = opts.mode;
      if (this.mode === 'survival') {
        this.isFlying = false;
        this.fallPeakY = this.playerPos.y;
      }
    }
    if (opts.renderDistance !== undefined) {
      this.renderDistance = opts.renderDistance;
    }
    if (opts.hotbar !== undefined) {
      this.hotbar = [...opts.hotbar];
      this.updateHandTexture();
    }
    if (opts.selectedSlot !== undefined) {
      this.selectedSlot = opts.selectedSlot;
      this.updateHandTexture();
    }
    if (opts.timeOfDay !== undefined) {
      this.atmosphere.timeOfDay = opts.timeOfDay;
    }
    this.persistState();
  }

  public craftRecipe(ingredients: { blockId: BlockId; count: number }[], output: BlockId, outputCount: number): boolean {
    if (this.mode === 'survival') {
      for (const ing of ingredients) {
        if ((this.inventory[ing.blockId] || 0) < ing.count) {
          return false;
        }
      }
      for (const ing of ingredients) {
        this.inventory[ing.blockId] = (this.inventory[ing.blockId] || 0) - ing.count;
      }
    }
    this.inventory[output] = (this.inventory[output] || 0) + outputCount;
    soundEngine.playCraft();
    this.callbacks.onInventorySync({ ...this.inventory });
    this.persistState();
    return true;
  }

  public respawnPlayer() {
    if (this.customSpawn) {
      this.playerPos.set(this.customSpawn.x, this.customSpawn.y, this.customSpawn.z);
    } else {
      this.playerPos.copy(this.world.getSpawnPosition());
    }
    this.playerVel.set(0, 0, 0);
    this.yaw = Math.PI;
    this.pitch = 0;
    this.fallPeakY = this.playerPos.y;
    this.health = this.maxHealth;
    this.hunger = 20;
    this.oxygen = 10;
    this.isFlying = false;
    this.persistState();
  }

  public smeltRecipe(
    input: BlockId,
    fuelId: BlockId,
    fuelCount: number,
    output: BlockId,
    outputCount: number,
  ): boolean {
    if (this.mode === 'survival') {
      if ((this.inventory[input] || 0) < 1) return false;
      if ((this.inventory[fuelId] || 0) < fuelCount) return false;
      this.inventory[input] = (this.inventory[input] || 0) - 1;
      this.inventory[fuelId] = (this.inventory[fuelId] || 0) - fuelCount;
    }
    this.grantBlockDrop(output, outputCount);
    this.addXp(2);
    soundEngine.playCraft();
    this.persistState();
    return true;
  }

  public takeFromChest(blockId: BlockId, amount = 1): boolean {
    const avail = this.chestItems[blockId] || 0;
    if (avail <= 0) return false;
    const take = Math.min(avail, amount);
    this.chestItems[blockId] = avail - take;
    if (this.chestItems[blockId] <= 0) delete this.chestItems[blockId];
    this.grantBlockDrop(blockId, take);
    soundEngine.playUiTick();
    this.callbacks.onChestSync({ ...this.chestItems });
    this.persistState();
    return true;
  }

  public storeInChest(blockId: BlockId, amount = 1): boolean {
    if (this.mode === 'survival') {
      const avail = this.inventory[blockId] || 0;
      if (avail <= 0) return false;
      const store = Math.min(avail, amount);
      this.inventory[blockId] = avail - store;
      if (this.inventory[blockId] <= 0) {
        const idx = this.hotbar.indexOf(blockId);
        if (idx !== -1) {
          this.hotbar[idx] = BlockId.AIR;
          this.updateHandTexture();
          this.callbacks.onHotbarSync([...this.hotbar], this.selectedSlot);
        }
      }
      this.chestItems[blockId] = (this.chestItems[blockId] || 0) + store;
      this.callbacks.onInventorySync({ ...this.inventory });
    } else {
      this.chestItems[blockId] = (this.chestItems[blockId] || 0) + amount;
    }
    soundEngine.playUiTick();
    this.callbacks.onChestSync({ ...this.chestItems });
    this.persistState();
    return true;
  }

  private sleepAtBed(bx: number, by: number, bz: number) {
    this.customSpawn = { x: bx + 0.5, y: by + 1.2, z: bz + 0.5 };
    this.atmosphere.timeOfDay = 0.04;
    this.health = Math.min(this.maxHealth, this.health + 4);
    soundEngine.playSleepChime();
    this.persistState();
    this.callbacks.onToast('Tidur nyenyak! Waktu menjadi Pagi & titik respawn disimpan.');
  }

  private getXpNeeded(): number {
    return 10 + this.xpLevel * 5;
  }

  private addXp(amount: number) {
    if (amount <= 0) return;
    this.xp += amount;
    while (this.xp >= this.getXpNeeded()) {
      this.xp -= this.getXpNeeded();
      this.xpLevel++;
    }
    soundEngine.playXpDing();
  }

  public eatApple(): boolean {
    if (this.apples <= 0) return false;
    if (this.mode === 'survival' && this.hunger >= 20 && this.health >= this.maxHealth) {
      return false;
    }
    this.apples--;
    this.hunger = Math.min(20, this.hunger + 6);
    this.health = Math.min(this.maxHealth, this.health + 3);
    soundEngine.playEat();
    this.persistState();
    return true;
  }

  public setPlayerProfile(profile: PlayerProfile) {
    this.playerProfile = sanitizePlayerProfile(profile);
    paintPlayerAvatar(this.avatar, this.playerProfile);
    this.persistState();
  }

  public setEquippedArmor(armor: EquippedArmor, trim: ArmorTrimId) {
    this.equippedArmor = { ...armor };
    this.armorTrim = trim;
    this.updateAvatarArmor();
    soundEngine.playArmorEquip();
    this.persistState();
  }

  public craftAndEquipArmor(tierId: ArmorTierId, slot: ArmorSlot): boolean {
    const tier = ARMOR_TIERS[tierId];
    const slotInfo = ARMOR_SLOTS.find((s) => s.slot === slot);
    if (!tier || !slotInfo) return false;

    if (this.mode === 'survival') {
      const matId = tier.craftMaterial.blockId;
      if ((this.inventory[matId] || 0) < slotInfo.cost) {
        return false;
      }
      this.inventory[matId] = (this.inventory[matId] || 0) - slotInfo.cost;
      this.callbacks.onInventorySync({ ...this.inventory });
    }

    this.equippedArmor = { ...this.equippedArmor, [slot]: tierId };
    this.updateAvatarArmor();
    soundEngine.playArmorEquip();
    this.persistState();
    return true;
  }

  private updateAvatarArmor() {
    this.avatar.armorTextures.forEach((t) => t.dispose());
    this.avatar.armorTextures = [];

    const applyPiece = (
      meshes: THREE.Mesh[],
      tierId: ArmorTierId | undefined,
      part: 'helmet' | 'chest' | 'legs' | 'boots',
    ) => {
      if (!tierId) {
        meshes.forEach((m) => {
          m.visible = false;
        });
        return;
      }
      const tex = createArmorCanvasTexture(tierId, part, this.armorTrim);
      this.avatar.armorTextures.push(tex);
      const isMetallic = tierId !== 'leather';
      meshes.forEach((m) => {
        const mat = m.material as THREE.MeshStandardMaterial;
        mat.map = tex;
        mat.roughness = isMetallic ? 0.35 : 0.78;
        mat.metalness = isMetallic ? 0.42 : 0.04;
        mat.needsUpdate = true;
        m.visible = true;
      });
    };

    applyPiece([this.avatar.helmetMesh], this.equippedArmor.helmet, 'helmet');
    applyPiece(
      [this.avatar.chestMesh, this.avatar.pauldronL, this.avatar.pauldronR],
      this.equippedArmor.chestplate,
      'chest',
    );
    applyPiece([this.avatar.legArmorL, this.avatar.legArmorR], this.equippedArmor.leggings, 'legs');
    applyPiece([this.avatar.bootL, this.avatar.bootR], this.equippedArmor.boots, 'boots');
  }

  public persistState() {
    saveWorldState({
      seed: this.seedStr,
      mode: this.mode,
      renderDistance: this.renderDistance,
      timeOfDay: this.atmosphere.timeOfDay,
      hotbar: this.hotbar,
      selectedSlot: this.selectedSlot,
      health: this.health,
      hunger: this.hunger,
      xp: this.xp,
      xpLevel: this.xpLevel,
      apples: this.apples,
      inventory: this.inventory,
      chestItems: this.chestItems,
      customSpawn: this.customSpawn,
      equippedArmor: this.equippedArmor,
      armorTrim: this.armorTrim,
      playerProfile: this.playerProfile,
      player: {
        x: Number(this.playerPos.x.toFixed(2)),
        y: Number(this.playerPos.y.toFixed(2)),
        z: Number(this.playerPos.z.toFixed(2)),
        yaw: Number(this.yaw.toFixed(4)),
        pitch: Number(this.pitch.toFixed(4)),
      },
      edits: this.world.getEditsObject(),
      stats: {
        blocksBroken: this.blocksBroken,
        blocksPlaced: this.blocksPlaced,
      },
    });
  }

  private updateHandTexture() {
    const activeBlock = this.hotbar[this.selectedSlot] ?? BlockId.AIR;
    if (activeBlock === BlockId.AIR) {
      return;
    }
    const def = getBlockDef(activeBlock);
    if (def.isPlant) {
      this.handMesh.scale.set(1.15, 1.15, 0.08);
    } else {
      this.handMesh.scale.set(1, 1, 1);
    }
    const uvAttr = this.handMesh.geometry.attributes.uv as THREE.BufferAttribute;
    const faceTiles = def.isPlant
      ? [def.tiles.top, def.tiles.top, def.tiles.top, def.tiles.top, def.tiles.top, def.tiles.top]
      : [
          def.tiles.side,
          def.tiles.side,
          def.tiles.top,
          def.tiles.bottom,
          def.tiles.front ?? def.tiles.side,
          def.tiles.side,
        ];
    const eps = 0.0025;
    for (let f = 0; f < 6; f++) {
      const tile = faceTiles[f];
      const col = tile % ATLAS_COLS;
      const row = Math.floor(tile / ATLAS_COLS);
      const u0 = col / ATLAS_COLS + eps;
      const u1 = (col + 1) / ATLAS_COLS - eps;
      const v1 = 1 - row / ATLAS_ROWS - eps;
      const v0 = 1 - (row + 1) / ATLAS_ROWS + eps;
      const base = f * 4;
      uvAttr.setXY(base + 0, u0, v1);
      uvAttr.setXY(base + 1, u1, v1);
      uvAttr.setXY(base + 2, u0, v0);
      uvAttr.setXY(base + 3, u1, v0);
    }
    uvAttr.needsUpdate = true;
  }

  private igniteTntAt(x: number, y: number, z: number, fuse = 2.0) {
    if (this.world.getBlock(x, y, z) !== BlockId.TNT) return;
    this.world.setBlock(x, y, z, BlockId.AIR);

    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 1.02, 1.02),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xff5533,
        emissiveIntensity: 0.6,
        roughness: 0.6,
      }),
    );
    mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
    this.scene.add(mesh);
    soundEngine.playUiTick();
    this.activeTnts.push({ x, y, z, timer: fuse, mesh });
  }

  private explodeTnt(tnt: ActiveTnt) {
    this.scene.remove(tnt.mesh);
    tnt.mesh.geometry.dispose();
    (tnt.mesh.material as THREE.Material).dispose();
    const radius = Math.round(3 * this.modRuntime.tntRadiusMultiplier);
    this.explodeAt(tnt.x, tnt.y, tnt.z, radius);
  }

  private explodeAt(ex: number, ey: number, ez: number, radius: number) {
    soundEngine.playExplosion();

    for (let dx = -radius; dx <= radius; dx++) {
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dz = -radius; dz <= radius; dz++) {
          if (dx * dx + dy * dy + dz * dz > radius * radius + 1) continue;
          const bx = ex + dx;
          const by = ey + dy;
          const bz = ez + dz;
          if (by <= 0 || by >= CHUNK_HEIGHT) continue;
          const b = this.world.getBlock(bx, by, bz);
          if (b === BlockId.AIR || b === BlockId.BEDROCK || b === BlockId.OBSIDIAN) continue;

          if (b === BlockId.TNT) {
            this.igniteTntAt(bx, by, bz, 0.35);
          } else {
            const def = getBlockDef(b);
            this.world.setBlock(bx, by, bz, BlockId.AIR);
            if (Math.random() > 0.45) {
              this.particles.emit(bx, by, bz, def.particleColor, 4);
            }
            this.blocksBroken++;
          }
        }
      }
    }

    this.particles.emit(ex, ey, ez, '#ffaa44', 28);
    this.particles.emit(ex, ey + 0.5, ez, '#ef4444', 20);

    // Blast push / damage to player if nearby
    const dx = this.playerPos.x - (ex + 0.5);
    const dy = this.playerPos.y - (ey + 0.5);
    const dz = this.playerPos.z - (ez + 0.5);
    const dist = Math.hypot(dx, dy, dz);
    if (dist < radius + 2.5) {
      const push = (radius + 2.5 - dist) * 2.2;
      this.playerVel.y += Math.max(4, push * 0.9);
      if (this.mode === 'survival') {
        const dmg = Math.max(2, Math.round((radius + 2 - dist) * 2.2));
        this.applyPlayerDamage(dmg, (dx / Math.max(0.2, dist)) * 6, (dz / Math.max(0.2, dist)) * 6);
      }
    }
  }

  private applyPlayerDamage(amount: number, pushX = 0, pushZ = 0) {
    if (this.mode !== 'survival' || this.health <= 0) return;
    const defense = computeArmorDefense(this.equippedArmor);
    const reducedDamage = Math.max(1, Math.round(amount * (1 - defense * 0.035)));
    this.health = Math.max(0, this.health - reducedDamage);
    this.hurtTimer = 0.35;
    this.playerVel.x += pushX;
    this.playerVel.z += pushZ;
    soundEngine.playHurt();

    if (this.health <= 0) {
      this.setPlaying(false);
      this.callbacks.onPlayerDied();
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.playing) return;

    if (e.code === 'KeyE') {
      e.preventDefault();
      this.callbacks.onInventoryToggle();
      return;
    }

    if (e.code === 'KeyM') {
      e.preventDefault();
      this.callbacks.onModsToggle();
      return;
    }

    if (e.code === 'KeyV') {
      this.thirdPerson = !this.thirdPerson;
      const hasBlockInHand = (this.hotbar[this.selectedSlot] ?? BlockId.AIR) !== BlockId.AIR;
      this.handMesh.visible = !this.thirdPerson && hasBlockInHand;
      this.firstPersonArm.visible = !this.thirdPerson && !hasBlockInHand;
      this.avatar.group.visible = this.thirdPerson;
      soundEngine.playUiTick();
      return;
    }

    if (e.code === 'KeyG') {
      if (this.currentTarget && this.currentTarget.blockId === BlockId.TNT) {
        this.igniteTntAt(this.currentTarget.x, this.currentTarget.y, this.currentTarget.z);
      }
      return;
    }

    if (e.code === 'Escape') {
      this.callbacks.onPauseRequest();
      return;
    }

    if (e.code.startsWith('Digit')) {
      const num = parseInt(e.code.slice(5), 10);
      if (num >= 1 && num <= 9) {
        this.selectedSlot = num - 1;
        this.updateHandTexture();
        soundEngine.playUiTick();
        this.callbacks.onHotbarSelect(this.selectedSlot);
        return;
      }
    }

    if (e.code === 'KeyF' || e.code === 'KeyQ') {
      this.tryPlaceBlock();
      return;
    }
    if (e.code === 'KeyP') {
      this.tryPickBlock();
      return;
    }

    if (e.code === 'KeyR') {
      this.eatApple();
      return;
    }

    if (e.code === 'Space' && !e.repeat && this.mode === 'creative') {
      const now = performance.now();
      if (now - this.lastSpacePress < 280) {
        this.isFlying = !this.isFlying;
        this.playerVel.y = 0;
        this.lastSpacePress = 0;
      } else {
        this.lastSpacePress = now;
      }
    }

    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent) => {
    if (!this.playing) return;
    if (this.pointerLocked) {
      this.yaw -= e.movementX * 0.0022;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - e.movementY * 0.0022,
        -Math.PI / 2 + 0.02,
        Math.PI / 2 - 0.02,
      );
    } else if (this.dragLooking) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        this.dragMoved = true;
      }
      this.yaw -= dx * 0.004;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - dy * 0.004,
        -Math.PI / 2 + 0.02,
        Math.PI / 2 - 0.02,
      );
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private onMouseDown = (e: MouseEvent) => {
    if (!this.playing) return;
    if (e.target !== this.renderer.domElement) return;

    if (!this.pointerLocked) {
      this.requestLock();
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.dragMoved = false;
      if (e.button === 0) {
        this.dragLooking = true;
      }
    }

    if (e.button === 0) {
      this.mouseLeftDown = true;
      if (this.pointerLocked) {
        // First check mob melee attack
        _rayOrigin.copy(this.camera.position);
        this.camera.getWorldDirection(_lookDir);
        const mobHit = this.mobs.tryHitMob(_rayOrigin, _lookDir, 3.8);
        if (mobHit.hit) {
          this.swingTimer = 0.22;
          soundEngine.playHurt();
          if (mobHit.killed) {
            this.handleMobKilled(mobHit.kind);
          }
          if (mobHit.pos) {
            this.particles.emit(mobHit.pos.x - 0.5, mobHit.pos.y - 0.5, mobHit.pos.z - 0.5, '#ef4444', 10);
          }
          return;
        }
        if (this.mode === 'creative') {
          this.breakTargetedBlock();
        }
      }
    } else if (e.button === 2) {
      this.mouseRightDown = true;
      if (this.currentTarget && this.currentTarget.blockId === BlockId.TNT && this.keys.has('KeyC')) {
        this.igniteTntAt(this.currentTarget.x, this.currentTarget.y, this.currentTarget.z);
        return;
      }
      if (this.currentTarget && !this.keys.has('KeyC')) {
        const tid = this.currentTarget.blockId;
        if (tid === BlockId.CRAFTING_TABLE || tid === BlockId.CRAFTER) {
          this.callbacks.onInventoryToggle();
          return;
        }
        if (tid === BlockId.FURNACE) {
          this.callbacks.onFurnaceToggle();
          return;
        }
        if (tid === BlockId.CHEST) {
          this.callbacks.onChestToggle();
          return;
        }
        if (tid === BlockId.RED_BED) {
          this.sleepAtBed(this.currentTarget.x, this.currentTarget.y, this.currentTarget.z);
          return;
        }
      }
      this.tryPlaceBlock();
    } else if (e.button === 1) {
      e.preventDefault();
      this.tryPickBlock();
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      if (!this.pointerLocked && this.dragLooking && !this.dragMoved && this.playing) {
        _rayOrigin.copy(this.camera.position);
        this.camera.getWorldDirection(_lookDir);
        const mobHit = this.mobs.tryHitMob(_rayOrigin, _lookDir, 3.8);
        if (mobHit.hit) {
          this.swingTimer = 0.22;
          soundEngine.playHurt();
          if (mobHit.killed) {
            this.handleMobKilled(mobHit.kind);
          }
        } else {
          this.breakTargetedBlock();
        }
      }
      this.dragLooking = false;
      this.mouseLeftDown = false;
      this.miningTime = 0;
    } else if (e.button === 2) {
      this.mouseRightDown = false;
    }
  };

  private onWheel = (e: WheelEvent) => {
    if (!this.playing) return;
    const dir = e.deltaY > 0 ? 1 : -1;
    this.selectedSlot = (this.selectedSlot + dir + 9) % 9;
    this.updateHandTexture();
    soundEngine.playUiTick();
    this.callbacks.onHotbarSelect(this.selectedSlot);
  };

  private onContextMenu = (e: MouseEvent) => {
    if (e.target === this.renderer.domElement) {
      e.preventDefault();
    }
  };

  private onPointerLockChange = () => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    this.pointerLocked = locked;
  };

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onWebGLContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private onWebGLContextRestored = () => {
    this.callbacks.onContextLost(false);
  };

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('resize', this.onResize);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onWebGLContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onWebGLContextRestored);
  }

  public triggerMobileAction(action: 'break' | 'place' | 'jump') {
    if (!this.playing) return;
    if (action === 'break') {
      this.breakTargetedBlock();
    } else if (action === 'place') {
      this.tryPlaceBlock();
    } else if (action === 'jump') {
      if (this.onGround) {
        this.playerVel.y = BASE_JUMP_SPEED * this.modRuntime.jumpMultiplier;
        this.onGround = false;
        soundEngine.playJump();
      }
    }
  }

  private tryPickBlock() {
    if (!this.currentTarget) return;
    const picked = this.currentTarget.blockId;
    if (getBlockDef(picked).placeable) {
      this.callbacks.onPickBlock(picked);
      soundEngine.playUiTick();
    }
  }

  private grantBlockDrop(dropId: BlockId, count = 1) {
    const def = getBlockDef(dropId);
    if (!def.placeable) return;
    this.inventory[dropId] = (this.inventory[dropId] || 0) + count;
    this.callbacks.onInventorySync({ ...this.inventory });

    if (!this.hotbar.includes(dropId)) {
      let targetIdx = -1;
      if (this.hotbar[this.selectedSlot] === BlockId.AIR) {
        targetIdx = this.selectedSlot;
      } else {
        targetIdx = this.hotbar.indexOf(BlockId.AIR);
      }
      if (targetIdx !== -1) {
        this.hotbar[targetIdx] = dropId;
        this.updateHandTexture();
        this.callbacks.onHotbarSync([...this.hotbar], this.selectedSlot);
      }
    }
  }

  private handleMobKilled(kind?: MobKind) {
    this.addXp(kind === 'enderman' || kind === 'breeze' || kind === 'creaking' ? 8 : 5);
    if (kind === 'sheep') {
      this.grantBlockDrop(BlockId.WHITE_WOOL, 2);
      this.apples++;
      this.callbacks.onToast('Mengalahkan Domba: +2 Wol Putih & +1 Apel');
    } else if (kind === 'cow' || kind === 'pig' || kind === 'chicken') {
      this.apples++;
      this.callbacks.onToast('Mendapat bahan makanan (+1 Apel)');
    } else if (kind === 'zombie') {
      this.grantBlockDrop(BlockId.IRON_ORE, 1);
      this.callbacks.onToast('Mengalahkan Zombi: +1 Bijih Besi');
    } else if (kind === 'skeleton') {
      this.grantBlockDrop(BlockId.COAL_ORE, 2);
      this.callbacks.onToast('Mengalahkan Tengkorak: +2 Batu Bara');
    } else if (kind === 'spider') {
      this.grantBlockDrop(BlockId.WHITE_WOOL, 1);
      this.callbacks.onToast('Mengalahkan Laba-Laba: +1 Wol Putih');
    } else if (kind === 'creeper') {
      this.grantBlockDrop(BlockId.TNT, 1);
      this.callbacks.onToast('Mengalahkan Creeper: +1 TNT');
    } else if (kind === 'enderman') {
      this.grantBlockDrop(BlockId.OBSIDIAN, 1);
      this.callbacks.onToast('Mengalahkan Enderman: +1 Obsidian');
    } else if (kind === 'breeze') {
      this.grantBlockDrop(BlockId.COPPER_BULB, 1);
      this.callbacks.onToast('Mengalahkan Breeze: +1 Bohlam Tembaga');
    } else if (kind === 'creaking') {
      this.grantBlockDrop(BlockId.RESIN_BRICK, 2);
      this.callbacks.onToast('Mengalahkan Creaking: +2 Bata Resin');
    }
  }

  private breakTargetedBlock() {
    if (!this.currentTarget) return;
    const { x, y, z, blockId } = this.currentTarget;
    if (blockId === BlockId.BEDROCK || blockId === BlockId.AIR) return;

    const def = getBlockDef(blockId);
    this.world.setBlock(x, y, z, BlockId.AIR);
    this.particles.emit(x, y, z, def.particleColor, 14);
    soundEngine.playBlockBreak(def.sound);
    this.swingTimer = 0.22;
    this.blocksBroken++;
    this.miningTime = 0;

    // XP from ores & Apple drops from Oak/Pale leaves
    if (
      blockId === BlockId.COAL_ORE ||
      blockId === BlockId.COPPER_ORE ||
      blockId === BlockId.IRON_ORE ||
      blockId === BlockId.GOLD_ORE ||
      blockId === BlockId.DIAMOND_ORE
    ) {
      this.addXp(blockId === BlockId.DIAMOND_ORE ? 6 : blockId === BlockId.GOLD_ORE ? 4 : 2);
    } else if (
      (blockId === BlockId.LEAVES || blockId === BlockId.PALE_LEAVES) &&
      Math.random() < 0.35
    ) {
      this.apples++;
    } else if (blockId === BlockId.TALL_GRASS && Math.random() < 0.16) {
      this.apples++;
    }

    // Authentic Minecraft Survival mining drops (Stone -> Cobblestone, Grass -> Dirt)
    let dropId = blockId;
    if (this.mode === 'survival') {
      if (blockId === BlockId.STONE) dropId = BlockId.COBBLESTONE;
      else if (blockId === BlockId.GRASS) dropId = BlockId.DIRT;
    }

    if (getBlockDef(dropId).placeable) {
      this.grantBlockDrop(dropId, 1);
    }
  }

  private tryPlaceBlock() {
    if (!this.currentTarget || this.placeCooldown > 0) return;
    const { x, y, z, nx, ny, nz } = this.currentTarget;
    const px = x + nx;
    const py = y + ny;
    const pz = z + nz;
    if (py < 1 || py >= CHUNK_HEIGHT) return;

    const blockToPlace = this.hotbar[this.selectedSlot] ?? BlockId.AIR;
    const def = getBlockDef(blockToPlace);
    if (!def.placeable) return;

    const pMinX = this.playerPos.x - PLAYER_RADIUS;
    const pMaxX = this.playerPos.x + PLAYER_RADIUS;
    const pMinY = this.playerPos.y;
    const pMaxY = this.playerPos.y + PLAYER_HEIGHT;
    const pMinZ = this.playerPos.z - PLAYER_RADIUS;
    const pMaxZ = this.playerPos.z + PLAYER_RADIUS;

    const overlapsPlayer =
      px + 1 > pMinX &&
      px < pMaxX &&
      py + 1 > pMinY &&
      py < pMaxY &&
      pz + 1 > pMinZ &&
      pz < pMaxZ;
    if (def.solid && overlapsPlayer) return;

    if (this.mode === 'survival') {
      const avail = this.inventory[blockToPlace] || 0;
      if (avail <= 0) return;
      const nextAvail = avail - 1;
      this.inventory[blockToPlace] = nextAvail;
      this.callbacks.onInventorySync({ ...this.inventory });
      if (nextAvail <= 0) {
        this.hotbar[this.selectedSlot] = BlockId.AIR;
        this.updateHandTexture();
        this.callbacks.onHotbarSync([...this.hotbar], this.selectedSlot);
      }
    }

    this.world.setBlock(px, py, pz, blockToPlace);
    soundEngine.playBlockPlace(def.sound);
    this.swingTimer = 0.2;
    this.placeCooldown = 0.16;
    this.blocksPlaced++;
  }

  private collidesAt(x: number, y: number, z: number): boolean {
    const minX = Math.floor(x - PLAYER_RADIUS);
    const maxX = Math.floor(x + PLAYER_RADIUS);
    const minY = Math.floor(y + 0.02);
    const maxY = Math.floor(y + PLAYER_HEIGHT - 0.02);
    const minZ = Math.floor(z - PLAYER_RADIUS);
    const maxZ = Math.floor(z + PLAYER_RADIUS);

    for (let bx = minX; bx <= maxX; bx++) {
      for (let by = minY; by <= maxY; by++) {
        for (let bz = minZ; bz <= maxZ; bz++) {
          const b = this.world.getBlock(bx, by, bz);
          if (getBlockDef(b).solid) return true;
        }
      }
    }
    return false;
  }

  private updatePlayer(dt: number) {
    const isSneaking = this.keys.has('KeyC');
    const isSprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();

    let moveForward = 0;
    let moveRight = 0;
    if (this.playing) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;
    }

    const inWater =
      this.world.getBlock(
        Math.floor(this.playerPos.x),
        Math.floor(this.playerPos.y + 0.4),
        Math.floor(this.playerPos.z),
      ) === BlockId.WATER;

    if (inWater && !this.wasInWater && this.playing) {
      soundEngine.playSplash();
    }
    this.wasInWater = inWater;

    const spdMult = this.modRuntime.speedMultiplier;
    const baseSpeed =
      (this.isFlying ? 11.5 : inWater ? 3.2 : isSneaking ? 2.6 : isSprinting ? 7.6 : 5.0) *
      spdMult;

    let wishX = _forward.x * moveForward + _right.x * moveRight;
    let wishZ = _forward.z * moveForward + _right.z * moveRight;
    const wishLen = Math.hypot(wishX, wishZ);
    if (wishLen > 0.001) {
      wishX = (wishX / wishLen) * baseSpeed;
      wishZ = (wishZ / wishLen) * baseSpeed;
    }

    const accel = this.onGround || this.isFlying ? 16 : 6;
    this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, wishX, accel, dt);
    this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, wishZ, accel, dt);

    const gravity = BASE_GRAVITY * this.modRuntime.gravityMultiplier;
    const jumpSpeed = BASE_JUMP_SPEED * this.modRuntime.jumpMultiplier;

    if (this.isFlying) {
      let wishY = 0;
      if (this.playing && this.keys.has('Space')) wishY += 7.5 * spdMult;
      if (this.playing && isSneaking) wishY -= 7.5 * spdMult;
      this.playerVel.y = THREE.MathUtils.damp(this.playerVel.y, wishY, 12, dt);
      this.fallPeakY = this.playerPos.y;
    } else if (inWater) {
      this.playerVel.y -= gravity * 0.28 * dt;
      if (this.playing && this.keys.has('Space')) {
        this.playerVel.y = Math.min(4.2, this.playerVel.y + 18 * dt);
      }
      this.playerVel.y = Math.max(-4.5, this.playerVel.y * 0.94);
      this.fallPeakY = this.playerPos.y;
    } else {
      this.playerVel.y -= gravity * dt;
      if (this.playing && this.keys.has('Space') && this.onGround) {
        this.playerVel.y = jumpSpeed;
        this.onGround = false;
        soundEngine.playJump();
      }
      if (this.playerPos.y > this.fallPeakY) {
        this.fallPeakY = this.playerPos.y;
      }
    }

    const prevX = this.playerPos.x;
    const prevZ = this.playerPos.z;

    const nextX = this.playerPos.x + this.playerVel.x * dt;
    if (!this.collidesAt(nextX, this.playerPos.y, this.playerPos.z)) {
      if (
        !isSneaking ||
        !this.onGround ||
        this.collidesAt(nextX, this.playerPos.y - 0.15, this.playerPos.z)
      ) {
        this.playerPos.x = nextX;
      } else {
        this.playerVel.x = 0;
      }
    } else {
      this.playerVel.x = 0;
    }

    const nextZ = this.playerPos.z + this.playerVel.z * dt;
    if (!this.collidesAt(this.playerPos.x, this.playerPos.y, nextZ)) {
      if (
        !isSneaking ||
        !this.onGround ||
        this.collidesAt(this.playerPos.x, this.playerPos.y - 0.15, nextZ)
      ) {
        this.playerPos.z = nextZ;
      } else {
        this.playerVel.z = 0;
      }
    } else {
      this.playerVel.z = 0;
    }

    const nextY = this.playerPos.y + this.playerVel.y * dt;
    if (!this.collidesAt(this.playerPos.x, nextY, this.playerPos.z)) {
      this.playerPos.y = nextY;
      this.onGround = false;
    } else {
      if (this.playerVel.y < 0) {
        this.playerPos.y = Math.floor(nextY) + 1;
        if (!this.onGround && this.mode === 'survival' && !inWater) {
          const fallDist = this.fallPeakY - this.playerPos.y;
          if (fallDist > 3.6 && this.modRuntime.gravityMultiplier > 0.5) {
            const dmg = Math.floor((fallDist - 3.2) * 1.5);
            if (dmg > 0) this.applyPlayerDamage(dmg);
          }
        }
        this.fallPeakY = this.playerPos.y;
        this.onGround = true;
        if (this.isFlying && this.mode === 'creative') {
          this.isFlying = false;
        }
      }
      this.playerVel.y = 0;
    }

    if (this.playerPos.y < -15) {
      this.respawnPlayer();
    }

    const movedDist = Math.hypot(this.playerPos.x - prevX, this.playerPos.z - prevZ);
    if (this.onGround && !this.isFlying && movedDist > 0.001) {
      this.walkBobPhase += movedDist * 2.2;
      this.footstepDist += movedDist;
      if (this.footstepDist > 1.75) {
        this.footstepDist = 0;
        const blockUnder = this.world.getBlock(
          Math.floor(this.playerPos.x),
          Math.floor(this.playerPos.y - 0.2),
          Math.floor(this.playerPos.z),
        );
        soundEngine.playFootstep(inWater ? 'water' : getBlockDef(blockUnder).sound);
      }
    } else {
      this.walkBobPhase = THREE.MathUtils.damp(this.walkBobPhase, 0, 8, dt);
    }

    const targetFov = isSprinting && wishLen > 0.1 ? 81 : 72;
    if (Math.abs(this.currentFov - targetFov) > 0.05) {
      this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 10, dt);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }
  }

  private syncCamera(dt: number) {
    if (!this.playing && this.menuPanorama) {
      this.panoramaAngle += dt * 0.11;
      const dist = 12;
      const cx = this.playerPos.x + Math.sin(this.panoramaAngle) * dist;
      const cz = this.playerPos.z + Math.cos(this.panoramaAngle) * dist;
      const cy = Math.max(this.playerPos.y + 5.5, 23);
      this.camera.position.set(cx, cy, cz);
      this.camera.lookAt(this.playerPos.x, this.playerPos.y + 1.5, this.playerPos.z);
      this.handMesh.visible = false;
      this.firstPersonArm.visible = false;
      this.avatar.group.visible = false;
      return;
    }

    const hasBlockInHand = (this.hotbar[this.selectedSlot] ?? BlockId.AIR) !== BlockId.AIR;
    this.handMesh.visible = !this.thirdPerson && hasBlockInHand;
    this.firstPersonArm.visible = !this.thirdPerson && !hasBlockInHand;
    this.avatar.group.visible = this.thirdPerson;

    const eyeY = this.playerPos.y + EYE_HEIGHT + (this.thirdPerson ? 0 : Math.sin(this.walkBobPhase * 2) * 0.045);

    if (this.swingTimer > 0) {
      this.swingTimer = Math.max(0, this.swingTimer - dt);
    }
    const swingProgress = this.swingTimer > 0 ? Math.sin((this.swingTimer / 0.22) * Math.PI) : 0;

    if (this.thirdPerson) {
      // Position third-person avatar upright
      this.avatar.group.position.set(this.playerPos.x, this.playerPos.y, this.playerPos.z);
      this.avatar.group.rotation.set(0, this.yaw, 0);
      this.avatar.head.rotation.set(this.pitch * 0.6, 0, 0);
      const limbSwing = Math.sin(this.walkBobPhase * 2) * 0.65;
      this.avatar.leftLeg.rotation.x = limbSwing;
      this.avatar.rightLeg.rotation.x = -limbSwing;
      this.avatar.leftArm.rotation.x = -limbSwing * 0.8;
      this.avatar.rightArm.rotation.x = limbSwing * 0.8 - swingProgress * 1.4;

      // Orbit camera 3.6 blocks behind with terrain wall pull-in
      const camBackX = Math.sin(this.yaw) * Math.cos(this.pitch);
      const camBackY = -Math.sin(this.pitch);
      const camBackZ = Math.cos(this.yaw) * Math.cos(this.pitch);
      let camDist = 3.6;
      for (let d = 0.5; d <= 3.6; d += 0.25) {
        const tx = this.playerPos.x + camBackX * d;
        const ty = eyeY + camBackY * d;
        const tz = this.playerPos.z + camBackZ * d;
        const b = this.world.getBlock(Math.floor(tx), Math.floor(ty), Math.floor(tz));
        if (getBlockDef(b).solid) {
          camDist = Math.max(0.6, d - 0.35);
          break;
        }
      }
      this.camera.position.set(
        this.playerPos.x + camBackX * camDist,
        eyeY + camBackY * camDist + 0.15,
        this.playerPos.z + camBackZ * camDist,
      );
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    } else {
      this.camera.position.set(this.playerPos.x, eyeY, this.playerPos.z);
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');

      const bobX = Math.cos(this.walkBobPhase) * 0.018;
      const bobY = Math.abs(Math.sin(this.walkBobPhase)) * -0.022;
      this.handMesh.position.set(
        0.42 + bobX - swingProgress * 0.14,
        -0.34 + bobY - swingProgress * 0.08,
        -0.58 - swingProgress * 0.12,
      );
      this.handMesh.rotation.set(
        0.18 - swingProgress * 0.9,
        -0.52 + swingProgress * 0.35,
        0.1,
      );

      this.firstPersonArm.position.set(
        0.44 + bobX - swingProgress * 0.16,
        -0.38 + bobY - swingProgress * 0.06,
        -0.56 - swingProgress * 0.14,
      );
      this.firstPersonArm.rotation.set(
        0.75 - swingProgress * 1.15,
        -0.25 + swingProgress * 0.3,
        0.25,
      );
    }
  }

  private updateRaycastAndMining(dt: number) {
    if (this.placeCooldown > 0) this.placeCooldown -= dt;

    _rayOrigin.copy(this.camera.position);
    this.camera.getWorldDirection(_lookDir);
    const hit = raycastVoxel(this.world, _rayOrigin, _lookDir, this.modRuntime.reachDistance);
    this.currentTarget = hit;

    if (hit) {
      this.targetWireframe.visible = true;
      this.targetWireframe.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);

      const key = `${hit.x},${hit.y},${hit.z}`;
      if (key !== this.miningBlockKey) {
        this.miningBlockKey = key;
        this.miningTime = 0;
      }

      const def = getBlockDef(hit.blockId);
      const effectiveHardness =
        this.mode === 'creative'
          ? 0.14
          : def.hardness / this.modRuntime.miningSpeedMultiplier;

      if (this.playing && this.mouseLeftDown && this.pointerLocked) {
        if (this.mode === 'creative') {
          this.miningTime += dt;
          if (this.miningTime >= 0.14) {
            this.breakTargetedBlock();
          }
        } else if (Number.isFinite(effectiveHardness)) {
          this.miningTime += dt;
          if (Math.floor(this.miningTime * 6) !== Math.floor((this.miningTime - dt) * 6)) {
            this.swingTimer = 0.16;
          }
          if (this.miningTime >= effectiveHardness) {
            this.breakTargetedBlock();
          }
        }
      } else {
        this.miningTime = 0;
      }

      const progress =
        Number.isFinite(effectiveHardness) && effectiveHardness > 0
          ? Math.min(1, this.miningTime / effectiveHardness)
          : 0;
      if (progress > 0.02) {
        this.crackOverlay.visible = true;
        this.crackOverlay.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
        const stage = Math.min(7, Math.floor(progress * 8));
        this.crackMaterial.map = this.textures.crackTextures[stage];
        this.crackMaterial.needsUpdate = true;
      } else {
        this.crackOverlay.visible = false;
      }
    } else {
      this.targetWireframe.visible = false;
      this.crackOverlay.visible = false;
      this.miningBlockKey = '';
      this.miningTime = 0;
    }

    if (this.playing && this.mouseRightDown && this.pointerLocked && this.placeCooldown <= 0) {
      this.tryPlaceBlock();
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    const tick = () => {
      if (this.destroyed) return;
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);

      if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dt);

      this.updatePlayer(dt);
      this.syncCamera(dt);
      this.updateRaycastAndMining(dt);
      this.world.updateAroundPlayer(this.playerPos.x, this.playerPos.z, this.renderDistance, 2);

      // Update active TNT fuses
      for (let i = this.activeTnts.length - 1; i >= 0; i--) {
        const tnt = this.activeTnts[i];
        tnt.timer -= dt;
        const pulse = Math.sin(tnt.timer * 22) > 0;
        const mat = tnt.mesh.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = pulse ? 1.2 : 0.2;
        const scale = 1.02 + (pulse ? 0.06 : 0);
        tnt.mesh.scale.setScalar(scale);
        if (tnt.timer <= 0) {
          this.activeTnts.splice(i, 1);
          this.explodeTnt(tnt);
        }
      }

      // Scan nearest emissive blocks for dynamic local lighting every 0.4s
      this.lightScanTimer += dt;
      if (this.lightScanTimer >= 0.4) {
        this.lightScanTimer = 0;
        const lights = this.world.findNearestEmissiveLights(
          this.playerPos.x,
          this.playerPos.y + 1,
          this.playerPos.z,
          this.localLights.length,
        );
        for (let i = 0; i < this.localLights.length; i++) {
          const pl = this.localLights[i];
          if (i < lights.length) {
            pl.position.set(lights[i].x, lights[i].y, lights[i].z);
            pl.color.set(lights[i].color);
            pl.intensity = 2.6;
          } else {
            pl.intensity = 0;
          }
        }
      }

      const headBlock = this.world.getBlock(
        Math.floor(this.camera.position.x),
        Math.floor(this.camera.position.y),
        Math.floor(this.camera.position.z),
      );
      const isUnderwater = headBlock === BlockId.WATER;

      // Survival oxygen, hunger, & natural regeneration
      if (this.mode === 'survival' && this.playing) {
        if (isUnderwater) {
          this.oxygen = Math.max(0, this.oxygen - dt * 0.9);
          if (this.oxygen <= 0) {
            this.drownTimer += dt;
            if (this.drownTimer >= 1.2) {
              this.drownTimer = 0;
              this.applyPlayerDamage(2);
            }
          }
        } else {
          this.oxygen = Math.min(10, this.oxygen + dt * 3.5);
          this.drownTimer = 0;
        }

        const isSprintingNow = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
        this.hungerTimer += dt * (isSprintingNow ? 1.45 : 0.35);
        if (this.hungerTimer >= 14) {
          this.hungerTimer = 0;
          if (this.hunger > 0) {
            this.hunger = Math.max(0, this.hunger - 1);
          }
        }

        if ((this.hunger >= 18 || this.modRuntime.regenHealth) && this.health < this.maxHealth) {
          this.regenTimer += dt;
          if (this.regenTimer >= 2.6) {
            this.regenTimer = 0;
            this.health = Math.min(this.maxHealth, this.health + 1);
          }
        } else {
          this.regenTimer = 0;
        }

        if (this.hunger <= 0 && this.health > 1) {
          this.starveTimer += dt;
          if (this.starveTimer >= 3.5) {
            this.starveTimer = 0;
            this.applyPlayerDamage(1);
          }
        } else {
          this.starveTimer = 0;
        }
      } else {
        this.oxygen = 10;
      }

      this.atmosphere.update(dt, this.playerPos, this.scene, isUnderwater, this.renderDistance);
      const isNight = this.atmosphere.getPhaseLabel() === 'Malam';

      if (this.playing) {
        this.musicTimer -= dt;
        if (this.musicTimer <= 0) {
          this.musicTimer = 11 + Math.random() * 8;
          soundEngine.playCalmAmbientChord(this.musicStep++);
        }
      }

      this.particles.update(dt);
      this.mobs.update(
        dt,
        this.world,
        this.playerPos,
        this.mode,
        isNight,
        this.modRuntime.peaceful,
        this.playing,
        (dmg, px, pz) => this.applyPlayerDamage(dmg, px, pz),
        (ex, ey, ez) => this.explodeAt(ex, ey, ez, 2),
      );

      this.renderer.render(this.scene, this.camera);

      this.hudTimer += dt;
      if (this.hudTimer >= 0.1) {
        this.hudTimer = 0;
        const hit = this.currentTarget;
        const def = hit ? getBlockDef(hit.blockId) : null;
        const hardness =
          hit && def && this.mode === 'survival'
            ? def.hardness / this.modRuntime.miningSpeedMultiplier
            : 0.14;
        const miningProgress =
          hit && Number.isFinite(hardness) && hardness > 0 && this.miningTime > 0
            ? Math.min(1, this.miningTime / hardness)
            : 0;

        const px = Math.floor(this.playerPos.x);
        const pz = Math.floor(this.playerPos.z);
        const biomeId = this.world.getBiomeAt(px, pz);

        this.callbacks.onHudUpdate({
          x: px,
          y: Math.floor(this.playerPos.y),
          z: pz,
          biomeLabel: BIOME_LABELS[biomeId],
          timeLabel: this.atmosphere.getPhaseLabel(),
          targetBlockName: def ? def.name : null,
          targetIsTnt: hit?.blockId === BlockId.TNT,
          miningProgress,
          isFlying: this.isFlying,
          isUnderwater,
          thirdPerson: this.thirdPerson,
          pointerLocked: this.pointerLocked,
          health: this.health,
          maxHealth: this.maxHealth,
          hunger: this.hunger,
          xp: this.xp,
          xpMax: this.getXpNeeded(),
          xpLevel: this.xpLevel,
          apples: this.apples,
          armorDefense: computeArmorDefense(this.equippedArmor),
          oxygen: this.oxygen,
          hurtFlash: this.hurtTimer > 0,
          blocksBroken: this.blocksBroken,
          blocksPlaced: this.blocksPlaced,
        });
      }

      this.saveTimer += dt;
      if (this.saveTimer >= 10) {
        this.saveTimer = 0;
        this.persistState();
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose() {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.persistState();

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onWebGLContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onWebGLContextRestored);

    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }

    for (const tnt of this.activeTnts) {
      this.scene.remove(tnt.mesh);
      tnt.mesh.geometry.dispose();
      (tnt.mesh.material as THREE.Material).dispose();
    }
    this.activeTnts = [];

    for (const pl of this.localLights) {
      this.scene.remove(pl);
    }

    this.world.dispose();
    this.atmosphere.dispose(this.scene);
    this.particles.dispose(this.scene);
    this.mobs.dispose(this.scene);

    this.avatar.skinTextures.forEach((t) => t.dispose());
    this.avatar.armorTextures.forEach((t) => t.dispose());
    this.avatar.nameTag.tex.dispose();
    (this.avatar.nameTag.sprite.material as THREE.Material).dispose();
    this.avatar.group.traverse((obj) => {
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
    this.scene.remove(this.avatar.group);

    this.targetWireframe.geometry.dispose();
    (this.targetWireframe.material as THREE.Material).dispose();
    this.crackOverlay.geometry.dispose();
    this.crackMaterial.dispose();
    this.handMesh.geometry.dispose();
    (this.handMesh.material as THREE.Material).dispose();
    this.firstPersonArm.geometry.dispose();
    (this.firstPersonArm.material as THREE.Material).dispose();

    this.textures.atlasTexture.dispose();
    this.textures.bumpTexture.dispose();
    this.textures.roughnessTexture.dispose();
    this.textures.emissiveTexture.dispose();
    this.textures.crackTextures.forEach((t) => t.dispose());
    this.textures.opaqueMaterial.dispose();
    this.textures.cutoutMaterial.dispose();
    this.textures.waterMaterial.dispose();
    this.envTarget.dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
