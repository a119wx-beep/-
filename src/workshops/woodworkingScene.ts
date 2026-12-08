import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  createProceduralWoodTexture,
  detectSoftwareWebGL,
  setupStudioEnvironment,
} from './sceneUtils';
import type { WoodSimulationState, WoodToolId } from './workshopRules';

export interface WoodworkingSceneCallbacks {
  onSelectTool: (toolId: WoodToolId) => void;
  onApplyOnPlank?: () => void;
}

const _ndc = new THREE.Vector2();

export class WoodworkingSceneController {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly isSoftwareGl: boolean;
  private readonly disposables: { dispose: () => void }[] = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly callbacks: WoodworkingSceneCallbacks;

  private plankMesh!: THREE.Mesh;
  private plankMat!: THREE.MeshStandardMaterial;
  private compassRingsGroup!: THREE.Group;
  private rosetteCarvingGroup!: THREE.Group;
  private crossbarGroup!: THREE.Group;
  private brassStudsGroup!: THREE.Group;
  private toolGroups: Map<WoodToolId, { group: THREE.Group; basePos: THREE.Vector3; hitMesh: THREE.Mesh }> =
    new Map();
  private highlightRingMesh!: THREE.Mesh;
  private highlightedToolId: WoodToolId | null = null;

  private currentState: WoodSimulationState;
  private renderBusy = false;
  private renderDirty = false;
  private disposed = false;
  private frameId = 0;
  private lastFrameTime = performance.now();

