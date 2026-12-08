import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  getCrossingSign,
  type WeavePattern,
  type WeavingExerciseState,
  type WeftStripState,
} from './weavingRules';

export type CameraPreset = 'angled' | 'top' | 'side';

export interface WeavingSceneCallbacks {
  onSelectStrip: (stripId: string) => void;
  onDropStrip: (stripId: string, targetRow: number | null) => void;
}

const WARP_XS = [-1.65, -0.55, 0.55, 1.65];
const ROW_ZS = [-1.5, -0.5, 0.5, 1.5];
const LOOM_CENTER_X = -0.8;
const TRAY_CENTER_X = 3.55;
const TABLE_TOP_Y = 0;
const LOOM_SURFACE_Y = 0.14;
const WEFT_LENGTH = 4.65;
const WEFT_WIDTH = 0.64;
const WEFT_THICKNESS = 0.055;
const WAVE_AMPLITUDE = 0.095;

// Pre-allocated scratch math helpers (zero GC inside render/interaction loops)
const _ndc = new THREE.Vector2();
const _hitPoint = new THREE.Vector3();
const _dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(LOOM_SURFACE_Y + 0.12));
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createWoodTextures(maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#6D4C32';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.045) * 10 + Math.cos(y * 0.015) * 6;
    const shade = Math.floor(88 + Math.sin((y + wave) * 0.18) * 18);
    ctx.fillStyle = `rgb(${shade + 22}, ${shade - 4}, ${Math.max(24, shade - 32)})`;
    ctx.fillRect(0, y, 512, 2);
  }

  // Subtle dark wood pores
  ctx.fillStyle = 'rgba(35, 20, 10, 0.18)';
  for (let i = 0; i < 420; i += 1) {
    const x = (i * 97) % 512;
    const y = (i * 53) % 512;
    ctx.fillRect(x, y, 24 + (i % 38), 1.5);
  }

  const colorMap = new THREE.CanvasTexture(canvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(2, 2);
  colorMap.anisotropy = maxAnisotropy;

  // Grayscale bump map
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const v = Math.floor(118 + Math.sin(y * 0.25) * 28);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(0, y, 256, 2);
  }
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  return { colorMap, bumpMap };
}

function createPalmFiberTextures(baseHex: string, streakHex: string, maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 128);

  // Longitudinal palm frond veins
  for (let y = 0; y < 128; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? streakHex : 'rgba(255, 250, 235, 0.14)';
    ctx.fillRect(0, y, 512, 1.4);
  }
  // Subtle organic cross-fiber speckles
  ctx.fillStyle = 'rgba(40, 30, 15, 0.08)';
  for (let i = 0; i < 180; i += 1) {
    const x = (i * 71) % 512;
    const y = (i * 29) % 128;
    ctx.fillRect(x, y, 14, 1);
  }
  // Darker organic edges along frond borders
  ctx.fillStyle = 'rgba(30, 22, 10, 0.24)';
  ctx.fillRect(0, 0, 512, 4);
  ctx.fillRect(0, 124, 512, 4);

  const colorMap = new THREE.CanvasTexture(canvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.ClampToEdgeWrapping;
  colorMap.anisotropy = maxAnisotropy;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 64;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 64);
  for (let y = 0; y < 64; y += 2) {
    const v = y % 4 === 0 ? 158 : 102;
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(0, y, 256, 1.5);
  }
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;

  return { colorMap, bumpMap };
}

/**
 * Generates an undulating 3D palm-leaf ribbon mesh that smoothly arches over and under
 * the 4 vertical warp columns according to the specified weave pattern.
 */
