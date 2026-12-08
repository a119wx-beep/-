import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  createFabricWeaveTexture,
  createProceduralWoodTexture,
  detectSoftwareWebGL,
  setupStudioEnvironment,
} from './sceneUtils';
import type { BishtSimulationState, BishtZone } from './workshopRules';

export type BishtCameraPreset = 'angled' | 'closeup' | 'top';

export interface BishtSceneCallbacks {
  onSelectZone: (zone: BishtZone) => void;
}

const ZONE_X: Record<BishtZone, number> = {
  'outer-border': -0.82,
  'inner-seam': -0.34,
  'crest-line': 0.18,
};

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _ndc = new THREE.Vector2();

export class BishtEmbroiderySceneController {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly isSoftwareGl: boolean;
  private readonly disposables: { dispose: () => void }[] = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly callbacks: BishtSceneCallbacks;

  private needleGroup: THREE.Group;
  private stageGroups: {
    barisem: THREE.Group;
    hayla: THREE.Group;
    mukassar: THREE.Group;
    buruj: THREE.Group;
  };
  private zoneMarkers: { zone: BishtZone; mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }[] = [];
  private threadTailMat: THREE.MeshStandardMaterial;

  private currentState: BishtSimulationState;
  private stitchPulse = 0;
  private demoZone: BishtZone | null = null;
  private demoTimer = 0;
  private onDemoFinished?: () => void;
  private highlightedZone: BishtZone | null = null;
  private needleTargetPos = new THREE.Vector3(ZONE_X['inner-seam'], 0.72, 0.25);
  private cameraAnimating = false;
  private renderBusy = false;
  private renderDirty = false;
  private disposed = false;
  private frameId = 0;
  private lastFrameTime = performance.now();

  constructor(
    container: HTMLElement,
    initialState: BishtSimulationState,
    callbacks: BishtSceneCallbacks,
  ) {
    this.container = container;
    this.currentState = initialState;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const { envTex, keyLight } = setupStudioEnvironment(this.renderer, this.scene, 0x10271e, 11, 24);
    this.disposables.push(envTex);

    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 20;
      keyLight.shadow.camera.left = -4.5;
      keyLight.shadow.camera.right = 4.5;
      keyLight.shadow.camera.top = 4.5;
      keyLight.shadow.camera.bottom = -4.5;
      keyLight.shadow.bias = -0.0005;
    }

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    this.camera.position.set(2.9, 3.6, 4.4);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 2.4;
    this.controls.maxDistance = 9.0;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.target.set(-0.2, 0.35, 0);
    this.controls.addEventListener('change', () => this.requestRender());
    this.controls.addEventListener('start', () => {
      this.cameraAnimating = false;
    });

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.buildWorkbenchAndFrame(maxAniso);
    this.stageGroups = this.buildEmbroideryLayers();
    this.threadTailMat = new THREE.MeshStandardMaterial({
      color: 0xd8b467,
      roughness: 0.32,
      metalness: 0.68,
    });
    this.disposables.push(this.threadTailMat);
    this.needleGroup = this.buildNeedleGroup();
    this.scene.add(this.needleGroup);