  constructor(
    container: HTMLElement,
    initialState: WoodSimulationState,
    callbacks: WoodworkingSceneCallbacks,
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
    const { envTex, keyLight } = setupStudioEnvironment(this.renderer, this.scene, 0x10271e, 11, 26);
    this.disposables.push(envTex);

    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
    }

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    this.camera.position.set(0.6, 3.6, 4.4);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 2.4;
    this.controls.maxDistance = 8.8;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.target.set(0, 0.25, 0);
    this.controls.addEventListener('change', () => this.requestRender());

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.buildBenchAndWorkpiece(maxAniso);
    this.buildToolRack();
    this.syncState(initialState);

    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('resize', this.handleResize);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.requestRender();
  }

  private buildBenchAndWorkpiece(maxAniso: number) {
    const benchTex = createProceduralWoodTexture([86, 58, 36], maxAniso);
    const plankTex = createProceduralWoodTexture([148, 102, 58], maxAniso);
    this.disposables.push(benchTex.colorMap, benchTex.bumpMap, plankTex.colorMap, plankTex.bumpMap);

    // Workbench
    const benchGeo = new THREE.BoxGeometry(10.5, 0.4, 7.2);
    const benchMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: benchTex.colorMap,
      bumpMap: benchTex.bumpMap,
      bumpScale: 0.015,
      roughness: 0.8,
    });
    const bench = new THREE.Mesh(benchGeo, benchMat);
    bench.position.set(0, -0.2, 0);
    bench.receiveShadow = !this.isSoftwareGl;
    this.scene.add(bench);
    this.disposables.push(benchGeo, benchMat);

    // Main Wooden Door Panel Workpiece (Centered left-of-rack)
    const plankGeo = new THREE.BoxGeometry(2.8, 0.2, 3.6);
    this.plankMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: plankTex.colorMap,
      bumpMap: plankTex.bumpMap,
      bumpScale: 0.04,
      roughness: 0.88,
      metalness: 0.02,
    });
    this.plankMesh = new THREE.Mesh(plankGeo, this.plankMat);
    this.plankMesh.position.set(-0.85, 0.1, 0);
    this.plankMesh.castShadow = !this.isSoftwareGl;
    this.plankMesh.receiveShadow = !this.isSoftwareGl;
    this.scene.add(this.plankMesh);
    this.disposables.push(plankGeo, this.plankMat);

    // Stage 2: Compass Rings
    this.compassRingsGroup = new THREE.Group();
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x3b2412, roughness: 0.7 });
    const outerCircleGeo = new THREE.TorusGeometry(0.75, 0.012, 8, 36);
    const innerCircleGeo = new THREE.TorusGeometry(0.42, 0.01, 8, 32);
    const outerCircle = new THREE.Mesh(outerCircleGeo, ringMat);
    outerCircle.rotation.x = Math.PI / 2;
    outerCircle.position.set(-0.85, 0.205, 0);
    const innerCircle = new THREE.Mesh(innerCircleGeo, ringMat);
    innerCircle.rotation.x = Math.PI / 2;
    innerCircle.position.set(-0.85, 0.205, 0);
    this.compassRingsGroup.add(outerCircle, innerCircle);
    this.scene.add(this.compassRingsGroup);
    this.disposables.push(ringMat, outerCircleGeo, innerCircleGeo);

    // Stage 3: Carved Geometric Rosette & Border Grooves
    this.rosetteCarvingGroup = new THREE.Group();
    const carvedMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1d, roughness: 0.65 });
    const petalGeo = new THREE.BoxGeometry(0.18, 0.045, 0.55);
    for (let i = 0; i < 6; i += 1) {
      const petal = new THREE.Mesh(petalGeo, carvedMat);
      const angle = (i * Math.PI) / 3;
      petal.rotation.y = angle;
      petal.position.set(-0.85 + Math.sin(angle) * 0.36, 0.21, Math.cos(angle) * 0.36);
      this.rosetteCarvingGroup.add(petal);
    }
    const centerBossGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.06, 16);
    const centerBoss = new THREE.Mesh(centerBossGeo, carvedMat);
    centerBoss.position.set(-0.85, 0.22, 0);
    this.rosetteCarvingGroup.add(centerBoss);

    // Recessed perimeter trim
    const vTrimGeo = new THREE.BoxGeometry(0.08, 0.035, 3.2);
    [-2.05, 0.35].forEach((x) => {
      const trim = new THREE.Mesh(vTrimGeo, carvedMat);
      trim.position.set(x, 0.21, 0);
      this.rosetteCarvingGroup.add(trim);
    });
    this.scene.add(this.rosetteCarvingGroup);
    this.disposables.push(carvedMat, petalGeo, centerBossGeo, vTrimGeo);

    // Stage 4: Wooden Crossbars ("Al-Aridah")
    this.crossbarGroup = new THREE.Group();
    const barGeo = new THREE.BoxGeometry(2.84, 0.11, 0.28);
    const barMat = new THREE.MeshStandardMaterial({ color: 0x6f4826, roughness: 0.56 });
    [-1.25, 1.25].forEach((z) => {
      const bar = new THREE.Mesh(barGeo, barMat);
      bar.position.set(-0.85, 0.255, z);
      bar.castShadow = !this.isSoftwareGl;
      this.crossbarGroup.add(bar);
    });
    this.scene.add(this.crossbarGroup);
    this.disposables.push(barGeo, barMat);

    // Stage 5: Brass "Abu Qubbah" Studs
    this.brassStudsGroup = new THREE.Group();
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd8b467,
      roughness: 0.24,
      metalness: 0.88,
    });
    const studGeo = new THREE.SphereGeometry(0.075, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
    [-1.25, 1.25].forEach((z) => {
      [-1.85, -1.35, -0.85, -0.35, 0.15].forEach((x) => {
        const stud = new THREE.Mesh(studGeo, brassMat);
        stud.position.set(x, 0.31, z);
        this.brassStudsGroup.add(stud);
      });
    });
    this.scene.add(this.brassStudsGroup);
    this.disposables.push(brassMat, studGeo);
  }

  private buildToolRack() {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3c20, roughness: 0.65 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.25, metalness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd8b467, roughness: 0.25, metalness: 0.86 });
    this.disposables.push(woodMat, steelMat, brassMat);

    const makeToolHitbox = (id: WoodToolId, group: THREE.Group, z: number) => {
      const hitGeo = new THREE.BoxGeometry(1.15, 0.45, 0.58);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.userData.woodToolId = id;
      group.add(hitMesh);
      const basePos = new THREE.Vector3(2.15, 0.14, z);
      group.position.copy(basePos);
      this.scene.add(group);
      this.toolGroups.set(id, { group, basePos, hitMesh });
      this.disposables.push(hitGeo, hitMat);
    };

    // 1. Plane (المسحاج)
    const planeG = new THREE.Group();
    const pBody = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.16, 0.28), woodMat);
    const pBlade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.2), steelMat);
    pBlade.position.set(0, 0.1, 0);
    pBlade.rotation.z = 0.45;
    planeG.add(pBody, pBlade);
    makeToolHitbox('plane', planeG, -1.4);

    // 2. Compass (الفرجار)
    const compG = new THREE.Group();
    const legGeo = new THREE.CylinderGeometry(0.025, 0.008, 0.65, 10);
    const l1 = new THREE.Mesh(legGeo, steelMat);
    l1.rotation.z = 0.25;
    l1.position.set(-0.08, 0.1, 0);
    const l2 = new THREE.Mesh(legGeo, steelMat);
    l2.rotation.z = -0.25;
    l2.position.set(0.08, 0.1, 0);
    compG.rotation.x = Math.PI / 2;
    compG.add(l1, l2);
    makeToolHitbox('compass', compG, -0.7);

    // 3. Chisel (الإزميل)
    const chiselG = new THREE.Group();
    const cHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.36, 12), woodMat);
    cHandle.rotation.z = Math.PI / 2;
    cHandle.position.x = 0.18;
    const cShaft = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.03, 0.1), steelMat);
    cShaft.position.x = -0.22;
    chiselG.add(cHandle, cShaft);
    makeToolHitbox('chisel', chiselG, 0.0);

    // 4. Mallet (المطرقة الخشبية)
    const malletG = new THREE.Group();
    const mHead = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 14), woodMat);
    mHead.rotation.x = Math.PI / 2;
    mHead.position.x = -0.18;
    const mShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 10), woodMat);
    mShaft.rotation.z = Math.PI / 2;
    mShaft.position.x = 0.15;
    malletG.add(mHead, mShaft);
    makeToolHitbox('mallet', malletG, 0.7);

    // 5. Brass Studs Dish (مسامير أبو قبة)
    const studG = new THREE.Group();
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.08, 18), woodMat);
    const sGeo = new THREE.SphereGeometry(0.07, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
    [-0.1, 0.1].forEach((ox) => {
      const s = new THREE.Mesh(sGeo, brassMat);
      s.position.set(ox, 0.04, 0);
      studG.add(s);
    });
    studG.add(dish);
    makeToolHitbox('brass-stud', studG, 1.4);

    // Golden guided highlight ring beneath recommended tool
    const hGeo = new THREE.RingGeometry(0.38, 0.48, 28);
    hGeo.rotateX(-Math.PI / 2);
    const hMat = new THREE.MeshBasicMaterial({
      color: 0xd8b467,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    this.highlightRingMesh = new THREE.Mesh(hGeo, hMat);
    this.highlightRingMesh.visible = false;
    this.scene.add(this.highlightRingMesh);
    this.disposables.push(hGeo, hMat);
  }

  public syncState(state: WoodSimulationState) {
    this.currentState = state;
    const done = state.completedStepCount;

    // Step 1: Planing reduces roughness and smoothing bump
    this.plankMat.roughness = done >= 1 ? 0.55 : 0.88;
    this.plankMat.bumpScale = done >= 1 ? 0.012 : 0.042;
    this.plankMat.needsUpdate = true;

    // Step 2..5 progressive geometry
    this.compassRingsGroup.visible = done >= 2;
    this.rosetteCarvingGroup.visible = done >= 3;
    this.crossbarGroup.visible = done >= 4;
    this.brassStudsGroup.visible = done >= 5;

    this.toolGroups.forEach(({ group, basePos }, id) => {
      const isSelected = state.selectedToolId === id;
      group.position.y = isSelected ? basePos.y + 0.12 : basePos.y;
      group.scale.setScalar(isSelected ? 1.12 : 1.0);
    });

    this.updateHighlightRing();
    this.requestRender();
  }

  public setHighlightedTool(toolId: WoodToolId | null) {
    this.highlightedToolId = toolId;
    this.updateHighlightRing();
    this.requestRender();
  }

  private updateHighlightRing() {
    if (!this.highlightRingMesh) return;
    if (!this.highlightedToolId) {
      this.highlightRingMesh.visible = false;
      return;
    }
    const entry = this.toolGroups.get(this.highlightedToolId);
    if (entry) {
      this.highlightRingMesh.visible = true;
      this.highlightRingMesh.position.set(entry.basePos.x, 0.03, entry.basePos.z);
    } else {
      this.highlightRingMesh.visible = false;
    }
  }

  public setCameraView(view: 'angled' | 'top' | 'detail') {
    if (view === 'angled') {
      this.camera.position.set(0.6, 3.6, 4.4);
      this.controls.target.set(0, 0.25, 0);
    } else if (view === 'top') {
      this.camera.position.set(0.1, 5.1, 0.4);
      this.controls.target.set(0, 0.15, 0);
    } else {
      this.camera.position.set(-0.6, 1.9, 2.35);
      this.controls.target.set(-0.85, 0.2, 0);
    }
    this.controls.update();
    this.requestRender();
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_ndc, this.camera);

    const hitTargets = Array.from(this.toolGroups.values()).map((t) => t.hitMesh);
    const hits = this.raycaster.intersectObjects(hitTargets, false);
    if (hits.length > 0) {
      const toolId = hits[0].object.userData.woodToolId as WoodToolId | undefined;
      if (toolId) {
        this.callbacks.onSelectTool(toolId);
        return;
      }
    }

    // Also allow clicking directly on the wooden door plank if onApplyOnPlank callback exists
    const plankHits = this.raycaster.intersectObject(this.plankMesh, false);
    if (plankHits.length > 0) {
      this.callbacks.onApplyOnPlank?.();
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

  public playToolDemo(toolId: WoodToolId, onFinished?: () => void) {
    this.demoToolId = toolId;
    this.demoTimer = 1.65;
    this.onDemoFinished = onFinished;
    this.requestRender();
  }

  private demoToolId: WoodToolId | null = null;
  private demoTimer = 0;
  private onDemoFinished?: () => void;

  private stepDemo(dt: number): boolean {
    if (this.demoTimer <= 0 || !this.demoToolId) return false;
    this.demoTimer = Math.max(0, this.demoTimer - dt);
    const entry = this.toolGroups.get(this.demoToolId);
    if (entry) {
      const progress = 1 - this.demoTimer / 1.65;
      const sweepZ = Math.sin(progress * Math.PI * 3) * 0.95;
      const bounceY = Math.abs(Math.sin(progress * Math.PI * 4)) * 0.16;
      if (this.demoTimer > 0) {
        entry.group.position.set(-0.85, 0.36 + bounceY, sweepZ);
        entry.group.scale.setScalar(1.22);
      } else {
        entry.group.position.copy(entry.basePos);
        entry.group.position.y =
          this.currentState.selectedToolId === this.demoToolId
            ? entry.basePos.y + 0.12
            : entry.basePos.y;
        entry.group.scale.setScalar(
          this.currentState.selectedToolId === this.demoToolId ? 1.12 : 1.0,
        );
      }
    }
    if (this.demoTimer === 0) {
      this.demoToolId = null;
      const cb = this.onDemoFinished;
      this.onDemoFinished = undefined;
      cb?.();
      return false;
    }
    return true;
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
        this.frameId = window.setTimeout(cb, 85);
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
      const dt = Math.min(Math.max((now - this.lastFrameTime) / 1000, 0.016), 0.12);
      this.lastFrameTime = now;
      const demoActive = this.stepDemo(dt);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);

      const done = () => {
        this.renderBusy = false;
        if (!this.disposed && (this.renderDirty || demoActive)) {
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