function buildUndulatingWeftGeometry(pattern: WeavePattern): THREE.BufferGeometry {
  const segmentsX = 48;
  const geom = new THREE.BoxGeometry(WEFT_LENGTH, WEFT_THICKNESS, WEFT_WIDTH, segmentsX, 1, 2);
  const pos = geom.attributes.position;

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    // Compute smooth wave across the 4 warp columns [-1.65, -0.55, 0.55, 1.65]
    // Each warp spacing is 1.1 -> half-wavelength = 1.1 -> k = PI / 1.1
    const phaseShift = pattern === 'over-first' ? 0 : Math.PI;
    // Align cosine peaks exactly over the warp column centers!
    // At x = -1.65: (x + 1.65) = 0 -> cos(0) = +1 (over-first: +1, under-first: -1)
    // At x = -0.55: (x + 1.65) = 1.1 -> cos(PI) = -1
    // At x = +0.55: (x + 1.65) = 2.2 -> cos(2PI) = +1
    // At x = +1.65: (x + 1.65) = 3.3 -> cos(3PI) = -1
    const k = Math.PI / 1.1;
    const rawWave = Math.cos((x + 1.65) * k + phaseShift);

    // Taper smoothly near the outer ends beyond the outermost warp columns
    const edgeFactor = Math.max(0, 1 - Math.max(0, Math.abs(x) - 1.85) / 0.5);
    const waveY = rawWave * WAVE_AMPLITUDE * edgeFactor;

    // Slight organic frond curvature across width (z)
    const archZ = (1 - Math.pow(z / (WEFT_WIDTH * 0.5), 2)) * 0.012;
    pos.setY(i, y + waveY + archZ);
  }

  pos.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(15, 25, 18, 0.45)');
  grad.addColorStop(0.65, 'rgba(15, 25, 18, 0.16)');
  grad.addColorStop(1, 'rgba(15, 25, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const STRIP_COLORS: Record<WeftStripState['colorVariant'], { base: string; streak: string }> = {
  natural: { base: '#C79C54', streak: 'rgba(104, 68, 22, 0.42)' },
  'palm-green': { base: '#2F6C4A', streak: 'rgba(14, 42, 26, 0.44)' },
  golden: { base: '#A96E2D', streak: 'rgba(84, 48, 12, 0.44)' },
  'palm-green-deep': { base: '#1B4933', streak: 'rgba(9, 28, 19, 0.48)' },
};

interface StripVisualRecord {
  id: string;
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  currentPattern: WeavePattern;
  targetPos: THREE.Vector3;
  trayPos: THREE.Vector3;
  shakeTimer: number;
}

export class PalmWeavingSceneController {
  private readonly container: HTMLElement;
  private readonly callbacks: WeavingSceneCallbacks;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly raycaster = new THREE.Raycaster();
  private lastFrameTime = performance.now();

  private readonly stripRecords = new Map<string, StripVisualRecord>();
  private readonly draggableMeshes: THREE.Mesh[] = [];
  private readonly rowGuideMeshes: THREE.Mesh[] = [];
  private readonly rowGuideMaterials: THREE.MeshStandardMaterial[] = [];
  private readonly overFirstGeom: THREE.BufferGeometry;
  private readonly underFirstGeom: THREE.BufferGeometry;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private latestState: WeavingExerciseState;
  private draggingStripId: string | null = null;
  private hoveredRow: number | null = null;
  private guidedHighlightRow: number | null = null;
  private demoRow: number | null = null;
  private demoStripId: string | null = null;
  private demoTimer = 0;
  private onDemoFinished?: () => void;
  private errorFlashRow: number | null = null;
  private errorFlashTimer = 0;

  private cameraTransitionActive = false;
  private frameId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private disposed = false;
  private lastHoverCheck = 0;

  constructor(
    container: HTMLElement,
    initialState: WeavingExerciseState,
    callbacks: WeavingSceneCallbacks,
  ) {
    this.container = container;
    this.latestState = initialState;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    // 1. Renderer setup with Software-WebGL budget guards
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.setAttribute(
      'aria-label',
      'مسرح ثلاثي الأبعاد لورشة سف الخوص الحساوية — اسحب شرائح الخوص لتداخلها مع السداة',
    );
    container.appendChild(this.renderer.domElement);

    // 2. Scene, Horizon Fog & Mandatory Studio RoomEnvironment
    this.scene = new THREE.Scene();
    const bgHex = 0x10271e; // Deep oasis courtyard dark palm green studio
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.Fog(bgHex, 14, 30);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = envTarget.texture;
    this.disposables.push(envTarget);
    roomEnv.dispose();
    pmrem.dispose();

    // 3. Camera & OrbitControls
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    this.camera.position.set(1.1, 6.9, 6.4);
    this.camera.lookAt(0.4, 0.1, 0);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0.4, 0.1, 0);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 4.2;
    this.controls.maxDistance = 13.5;
    this.controls.maxPolarAngle = Math.PI * 0.45;
    this.controls.minPolarAngle = 0.12;
    this.controls.addEventListener('change', this.handleControlsChange);
    this.controls.addEventListener('start', this.handleControlsStart);

