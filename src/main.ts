import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import './style.css';

/* ------------------------------------------------------------------ */
/* Types & constants                                                   */
/* ------------------------------------------------------------------ */

interface ProductDef {
  id: string;
  name: string;
  label: string;
  icon: string;
  price: number;
  cost: number;
  color: number;
}

const PRODUCTS: ProductDef[] = [
  { id: 'snack', name: '과자', label: '바삭칩', icon: '🍪', price: 2000, cost: 1200, color: 0xf59e0b },
  { id: 'drink', name: '음료', label: '에이드', icon: '🥤', price: 1500, cost: 800, color: 0x38bdf8 },
  { id: 'ramen', name: '라면', label: '라면', icon: '🍜', price: 1200, cost: 700, color: 0xef4444 },
  { id: 'milk', name: '우유', label: '우유', icon: '🥛', price: 2500, cost: 1500, color: 0x93c5fd },
  { id: 'fruit', name: '과일', label: '사과', icon: '🍎', price: 3000, cost: 1800, color: 0x22c55e },
  { id: 'clean', name: '세제', label: '세제', icon: '🧼', price: 4000, cost: 2400, color: 0x8b5cf6 },
];

const STORE = { minX: -9.4, maxX: 9.4, minZ: -6.4, maxZ: 6.4 };
const SHELF_POSITIONS = [
  { x: -6, z: 0.2 }, { x: 0, z: 0.2 }, { x: 6, z: 0.2 },
  { x: -6, z: -3.6 }, { x: 0, z: -3.6 }, { x: 6, z: -3.6 },
];
const SHELF_W = 4.2, SHELF_D = 0.9, SHELF_H = 2.4;
const SLOTS = 4, MAX_STOCK_BASE = 6, MAX_STOCK_UP = 8;
const CRATE_POSITIONS = PRODUCTS.map((_, i) => ({ x: -8.5 + i * 1.15, z: -6.25 }));
const CHECKOUT = { x: 0, z: 4.6 };
const REGISTER_POINT = { x: 0, z: 5.55 };
const QUEUE_START_Z = 3.7, QUEUE_STEP = 0.85, QUEUE_MAX = 4;
const DAY_DURATION = 120;
const SAVE_KEY = 'mart3d-save-v1';

const UPGRADES = [
  { id: 'speed', name: '가벼운 운동화', desc: '이동 속도 +18%', cost: 8000, icon: '👟' },
  { id: 'scanner', name: '고속 바코드 스캐너', desc: '계산 속도 +35%', cost: 9000, icon: '🔫' },
  { id: 'shelf', name: '진열대 확장', desc: '진열대 칸당 최대 수량 6 → 8', cost: 10000, icon: '📦' },
  { id: 'marketing', name: '동네 전단지', desc: '손님이 더 자주 찾아옴', cost: 12000, icon: '📣' },
  { id: 'patience', name: '따뜻한 안내 방송', desc: '손님 인내심 +35%', cost: 7000, icon: '🔔' },
] as const;
type UpgradeId = (typeof UPGRADES)[number]['id'];

