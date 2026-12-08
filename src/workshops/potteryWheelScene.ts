import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  createProceduralWoodTexture,
  detectSoftwareWebGL,
  setupStudioEnvironment,
} from './sceneUtils';
import type { PotteryShapeParams } from './workshopRules';

function createClayTexture(maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#C48A62';
  ctx.fillRect(0, 0, 256, 256);

  // Horizontal potter's throwing rings
  for (let y = 0; y < 256; y += 3) {
    const shade = Math.floor(Math.sin(y * 0.45) * 10);
    ctx.fillStyle = `rgb(${196 + shade}, ${138 + shade}, ${98 + shade})`;
    ctx.fillRect(0, y, 256, 2);
  }
  ctx.fillStyle = 'rgba(70, 38, 22, 0.14)';
  for (let i = 0; i < 200; i += 1) {
    ctx.fillRect((i * 73) % 256, (i * 41) % 256, 2, 2);
  }

  const colorMap = new THREE.CanvasTexture(canvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.anisotropy = maxAnisotropy;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 128;
  bumpCanvas.height = 128;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 3) {
    const v = Math.floor(126 + Math.sin(y * 0.55) * 28);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(0, y, 128, 2);
  }
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { colorMap, bumpMap };
}

function buildVesselGeometry(shape: PotteryShapeParams): THREE.LatheGeometry {
  const { height, bellyRadius, neckRadius, rimFlare } = shape;
  const baseR = Math.max(0.28, bellyRadius * 0.56);
  const rimR = Math.min(0.88, neckRadius + rimFlare);
  const wallThickness = 0.065;

  const points: THREE.Vector2[] = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(baseR, 0.0),
    new THREE.Vector2(baseR + 0.06, height * 0.12),
    new THREE.Vector2(bellyRadius * 0.92, height * 0.28),
    new THREE.Vector2(bellyRadius, height * 0.48),
    new THREE.Vector2(bellyRadius * 0.84, height * 0.68),
    new THREE.Vector2(neckRadius, height * 0.86),
    new THREE.Vector2(rimR, height),
    new THREE.Vector2(Math.max(0.14, rimR - wallThickness), height),
    new THREE.Vector2(Math.max(0.12, neckRadius - wallThickness), height * 0.86),
    new THREE.Vector2(Math.max(0.16, bellyRadius * 0.72 - wallThickness), height * 0.5),
    new THREE.Vector2(Math.max(0.12, baseR - wallThickness), 0.11),
    new THREE.Vector2(0.01, 0.11),
  ];

  return new THREE.LatheGeometry(points, 36);
}

export class PotteryWheelSceneController {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly isSoftwareGl: boolean;
  private readonly disposables: { dispose: () => void }[] = [];

  private wheelSpinGroup: THREE.Group;
  private clayMesh: THREE.Mesh;
  private clayMat: THREE.MeshStandardMaterial;
  private wheelSpinning = true;

  private demoTimer = 0;
  private demoStartShape: PotteryShapeParams | null = null;
  private demoTargetShape: PotteryShapeParams | null = null;
  private onDemoFinished?: () => void;

  private renderBusy = false;
  private renderDirty = false;
  private disposed = false;
  private frameId = 0;
  private lastFrameTime = performance.now();

  constructor(container: HTMLElement, initialShape: PotteryShapeParams, initialSpinning: boolean) {
    this.container = container;
    this.wheelSpinning = initialSpinning;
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
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const { envTex, keyLight } = setupStudioEnvironment(this.renderer, this.scene, 0x10271e, 10, 24);
    this.disposables.push(envTex);

    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
    }

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    this.camera.position.set(2.4, 2.35, 3.15);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 1.8;
    this.controls.maxDistance = 6.8;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.target.set(0, 0.85, 0);
    this.controls.addEventListener('change', () => this.requestRender());

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const wood = createProceduralWoodTexture([92, 62, 40], maxAniso);
    const clay = createClayTexture(maxAniso);
    this.disposables.push(wood.colorMap, wood.bumpMap, clay.colorMap, clay.bumpMap);