    // 4. Balanced 3-Point Warm/Cool Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0xd9e8f5, 0x3b2c1c, 0.85);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    keyLight.position.set(5.5, 9.5, 5.0);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -7;
    keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 7;
    keyLight.shadow.camera.bottom = -7;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 24;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd8b467, 0.65);
    rimLight.position.set(-6, 5, -6);
    this.scene.add(rimLight);

    // 5. Shared Geometries & Procedural Textures
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.overFirstGeom = buildUndulatingWeftGeometry('over-first');
    this.underFirstGeom = buildUndulatingWeftGeometry('under-first');
    this.disposables.push(this.overFirstGeom, this.underFirstGeom);

    this.buildWorkshopEnvironment(maxAniso);
    this.buildWeavingLoomAndWarps(maxAniso);
    this.buildMovableWeftStrips(initialState.strips, maxAniso);
    this.buildArtisanBasketProp(maxAniso);

    // Pre-warm shaders on GPU devices only
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.syncState(initialState);
    this.requestRender();
  }

  private buildWorkshopEnvironment(maxAnisotropy: number) {
    const { colorMap: woodMap, bumpMap: woodBump } = createWoodTextures(maxAnisotropy);
    this.disposables.push(woodMap, woodBump);

    const tableGroup = new THREE.Group();

    // Primary artisan workbench slab (warm walnut/teak)
    const topGeo = new THREE.BoxGeometry(10.8, 0.28, 6.2);
    const topMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: woodMap,
      bumpMap: woodBump,
      bumpScale: 0.02,
      roughness: 0.68,
      metalness: 0.04,
    });
    const topSlab = new THREE.Mesh(topGeo, topMat);
    topSlab.position.set(0.7, TABLE_TOP_Y - 0.14, 0);
    topSlab.receiveShadow = true;
    tableGroup.add(topSlab);
    this.disposables.push(topGeo, topMat);

    // Carved decorative gold-brass inlay trim around table rim
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xb88a3b,
      roughness: 0.28,
      metalness: 0.82,
    });
    const frontTrimGeo = new THREE.BoxGeometry(10.86, 0.045, 0.05);
    const frontTrim = new THREE.Mesh(frontTrimGeo, trimMat);
    frontTrim.position.set(0.7, TABLE_TOP_Y - 0.04, 3.1);
    const backTrim = frontTrim.clone();
    backTrim.position.z = -3.1;
    tableGroup.add(frontTrim, backTrim);
    this.disposables.push(frontTrimGeo, trimMat);

    // 4 tapered artisan table legs
    const legGeo = new THREE.CylinderGeometry(0.14, 0.1, 2.4, 12);
    const legMat = new THREE.MeshStandardMaterial({
      color: 0x3b2718,
      roughness: 0.78,
      metalness: 0.05,
    });
    const legCoords: [number, number][] = [
      [-4.1, -2.6],
      [5.5, -2.6],
      [-4.1, 2.6],
      [5.5, 2.6],
    ];
    for (const [lx, lz] of legCoords) {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(lx, TABLE_TOP_Y - 1.48, lz);
      tableGroup.add(leg);
    }
    this.disposables.push(legGeo, legMat);

    // Woven sandstone work mat under the loom (offset Y by 0.02 to prevent Z-fighting)
    const matGeo = new THREE.BoxGeometry(5.8, 0.04, 5.1);
    const matMaterial = new THREE.MeshStandardMaterial({
      color: 0xe8dec9,
      roughness: 0.92,
      metalness: 0.0,
    });
    const matMesh = new THREE.Mesh(matGeo, matMaterial);
    matMesh.position.set(LOOM_CENTER_X, TABLE_TOP_Y + 0.02, 0);
    matMesh.receiveShadow = true;
    tableGroup.add(matMesh);
    this.disposables.push(matGeo, matMaterial);

    // Side tray holding movable palm strips (composite raised wooden tray)
    const trayBaseGeo = new THREE.BoxGeometry(2.7, 0.07, 4.9);
    const trayMat = new THREE.MeshStandardMaterial({
      color: 0x19382a,
      roughness: 0.8,
      metalness: 0.04,
    });
    const trayBase = new THREE.Mesh(trayBaseGeo, trayMat);
    trayBase.position.set(TRAY_CENTER_X, TABLE_TOP_Y + 0.035, 0);
    trayBase.receiveShadow = true;
    tableGroup.add(trayBase);

    const trayRimGeo = new THREE.BoxGeometry(2.74, 0.09, 0.08);
    const trayRimFront = new THREE.Mesh(trayRimGeo, trimMat);
    trayRimFront.position.set(TRAY_CENTER_X, TABLE_TOP_Y + 0.06, 2.44);
    const trayRimBack = trayRimFront.clone();
    trayRimBack.position.z = -2.44;
    tableGroup.add(trayRimFront, trayRimBack);
    this.disposables.push(trayBaseGeo, trayMat, trayRimGeo);

    // Contact shadow grounding disc below workbench
    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.CircleGeometry(7.2, 32);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    });
    const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.set(0.7, TABLE_TOP_Y - 2.68, 0);
    tableGroup.add(shadowDisc);
    this.disposables.push(shadowTex, shadowGeo, shadowMat);

    this.scene.add(tableGroup);
  }

  private buildWeavingLoomAndWarps(maxAnisotropy: number) {
    const loomGroup = new THREE.Group();
    loomGroup.position.set(LOOM_CENTER_X, TABLE_TOP_Y + 0.04, 0);

    // Composite wooden loom frame (4 rails + 4 brass corner studs)
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x4f3520,
      roughness: 0.62,
      metalness: 0.08,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4aa5a,
      roughness: 0.24,
      metalness: 0.88,
    });

    const railHGeo = new THREE.BoxGeometry(5.3, 0.16, 0.24);
    const topRail = new THREE.Mesh(railHGeo, frameMat);
    topRail.position.set(0, 0.08, -2.35);
    topRail.castShadow = true;
    topRail.receiveShadow = true;

    const bottomRail = topRail.clone();
    bottomRail.position.z = 2.35;

    const railVGeo = new THREE.BoxGeometry(0.24, 0.16, 4.94);
    const leftRail = new THREE.Mesh(railVGeo, frameMat);
    leftRail.position.set(-2.53, 0.08, 0);
    leftRail.castShadow = true;
    leftRail.receiveShadow = true;

    const rightRail = leftRail.clone();
    rightRail.position.x = 2.53;

    loomGroup.add(topRail, bottomRail, leftRail, rightRail);

    // Brass corner domes ("أبو قبة" Hasawi carpentry detail)
    const studGeo = new THREE.SphereGeometry(0.08, 14, 10);
    const corners: [number, number][] = [
      [-2.53, -2.35],
      [2.53, -2.35],
      [-2.53, 2.35],
      [2.53, 2.35],
    ];
    for (const [cx, cz] of corners) {
      const stud = new THREE.Mesh(studGeo, brassMat);
      stud.scale.set(1, 0.55, 1);
      stud.position.set(cx, 0.17, cz);
      loomGroup.add(stud);
    }

    // 4 Fixed Vertical Warp Strips (السداة) with realistic palm fiber texture
    const { colorMap: warpMap, bumpMap: warpBump } = createPalmFiberTextures(
      '#E4D4AE',
      'rgba(130, 102, 52, 0.34)',
      maxAnisotropy,
    );
    warpMap.rotation = Math.PI / 2;
    warpMap.center.set(0.5, 0.5);
    warpBump.rotation = Math.PI / 2;
    warpBump.center.set(0.5, 0.5);

    const warpGeo = new THREE.BoxGeometry(0.62, 0.05, 4.46);
    const warpMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: warpMap,
      bumpMap: warpBump,
      bumpScale: 0.018,
      roughness: 0.74,
      metalness: 0.02,
    });

    const pegGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.14, 10);

    for (const wx of WARP_XS) {
      const warpMesh = new THREE.Mesh(warpGeo, warpMat);
      warpMesh.position.set(wx, 0.1, 0);
      warpMesh.castShadow = true;
      warpMesh.receiveShadow = true;
      loomGroup.add(warpMesh);

      const topPeg = new THREE.Mesh(pegGeo, brassMat);
      topPeg.position.set(wx, 0.17, -2.35);
      const botPeg = topPeg.clone();
      botPeg.position.z = 2.35;
      loomGroup.add(topPeg, botPeg);
    }

    // 4 Row Guide Rails (visual placement targets along Z)
    const guideGeo = new THREE.PlaneGeometry(4.62, 0.68);
    guideGeo.rotateX(-Math.PI / 2);

    for (let row = 0; row < ROW_ZS.length; row += 1) {
      const guideMat = new THREE.MeshStandardMaterial({
        color: 0xd8b467,
        emissive: 0x5c4212,
        emissiveIntensity: 0.25,
        transparent: true,
        opacity: 0.16,
        roughness: 0.5,
        metalness: 0.1,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const guide = new THREE.Mesh(guideGeo, guideMat);
      guide.position.set(0, 0.025, ROW_ZS[row]);
      guide.userData.rowIndex = row;
      loomGroup.add(guide);
      this.rowGuideMeshes.push(guide);
      this.rowGuideMaterials.push(guideMat);
      this.disposables.push(guideMat);
    }

    this.disposables.push(
      frameMat,
      brassMat,
      railHGeo,
      railVGeo,
      studGeo,
      warpMap,
      warpBump,
      warpGeo,
      warpMat,
      pegGeo,
      guideGeo,
    );

    this.scene.add(loomGroup);
  }

  private buildMovableWeftStrips(strips: WeftStripState[], maxAnisotropy: number) {
    strips.forEach((strip, index) => {
      const palette = STRIP_COLORS[strip.colorVariant];
      const { colorMap, bumpMap } = createPalmFiberTextures(
        palette.base,
        palette.streak,
        maxAnisotropy,
      );
      this.disposables.push(colorMap, bumpMap);

      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: colorMap,
        bumpMap,
        bumpScale: 0.02,
        roughness: 0.68,
        metalness: 0.03,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0,
      });
      this.disposables.push(mat);

      const geom = strip.pattern === 'over-first' ? this.overFirstGeom : this.underFirstGeom;
      const mesh = new THREE.Mesh(geom, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.stripId = strip.id;

      // Scale down slightly in the side tray so all 4 fit neatly side-by-side vertically
      const trayZ = -1.6 + index * 1.07;
      const trayPos = new THREE.Vector3(TRAY_CENTER_X, LOOM_SURFACE_Y + 0.06, trayZ);
      mesh.position.copy(trayPos);
      mesh.scale.set(0.46, 1, 0.85);

      this.scene.add(mesh);
      this.draggableMeshes.push(mesh);

      this.stripRecords.set(strip.id, {
        id: strip.id,
        mesh,
        material: mat,
        currentPattern: strip.pattern,
        targetPos: trayPos.clone(),
        trayPos,
        shakeTimer: 0,
      });
    });
  }

  private buildArtisanBasketProp(maxAnisotropy: number) {
    // Composite 5-part traditional Hasawi coiled palm-basket resting on far left corner of workbench
    const basketGroup = new THREE.Group();
    basketGroup.position.set(-4.0, TABLE_TOP_Y, -2.15);

    const { colorMap, bumpMap } = createPalmFiberTextures(
      '#D6BD89',
      'rgba(98, 74, 34, 0.35)',
      maxAnisotropy,
    );
    this.disposables.push(colorMap, bumpMap);

    const reedMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: colorMap,
      bumpMap,
      bumpScale: 0.025,
      roughness: 0.84,
      metalness: 0.02,
    });
    const greenBandMat = new THREE.MeshStandardMaterial({
      color: 0x26593e,
      roughness: 0.8,
      metalness: 0.02,
    });

    // Body lathe profile
    const points = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.36, 0.02),
      new THREE.Vector2(0.46, 0.32),
      new THREE.Vector2(0.52, 0.68),
      new THREE.Vector2(0.47, 0.72),
    ];
    const bodyGeo = new THREE.LatheGeometry(points, 24);
    const body = new THREE.Mesh(bodyGeo, reedMat);
    body.castShadow = true;
    body.receiveShadow = true;

    const rimGeo = new THREE.TorusGeometry(0.49, 0.045, 10, 24);
    rimGeo.rotateX(Math.PI / 2);
    const rim = new THREE.Mesh(rimGeo, greenBandMat);
    rim.position.y = 0.7;

    const midBandGeo = new THREE.TorusGeometry(0.475, 0.028, 8, 24);
    midBandGeo.rotateX(Math.PI / 2);
    const midBand = new THREE.Mesh(midBandGeo, greenBandMat);
    midBand.position.y = 0.4;

    // Standing fresh palm fronds inside the basket
    const frondGeo = new THREE.BoxGeometry(0.11, 1.35, 0.02);
    const frondMat = new THREE.MeshStandardMaterial({
      color: 0x3a734f,
      roughness: 0.7,
      metalness: 0.02,
    });
    const frond1 = new THREE.Mesh(frondGeo, frondMat);
    frond1.position.set(-0.08, 0.85, 0.04);
    frond1.rotation.set(0.18, 0.3, 0.24);

    const frond2 = new THREE.Mesh(frondGeo, frondMat);
    frond2.position.set(0.1, 0.9, -0.06);
    frond2.rotation.set(-0.15, -0.4, -0.2);

    basketGroup.add(body, rim, midBand, frond1, frond2);
    this.disposables.push(reedMat, greenBandMat, bodyGeo, rimGeo, midBandGeo, frondGeo, frondMat);
    this.scene.add(basketGroup);
  }

  public syncState(state: WeavingExerciseState) {
    this.latestState = state;

    for (const strip of state.strips) {
      const rec = this.stripRecords.get(strip.id);
      if (!rec) continue;

      // Update wave geometry when flipped
      if (rec.currentPattern !== strip.pattern) {
        rec.currentPattern = strip.pattern;
        rec.mesh.geometry =
          strip.pattern === 'over-first' ? this.overFirstGeom : this.underFirstGeom;
      }

      const isDragging = this.draggingStripId === strip.id;
      const isSelected = state.selectedStripId === strip.id && strip.placedRow === null;

      if (strip.placedRow !== null) {
        // Interlocked precisely into the loom warp
        rec.targetPos.set(LOOM_CENTER_X, LOOM_SURFACE_Y, ROW_ZS[strip.placedRow]);
        rec.mesh.scale.set(1, 1, 1);
        rec.material.emissive.setHex(0x0b2e1b);
        rec.material.emissiveIntensity = 0.14;
      } else if (!isDragging) {
        rec.targetPos.copy(rec.trayPos);
        rec.mesh.scale.set(0.46, 1, 0.85);
        if (isSelected) {
          rec.material.emissive.setHex(0xb88a3b);
          rec.material.emissiveIntensity = 0.34;
        } else {
          rec.material.emissive.setHex(0x000000);
          rec.material.emissiveIntensity = 0;
        }
      }
    }

    if (state.lastErrorRow !== null) {
      this.errorFlashRow = state.lastErrorRow;
      this.errorFlashTimer = 0.9;
      if (state.selectedStripId) {
        const errRec = this.stripRecords.get(state.selectedStripId);
        if (errRec) errRec.shakeTimer = 0.45;
      }
    }

    this.updateRowGuides();
    this.requestRender();
  }

  public setCameraPreset(preset: CameraPreset) {
    if (preset === 'top') {
      _targetCamPos.set(0.4, 9.6, 0.65);
      _targetLookAt.set(0.4, 0.1, 0);
    } else if (preset === 'side') {
      _targetCamPos.set(-5.8, 3.3, 4.9);
      _targetLookAt.set(-0.5, 0.15, 0);
    } else {
      _targetCamPos.set(1.1, 6.9, 6.4);
      _targetLookAt.set(0.4, 0.1, 0);
    }
    this.cameraTransitionActive = true;
    this.requestRender();
  }

  public triggerFeedbackPulse(rowIndex: number, isError: boolean) {
    if (isError) {
      this.errorFlashRow = rowIndex;
      this.errorFlashTimer = 0.9;
    }
    this.requestRender();
  }

  public setGuidedHighlightRow(rowIndex: number | null) {
    this.guidedHighlightRow = rowIndex;
    this.updateRowGuides();
    this.requestRender();
  }

  public playDemoRowHint(rowIndex: number, stripId: string | null, onFinished?: () => void) {
    this.guidedHighlightRow = rowIndex;
    this.demoRow = rowIndex;
    this.demoStripId = stripId;
    this.demoTimer = 1.65;
    this.onDemoFinished = onFinished;
    this.updateRowGuides();
    this.requestRender();
  }

  private updateRowGuides() {
    const occupiedRows = new Set(
      this.latestState.strips
        .map((s) => s.placedRow)
        .filter((r): r is number => r !== null),
    );

    for (let r = 0; r < this.rowGuideMaterials.length; r += 1) {
      const mat = this.rowGuideMaterials[r];
      const isOccupied = occupiedRows.has(r);
      const isHovered = this.hoveredRow === r;
      const isGuided = (this.guidedHighlightRow === r || this.demoRow === r) && !isOccupied;
      const isError = this.errorFlashRow === r && this.errorFlashTimer > 0;

      if (isError) {
        mat.color.setHex(0xdc2626);
        mat.emissive.setHex(0x991b1b);
        mat.emissiveIntensity = 0.65;
        mat.opacity = 0.55;
      } else if (isGuided) {
        mat.color.setHex(0xf3d488);
        mat.emissive.setHex(0xd8b467);
        mat.emissiveIntensity = 0.85;
        mat.opacity = 0.62;
      } else if (isHovered && !isOccupied) {
        mat.color.setHex(0xd8b467);
        mat.emissive.setHex(0xb88a3b);
        mat.emissiveIntensity = 0.6;
        mat.opacity = 0.46;
      } else if (isOccupied) {
        mat.color.setHex(0x235842);
        mat.emissive.setHex(0x14532d);
        mat.emissiveIntensity = 0.2;
        mat.opacity = 0.08;
      } else {
        mat.color.setHex(0xd8b467);
        mat.emissive.setHex(0x5c4212);
        mat.emissiveIntensity = 0.25;
        mat.opacity = 0.18;
      }
    }
  }

  private updateNdcFromPointer(event: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private detectRowAtWorldPoint(point: THREE.Vector3): number | null {
    // Check if inside the loom X span
    if (point.x < LOOM_CENTER_X - 2.6 || point.x > LOOM_CENTER_X + 2.6) {
      return null;
    }
    let closestRow: number | null = null;
    let closestDist = 0.52;
    for (let r = 0; r < ROW_ZS.length; r += 1) {
      const dz = Math.abs(point.z - ROW_ZS[r]);
      if (dz < closestDist) {
        closestDist = dz;
        closestRow = r;
      }
    }
    return closestRow;
  }

  private handlePointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    this.updateNdcFromPointer(event);
    this.raycaster.setFromCamera(_ndc, this.camera);

    const hits = this.raycaster.intersectObjects(this.draggableMeshes, false);
    if (hits.length > 0) {
      const stripId = String(hits[0].object.userData.stripId || '');
      const stripState = this.latestState.strips.find((s) => s.id === stripId);
      if (stripState && stripState.placedRow === null) {
        this.draggingStripId = stripId;
        this.controls.enabled = false;
        this.cameraTransitionActive = false;
        const rec = this.stripRecords.get(stripId);
        if (rec) {
          rec.mesh.scale.set(1, 1, 1);
          rec.material.emissive.setHex(0xd8b467);
          rec.material.emissiveIntensity = 0.45;
        }
        this.callbacks.onSelectStrip(stripId);
        this.renderer.domElement.setPointerCapture(event.pointerId);
        this.renderer.domElement.style.cursor = 'grabbing';
        this.requestRender();
        return;
      }
    }

    // Check if clicking directly on a row guide while a strip is selected
    const rowHits = this.raycaster.intersectObjects(this.rowGuideMeshes, false);
    if (rowHits.length > 0 && this.latestState.selectedStripId) {
      const rowIndex = Number(rowHits[0].object.userData.rowIndex);
      if (!Number.isNaN(rowIndex)) {
        this.callbacks.onDropStrip(this.latestState.selectedStripId, rowIndex);
      }
    }
  };

  private handlePointerMove = (event: PointerEvent) => {
    if (this.draggingStripId) {
      this.updateNdcFromPointer(event);
      this.raycaster.setFromCamera(_ndc, this.camera);
      if (this.raycaster.ray.intersectPlane(_dragPlane, _hitPoint)) {
        const rec = this.stripRecords.get(this.draggingStripId);
        if (rec) {
          const hovered = this.detectRowAtWorldPoint(_hitPoint);
          this.hoveredRow = hovered;
          if (hovered !== null) {
            rec.mesh.position.set(LOOM_CENTER_X, LOOM_SURFACE_Y + 0.22, ROW_ZS[hovered]);
          } else {
            rec.mesh.position.set(
              THREE.MathUtils.clamp(_hitPoint.x, -4.2, 4.8),
              LOOM_SURFACE_Y + 0.25,
              THREE.MathUtils.clamp(_hitPoint.z, -2.5, 2.5),
            );
          }
          this.updateRowGuides();
          this.requestRender();
        }
      }
      return;
    }

    // Throttled hover cursor feedback
    const now = performance.now();
    if (now - this.lastHoverCheck < 60) return;
    this.lastHoverCheck = now;

    this.updateNdcFromPointer(event);
    this.raycaster.setFromCamera(_ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.draggableMeshes, false);
    if (hits.length > 0) {
      const stripId = String(hits[0].object.userData.stripId || '');
      const strip = this.latestState.strips.find((s) => s.id === stripId);
      this.renderer.domElement.style.cursor = strip && strip.placedRow === null ? 'grab' : 'default';
    } else {
      this.renderer.domElement.style.cursor = 'default';
    }
  };

  private handlePointerUp = (event: PointerEvent) => {
    if (!this.draggingStripId) return;
    const droppedId = this.draggingStripId;
    const dropRow = this.hoveredRow;

    this.draggingStripId = null;
    this.hoveredRow = null;
    this.controls.enabled = true;
    this.renderer.domElement.style.cursor = 'default';
    try {
      this.renderer.domElement.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore if capture was already released
    }

    this.updateRowGuides();
    this.callbacks.onDropStrip(droppedId, dropRow);
    this.requestRender();
  };

  private handleControlsChange = () => {
    this.requestRender();
  };

  private handleControlsStart = () => {
    this.cameraTransitionActive = false;
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.requestRender();
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
  };

  private handleContextRestored = () => {
    this.requestRender();
  };

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointercancel', this.handlePointerUp);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);
    window.addEventListener('resize', this.handleResize);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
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

  private stepTransitions(delta: number): boolean {
    let stillAnimating = false;
    const dt = Math.min(Math.max(delta, 0.016), 0.16);

    // 1. Camera preset exponential damping
    if (this.cameraTransitionActive) {
      const k = 1 - Math.exp(-10 * dt);
      this.camera.position.lerp(_targetCamPos, k);
      this.controls.target.lerp(_targetLookAt, k);
      if (
        this.camera.position.distanceTo(_targetCamPos) < 0.03 &&
        this.controls.target.distanceTo(_targetLookAt) < 0.03
      ) {
        this.camera.position.copy(_targetCamPos);
        this.controls.target.copy(_targetLookAt);
        this.cameraTransitionActive = false;
      } else {
        stillAnimating = true;
      }
    }

    // 2. Demo preview glide or movable strip smooth gliding & error shake
    if (this.demoTimer > 0 && this.demoRow !== null) {
      this.demoTimer = Math.max(0, this.demoTimer - dt);
      const p = 1 - this.demoTimer / 1.65;
      const arc = Math.sin(p * Math.PI);
      const rec = this.demoStripId ? this.stripRecords.get(this.demoStripId) : null;
      if (rec) {
        rec.mesh.position.set(
          THREE.MathUtils.lerp(rec.trayPos.x, LOOM_CENTER_X, arc),
          LOOM_SURFACE_Y + 0.06 + arc * 0.48,
          THREE.MathUtils.lerp(rec.trayPos.z, ROW_ZS[this.demoRow], arc),
        );
        const s = THREE.MathUtils.lerp(0.46, 0.92, arc);
        rec.mesh.scale.set(s, 1, THREE.MathUtils.lerp(0.85, 1, arc));
      }
      if (this.demoTimer === 0) {
        if (rec) {
          rec.mesh.position.copy(rec.trayPos);
          rec.mesh.scale.set(0.46, 1, 0.85);
        }
        this.demoRow = null;
        this.demoStripId = null;
        this.updateRowGuides();
        const cb = this.onDemoFinished;
        this.onDemoFinished = undefined;
        cb?.();
      } else {
        stillAnimating = true;
      }
    } else {
      for (const rec of this.stripRecords.values()) {
        if (this.draggingStripId === rec.id) continue;

        if (rec.shakeTimer > 0) {
          rec.shakeTimer = Math.max(0, rec.shakeTimer - dt);
          const shakeOffset = Math.sin(rec.shakeTimer * 48) * 0.14 * (rec.shakeTimer / 0.45);
          rec.mesh.position.x = rec.targetPos.x + shakeOffset;
          rec.mesh.position.y = rec.targetPos.y + 0.04;
          rec.mesh.position.z = rec.targetPos.z;
          stillAnimating = true;
        } else {
          const dist = rec.mesh.position.distanceTo(rec.targetPos);
          if (dist > 0.015) {
            const factor = 1 - Math.exp(-16 * dt);
            rec.mesh.position.lerp(rec.targetPos, factor);
            stillAnimating = true;
          } else {
            rec.mesh.position.copy(rec.targetPos);
          }
        }
      }
    }

    // 3. Error row highlight decay
    if (this.errorFlashTimer > 0) {
      this.errorFlashTimer = Math.max(0, this.errorFlashTimer - dt);
      this.updateRowGuides();
      if (this.errorFlashTimer > 0) {
        stillAnimating = true;
      } else {
        this.errorFlashRow = null;
        this.updateRowGuides();
      }
    }

    return stillAnimating;
  }

  public requestRender() {
    if (this.disposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.frameId = requestAnimationFrame(() => {
      if (this.disposed) return;
      this.renderDirty = false;
      const now = performance.now();
      const delta = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      const needsMoreFrames = this.stepTransitions(delta);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);

      const done = () => {
        this.renderBusy = false;
        if (!this.disposed && (this.renderDirty || needsMoreFrames)) {
          this.requestRender();
        }
      };

      if (this.isSoftwareGl) {
        this.afterDraw(done);
      } else {
        done();
      }
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointercancel', this.handlePointerUp);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);
    window.removeEventListener('resize', this.handleResize);

    this.controls.removeEventListener('change', this.handleControlsChange);
    this.controls.removeEventListener('start', this.handleControlsStart);
    this.controls.dispose();

    for (const item of this.disposables) {
      item.dispose();
    }
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}

// Re-export helper so callers know weave wave verification aligns with rules
export { getCrossingSign };