interface SaveState {
  day: number;
  money: number;
  reputation: number;
  upgrades: Partial<Record<UpgradeId, boolean>>;
  totalRevenue: number;
  totalServed: number;
  totalSold: number;
}

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const won = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`;

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function makeLabelTexture(product: ProductDef): THREE.CanvasTexture {
  return canvasTexture(256, 256, (ctx) => {
    const col = '#' + product.color.toString(16).padStart(6, '0');
    ctx.fillStyle = col; ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fillRect(14, 14, 228, 228);
    ctx.fillStyle = col; ctx.fillRect(14, 14, 228, 70);
    ctx.fillStyle = '#fff'; ctx.font = '900 40px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(product.name, 128, 52);
    ctx.font = '92px sans-serif'; ctx.fillText(product.icon, 128, 140);
    ctx.fillStyle = '#0f172a'; ctx.font = '800 28px sans-serif';
    ctx.fillText(product.label, 128, 208);
  });
}

function makeSignTexture(product: ProductDef): THREE.CanvasTexture {
  return canvasTexture(512, 128, (ctx) => {
    const col = '#' + product.color.toString(16).padStart(6, '0');
    ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = col; ctx.fillRect(0, 0, 14, 128);
    ctx.fillStyle = '#fff'; ctx.font = '900 50px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(`${product.icon} ${product.name}`, 32, 64);
    ctx.fillStyle = '#fde047'; ctx.font = '900 34px sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(won(product.price), 488, 64);
  });
}

function makeFloorTexture(): THREE.CanvasTexture {
  const t = canvasTexture(512, 512, (ctx) => {
    ctx.fillStyle = '#eef2f7'; ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      if ((x + y) % 2 === 0) { ctx.fillStyle = '#e2e8f0'; ctx.fillRect(x * 128, y * 128, 128, 128); }
      ctx.strokeStyle = 'rgba(148,163,184,.35)'; ctx.lineWidth = 2; ctx.strokeRect(x * 128, y * 128, 128, 128);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(8, 6);
  return t;
}

function makeWallTexture(): THREE.CanvasTexture {
  const t = canvasTexture(512, 256, (ctx) => {
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#e2e8f0'; ctx.fillRect(0, 180, 512, 76);
    ctx.fillStyle = '#2563eb'; ctx.fillRect(0, 172, 512, 8);
    ctx.fillStyle = 'rgba(148,163,184,.35)'; ctx.fillRect(0, 0, 512, 2);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 1);
  return t;
}

/* ------------------------------------------------------------------ */
/* Character (Quaternius base + UAL1 clips, both CC0)                  */
/* ------------------------------------------------------------------ */

class Character {
  model: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions = new Map<string, THREE.AnimationAction>();
  current = '';
  oneShotUntil = 0;
  targetYaw = 0;
  private idle = 'Idle_Loop';

  constructor(base: THREE.Object3D, clips: THREE.AnimationClip[], tint: number, scale = 1, hairColor = 0x2b1d14) {
    this.model = skeletonClone(base) as THREE.Group;
    this.model.scale.setScalar(scale);
    this.model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = false;
        mesh.frustumCulled = true;
        const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
        if (mat.name.includes('Superhero')) mat.color.setHex(tint);
        if (mat.name === 'MI_Hair_1' || mat.name === 'MI_Hair_2') mat.color.setHex(hairColor);
        if (mat.map) mat.map.anisotropy = 2;
        mesh.material = mat;
      }
    });
    this.mixer = new THREE.AnimationMixer(this.model);
    for (const name of [
      'Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Interact', 'PickUp_Table', 'PickUp_Kneeling',
      'Counter_Give', 'Counter_Show', 'Counter_Angry', 'Counter_Idle_Loop', 'Idle_Tired_Loop', 'Idle_Talking_Loop',
      'Idle_LookAround_Loop', 'Celebration', 'Walk_Formal_Loop', 'Idle_Paper',
    ]) {
      const clip = THREE.AnimationClip.findByName(clips, name);
      if (clip) this.actions.set(name, this.mixer.clipAction(clip));
    }
    this.play('Idle_Loop');
  }

  play(name: string, opts: { once?: boolean; fade?: number; timeScale?: number; returnTo?: string } = {}) {
    const action = this.actions.get(name) ?? this.actions.get('Idle_Loop');
    if (!action) return;
    const fade = opts.fade ?? 0.22;
    if (this.current === name && !opts.once) {
      action.setEffectiveTimeScale(opts.timeScale ?? 1);
      return;
    }
    const prev = this.actions.get(this.current);
    action.reset();
    action.enabled = true;
    action.setEffectiveTimeScale(opts.timeScale ?? 1);
    action.setEffectiveWeight(1);
    action.setLoop(opts.once ? THREE.LoopOnce : THREE.LoopRepeat, opts.once ? 1 : Infinity);
    action.clampWhenFinished = !!opts.once;
    if (prev && prev !== action) action.crossFadeFrom(prev, fade, false);
    action.play();
    this.current = name;
    if (opts.once) {
      const dur = (action.getClip().duration / (opts.timeScale ?? 1)) * 1000;
      this.oneShotUntil = performance.now() + dur;
      this.oneShotReturn = opts.returnTo ?? this.idle;
    } else {
      this.oneShotUntil = 0;
    }
  }

  oneShotReturn = 'Idle_Loop';
  get busy() { return this.oneShotUntil > performance.now(); }

  update(dt: number) {
    this.mixer.update(dt);
    const diff = Math.atan2(Math.sin(this.targetYaw - this.model.rotation.y), Math.cos(this.targetYaw - this.model.rotation.y));
    this.model.rotation.y += diff * Math.min(1, dt * 12);
    if (this.oneShotUntil && performance.now() > this.oneShotUntil) {
      this.oneShotUntil = 0;
      this.play(this.oneShotReturn);
    }
  }

  setPos(x: number, z: number, y = 0) { this.model.position.set(x, y, z); }
  face(x: number, z: number) { this.targetYaw = Math.atan2(x, z); }
  setYaw(yaw: number) { this.targetYaw = yaw; this.model.rotation.y = yaw; }
  cancelOneShot() { this.oneShotUntil = 0; }
  get pos() { return this.model.position; }
}

/* ------------------------------------------------------------------ */
/* Game                                                                */
/* ------------------------------------------------------------------ */

interface Customer {
  char: Character;
  state: 'enter' | 'toShelf' | 'pick' | 'toQueue' | 'queue' | 'leave' | 'leaveAngry';
  waypoints: { x: number; z: number }[];
  shelf: Shelf | null;
  itemsWanted: number;
  items: ProductDef[];
  patience: number;
  wait: number;
  queueSlot: number;
  tint: number;
  fromBack: boolean;
}

interface Shelf {
  group: THREE.Group;
  x: number;
  z: number;
  product: ProductDef;
  stock: number[];
  instanced: THREE.InstancedMesh;
  sign: THREE.Mesh;
}

interface Crate {
  group: THREE.Group;
  x: number;
  z: number;
  product: ProductDef;
}

class Game {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  clock = new THREE.Clock();
  bases: Record<'male' | 'female', THREE.Object3D> | null = null;
  clips: THREE.AnimationClip[] = [];
  player!: Character;
  playerCrate!: THREE.Mesh;
  shelves: Shelf[] = [];
  crates: Crate[] = [];
  customers: Customer[] = [];
  queue: Customer[] = [];
  obstacles: { minX: number; maxX: number; minZ: number; maxZ: number }[] = [];
  keys = new Set<string>();
  joystick = { x: 0, y: 0 };
  interactHeld = false;

  camYaw = 0;
  camPitch = 0.34;
  camDist = 5.6;
  camTarget = new THREE.Vector3(0, 1.35, 3.6);
  dragging = false;
  lastPointer = { x: 0, y: 0 };

  state: 'title' | 'playing' | 'paused' | 'summary' | 'ending' = 'title';
  day = 1;
  money = 30000;
  reputation = 100;
  upgrades: Partial<Record<UpgradeId, boolean>> = {};
  dayTime = 0;
  spawnTimer = 1.5;
  dayRevenue = 0;
  daySold = 0;
  dayServed = 0;
  dayLost = 0;
  totalRevenue = 0;
  totalServed = 0;
  totalSold = 0;
  carry: { product: ProductDef; count: number } | null = null;
  scanProgress = 0;
  scanTarget: Customer | null = null;
  promptText = '';
  promptKey = '';
  muted = false;
  audio: AudioContext | null = null;
  lastHud = 0;
  productLabelTextures = new Map<string, THREE.CanvasTexture>();

  constructor() {
    const canvas = $<HTMLCanvasElement>('scene');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 80);
    this.scene.background = new THREE.Color(0x0b1220);
    this.scene.fog = new THREE.Fog(0x0b1220, 28, 48);
    this.bindUI();
    this.loadAssets();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  /* ---------------------------- assets ---------------------------- */

  async loadAssets() {
    const fill = $('loading-fill');
    const text = $('loading-text');
    const manager = new THREE.LoadingManager();
    manager.onProgress = (_url, loaded, total) => {
      fill.style.width = `${Math.max(8, Math.round((loaded / total) * 100))}%`;
      text.textContent = `매장과 캐릭터를 불러오는 중… (${loaded}/${total})`;
    };
    const loader = new GLTFLoader(manager);
    try {
      const [ual, male, female] = await Promise.all([
        loader.loadAsync('./assets/animations/UAL1.glb'),
        loader.loadAsync('./assets/basechars/Superhero_Male_FullBody.gltf'),
        loader.loadAsync('./assets/basechars/Superhero_Female_FullBody.gltf'),
      ]);
      this.clips = ual.animations;
      this.bases = { male: male.scene, female: female.scene };
      fill.style.width = '100%';
      text.textContent = '매장을 여는 중…';
      this.buildWorld();
      this.setupPlayer();
      $('loading').classList.add('hidden');
      $('title').classList.remove('hidden');
      this.refreshTitle();
      this.state = 'title';
    } catch (e) {
      console.error(e);
      text.textContent = '불러오기 실패: ' + (e as Error).message;
    }
  }

  /* ---------------------------- world ----------------------------- */

  buildWorld() {
    const s = this.scene;
    const hemi = new THREE.HemisphereLight(0xffffff, 0x9aa8b8, 1.9);
    s.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 2.4);
    sun.position.set(5, 11, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -13; sun.shadow.camera.right = 13;
    sun.shadow.camera.top = 13; sun.shadow.camera.bottom = -13;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 30;
    sun.shadow.bias = -0.0005;
    s.add(sun);

    // floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 14),
      new THREE.MeshStandardMaterial({ map: makeFloorTexture(), roughness: 0.82, metalness: 0.02 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    s.add(floor);

    // walls
    const wallMat = new THREE.MeshStandardMaterial({ map: makeWallTexture(), roughness: 0.95 });
    const wallH = 3.4;
    const addWall = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      m.position.set(x, y, z);
      m.receiveShadow = true;
      s.add(m);
    };
    addWall(20, wallH, 0.2, 0, wallH / 2, -7);
    addWall(0.2, wallH, 14, -10, wallH / 2, 0);
    addWall(0.2, wallH, 14, 10, wallH / 2, 0);
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xbfdbfe, transparent: true, opacity: 0.16, roughness: 0.1, metalness: 0.1 });
    for (const [w, x] of [[8.4, -5.8], [8.4, 5.8]] as const) {
      const glass = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, 0.06), glassMat);
      glass.position.set(x, wallH / 2, 7);
      s.add(glass);
    }
    addWall(3.2, 0.6, 0.2, 0, 3.1, 7);
    // ceiling
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 14),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 1 }),
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = wallH;
    s.add(ceiling);
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.4, roughness: 0.4 });
    for (let i = -2; i <= 2; i++) {
      for (let j = -1; j <= 1; j++) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.05, 0.35), lampMat);
        lamp.position.set(i * 4.2, wallH - 0.06, j * 4.2);
        s.add(lamp);
      }
    }

    // entrance door + sign
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.35, roughness: 0.1, metalness: 0.2 });
    for (const dx of [-0.78, 0.78]) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.7, 0.06), doorMat);
      door.position.set(dx, 1.35, 7.02);
      s.add(door);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.1), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
      frame.position.set(dx, 2.72, 7.03); s.add(frame);
    }
    const signTex = canvasTexture(1024, 256, (ctx) => {
      ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, 1024, 256);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(0, 0, 1024, 18);
      ctx.fillStyle = '#fff'; ctx.font = '900 128px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('3D MART', 512, 120);
      ctx.fillStyle = '#7dd3fc'; ctx.font = '700 38px sans-serif'; ctx.fillText('FRESH · EVERY DAY', 512, 212);
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 1.2), new THREE.MeshBasicMaterial({ map: signTex }));
    sign.position.set(0, 3.0, 6.88);
    sign.rotation.y = Math.PI;
    s.add(sign);

    // shelves
    for (let i = 0; i < SHELF_POSITIONS.length; i++) {
      this.makeShelf(i, PRODUCTS[i]);
    }
    // crates
    for (let i = 0; i < PRODUCTS.length; i++) this.makeCrate(i, PRODUCTS[i]);
    // storage sign
    const storageTex = canvasTexture(512, 128, (ctx) => {
      ctx.fillStyle = '#1e293b'; ctx.fillRect(0, 0, 512, 128);
      ctx.fillStyle = '#fbbf24'; ctx.fillRect(0, 0, 16, 128);
      ctx.fillStyle = '#fff'; ctx.font = '900 58px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText('📦 상품 창고', 42, 66);
    });
    const storageSign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), new THREE.MeshBasicMaterial({ map: storageTex }));
    storageSign.position.set(-5.6, 2.7, -6.88);
    s.add(storageSign);

    // checkout counter
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(2.9, 0.95, 1.0),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 }),
    );
    counter.position.set(CHECKOUT.x, 0.475, CHECKOUT.z);
    counter.castShadow = true; counter.receiveShadow = true;
    s.add(counter);
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.07, 1.1), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }));
    top.position.set(CHECKOUT.x, 0.98, CHECKOUT.z); top.castShadow = true; s.add(top);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.04, 0.5), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 }));
    belt.position.set(-0.35, 1.03, CHECKOUT.z); s.add(belt);
    const regBase = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.45), new THREE.MeshStandardMaterial({ color: 0x334155 }));
    regBase.position.set(0.95, 1.2, CHECKOUT.z - 0.05); regBase.castShadow = true; s.add(regBase);
    const screenMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0ea5e9, emissiveIntensity: 1.1 });
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.34, 0.04), screenMat);
    screen.position.set(0.95, 1.55, CHECKOUT.z - 0.18); screen.rotation.x = -0.25; s.add(screen);
    const checkoutSignTex = canvasTexture(512, 128, (ctx) => {
      ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, 512, 128);
      ctx.fillStyle = '#22c55e'; ctx.fillRect(0, 0, 512, 12);
      ctx.fillStyle = '#fff'; ctx.font = '900 64px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('🛒 계산대', 256, 72);
    });
    const checkoutSign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), new THREE.MeshBasicMaterial({ map: checkoutSignTex }));
    checkoutSign.position.set(CHECKOUT.x, 2.65, CHECKOUT.z);
    s.add(checkoutSign);

    // obstacles for player
    for (const p of SHELF_POSITIONS) {
      this.obstacles.push({ minX: p.x - SHELF_W / 2, maxX: p.x + SHELF_W / 2, minZ: p.z - SHELF_D / 2, maxZ: p.z + SHELF_D / 2 });
    }
    this.obstacles.push({ minX: CHECKOUT.x - 1.5, maxX: CHECKOUT.x + 1.5, minZ: CHECKOUT.z - 0.55, maxZ: CHECKOUT.z + 0.55 });

    // some decorative plants / boxes near entrance for life
    const potMat = new THREE.MeshStandardMaterial({ color: 0x475569 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.9 });
    for (const [px, pz] of [[-2.6, 6.2], [2.6, 6.2]] as const) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.45, 12), potMat);
      pot.position.set(px, 0.225, pz); pot.castShadow = true; s.add(pot);
      const leaves = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 8), leafMat);
      leaves.position.set(px, 0.95, pz); leaves.castShadow = true; s.add(leaves);
    }
  }

  makeShelf(index: number, product: ProductDef) {
    const p = SHELF_POSITIONS[index];
    const group = new THREE.Group();
    group.position.set(p.x, 0, p.z);
    const dark = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
    const board = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
    const accent = new THREE.MeshStandardMaterial({ color: product.color, roughness: 0.6 });
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; group.add(m); return m;
    };
    add(new THREE.BoxGeometry(SHELF_W, 0.22, SHELF_D), dark, 0, 0.11, 0);
    add(new THREE.BoxGeometry(SHELF_W, SHELF_H, 0.07), dark, 0, SHELF_H / 2, -SHELF_D / 2 + 0.035);
    add(new THREE.BoxGeometry(0.07, SHELF_H, SHELF_D), dark, -SHELF_W / 2 + 0.035, SHELF_H / 2, 0);
    add(new THREE.BoxGeometry(0.07, SHELF_H, SHELF_D), dark, SHELF_W / 2 - 0.035, SHELF_H / 2, 0);
    for (let level = 0; level < 4; level++) {
      add(new THREE.BoxGeometry(SHELF_W - 0.1, 0.05, SHELF_D - 0.08), board, 0, 0.45 + level * 0.55, 0);
    }
    add(new THREE.BoxGeometry(SHELF_W, 0.08, 0.05), accent, 0, 0.42, SHELF_D / 2 - 0.02);

    // products (instanced, 4 slots x up to 8)
    const label = this.getLabelTexture(product);
    const geo = new THREE.BoxGeometry(0.26, 0.34, 0.2);
    const mat = new THREE.MeshStandardMaterial({ map: label, roughness: 0.55, metalness: 0.05 });
    const inst = new THREE.InstancedMesh(geo, mat, SLOTS * MAX_STOCK_UP);
    inst.castShadow = true;
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(inst);

    // header sign
    const signMat = new THREE.MeshBasicMaterial({ map: makeSignTexture(product) });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 0.62), signMat);
    sign.position.set(0, 2.72, SHELF_D / 2 + 0.02);
    group.add(sign);
    this.scene.add(group);

    const shelf: Shelf = {
      group, x: p.x, z: p.z, product,
      stock: [3, 2, 3, 2],
      instanced: inst,
      sign,
    };
    this.shelves.push(shelf);
    this.updateShelfVisual(shelf);
  }

  getLabelTexture(product: ProductDef) {
    let t = this.productLabelTextures.get(product.id);
    if (!t) { t = makeLabelTexture(product); this.productLabelTextures.set(product.id, t); }
    return t;
  }

  updateShelfVisual(shelf: Shelf) {
    const maxStock = this.maxStock();
    const dummy = new THREE.Object3D();
    let n = 0;
    for (let slot = 0; slot < SLOTS; slot++) {
      const count = clamp(shelf.stock[slot], 0, maxStock);
      for (let k = 0; k < maxStock; k++) {
        const idx = slot * MAX_STOCK_UP + k;
        if (k < count) {
          const level = Math.floor(k / 2);
          const col = k % 2;
          dummy.position.set(-1.5 + slot * 1.0 + (col - 0.5) * 0.28, 0.64 + level * 0.55, 0.34);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(1);
        } else {
          dummy.position.set(0, -5, 0);
          dummy.scale.setScalar(0.0001);
        }
        dummy.updateMatrix();
        shelf.instanced.setMatrixAt(idx, dummy.matrix);
        if (k < count) n++;
      }
    }
    shelf.instanced.instanceMatrix.needsUpdate = true;
    shelf.instanced.count = SLOTS * maxStock;
  }

  makeCrate(index: number, product: ProductDef) {
    const p = CRATE_POSITIONS[index];
    const group = new THREE.Group();
    group.position.set(p.x, 0, p.z);
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.55, 0.55),
      new THREE.MeshStandardMaterial({ color: product.color, roughness: 0.75 }),
    );
    box.position.y = 0.3; box.castShadow = true; box.receiveShadow = true; group.add(box);
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.38),
      new THREE.MeshBasicMaterial({ map: this.getLabelTexture(product) }),
    );
    label.position.set(0, 0.34, 0.281);
    group.add(label);
    this.scene.add(group);
    this.crates.push({ group, x: p.x, z: p.z, product });
  }

  /* ---------------------------- player ---------------------------- */

  setupPlayer() {
    if (!this.bases) return;
    this.player = new Character(this.bases.male, this.clips, 0x2563eb, 1.0, 0x2b1d14);
    this.scene.add(this.player.model);
    this.player.setPos(0, 5.6);
    this.player.setYaw(Math.PI); // face into the store
    this.camTarget.set(0, 1.35, 5.6);
    this.camYaw = 0;

    // crate held in front of the player
    this.playerCrate = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.3, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7 }),
    );
    this.playerCrate.position.set(0, 1.22, 0.42);
    this.playerCrate.visible = false;
    this.player.model.add(this.playerCrate);
  }

  spawnCustomer() {
    if (!this.bases || this.customers.length >= 7) return;
    const female = Math.random() < 0.5;
    const tints = [0x475569, 0x64748b, 0x7c3aed, 0xb91c1c, 0x047857, 0x1d4ed8, 0xb45309, 0xbe185d, 0x374151, 0x0f766e];
    const tint = tints[Math.floor(Math.random() * tints.length)];
    const hairs = [0x1f1f1f, 0x2b1d14, 0x3b2a1e, 0x6b4f3a, 0xc9a16b, 0x8b5a2b];
    const hair = hairs[Math.floor(Math.random() * hairs.length)];
    const char = new Character(female ? this.bases.female : this.bases.male, this.clips, tint, 0.94 + Math.random() * 0.08, hair);
    this.scene.add(char.model);
    char.setPos(0, 8.8);

    const shelf = this.shelves[Math.floor(Math.random() * this.shelves.length)];
    const wanted = 1 + Math.floor(Math.random() * 3);
    const entry = [
      { x: 0, z: 6.2 }, { x: -2.2, z: 6.2 }, { x: -2.2, z: 3.4 }, { x: 0, z: 2.6 },
    ];
    const shelfPath: { x: number; z: number }[] = [];
    if (shelf.z < -1) {
      const gap = shelf.x <= 0 ? -3 : 3;
      shelfPath.push({ x: gap, z: 2.6 }, { x: gap, z: -1.7 }, { x: shelf.x, z: -1.7 }, { x: shelf.x, z: shelf.z + 1.1 });
    } else {
      shelfPath.push({ x: shelf.x, z: 2.6 }, { x: shelf.x, z: shelf.z + 1.0 });
    }
    const c: Customer = {
      char, state: 'enter', waypoints: [...entry, ...shelfPath], shelf,
      itemsWanted: wanted, items: [], patience: 28 * (this.upgrades.patience ? 1.35 : 1),
      wait: 0, queueSlot: -1, tint, fromBack: shelf.z < -1,
    };
    this.customers.push(c);
  }

  /* ---------------------------- audio ----------------------------- */

  beep(freq: number, dur = 0.09, type: OscillatorType = 'sine', vol = 0.05) {
    if (this.muted) return;
    try {
      this.audio ??= new (window.AudioContext || (window as any).webkitAudioContext)();
      const ac = this.audio;
      if (!ac) return;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.value = vol;
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(); o.stop(ac.currentTime + dur);
    } catch { /* ignore */ }
  }

  /* ---------------------------- UI binding ------------------------ */

  bindUI() {
    $('btn-new').addEventListener('click', () => this.startNew());
    $('btn-continue').addEventListener('click', () => this.continueGame());
    $('btn-howto').addEventListener('click', () => $('howto').classList.remove('hidden'));
    $('btn-howto-close').addEventListener('click', () => $('howto').classList.add('hidden'));
    $('btn-next-day').addEventListener('click', () => this.nextDay());
    $('btn-title').addEventListener('click', () => this.toTitle());
    $('btn-ending').addEventListener('click', () => this.startNew());
    $('btn-resume').addEventListener('click', () => this.togglePause(false));
    $('btn-restart').addEventListener('click', () => { this.togglePause(false); this.startNew(); });
    $('btn-pause-title').addEventListener('click', () => { this.togglePause(false); this.toTitle(); });
    $('btn-pause').addEventListener('click', () => this.togglePause());
    $('mute').addEventListener('click', () => {
      this.muted = !this.muted;
      $('mute').textContent = this.muted ? '🔇' : '🔊';
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') { if (this.state === 'playing' || this.state === 'paused') this.togglePause(); return; }
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space', 'KeyE'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
      if (e.code === 'KeyE' || e.code === 'Space') this.interactHeld = true;
      if (e.code === 'KeyE' || e.code === 'Space') this.tryInteract();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'KeyE' || e.code === 'Space') this.interactHeld = false;
    });

    const canvas = $<HTMLCanvasElement>('scene');
    canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== 'playing') return;
      this.dragging = true; this.lastPointer = { x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.camYaw -= dx * 0.005;
      this.camPitch = clamp(this.camPitch + dy * 0.003, 0.12, 0.85);
    });
    const endDrag = () => { this.dragging = false; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.camDist = clamp(this.camDist + e.deltaY * 0.0025, 3.4, 8);
    }, { passive: false });

    // mobile controls
    const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    if (isTouch) $('mobile-controls').classList.remove('hidden');
    const joy = $('joystick');
    const knob = $('joystick-knob');
    let joyId: number | null = null;
    const setJoy = (e: PointerEvent) => {
      const r = joy.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const max = r.width / 2 - 22;
      const len = Math.hypot(dx, dy);
      if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.joystick.x = dx / max;
      this.joystick.y = dy / max;
    };
    joy.addEventListener('pointerdown', (e) => { joyId = e.pointerId; joy.setPointerCapture(e.pointerId); setJoy(e); });
    joy.addEventListener('pointermove', (e) => { if (joyId === e.pointerId) setJoy(e); });
    const joyEnd = (e: PointerEvent) => {
      if (joyId === e.pointerId) { joyId = null; this.joystick.x = 0; this.joystick.y = 0; knob.style.transform = 'translate(0,0)'; }
    };
    joy.addEventListener('pointerup', joyEnd);
    joy.addEventListener('pointercancel', joyEnd);

    const btnE = $('btn-interact');
    btnE.addEventListener('pointerdown', (e) => { e.preventDefault(); this.interactHeld = true; this.tryInteract(); });
    btnE.addEventListener('pointerup', () => { this.interactHeld = false; });
    btnE.addEventListener('pointercancel', () => { this.interactHeld = false; });

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  /* ---------------------------- flow ------------------------------ */

  refreshTitle() {
    const save = this.loadSave();
    $('btn-continue').classList.toggle('hidden', !save);
  }

  loadSave(): SaveState | null {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw) as SaveState;
      if (!s || typeof s.day !== 'number') return null;
      return s;
    } catch { return null; }
  }

  writeSave() {
    const s: SaveState = {
      day: this.day, money: this.money, reputation: this.reputation,
      upgrades: this.upgrades, totalRevenue: this.totalRevenue, totalServed: this.totalServed, totalSold: this.totalSold,
    };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* ignore */ }
  }

  clearCustomers() {
    for (const c of this.customers) this.scene.remove(c.char.model);
    this.customers = [];
    this.queue = [];
  }

  startNew() {
    this.day = 1; this.money = 30000; this.reputation = 100; this.upgrades = {};
    this.totalRevenue = 0; this.totalServed = 0; this.totalSold = 0;
    this.dayRevenue = 0; this.daySold = 0; this.dayServed = 0; this.dayLost = 0;
    this.carry = null; this.scanProgress = 0; this.scanTarget = null;
    this.showCarry();
    this.clearCustomers();
    for (const sh of this.shelves) { sh.stock = [3, 2, 3, 2]; this.updateShelfVisual(sh); }
    this.player.setPos(0, 5.6); this.player.setYaw(Math.PI);
    this.camYaw = 0; this.camPitch = 0.34; this.camDist = 5.6;
    this.startDay();
  }

  continueGame() {
    const s = this.loadSave();
    if (!s) return;
    this.day = clamp(s.day, 1, 7);
    this.money = s.money; this.reputation = s.reputation; this.upgrades = s.upgrades ?? {};
    this.totalRevenue = s.totalRevenue ?? 0; this.totalServed = s.totalServed ?? 0; this.totalSold = s.totalSold ?? 0;
    this.dayRevenue = 0; this.daySold = 0; this.dayServed = 0; this.dayLost = 0;
    this.carry = null; this.clearCustomers();
    this.showCarry();
    for (const sh of this.shelves) { sh.stock = [3, 3, 2, 3]; this.updateShelfVisual(sh); }
    this.startDay();
  }

  startDay() {
    this.dayTime = 0; this.spawnTimer = 1.2;
    this.dayRevenue = 0; this.daySold = 0; this.dayServed = 0; this.dayLost = 0;
    this.state = 'playing';
    $('title').classList.add('hidden');
    $('summary').classList.add('hidden');
    $('ending').classList.add('hidden');
    $('hud').classList.remove('hidden');
    $('pause').classList.add('hidden');
    this.toast(`DAY ${this.day} 영업 시작! 진열대를 채우고 손님을 맞이하세요`, 'good');
    this.updateHud(true);
  }

  endDay() {
    const rent = 4000 + this.day * 1200;
    this.money -= rent;
    this.writeSave();
    this.state = 'summary';
    $('hud').classList.add('hidden');
    $('summary').classList.remove('hidden');
    $('summary-eyebrow').textContent = `DAY ${this.day} 영업 종료`;
    $('summary-title').textContent = '오늘의 결산';
    $('sum-revenue').textContent = won(this.dayRevenue);
    $('sum-sold').textContent = `${this.daySold}개`;
    $('sum-served').textContent = `${this.dayServed}명`;
    $('sum-lost').textContent = `${this.dayLost}명`;
    $('sum-rent').textContent = `-${won(rent)}`;
    $('sum-total').textContent = won(this.money);
    $('btn-next-day').textContent = this.day >= 7 ? '최종 결과 보기' : '다음 날 열기';
    this.renderShop();
  }

  nextDay() {
    if (this.day >= 7) {
      if (this.money < 0 || this.reputation <= 0) this.showEnding(false);
      else this.showEnding(true);
      return;
    }
    this.day += 1;
    // 아침 배송: 각 칸에 2개씩 자동 보충
    for (const sh of this.shelves) {
      for (let i = 0; i < SLOTS; i++) sh.stock[i] = Math.min(this.maxStock(), sh.stock[i] + 2);
      this.updateShelfVisual(sh);
    }
    this.writeSave();
    this.startDay();
  }

  showEnding(win: boolean) {
    this.state = 'ending';
    $('summary').classList.add('hidden');
    $('ending').classList.remove('hidden');
    $('ending-eyebrow').textContent = win ? '7 DAYS COMPLETE' : 'GAME OVER';
    $('ending-title').textContent = win ? '마트 운영 성공!' : '마트가 문을 닫았어요';
    $('ending-desc').textContent = win
      ? '7일 동안 우리 동네 마트를 멋지게 운영했어요. 오늘도 카트를 끌고 오는 손님들로 북적이네요.'
      : '임대료를 감당하지 못했어요. 다음에는 진열대를 더 부지런히 채워 보세요.';
    $('end-money').textContent = won(this.money);
    $('end-revenue').textContent = won(this.totalRevenue);
    $('end-served').textContent = `${this.totalServed}명`;
    try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
  }

  toTitle() {
    this.state = 'title';
    this.clearCustomers();
    $('hud').classList.add('hidden');
    $('summary').classList.add('hidden');
    $('ending').classList.add('hidden');
    $('title').classList.remove('hidden');
    this.refreshTitle();
  }

  togglePause(force?: boolean) {
    if (this.state !== 'playing' && this.state !== 'paused') return;
    const pause = force ?? this.state === 'playing';
    this.state = pause ? 'paused' : 'playing';
    $('pause').classList.toggle('hidden', !pause);
  }

  maxStock() { return this.upgrades.shelf ? MAX_STOCK_UP : MAX_STOCK_BASE; }
  playerSpeed() { return (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 5.1 : 3.3) * (this.upgrades.speed ? 1.18 : 1); }
  scanTime() { return this.upgrades.scanner ? 0.29 : 0.45; }
  spawnInterval() { return (Math.max(3.2, 6.4 - this.day * 0.35)) * (this.upgrades.marketing ? 0.78 : 1); }

  /* ---------------------------- interaction ----------------------- */

  nearestInteractable() {
    if (!this.player) return null;
    const px = this.player.pos.x, pz = this.player.pos.z;
    // register first when close
    if (Math.hypot(px - REGISTER_POINT.x, pz - REGISTER_POINT.z) < 1.7) return { kind: 'register' as const };
    // shelves
    let best: { kind: 'shelf'; shelf: Shelf; dist: number } | null = null;
    for (const sh of this.shelves) {
      const d = Math.hypot(px - sh.x, pz - (sh.z + 1.05));
      if (d < 1.6 && (!best || d < best.dist)) best = { kind: 'shelf', shelf: sh, dist: d };
    }
    // crates
    let bestCrate: { kind: 'crate'; crate: Crate; dist: number } | null = null;
    for (const cr of this.crates) {
      const d = Math.hypot(px - cr.x, pz - (cr.z + 0.55));
      if (d < 1.45 && (!bestCrate || d < bestCrate.dist)) bestCrate = { kind: 'crate', crate: cr, dist: d };
    }
    if (best && bestCrate) return best.dist <= bestCrate.dist ? best : bestCrate;
    return best ?? bestCrate;
  }

  tryInteract() {
    if (this.state !== 'playing') return;
    const target = this.nearestInteractable();
    if (!target) return;
    if (target.kind === 'crate') {
      if (this.carry && this.carry.count > 0) { this.toast('이미 상자를 들고 있어요. 진열대에 먼저 채우세요', 'warn'); return; }
      const product = target.crate.product;
      const total = product.cost * 6;
      if (this.money < total) { this.toast(`${product.name} 상자 6개를 사려면 ${won(total)}이 필요해요`, 'bad'); return; }
      this.money -= total;
      this.carry = { product, count: 6 };
      this.showCarry();
      this.player.play('PickUp_Table', { once: true, returnTo: 'Idle_Loop', fade: 0.12 });
      this.beep(520, 0.08, 'triangle');
      this.toast(`${product.name} 상자 6개를 집었어요 (-${won(total)})`, 'good');
    } else if (target.kind === 'shelf') {
      const sh = target.shelf;
      if (!this.carry || this.carry.count <= 0) { this.toast('먼저 창고에서 상자를 집어 오세요', 'warn'); return; }
      if (this.carry.product.id !== sh.product.id) { this.toast(`${sh.product.name} 진열대에는 ${this.carry.product.name}을(를) 채울 수 없어요`, 'bad'); return; }
      let moved = 0;
      for (let i = 0; i < SLOTS && this.carry.count > 0; i++) {
        const room = this.maxStock() - sh.stock[i];
        const n = Math.min(room, this.carry.count);
        if (n > 0) { sh.stock[i] += n; this.carry.count -= n; moved += n; }
      }
      if (moved === 0) { this.toast('진열대가 이미 가득 찼어요', 'warn'); return; }
      this.updateShelfVisual(sh);
      this.player.play('Interact', { once: true, returnTo: 'Idle_Loop', fade: 0.12 });
      this.beep(660, 0.07, 'square');
      this.toast(`${sh.product.name} ${moved}개를 진열했어요`, 'good');
      if (this.carry.count <= 0) { this.carry = null; this.showCarry(); }
    } else if (target.kind === 'register') {
      // scanning is handled continuously while E is held
      if (this.queue.length === 0) this.toast('계산할 손님이 없어요', 'warn');
    }
  }

  showCarry() {
    const el = $('carry');
    if (!this.carry) { el.classList.add('hidden'); this.playerCrate.visible = false; return; }
    el.classList.remove('hidden');
    $('carry-ico').textContent = this.carry.product.icon;
    $('carry-name').textContent = `${this.carry.product.name} ${this.carry.count}개`;
    this.playerCrate.visible = true;
    (this.playerCrate.material as THREE.MeshStandardMaterial).color.setHex(this.carry.product.color);
  }

  updateScan(dt: number) {
    const target = this.nearestInteractable();
    if (!target || target.kind !== 'register') { this.scanProgress = 0; return; }
    const first = this.queue[0];
    if (!first || first.state !== 'queue') return;
    if (!this.interactHeld) { this.scanProgress = Math.max(0, this.scanProgress - dt * 0.6); return; }
    if (first.items.length === 0) {
      this.completeSale(first);
      return;
    }
    this.scanProgress += dt;
    if (this.scanProgress >= this.scanTime()) {
      this.scanProgress = 0;
      const item = first.items.pop()!;
      this.dayRevenue += item.price;
      this.totalRevenue += item.price;
      this.daySold += 1; this.totalSold += 1;
      this.money += item.price;
      this.beep(880, 0.05, 'square', 0.04);
      this.player.play('Counter_Show', { once: true, returnTo: 'Counter_Idle_Loop', fade: 0.1 });
      this.toast(`${item.name} ${won(item.price)} 계산`, 'good');
      if (first.items.length === 0) this.completeSale(first);
    }
  }

  completeSale(c: Customer) {
    this.queue.shift();
    c.queueSlot = -1;
    c.state = 'leave';
    c.waypoints = this.exitPath(c);
    c.char.play('Counter_Give', { once: true, returnTo: 'Walk_Loop', fade: 0.15 });
    this.dayServed += 1; this.totalServed += 1;
    this.reputation = Math.min(100, this.reputation + 1);
    this.beep(1040, 0.14, 'sine', 0.06);
    this.toast(`결제 완료! 평판 +1`, 'good');
    this.updateQueueSlots();
    this.scanProgress = 0;
  }

  exitPath(c: Customer): { x: number; z: number }[] {
    const path: { x: number; z: number }[] = [];
    if (c.char.pos.z < -1) {
      const gap = c.char.pos.x <= 0 ? -3 : 3;
      path.push({ x: gap, z: -1.6 }, { x: gap, z: 2.6 });
    }
    path.push({ x: 2.2, z: 3.6 }, { x: 2.2, z: 6.4 }, { x: 0, z: 8.8 });
    return path;
  }

  updateQueueSlots() {
    this.queue.forEach((c, i) => { c.queueSlot = i; });
  }

  customerArrives(c: Customer) {
    // add to queue if room, else wait
    if (this.queue.length < QUEUE_MAX) {
      this.queue.push(c);
      this.updateQueueSlots();
      c.state = 'queue';
    }
  }

  updateCustomers(dt: number) {
    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i];
      c.char.update(dt);
      const speed = c.state === 'leave' || c.state === 'leaveAngry' ? 3.6 : 2.1;
      const step = (target: { x: number; z: number }, spd = speed) => {
        const dx = target.x - c.char.pos.x, dz = target.z - c.char.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.06) return true;
        const v = Math.min(d, spd * dt);
        c.char.pos.x += (dx / d) * v;
        c.char.pos.z += (dz / d) * v;
        c.char.face(dx, dz);
        return false;
      };

      if (c.state === 'enter' || c.state === 'toShelf' || c.state === 'toQueue' || c.state === 'leave' || c.state === 'leaveAngry') {
        if (c.state !== 'leaveAngry' && c.state !== 'leave') c.char.play('Walk_Loop', { timeScale: 1.2 });
        if (c.waypoints.length === 0) {
          if (c.state === 'enter' || c.state === 'toShelf') {
            c.state = 'pick'; c.wait = 0.9;
            c.char.play('PickUp_Table', { once: true, returnTo: 'Idle_Loop', fade: 0.15 });
          } else if (c.state === 'toQueue') {
            this.customerArrives(c);
          } else {
            this.scene.remove(c.char.model);
            this.customers.splice(i, 1);
          }
        } else {
          const wp = c.waypoints[0];
          if (step(wp)) c.waypoints.shift();
        }
      } else if (c.state === 'pick') {
        c.wait -= dt;
        if (c.wait <= 0) {
          const sh = c.shelf!;
          let taken = 0;
          for (let k = 0; k < c.itemsWanted; k++) {
            let bestSlot = -1;
            for (let s = 0; s < SLOTS; s++) if (sh.stock[s] > 0 && (bestSlot < 0 || sh.stock[s] > sh.stock[bestSlot])) bestSlot = s;
            if (bestSlot < 0) break;
            sh.stock[bestSlot] -= 1; taken++; c.items.push(sh.product);
          }
          this.updateShelfVisual(sh);
          if (taken === 0) {
            // out of stock: customer leaves angry
            c.state = 'leaveAngry';
            c.waypoints = this.exitPath(c);
            c.char.play('Counter_Angry', { once: true, returnTo: 'Walk_Loop', fade: 0.15 });
            this.dayLost += 1; this.reputation = Math.max(0, this.reputation - 6);
            this.toast(`${sh.product.name}이(가) 품절이에요! 손님이 화나서 떠났어요`, 'bad');
            this.checkReputation();
          } else {
            c.state = 'toQueue';
            c.char.play('Walk_Loop', { timeScale: 1.2 });
            if (this.queue.length < QUEUE_MAX) {
              // path to queue slot
              const slot = this.queue.length;
              c.waypoints = [{ x: 0, z: 2.6 }, { x: 0, z: QUEUE_START_Z - slot * QUEUE_STEP }];
              c.state = 'toQueue';
            } else {
              c.waypoints = [{ x: 0, z: 2.6 }];
            }
          }
        }
      } else if (c.state === 'queue') {
        const slot = c.queueSlot;
        const target = { x: 0, z: QUEUE_START_Z - slot * QUEUE_STEP };
        const arrived = step(target, 2.3);
        if (arrived) {
          const idleAnim = c.patience < 8 ? 'Idle_Tired_Loop' : (slot % 2 === 0 ? 'Idle_LookAround_Loop' : 'Idle_Loop');
          c.char.play(idleAnim, { timeScale: 0.9 });
          c.char.setYaw(0);
        } else c.char.play('Walk_Loop', { timeScale: 1.2 });
        c.patience -= dt;
        if (c.patience <= 0) {
          const idx = this.queue.indexOf(c);
          if (idx >= 0) this.queue.splice(idx, 1);
          this.updateQueueSlots();
          c.state = 'leaveAngry';
          c.waypoints = this.exitPath(c);
          c.char.play('Counter_Angry', { once: true, returnTo: 'Walk_Loop', fade: 0.15 });
          this.dayLost += 1; this.reputation = Math.max(0, this.reputation - 8);
          this.toast('손님이 너무 오래 기다리다 화를 냈어요', 'bad');
          this.checkReputation();
        }
      }
    }
  }

  checkReputation() {
    if (this.reputation <= 0 && this.state === 'playing') {
      this.state = 'ending';
      this.clearCustomers();
      this.showEnding(false);
    }
  }

  /* ---------------------------- movement -------------------------- */

  updatePlayer(dt: number) {
    if (!this.player) return;
    const k = this.keys;
    let ix = 0, iz = 0;
    if (k.has('KeyA') || k.has('ArrowLeft')) ix -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) ix += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) iz += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) iz -= 1;
    if (Math.abs(this.joystick.x) > 0.12 || Math.abs(this.joystick.y) > 0.12) {
      ix = this.joystick.x; iz = -this.joystick.y;
    }
    const len = Math.hypot(ix, iz);
    if (len > 1) { ix /= len; iz /= len; }
    const moving = len > 0.05;
    if (moving) {
      if (this.player.busy) this.player.cancelOneShot();
      const sin = Math.sin(this.camYaw), cos = Math.cos(this.camYaw);
      // forward = -Z rotated by yaw; right = +X rotated by yaw
      const dx = (ix * cos - iz * sin);
      const dz = (-ix * sin - iz * cos);
      const speed = this.playerSpeed();
      const nx = this.player.pos.x + dx * speed * dt;
      const nz = this.player.pos.z + dz * speed * dt;
      this.moveWithCollision(nx, nz);
      this.player.face(dx, dz);
      const running = k.has('ShiftLeft') || k.has('ShiftRight') || Math.hypot(this.joystick.x, this.joystick.y) > 0.85;
      this.player.play(running ? 'Jog_Fwd_Loop' : 'Walk_Loop', { timeScale: running ? 1.15 : 1.05 });
    } else {
      const nearRegister = Math.hypot(this.player.pos.x - REGISTER_POINT.x, this.player.pos.z - REGISTER_POINT.z) < 1.7;
      if (!this.player.busy) {
        if (nearRegister && this.interactHeld && this.queue.length > 0) {
          this.player.play('Counter_Idle_Loop', { timeScale: 1.15 });
        } else {
          this.player.play('Idle_Loop');
        }
      }
    }
    // camera follow
    const target = new THREE.Vector3(this.player.pos.x, 1.35, this.player.pos.z);
    this.camTarget.lerp(target, 1 - Math.exp(-dt * 8));
    const cp = Math.cos(this.camPitch), sp = Math.sin(this.camPitch);
    const camPos = new THREE.Vector3(
      this.camTarget.x + this.camDist * cp * Math.sin(this.camYaw),
      this.camTarget.y + this.camDist * sp,
      this.camTarget.z + this.camDist * cp * Math.cos(this.camYaw),
    );
    this.camera.position.lerp(camPos, 1 - Math.exp(-dt * 10));
    this.camera.lookAt(this.camTarget);
  }

  moveWithCollision(nx: number, nz: number) {
    const r = 0.32;
    let x = nx, z = this.player.pos.z;
    for (const o of this.obstacles) {
      if (x + r > o.minX && x - r < o.maxX && z + r > o.minZ && z - r < o.maxZ) {
        x = nx > this.player.pos.x ? o.minX - r : o.maxX + r;
      }
    }
    x = clamp(x, STORE.minX, STORE.maxX);
    z = nz;
    for (const o of this.obstacles) {
      if (x + r > o.minX && x - r < o.maxX && z + r > o.minZ && z - r < o.maxZ) {
        z = nz > this.player.pos.z ? o.minZ - r : o.maxZ + r;
      }
    }
    z = clamp(z, STORE.minZ, STORE.maxZ);
    this.player.setPos(x, z);
  }

  /* ---------------------------- HUD ------------------------------- */

  toast(msg: string, kind: 'good' | 'bad' | 'warn' | '' = '') {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = msg;
    const box = $('toasts');
    box.appendChild(el);
    while (box.children.length > 4) box.removeChild(box.firstElementChild!);
    setTimeout(() => el.remove(), 2800);
  }

  updateHud(force = false) {
    const now = performance.now();
    if (!force && now - this.lastHud < 100) return;
    this.lastHud = now;
    $('hud-day').textContent = String(this.day);
    $('hud-money').textContent = won(this.money);
    $('hud-rep').textContent = String(this.reputation);
    const remain = Math.max(0, DAY_DURATION - this.dayTime);
    const mm = Math.floor(remain / 60), ss = Math.floor(remain % 60);
    $('hud-time').textContent = `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
    $('hud-day-fill').style.width = `${clamp((this.dayTime / DAY_DURATION) * 100, 0, 100)}%`;
    $('hud-queue').textContent = String(this.queue.length);
    $('hud-served').textContent = `${this.dayServed}명 응대`;
    // prompt
    const t = this.nearestInteractable();
    let text = '';
    if (t?.kind === 'crate') {
      text = this.carry ? '상자를 들고 있어요' : `${t.crate.product.name} 상자 집기 (${won(t.crate.product.cost * 6)})`;
    } else if (t?.kind === 'shelf') {
      const sh = t.shelf;
      if (!this.carry) text = `${sh.product.name} 진열대 — 상자가 필요해요`;
      else if (this.carry.product.id !== sh.product.id) text = `${sh.product.name} 진열대 (${this.carry.product.name} 상자를 들고 있음)`;
      else text = `${sh.product.name} 진열대에 채우기`;
    } else if (t?.kind === 'register') {
      text = this.queue.length ? '계산하기 (누르고 있기)' : '계산대 — 기다리는 손님이 없어요';
    }
    const prompt = $('prompt');
    if (text) {
      prompt.classList.remove('hidden');
      $('prompt-text').textContent = text;
    } else prompt.classList.add('hidden');
    // objective hint
    const empty = this.shelves.reduce((n, sh) => n + sh.stock.reduce((a, b) => a + b, 0), 0);
    $('objective').textContent = this.queue.length > 0
      ? '🛒 계산대에 손님이 기다려요! 계산대 뒤에서 E를 누르고 있으세요'
      : empty < 20
        ? '📦 진열대 재고가 부족해요. 창고에서 상자를 집어 채우세요'
        : '🎯 진열대를 채우고 계산대를 지키세요';
  }

  renderShop() {
    const box = $('shop');
    box.innerHTML = '';
    const title = document.createElement('div');
    title.className = 'shop-title';
    title.textContent = '다음 날을 위한 투자';
    box.appendChild(title);
    for (const up of UPGRADES) {
      const owned = !!this.upgrades[up.id];
      const row = document.createElement('div');
      row.className = `shop-item${owned ? ' owned' : ''}`;
      row.innerHTML = `<div class="s-ico">${up.icon}</div><div class="s-body"><b>${up.name}</b><small>${up.desc}</small></div>`;
      const btn = document.createElement('button');
      btn.textContent = owned ? '보유 중' : won(up.cost);
      btn.disabled = owned || this.money < up.cost;
      btn.addEventListener('click', () => {
        if (owned || this.money < up.cost) return;
        this.money -= up.cost;
        this.upgrades[up.id] = true;
        if (up.id === 'shelf') for (const sh of this.shelves) this.updateShelfVisual(sh);
        this.writeSave();
        this.beep(760, 0.1, 'triangle');
        $('sum-total').textContent = won(this.money);
        this.renderShop();
      });
      row.appendChild(btn);
      box.appendChild(row);
    }
  }

  /* ---------------------------- loop ------------------------------ */

  frame() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    if (this.state === 'playing') {
      this.dayTime += dt;
      this.updatePlayer(dt);
      // spawn customers only while the store is open
      if (this.dayTime < DAY_DURATION) {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
          this.spawnCustomer();
          this.spawnTimer = this.spawnInterval();
        }
      }
      this.updateCustomers(dt);
      this.updateScan(dt);
      if (this.carry) $('carry-name').textContent = `${this.carry.product.name} ${this.carry.count}개`;
      if (this.dayTime >= DAY_DURATION && (this.customers.length === 0 || this.dayTime >= DAY_DURATION + 22)) {
        this.endDay();
      }
      this.updateHud();
    } else if (this.state === 'title' || this.state === 'summary' || this.state === 'ending') {
      // gentle idle camera on the store for background
      if (this.player) {
        this.camYaw += dt * 0.06;
        const cp = Math.cos(this.camPitch), sp = Math.sin(this.camPitch);
        const target = new THREE.Vector3(0, 1.5, 2.2);
        this.camera.position.set(
          target.x + this.camDist * cp * Math.sin(this.camYaw),
          target.y + this.camDist * sp,
          target.z + this.camDist * cp * Math.cos(this.camYaw),
        );
        this.camera.lookAt(target);
        if (this.player) this.player.update(dt);
      }
    } else if (this.state === 'paused') {
      if (this.player) this.player.update(dt);
    }
    this.renderer.render(this.scene, this.camera);
  }
}

const game = new Game();
(window as any).__mart = game;