    // Workshop base table
    const benchGeo = new THREE.BoxGeometry(8, 0.35, 6.5);
    const benchMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: wood.colorMap,
      bumpMap: wood.bumpMap,
      bumpScale: 0.015,
      roughness: 0.8,
    });
    const bench = new THREE.Mesh(benchGeo, benchMat);
    bench.position.set(0, -0.175, 0);
    bench.receiveShadow = !this.isSoftwareGl;
    this.scene.add(bench);
    this.disposables.push(benchGeo, benchMat);

    // Traditional pottery wheel assembly
    const pedestalGeo = new THREE.CylinderGeometry(0.32, 0.42, 0.28, 24);
    const pedestalMat = new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.72 });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = 0.14;
    this.scene.add(pedestal);
    this.disposables.push(pedestalGeo, pedestalMat);

    this.wheelSpinGroup = new THREE.Group();
    this.wheelSpinGroup.position.y = 0.28;

    const wheelHeadGeo = new THREE.CylinderGeometry(1.18, 1.14, 0.1, 36);
    const wheelHeadMat = new THREE.MeshStandardMaterial({
      color: 0x8a7d6d,
      roughness: 0.65,
      metalness: 0.15,
    });
    const wheelHead = new THREE.Mesh(wheelHeadGeo, wheelHeadMat);
    wheelHead.position.y = 0.05;
    wheelHead.receiveShadow = !this.isSoftwareGl;
    this.wheelSpinGroup.add(wheelHead);

    // Concentric guide grooves on wheel head
    const ringGeo = new THREE.TorusGeometry(0.88, 0.012, 8, 32);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x5c4f41, roughness: 0.75 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.102;
    this.wheelSpinGroup.add(ring);

    // Clay Vessel (LatheGeometry)
    this.clayMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: clay.colorMap,
      bumpMap: clay.bumpMap,
      bumpScale: 0.02,
      roughness: 0.66,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    this.clayMesh = new THREE.Mesh(buildVesselGeometry(initialShape), this.clayMat);
    this.clayMesh.position.y = 0.105;
    this.clayMesh.castShadow = !this.isSoftwareGl;
    this.clayMesh.receiveShadow = !this.isSoftwareGl;
    this.wheelSpinGroup.add(this.clayMesh);

    this.scene.add(this.wheelSpinGroup);
    this.disposables.push(wheelHeadGeo, wheelHeadMat, ringGeo, ringMat, this.clayMat);

    // Wooden potter's shaping rib & water bowl props on workbench
    const bowlGeo = new THREE.CylinderGeometry(0.32, 0.2, 0.18, 20, 1, true);
    const bowlMat = new THREE.MeshStandardMaterial({
      color: 0xa46b47,
      roughness: 0.52,
      side: THREE.DoubleSide,
    });
    const bowl = new THREE.Mesh(bowlGeo, bowlMat);
    bowl.position.set(1.55, 0.09, 0.9);
    this.scene.add(bowl);

    const waterGeo = new THREE.CircleGeometry(0.28, 20);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x4f8a8b,
      roughness: 0.12,
      metalness: 0.25,
    });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(1.55, 0.13, 0.9);
    this.scene.add(water);
    this.disposables.push(bowlGeo, bowlMat, waterGeo, waterMat);

    window.addEventListener('resize', this.handleResize);
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.requestRender();
  }

  public updateShape(shape: PotteryShapeParams) {
    const oldGeo = this.clayMesh.geometry;
    this.clayMesh.geometry = buildVesselGeometry(shape);
    oldGeo.dispose();
    this.requestRender();
  }

  public setWheelSpinning(spinning: boolean) {
    this.wheelSpinning = spinning;
    this.requestRender();
  }

  public playDemoShapePreview(
    currentShape: PotteryShapeParams,
    targetShape: PotteryShapeParams,
    onFinished?: () => void,
  ) {
    this.demoStartShape = { ...currentShape };
    this.demoTargetShape = { ...targetShape };
    this.demoTimer = 1.8;
    this.onDemoFinished = onFinished;
    this.requestRender();
  }

  public setCameraView(view: 'angled' | 'side' | 'top') {
    if (view === 'angled') {
      this.camera.position.set(2.4, 2.35, 3.15);
      this.controls.target.set(0, 0.85, 0);
    } else if (view === 'side') {
      this.camera.position.set(3.2, 1.15, 0.1);
      this.controls.target.set(0, 0.8, 0);
    } else {
      this.camera.position.set(0.05, 3.8, 0.9);
      this.controls.target.set(0, 0.7, 0);
    }
    this.controls.update();
    this.requestRender();
  }

  private handleResize = () => {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.requestRender();
  };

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
        this.frameId = window.setTimeout(cb, 90);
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

      if (this.wheelSpinning) {
        this.wheelSpinGroup.rotation.y += dt * (this.isSoftwareGl ? 1.8 : 2.6);
      }

      let demoActive = false;
      if (this.demoTimer > 0 && this.demoStartShape && this.demoTargetShape) {
        demoActive = true;
        this.demoTimer = Math.max(0, this.demoTimer - dt);
        const progress = 1 - this.demoTimer / 1.8;
        // Ease up to target by halfway (0.5), hold briefly, return cleanly to user's shape by 1.0
        const blend = progress < 0.5 ? Math.sin(progress * Math.PI) : Math.sin((1 - progress) * Math.PI);
        const lerped: PotteryShapeParams = {
          height:
            this.demoStartShape.height +
            (this.demoTargetShape.height - this.demoStartShape.height) * blend,
          bellyRadius:
            this.demoStartShape.bellyRadius +
            (this.demoTargetShape.bellyRadius - this.demoStartShape.bellyRadius) * blend,
          neckRadius:
            this.demoStartShape.neckRadius +
            (this.demoTargetShape.neckRadius - this.demoStartShape.neckRadius) * blend,
          rimFlare:
            this.demoStartShape.rimFlare +
            (this.demoTargetShape.rimFlare - this.demoStartShape.rimFlare) * blend,
        };
        const oldGeo = this.clayMesh.geometry;
        this.clayMesh.geometry = buildVesselGeometry(lerped);
        oldGeo.dispose();

        if (this.demoTimer === 0) {
          const restored = this.demoStartShape;
          this.demoStartShape = null;
          this.demoTargetShape = null;
          const finishGeo = this.clayMesh.geometry;
          this.clayMesh.geometry = buildVesselGeometry(restored);
          finishGeo.dispose();
          const cb = this.onDemoFinished;
          this.onDemoFinished = undefined;
          cb?.();
        }
      }

      this.controls.update();
      this.renderer.render(this.scene, this.camera);

      const done = () => {
        this.renderBusy = false;
        if (!this.disposed && (this.renderDirty || this.wheelSpinning || demoActive)) {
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
    window.removeEventListener('resize', this.handleResize);
    this.controls.dispose();
    this.clayMesh.geometry.dispose();
    this.disposables.forEach((d) => d.dispose());
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