    this.syncState(initialState);
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.requestRender();
  }

  private buildWorkbenchAndFrame(maxAniso: number) {
    const wood = createProceduralWoodTexture([98, 67, 42], maxAniso);
    const fabric = createFabricWeaveTexture(maxAniso);
    this.disposables.push(wood.colorMap, wood.bumpMap, fabric.colorMap, fabric.bumpMap);

    // Workbench surface
    const tableGeo = new THREE.BoxGeometry(10, 0.4, 7.5);
    const tableMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: wood.colorMap,
      bumpMap: wood.bumpMap,
      bumpScale: 0.015,
      roughness: 0.78,
      metalness: 0.04,
    });
    const table = new THREE.Mesh(tableGeo, tableMat);
    table.position.set(0, -0.2, 0);
    table.receiveShadow = !this.isSoftwareGl;
    this.scene.add(table);
    this.disposables.push(tableGeo, tableMat);

    // Wooden tension frame ("Manqal" style workshop frame)
    const frameGroup = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x5c3c22,
      roughness: 0.62,
      metalness: 0.06,
    });
    this.disposables.push(frameMat);

    const sideRailGeo = new THREE.BoxGeometry(0.18, 0.24, 4.1);
    const crossRailGeo = new THREE.BoxGeometry(3.4, 0.24, 0.18);
    this.disposables.push(sideRailGeo, crossRailGeo);

    [-1.6, 1.6].forEach((x) => {
      const rail = new THREE.Mesh(sideRailGeo, frameMat);
      rail.position.set(x, 0.14, 0);
      rail.castShadow = !this.isSoftwareGl;
      frameGroup.add(rail);
    });
    [-1.95, 1.95].forEach((z) => {
      const rail = new THREE.Mesh(crossRailGeo, frameMat);
      rail.position.set(0, 0.14, z);
      rail.castShadow = !this.isSoftwareGl;
      frameGroup.add(rail);
    });

    this.scene.add(frameGroup);

    // Stretched Dark Hasawi Wool Fabric Panel
    const fabricGeo = new THREE.BoxGeometry(3.05, 0.06, 3.7);
    const fabricMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: fabric.colorMap,
      bumpMap: fabric.bumpMap,
      bumpScale: 0.025,
      roughness: 0.88,
      metalness: 0.02,
    });
    const fabricMesh = new THREE.Mesh(fabricGeo, fabricMat);
    fabricMesh.position.set(0, 0.17, 0);
    fabricMesh.receiveShadow = !this.isSoftwareGl;
    this.scene.add(fabricMesh);
    this.disposables.push(fabricGeo, fabricMat);

    // Zari Spool & Brass Thimble props on the table right side
    const spoolWoodMat = new THREE.MeshStandardMaterial({ color: 0x4b311d, roughness: 0.68 });
    const spoolGoldMat = new THREE.MeshStandardMaterial({
      color: 0xd8b467,
      roughness: 0.28,
      metalness: 0.85,
    });
    const spoolGroup = new THREE.Group();
    const coreGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.42, 20);
    const flangeGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.05, 20);
    const core = new THREE.Mesh(coreGeo, spoolGoldMat);
    const topFlange = new THREE.Mesh(flangeGeo, spoolWoodMat);
    topFlange.position.y = 0.22;
    const botFlange = new THREE.Mesh(flangeGeo, spoolWoodMat);
    botFlange.position.y = -0.22;
    spoolGroup.add(core, topFlange, botFlange);
    spoolGroup.position.set(2.35, 0.25, 0.85);
    spoolGroup.castShadow = !this.isSoftwareGl;
    this.scene.add(spoolGroup);

    // Brass Keshtaban (thimble)
    const thimbleGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.24, 18);
    const thimble = new THREE.Mesh(thimbleGeo, spoolGoldMat);
    thimble.position.set(2.25, 0.12, -0.55);
    this.scene.add(thimble);
    this.disposables.push(spoolWoodMat, spoolGoldMat, coreGeo, flangeGeo, thimbleGeo);

    // Interactive stitch target guide zones on fabric
    const zones: BishtZone[] = ['outer-border', 'inner-seam', 'crest-line'];
    const zoneGeo = new THREE.BoxGeometry(0.36, 0.025, 3.35);
    this.disposables.push(zoneGeo);

    zones.forEach((zone) => {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xd8b467,
        emissive: 0x705115,
        emissiveIntensity: 0.2,
        transparent: true,
        opacity: 0.22,
        roughness: 0.4,
      });
      const mesh = new THREE.Mesh(zoneGeo, mat);
      mesh.position.set(ZONE_X[zone], 0.215, 0);
      mesh.userData.bishtZone = zone;
      this.scene.add(mesh);
      this.zoneMarkers.push({ zone, mesh, mat });
      this.disposables.push(mat);
    });
  }

  private buildEmbroideryLayers() {
    const silkMat = new THREE.MeshStandardMaterial({
      color: 0xf4ecd8,
      roughness: 0.55,
      metalness: 0.1,
    });
    const zariMat = new THREE.MeshStandardMaterial({
      color: 0xe6be63,
      roughness: 0.24,
      metalness: 0.88,
    });
    const zariDeepMat = new THREE.MeshStandardMaterial({
      color: 0xb88a3b,
      roughness: 0.3,
      metalness: 0.82,
    });
    this.disposables.push(silkMat, zariMat, zariDeepMat);

    // Stage 1: Barisem silk foundation seam
    const barisem = new THREE.Group();
    const stitchGeo = new THREE.CapsuleGeometry(0.018, 0.1, 4, 8);
    this.disposables.push(stitchGeo);
    for (let i = 0; i < 18; i += 1) {
      const z = -1.55 + i * 0.182;
      const m = new THREE.Mesh(stitchGeo, silkMat);
      m.rotation.x = Math.PI / 2;
      m.position.set(-0.34, 0.215, z);
      barisem.add(m);
    }

    // Stage 2: Hayla golden metallic ribbon
    const hayla = new THREE.Group();
    const bandGeo = new THREE.BoxGeometry(0.32, 0.032, 3.3);
    const ribGeo = new THREE.BoxGeometry(0.34, 0.018, 0.04);
    this.disposables.push(bandGeo, ribGeo);
    const band = new THREE.Mesh(bandGeo, zariMat);
    band.position.set(-0.82, 0.22, 0);
    hayla.add(band);
    for (let i = 0; i < 28; i += 1) {
      const z = -1.6 + i * 0.118;
      const rib = new THREE.Mesh(ribGeo, zariDeepMat);
      rib.position.set(-0.82, 0.238, z);
      hayla.add(rib);
    }

    // Stage 3: Mukassar stepped braided rows
    const mukassar = new THREE.Group();
    const braidGeo = new THREE.TorusGeometry(0.065, 0.018, 8, 16);
    this.disposables.push(braidGeo);
    for (let i = 0; i < 22; i += 1) {
      const z = -1.55 + i * 0.148;
      const link = new THREE.Mesh(braidGeo, zariMat);
      link.rotation.x = Math.PI / 2;
      link.position.set(-0.46, 0.228, z);
      mukassar.add(link);
    }
    const innerTrimGeo = new THREE.BoxGeometry(0.14, 0.03, 3.3);
    this.disposables.push(innerTrimGeo);
    const innerTrim = new THREE.Mesh(innerTrimGeo, zariDeepMat);
    innerTrim.position.set(-0.26, 0.22, 0);
    mukassar.add(innerTrim);

    // Stage 4: Buruj triangular crests
    const buruj = new THREE.Group();
    const triShape = new THREE.Shape();
    triShape.moveTo(0, -0.14);
    triShape.lineTo(0.34, 0);
    triShape.lineTo(0, 0.14);
    triShape.closePath();
    const crestGeo = new THREE.ExtrudeGeometry(triShape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelSize: 0.008,
      bevelThickness: 0.008,
      bevelSegments: 2,
    });
    crestGeo.rotateX(-Math.PI / 2);
    this.disposables.push(crestGeo);

    for (let i = 0; i < 9; i += 1) {
      const z = -1.4 + i * 0.35;
      const tooth = new THREE.Mesh(crestGeo, zariMat);
      tooth.position.set(-0.12, 0.215, z);
      buruj.add(tooth);
    }

    this.scene.add(barisem, hayla, mukassar, buruj);
    return { barisem, hayla, mukassar, buruj };
  }

  private buildNeedleGroup(): THREE.Group {
    const group = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xe5e7eb,
      roughness: 0.16,
      metalness: 0.94,
    });
    this.disposables.push(steelMat);

    const shaftGeo = new THREE.CylinderGeometry(0.02, 0.004, 0.72, 12);
    const shaft = new THREE.Mesh(shaftGeo, steelMat);
    shaft.rotation.z = Math.PI * 0.18;
    shaft.position.y = 0.34;
    group.add(shaft);

    const eyeGeo = new THREE.TorusGeometry(0.025, 0.008, 8, 12);
    const eye = new THREE.Mesh(eyeGeo, steelMat);
    eye.position.set(-0.19, 0.68, 0);
    group.add(eye);

    // Flowing curved thread tail attached to needle eye
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.19, 0.68, 0),
      new THREE.Vector3(-0.36, 0.85, 0.18),
      new THREE.Vector3(-0.55, 0.56, 0.36),
      new THREE.Vector3(-0.42, 0.26, 0.55),
    ]);
    const threadGeo = new THREE.TubeGeometry(curve, 16, 0.012, 6, false);
    const threadMesh = new THREE.Mesh(threadGeo, this.threadTailMat);
    group.add(threadMesh);

    this.disposables.push(shaftGeo, eyeGeo, threadGeo);
    group.position.copy(this.needleTargetPos);
    return group;
  }

  public syncState(state: BishtSimulationState) {
    this.currentState = state;
    const completed = new Set(state.completedStageIds);
    this.stageGroups.barisem.visible = completed.has('barisem-base');
    this.stageGroups.hayla.visible = completed.has('hayla');
    this.stageGroups.mukassar.visible = completed.has('mukassar');
    this.stageGroups.buruj.visible = completed.has('buruj');

    if (state.selectedThread === 'barisem-silk') {
      this.threadTailMat.color.setHex(0xf4ecd8);
      this.threadTailMat.metalness = 0.12;
      this.threadTailMat.roughness = 0.55;
    } else {
      this.threadTailMat.color.setHex(0xe6be63);
      this.threadTailMat.metalness = 0.85;
      this.threadTailMat.roughness = 0.24;
    }

    this.needleTargetPos.set(ZONE_X[state.selectedZone], 0.32, 0.2);

    this.zoneMarkers.forEach(({ zone, mat }) => {
      const selected = zone === state.selectedZone;
      const highlighted = zone === this.highlightedZone;
      mat.opacity = highlighted ? 0.62 : selected ? 0.42 : 0.14;
      mat.emissiveIntensity = highlighted ? 0.9 : selected ? 0.55 : 0.15;
    });

    this.requestRender();
  }

  public setHighlightedZone(zone: BishtZone | null) {
    this.highlightedZone = zone;
    this.syncState(this.currentState);
  }

  public playDemoStitchMotion(zone: BishtZone, onFinished?: () => void) {
    this.demoZone = zone;
    this.demoTimer = 1.7;
    this.onDemoFinished = onFinished;
    this.requestRender();
  }

  public playStitchMotion(isError: boolean) {
    this.stitchPulse = isError ? 0.35 : 0.65;
    this.requestRender();
  }

  public setCameraPreset(preset: BishtCameraPreset) {
    if (preset === 'angled') {
      _targetPos.set(2.9, 3.6, 4.4);
      _targetLook.set(-0.2, 0.35, 0);
    } else if (preset === 'closeup') {
      _targetPos.set(1.15, 1.85, 2.25);
      _targetLook.set(-0.45, 0.25, 0);
    } else {
      _targetPos.set(0.0, 5.2, 0.2);
      _targetLook.set(-0.2, 0.2, 0);
    }
    if (this.isSoftwareGl) {
      this.camera.position.copy(_targetPos);
      this.controls.target.copy(_targetLook);
      this.controls.update();
    } else {
      this.cameraAnimating = true;
    }
    this.requestRender();
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_ndc, this.camera);
    const hits = this.raycaster.intersectObjects(
      this.zoneMarkers.map((z) => z.mesh),
      false,
    );
    if (hits.length > 0) {
      const zone = hits[0].object.userData.bishtZone as BishtZone | undefined;
      if (zone) {
        this.callbacks.onSelectZone(zone);
      }
    }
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

  private bindEvents() {
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('resize', this.handleResize);
  }

  private stepAnimation(dt: number): boolean {
    let active = false;
    const safeDt = Math.min(Math.max(dt, 0.016), 0.16);

    if (this.cameraAnimating) {
      const k = 1 - Math.exp(-10 * safeDt);
      this.camera.position.lerp(_targetPos, k);
      this.controls.target.lerp(_targetLook, k);
      if (
        this.camera.position.distanceTo(_targetPos) < 0.03 &&
        this.controls.target.distanceTo(_targetLook) < 0.03
      ) {
        this.camera.position.copy(_targetPos);
        this.controls.target.copy(_targetLook);
        this.cameraAnimating = false;
      } else {
        active = true;
      }
    }

    if (this.demoTimer > 0 && this.demoZone) {
      this.demoTimer = Math.max(0, this.demoTimer - safeDt);
      const p = 1 - this.demoTimer / 1.7;
      const sweepZ = -1.1 + p * 2.2;
      const dip = Math.abs(Math.sin(p * Math.PI * 5)) * 0.14;
      this.needleGroup.position.set(ZONE_X[this.demoZone], 0.38 - dip, sweepZ);
      if (this.demoTimer === 0) {
        this.demoZone = null;
        const cb = this.onDemoFinished;
        this.onDemoFinished = undefined;
        cb?.();
      }
      active = true;
    } else {
      if (this.needleGroup.position.distanceTo(this.needleTargetPos) > 0.01) {
        const factor = 1 - Math.exp(-14 * safeDt);
        this.needleGroup.position.lerp(this.needleTargetPos, factor);
        active = true;
      }

      if (this.stitchPulse > 0) {
        this.stitchPulse = Math.max(0, this.stitchPulse - safeDt);
        const dip = Math.sin(this.stitchPulse * Math.PI * 3.1) * 0.16;
        this.needleGroup.position.y = this.needleTargetPos.y - Math.abs(dip);
        active = true;
      } else if (!this.currentState.isComplete) {
        this.needleGroup.position.y = this.needleTargetPos.y;
      }
    }

    return active;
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
      const dt = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      const needsMore = this.stepAnimation(dt);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);

      const done = () => {
        this.renderBusy = false;
        if (!this.disposed && (this.renderDirty || needsMore)) {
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
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('resize', this.handleResize);
    this.controls.dispose();
    this.disposables.forEach((d) => d.dispose());
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
