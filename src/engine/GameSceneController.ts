import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type {
  AvatarConfig,
  AvatarStyle,
  GameBlueprint,
  GameHudState,
  GameTheme,
  RemotePlayerState,
} from '../types/game';
import {
  createContactShadowTexture,
  createRobloxStudTexture,
  createSkyDomeTexture,
  detectSoftwareWebGL,
} from './proceduralTextures';
import {
  animateRobloxCharacter,
  buildRobloxCharacter,
  type RobloxCharacterRig,
} from './robloxCharacter';
import { soundFx } from './soundEffects';

export interface VirtualInputState {
  forward: number; // -1..1
  right: number; // -1..1
  jump: boolean;
}

interface ThemeVisuals {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  fogColor: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  keyColor: number;
  stars: boolean;
  horizonPlaneColor: number;
}

const THEME_PALETTES: Record<GameTheme, ThemeVisuals> = {
  neon_city: {
    skyTop: '#070b18',
    skyMid: '#131d3b',
    skyHorizon: '#1e3a5f',
    fogColor: 0x131d3b,
    fogDensity: 0.011,
    hemiSky: 0x60a5fa,
    hemiGround: 0x1e1b4b,
    keyColor: 0xf8fafc,
    stars: true,
    horizonPlaneColor: 0x0b1020,
  },
  cosmic: {
    skyTop: '#05040d',
    skyMid: '#191036',
    skyHorizon: '#2d1b54',
    fogColor: 0x191036,
    fogDensity: 0.01,
    hemiSky: 0xa78bfa,
    hemiGround: 0x0f172a,
    keyColor: 0xe0e7ff,
    stars: true,
    horizonPlaneColor: 0x090617,
  },
  emerald_island: {
    skyTop: '#1d4ed8',
    skyMid: '#60a5fa',
    skyHorizon: '#bae6fd',
    fogColor: 0x93c5fd,
    fogDensity: 0.0085,
    hemiSky: 0xe0f2fe,
    hemiGround: 0x14532d,
    keyColor: 0xfffbeb,
    stars: false,
    horizonPlaneColor: 0x0369a1,
  },
  volcano: {
    skyTop: '#1c0a0a',
    skyMid: '#45120c',
    skyHorizon: '#7c2d12',
    fogColor: 0x45120c,
    fogDensity: 0.012,
    hemiSky: 0xfb923c,
    hemiGround: 0x270e0b,
    keyColor: 0xffedd5,
    stars: false,
    horizonPlaneColor: 0x2a0805,
  },
  arctic: {
    skyTop: '#0f2942',
    skyMid: '#386fa4',
    skyHorizon: '#cbd5e1',
    fogColor: 0x6488a8,
    fogDensity: 0.009,
    hemiSky: 0xf1f5f9,
    hemiGround: 0x1e3a5f,
    keyColor: 0xffffff,
    stars: false,
    horizonPlaneColor: 0x1e293b,
  },
};

interface RuntimePlatform {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  size: THREE.Vector3;
  prevPos: THREE.Vector3;
  deltaPos: THREE.Vector3;
  moveAxis?: 'x' | 'y' | 'z';
  moveRange: number;
  moveSpeed: number;
}

interface RuntimeCollectible {
  id: string;
  group: THREE.Group;
  pos: THREE.Vector3;
  baseY: number;
  points: number;
  collected: boolean;
}

interface RemotePlayerEntry {
  username: string;
  avatarKey: string;
  rig: RobloxCharacterRig;
  labelSprite: THREE.Sprite;
  labelMat: THREE.SpriteMaterial;
  labelTex: THREE.CanvasTexture;
  lastLabelKey: string;
  reactionText: string;
  reactionAt: number;
  targetPos: THREE.Vector3;
  currentPos: THREE.Vector3;
  targetYaw: number;
  currentYaw: number;
  speedNorm: number;
  grounded: boolean;
}

interface RuntimeHazard {
  group: THREE.Group;
  basePos: THREE.Vector3;
  size: THREE.Vector3;
  kind: 'lava' | 'spinner' | 'laser' | 'spike';
  spinSpeed: number;
  moveAxis?: 'x' | 'z';
  moveRange: number;
  moveSpeed: number;
}

interface RuntimeBouncePad {
  group: THREE.Group;
  topMesh: THREE.Mesh;
  pos: THREE.Vector3;
  size: THREE.Vector3;
  boost: number;
  bounceAnim: number;
}

// Reusable math objects (zero GC in loop)
const _moveDir = new THREE.Vector3();
const _forwardVec = new THREE.Vector3();
const _rightVec = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();

export class GameSceneController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private worldGroup: THREE.Group;
  private orbitControls: OrbitControls | null = null;
  private pmremEnv: THREE.Texture;
  private isSoftwareGl: boolean;

  private blueprint: GameBlueprint;
  private mode: 'play' | 'preview';
  private avatarColor: string;
  private avatarStyle: AvatarStyle;
  private avatarConfig?: AvatarConfig;
  private localUsername?: string;
  private onHudUpdate: (hud: GameHudState) => void;
  private onLocalPlayerSync?: (
    state: Omit<RemotePlayerState, 'avatarConfig'>
  ) => void;
  private onCollectItem?: (itemId: string, points: number) => void;
  private onContextLost?: () => void;

  private platforms: RuntimePlatform[] = [];
  private collectibles: RuntimeCollectible[] = [];
  private hazards: RuntimeHazard[] = [];
  private bouncePads: RuntimeBouncePad[] = [];
  private goalPortalGroup: THREE.Group | null = null;
  private goalPortalPos: THREE.Vector3 | null = null;

  private remotePlayers = new Map<string, RemotePlayerEntry>();
  private lastRemoteSnapshot: RemotePlayerState[] = [];
  private syncTimer = 0;
  private localLabelSprite: THREE.Sprite | null = null;
  private localLabelMat: THREE.SpriteMaterial | null = null;
  private localLabelTex: THREE.CanvasTexture | null = null;
  private localReactionUntil = 0;

  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];
  private disposableTexs: THREE.Texture[] = [];

  private playerRig: RobloxCharacterRig | null = null;
  private playerPos = new THREE.Vector3();
  private playerVel = new THREE.Vector3();
  private playerYaw = 0;
  private isGrounded = false;
  private groundedPlatform: RuntimePlatform | null = null;
  private contactShadowMesh: THREE.Mesh | null = null;
  private invulnTimer = 0;
  private lastSafePos = new THREE.Vector3();

  // Camera orbit angles in play mode
  private camYaw = 0;
  private camPitch = 0.42;
  private camDistance = 12.5;
  private isDraggingCam = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Input state
  private keys: Record<string, boolean> = {};
  public virtualInput: VirtualInputState = {
    forward: 0,
    right: 0,
    jump: false,
  };

  // Loop & HUD state
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private hudTimer = 0;
  private hudState: GameHudState = {
    status: 'playing',
    score: 0,
    collected: 0,
    totalCollectibles: 0,
    targetCollectibles: 0,
    lives: 3,
    maxLives: 3,
    elapsedSeconds: 0,
  };

  private resizeObserver: ResizeObserver;

  constructor(options: {
    container: HTMLElement;
    blueprint: GameBlueprint;
    mode: 'play' | 'preview';
    avatarColor: string;
    avatarStyle: AvatarStyle;
    avatarConfig?: AvatarConfig;
    localUsername?: string;
    onHudUpdate: (hud: GameHudState) => void;
    onLocalPlayerSync?: (
      state: Omit<RemotePlayerState, 'avatarConfig'>
    ) => void;
    onCollectItem?: (itemId: string, points: number) => void;
    onContextLost?: () => void;
  }) {
    this.container = options.container;
    this.blueprint = options.blueprint;
    this.mode = options.mode;
    this.avatarColor = options.avatarColor;
    this.avatarStyle = options.avatarStyle;
    this.avatarConfig = options.avatarConfig;
    this.localUsername = options.localUsername;
    this.onHudUpdate = options.onHudUpdate;
    this.onLocalPlayerSync = options.onLocalPlayerSync;
    this.onCollectItem = options.onCollectItem;
    this.onContextLost = options.onContextLost;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(320, this.container.clientWidth);
    const height = Math.max(240, this.container.clientHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremEnv = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    this.scene.environment = this.pmremEnv;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.2, 450);
    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    this.setupEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.loadBlueprint(this.blueprint, this.mode);
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.clock.start();
    this.tick();
  }

  private setupEvents(): void {
    const dom = this.renderer.domElement;

    dom.addEventListener('webglcontextlost', this.handleContextLost);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('wheel', this.handleWheel, { passive: true });
    dom.addEventListener('contextmenu', this.preventContext);
  }

  private preventContext = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.onContextLost?.();
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return;
    }
    this.keys[e.code] = true;
    if (
      this.mode === 'play' &&
      (e.code === 'Space' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight')
    ) {
      e.preventDefault();
    }
    if (this.mode === 'play' && e.code === 'KeyR') {
      this.restart();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (this.mode !== 'play') return;
    this.isDraggingCam = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.isDraggingCam || this.mode !== 'play') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.camYaw -= dx * 0.007;
    this.camPitch = THREE.MathUtils.clamp(
      this.camPitch + dy * 0.005,
      0.12,
      1.15
    );
  };

  private handlePointerUp = () => {
    this.isDraggingCam = false;
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.mode !== 'play') return;
    this.camDistance = THREE.MathUtils.clamp(
      this.camDistance + e.deltaY * 0.01,
      6.5,
      24
    );
  };

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(320, this.container.clientWidth);
    const height = Math.max(240, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  public setMode(mode: 'play' | 'preview'): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.loadBlueprint(this.blueprint, mode);
  }

  public updateAvatar(color: string, style: AvatarStyle): void {
    this.avatarColor = color;
    this.avatarStyle = style;
    this.rebuildPlayerRig();
  }

  public loadBlueprint(blueprint: GameBlueprint, mode?: 'play' | 'preview'): void {
    this.blueprint = blueprint;
    if (mode) this.mode = mode;

    this.clearWorld();
    this.buildEnvironment(blueprint.theme);
    this.buildLevel(blueprint);
    this.rebuildPlayerRig();
    this.resetPlayerState();

    if (this.orbitControls) {
      this.orbitControls.dispose();
      this.orbitControls = null;
    }

    if (this.mode === 'preview') {
      this.orbitControls = new OrbitControls(
        this.camera,
        this.renderer.domElement
      );
      this.orbitControls.enableDamping = !this.isSoftwareGl;
      this.orbitControls.dampingFactor = 0.06;
      this.orbitControls.autoRotate = !this.isSoftwareGl;
      this.orbitControls.autoRotateSpeed = 0.85;
      this.orbitControls.maxPolarAngle = Math.PI * 0.48;
      this.orbitControls.minDistance = 8;
      this.orbitControls.maxDistance = 55;
      this.camera.position.set(16, 13, 20);
      this.orbitControls.target.set(0, 2, -6);
      this.orbitControls.update();
    } else {
      this.camYaw = 0;
      this.camPitch = 0.42;
      this.camDistance = 12.5;
      this.snapCameraToPlayer();
    }
  }

  public restart(): void {
    this.loadBlueprint(this.blueprint, this.mode);
    if (this.lastRemoteSnapshot.length > 0) {
      this.syncRemotePlayers(this.lastRemoteSnapshot);
    }
  }

  private clearWorld(): void {
    this.disposeRemotePlayers();
    this.disposeLocalReactionSprite();

    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.platforms = [];
    this.collectibles = [];
    this.hazards = [];
    this.bouncePads = [];
    this.goalPortalGroup = null;
    this.goalPortalPos = null;
    this.groundedPlatform = null;

    if (this.playerRig) {
      this.playerRig.dispose();
      this.playerRig = null;
    }

    this.disposableGeos.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
    this.disposableTexs.forEach((t) => t.dispose());
    this.disposableGeos = [];
    this.disposableMats = [];
    this.disposableTexs = [];
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.disposableTexs.push(t);
    return t;
  }

  private buildEnvironment(theme: GameTheme): void {
    const visuals = THEME_PALETTES[theme] || THEME_PALETTES.neon_city;
    this.scene.fog = new THREE.FogExp2(visuals.fogColor, visuals.fogDensity);

    // Sky Dome
    const skyTex = this.trackTex(
      createSkyDomeTexture(
        visuals.skyTop,
        visuals.skyMid,
        visuals.skyHorizon,
        visuals.stars
      )
    );
    const skyGeo = this.trackGeo(new THREE.SphereGeometry(220, 24, 16));
    const skyMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: skyTex,
        side: THREE.BackSide,
        fog: false,
      })
    );
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.worldGroup.add(skyMesh);

    // Distant Horizon Ground/Ocean/Abyss Plane
    const abyssGeo = this.trackGeo(new THREE.PlaneGeometry(420, 420));
    const abyssMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: visuals.horizonPlaneColor,
        roughness: 0.85,
        metalness: 0.15,
      })
    );
    const abyss = new THREE.Mesh(abyssGeo, abyssMat);
    abyss.rotation.x = -Math.PI / 2;
    abyss.position.y = this.blueprint.playerConfig.fallLimitY - 8;
    abyss.receiveShadow = false;
    this.worldGroup.add(abyss);

    // Three-point warm/cool studio lighting
    const hemiLight = new THREE.HemisphereLight(
      visuals.hemiSky,
      visuals.hemiGround,
      0.85
    );
    hemiLight.position.set(0, 40, 0);
    this.worldGroup.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(visuals.keyColor, 1.55);
    keyLight.position.set(22, 36, 18);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 2048;
      keyLight.shadow.mapSize.height = 2048;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 120;
      const d = 42;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    this.worldGroup.add(keyLight);

    const rimLight = new THREE.DirectionalLight(visuals.hemiSky, 0.45);
    rimLight.position.set(-20, 14, -28);
    this.worldGroup.add(rimLight);
  }

  private buildLevel(bp: GameBlueprint): void {
    // 1. Platforms with stud texture
    bp.platforms.forEach((p) => {
      const [w, h, d] = p.size;
      const geo = this.trackGeo(new THREE.BoxGeometry(w, h, d));
      const style = p.style || 'stud';

      const topTex = this.trackTex(
        createRobloxStudTexture(
          this.renderer,
          Math.max(1, Math.round(w / 2)),
          Math.max(1, Math.round(d / 2)),
          style
        )
      );

      const sideMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: p.color,
          roughness: style === 'ice' ? 0.18 : 0.45,
          metalness: style === 'neon' ? 0.35 : 0.08,
        })
      );

      const topMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: p.color,
          map: topTex,
          roughness: style === 'ice' ? 0.15 : 0.36,
          metalness: style === 'neon' ? 0.4 : 0.12,
          emissive: style === 'neon' ? new THREE.Color(p.color) : new THREE.Color(0x000000),
          emissiveIntensity: style === 'neon' ? 0.18 : 0,
        })
      );

      const mesh = new THREE.Mesh(geo, [
        sideMat,
        sideMat,
        topMat,
        sideMat,
        sideMat,
        sideMat,
      ]);
      mesh.position.set(p.position[0], p.position[1], p.position[2]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.worldGroup.add(mesh);

      this.platforms.push({
        mesh,
        basePos: new THREE.Vector3(...p.position),
        size: new THREE.Vector3(w, h, d),
        prevPos: new THREE.Vector3(...p.position),
        deltaPos: new THREE.Vector3(),
        moveAxis: p.moveAxis,
        moveRange: p.moveRange ?? 0,
        moveSpeed: p.moveSpeed ?? 1.4,
      });
    });

    // 2. Collectibles (multi-part glowing crystals, coins, stars)
    bp.collectibles.forEach((c, idx) => {
      const group = new THREE.Group();
      group.position.set(c.position[0], c.position[1], c.position[2]);

      const mainMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: c.color,
          emissive: c.color,
          emissiveIntensity: 0.45,
          roughness: 0.18,
          metalness: 0.65,
        })
      );
      const ringMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#ffffff',
          emissive: c.color,
          emissiveIntensity: 0.6,
          roughness: 0.2,
          metalness: 0.8,
        })
      );

      if (c.kind === 'coin') {
        const coinGeo = this.trackGeo(
          new THREE.CylinderGeometry(0.45, 0.45, 0.14, 18)
        );
        const coin = new THREE.Mesh(coinGeo, mainMat);
        coin.rotation.x = Math.PI / 2;
        coin.castShadow = true;
        const innerGeo = this.trackGeo(
          new THREE.BoxGeometry(0.28, 0.28, 0.18)
        );
        const inner = new THREE.Mesh(innerGeo, ringMat);
        group.add(coin, inner);
      } else if (c.kind === 'star') {
        const coreGeo = this.trackGeo(new THREE.OctahedronGeometry(0.42, 0));
        const core = new THREE.Mesh(coreGeo, mainMat);
        core.castShadow = true;
        const ringGeo = this.trackGeo(new THREE.TorusGeometry(0.56, 0.06, 8, 20));
        const ring = new THREE.Mesh(ringGeo, ringMat);
        group.add(core, ring);
      } else {
        // Crystal (multi-part spire + orbiting halo)
        const shardGeo = this.trackGeo(new THREE.OctahedronGeometry(0.42, 0));
        const shard = new THREE.Mesh(shardGeo, mainMat);
        shard.scale.set(0.85, 1.35, 0.85);
        shard.castShadow = true;
        const haloGeo = this.trackGeo(new THREE.TorusGeometry(0.54, 0.05, 8, 20));
        const halo = new THREE.Mesh(haloGeo, ringMat);
        halo.rotation.x = Math.PI / 2.4;
        group.add(shard, halo);
      }

      this.worldGroup.add(group);
      this.collectibles.push({
        id: c.id || `col-${idx}`,
        group,
        pos: new THREE.Vector3(...c.position),
        baseY: c.position[1],
        points: c.points,
        collected: false,
      });
    });

    // 3. Hazards
    bp.hazards.forEach((hz) => {
      const group = new THREE.Group();
      group.position.set(hz.position[0], hz.position[1], hz.position[2]);
      const [w, h, d] = hz.size;

      const hzMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: hz.color,
          emissive: hz.color,
          emissiveIntensity: hz.kind === 'lava' || hz.kind === 'laser' ? 0.65 : 0.35,
          roughness: 0.28,
          metalness: hz.kind === 'spinner' ? 0.6 : 0.2,
        })
      );

      if (hz.kind === 'spinner') {
        const hubGeo = this.trackGeo(new THREE.CylinderGeometry(0.45, 0.5, h + 0.3, 14));
        const hubMat = this.trackMat(
          new THREE.MeshStandardMaterial({
            color: '#1e293b',
            roughness: 0.3,
            metalness: 0.8,
          })
        );
        const hub = new THREE.Mesh(hubGeo, hubMat);
        const barGeo = this.trackGeo(new THREE.BoxGeometry(w, h, d));
        const bar = new THREE.Mesh(barGeo, hzMat);
        bar.castShadow = true;
        group.add(hub, bar);
      } else if (hz.kind === 'spike') {
        const baseGeo = this.trackGeo(new THREE.BoxGeometry(w, h * 0.25, d));
        const base = new THREE.Mesh(
          baseGeo,
          this.trackMat(
            new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5 })
          )
        );
        base.position.y = -h * 0.35;
        const coneGeo = this.trackGeo(
          new THREE.ConeGeometry(Math.min(w, d) * 0.42, h * 0.85, 6)
        );
        const cone = new THREE.Mesh(coneGeo, hzMat);
        cone.position.y = h * 0.1;
        cone.castShadow = true;
        group.add(base, cone);
      } else {
        const boxGeo = this.trackGeo(new THREE.BoxGeometry(w, h, d));
        const box = new THREE.Mesh(boxGeo, hzMat);
        box.castShadow = hz.kind !== 'lava';
        group.add(box);
      }

      this.worldGroup.add(group);
      this.hazards.push({
        group,
        basePos: new THREE.Vector3(...hz.position),
        size: new THREE.Vector3(w, h, d),
        kind: hz.kind,
        spinSpeed: hz.spinSpeed ?? 2.2,
        moveAxis: hz.moveAxis,
        moveRange: hz.moveRange ?? 0,
        moveSpeed: hz.moveSpeed ?? 1.8,
      });
    });

    // 4. Bounce Pads
    bp.bouncePads.forEach((pad) => {
      const group = new THREE.Group();
      group.position.set(pad.position[0], pad.position[1], pad.position[2]);
      const [w, h, d] = pad.size;

      const baseGeo = this.trackGeo(new THREE.BoxGeometry(w, h * 0.5, d));
      const baseMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#1e293b',
          roughness: 0.4,
          metalness: 0.6,
        })
      );
      const base = new THREE.Mesh(baseGeo, baseMat);
      base.position.y = -h * 0.25;
      base.receiveShadow = true;

      const topGeo = this.trackGeo(
        new THREE.BoxGeometry(w * 0.86, h * 0.55, d * 0.86)
      );
      const topMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: pad.color,
          emissive: pad.color,
          emissiveIntensity: 0.45,
          roughness: 0.25,
          metalness: 0.35,
        })
      );
      const topMesh = new THREE.Mesh(topGeo, topMat);
      topMesh.position.y = h * 0.25;
      topMesh.castShadow = true;

      group.add(base, topMesh);
      this.worldGroup.add(group);

      this.bouncePads.push({
        group,
        topMesh,
        pos: new THREE.Vector3(...pad.position),
        size: new THREE.Vector3(w, h, d),
        boost: pad.boost,
        bounceAnim: 0,
      });
    });

    // 5. Decorations (composite procedural props)
    bp.decorations.forEach((dec) => {
      const scale = dec.scale ?? 1;
      const group = new THREE.Group();
      group.position.set(dec.position[0], dec.position[1], dec.position[2]);
      group.scale.setScalar(scale);

      if (dec.kind === 'tree') {
        const trunkGeo = this.trackGeo(new THREE.BoxGeometry(0.55, 2.2, 0.55));
        const trunkMat = this.trackMat(
          new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.85 })
        );
        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.y = 1.1;
        trunk.castShadow = true;

        const leafMat = this.trackMat(
          new THREE.MeshStandardMaterial({ color: dec.color, roughness: 0.55 })
        );
        const crown1 = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(2.2, 1.4, 2.2)),
          leafMat
        );
        crown1.position.y = 2.6;
        crown1.castShadow = true;
        const crown2 = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(1.4, 1.0, 1.4)),
          leafMat
        );
        crown2.position.y = 3.7;
        crown2.castShadow = true;
        group.add(trunk, crown1, crown2);
      } else if (dec.kind === 'crystal_spire') {
        const spireMat = this.trackMat(
          new THREE.MeshStandardMaterial({
            color: dec.color,
            emissive: dec.color,
            emissiveIntensity: 0.3,
            roughness: 0.15,
            metalness: 0.6,
          })
        );
        const main = new THREE.Mesh(
          this.trackGeo(new THREE.ConeGeometry(0.65, 2.8, 5)),
          spireMat
        );
        main.position.y = 1.4;
        main.castShadow = true;
        const side = new THREE.Mesh(
          this.trackGeo(new THREE.ConeGeometry(0.35, 1.6, 5)),
          spireMat
        );
        side.position.set(0.45, 0.8, 0.2);
        side.rotation.z = -0.3;
        group.add(main, side);
      } else {
        // Pillar or Arch
        const pillarMat = this.trackMat(
          new THREE.MeshStandardMaterial({
            color: dec.color,
            roughness: 0.4,
            metalness: 0.3,
          })
        );
        const base = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(1.2, 0.4, 1.2)),
          pillarMat
        );
        base.position.y = 0.2;
        const col = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.75, 3.2, 0.75)),
          pillarMat
        );
        col.position.y = 2.0;
        col.castShadow = true;
        const cap = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(1.2, 0.4, 1.2)),
          pillarMat
        );
        cap.position.y = 3.8;
        group.add(base, col, cap);
      }

      this.worldGroup.add(group);
    });

    // 6. Goal Portal (if present or winCondition === 'reach_goal')
    if (bp.goalPortal || bp.winCondition.type === 'reach_goal') {
      const portalSpec = bp.goalPortal ?? {
        position: bp.platforms[bp.platforms.length - 1]?.position
          ? ([
              bp.platforms[bp.platforms.length - 1].position[0],
              bp.platforms[bp.platforms.length - 1].position[1] + 2.2,
              bp.platforms[bp.platforms.length - 1].position[2],
            ] as [number, number, number])
          : ([0, 2.2, -16] as [number, number, number]),
        color: '#38bdf8',
      };

      const group = new THREE.Group();
      group.position.set(...portalSpec.position);

      const frameMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#1e293b',
          roughness: 0.3,
          metalness: 0.7,
        })
      );
      const glowMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: portalSpec.color,
          emissive: portalSpec.color,
          emissiveIntensity: 0.9,
          roughness: 0.15,
          metalness: 0.4,
        })
      );

      const leftPost = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.5, 3.4, 0.5)),
        frameMat
      );
      leftPost.position.set(-1.35, 0.3, 0);
      leftPost.castShadow = true;
      const rightPost = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.5, 3.4, 0.5)),
        frameMat
      );
      rightPost.position.set(1.35, 0.3, 0);
      rightPost.castShadow = true;
      const topBeam = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(3.4, 0.55, 0.6)),
        frameMat
      );
      topBeam.position.set(0, 2.1, 0);

      const ring = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(1.05, 0.14, 12, 28)),
        glowMat
      );
      ring.position.set(0, 0.45, 0);

      const core = new THREE.Mesh(
        this.trackGeo(new THREE.CircleGeometry(0.92, 24)),
        this.trackMat(
          new THREE.MeshBasicMaterial({
            color: portalSpec.color,
            transparent: true,
            opacity: 0.45,
            side: THREE.DoubleSide,
          })
        )
      );
      core.position.set(0, 0.45, 0);

      group.add(leftPost, rightPost, topBeam, ring, core);
      this.worldGroup.add(group);
      this.goalPortalGroup = group;
      this.goalPortalPos = new THREE.Vector3(...portalSpec.position);
    }
  }

  private rebuildPlayerRig(): void {
    if (this.playerRig) {
      this.worldGroup.remove(this.playerRig.root);
      this.playerRig.dispose();
    }
    if (this.contactShadowMesh) {
      this.worldGroup.remove(this.contactShadowMesh);
    }

    this.playerRig = buildRobloxCharacter(
      this.avatarConfig ?? this.avatarColor,
      this.avatarStyle
    );
    this.playerRig.root.position.copy(this.playerPos);
    this.worldGroup.add(this.playerRig.root);

    const shadowTex = this.trackTex(createContactShadowTexture());
    const shadowGeo = this.trackGeo(new THREE.PlaneGeometry(1.5, 1.5));
    const shadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      })
    );
    this.contactShadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.contactShadowMesh.rotation.x = -Math.PI / 2;
    this.worldGroup.add(this.contactShadowMesh);
  }

  private resetPlayerState(): void {
    const [sx, sy, sz] = this.blueprint.spawn;
    this.playerPos.set(sx, sy, sz);
    this.lastSafePos.set(sx, sy, sz);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = Math.PI; // Facing -Z into the course
    this.isGrounded = false;
    this.groundedPlatform = null;
    this.invulnTimer = 0;

    if (this.playerRig) {
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
      this.playerRig.root.visible = true;
    }

    const total = this.collectibles.length;
    const target =
      this.blueprint.winCondition.type === 'collect_count'
        ? Math.min(total, this.blueprint.winCondition.targetCount ?? total)
        : total;

    this.hudState = {
      status: 'playing',
      score: 0,
      collected: 0,
      totalCollectibles: total,
      targetCollectibles: target,
      lives: this.blueprint.playerConfig.maxLives,
      maxLives: this.blueprint.playerConfig.maxLives,
      elapsedSeconds: 0,
    };
    this.onHudUpdate({ ...this.hudState });
  }

  private snapCameraToPlayer(): void {
    const targetY = this.playerPos.y + 1.5;
    const distH = Math.cos(this.camPitch) * this.camDistance;
    const distV = Math.sin(this.camPitch) * this.camDistance;
    this.camera.position.set(
      this.playerPos.x + Math.sin(this.camYaw) * distH,
      targetY + distV,
      this.playerPos.z + Math.cos(this.camYaw) * distH
    );
    this.camera.lookAt(this.playerPos.x, targetY, this.playerPos.z);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const rawDelta = this.clock.getDelta();
    const delta = Math.min(rawDelta, 0.05);
    this.elapsed += delta;

    this.updateDynamicWorld(delta);
    this.updateRemotePlayers(delta);

    if (this.mode === 'preview') {
      this.orbitControls?.update();
      if (this.playerRig) {
        animateRobloxCharacter(this.playerRig, 0, true, this.elapsed, delta);
      }
      this.updateContactShadow();
    } else {
      this.updateGameplay(delta);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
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

  private updateDynamicWorld(delta: number): void {
    // Update moving platforms
    for (const plat of this.platforms) {
      plat.prevPos.copy(plat.mesh.position);
      if (plat.moveAxis && plat.moveRange > 0) {
        const offset = Math.sin(this.elapsed * plat.moveSpeed) * plat.moveRange;
        plat.mesh.position.copy(plat.basePos);
        plat.mesh.position[plat.moveAxis] += offset;
      }
      plat.deltaPos.subVectors(plat.mesh.position, plat.prevPos);
    }

    // Rotate & hover collectibles
    for (const item of this.collectibles) {
      if (item.collected) continue;
      item.group.rotation.y += delta * 2.1;
      item.group.position.y =
        item.baseY + Math.sin(this.elapsed * 3.1 + item.pos.x) * 0.18;
    }

    // Animate hazards
    for (const hz of this.hazards) {
      if (hz.kind === 'spinner') {
        hz.group.rotation.y += delta * hz.spinSpeed;
      }
      if (hz.moveAxis && hz.moveRange > 0) {
        const offset = Math.sin(this.elapsed * hz.moveSpeed) * hz.moveRange;
        hz.group.position.copy(hz.basePos);
        hz.group.position[hz.moveAxis] += offset;
      }
    }

    // Animate bounce pads
    for (const pad of this.bouncePads) {
      if (pad.bounceAnim > 0) {
        pad.bounceAnim = Math.max(0, pad.bounceAnim - delta * 4);
        pad.topMesh.position.y =
          pad.size.y * 0.25 + Math.sin(pad.bounceAnim * Math.PI) * 0.35;
      }
    }

    // Animate goal portal
    if (this.goalPortalGroup) {
      const ring = this.goalPortalGroup.children[3];
      if (ring) {
        ring.rotation.z += delta * 1.8;
      }
    }
  }

  private updateGameplay(delta: number): void {
    if (this.hudState.status !== 'playing') {
      this.updateCameraSmooth(delta);
      return;
    }

    const cfg = this.blueprint.playerConfig;

    // Carry player with moving platform if grounded on one
    if (this.isGrounded && this.groundedPlatform) {
      this.playerPos.add(this.groundedPlatform.deltaPos);
    }

    // Input direction relative to camera yaw
    let inputZ = 0;
    let inputX = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) inputZ -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) inputZ += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) inputX -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) inputX += 1;

    inputZ -= this.virtualInput.forward;
    inputX += this.virtualInput.right;

    _forwardVec.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    _rightVec.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));

    _moveDir.set(0, 0, 0);
    _moveDir.addScaledVector(_forwardVec, -inputZ);
    _moveDir.addScaledVector(_rightVec, inputX);

    const hasMove = _moveDir.lengthSq() > 0.001;
    if (hasMove) {
      _moveDir.normalize();
      const targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
      // Shortest angle interpolation
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, delta * 12);
    }

    const targetVx = hasMove ? _moveDir.x * cfg.speed : 0;
    const targetVz = hasMove ? _moveDir.z * cfg.speed : 0;
    const accel = this.isGrounded ? 16 : 9;
    this.playerVel.x = THREE.MathUtils.damp(
      this.playerVel.x,
      targetVx,
      accel,
      delta
    );
    this.playerVel.z = THREE.MathUtils.damp(
      this.playerVel.z,
      targetVz,
      accel,
      delta
    );

    // Jump
    const wantsJump = this.keys['Space'] || this.virtualInput.jump;
    if (wantsJump && this.isGrounded) {
      this.playerVel.y = cfg.jumpForce;
      this.isGrounded = false;
      this.groundedPlatform = null;
      soundFx.playJump();
    }

    // Gravity
    this.playerVel.y -= cfg.gravity * delta;

    // Integrate position
    const prevY = this.playerPos.y;
    this.playerPos.x += this.playerVel.x * delta;
    this.playerPos.y += this.playerVel.y * delta;
    this.playerPos.z += this.playerVel.z * delta;

    // Platform AABB collisions
    const halfW = 0.45;
    const playerHeight = 2.1;
    this.isGrounded = false;
    this.groundedPlatform = null;

    for (const plat of this.platforms) {
      const px = plat.mesh.position.x;
      const py = plat.mesh.position.y;
      const pz = plat.mesh.position.z;
      const hw = plat.size.x / 2 + halfW;
      const hh = plat.size.y / 2;
      const hd = plat.size.z / 2 + halfW;

      const withinX = Math.abs(this.playerPos.x - px) <= hw;
      const withinZ = Math.abs(this.playerPos.z - pz) <= hd;

      if (withinX && withinZ) {
        const topY = py + hh;
        const bottomY = py - hh;

        // Landing on top
        if (
          this.playerVel.y <= 0 &&
          prevY >= topY - 0.35 &&
          this.playerPos.y <= topY + 0.08
        ) {
          this.playerPos.y = topY;
          this.playerVel.y = 0;
          this.isGrounded = true;
          this.groundedPlatform = plat;
          if (!plat.moveAxis) {
            this.lastSafePos.set(px, topY + 0.6, pz);
          }
        } else if (
          this.playerPos.y < topY - 0.15 &&
          this.playerPos.y + playerHeight > bottomY + 0.15
        ) {
          // Side wall push-out
          const overlapX = hw - Math.abs(this.playerPos.x - px);
          const overlapZ = hd - Math.abs(this.playerPos.z - pz);
          if (overlapX < overlapZ) {
            this.playerPos.x += this.playerPos.x > px ? overlapX : -overlapX;
            this.playerVel.x = 0;
          } else {
            this.playerPos.z += this.playerPos.z > pz ? overlapZ : -overlapZ;
            this.playerVel.z = 0;
          }
        }
      }
    }

    // Bounce Pads
    for (const pad of this.bouncePads) {
      const dx = Math.abs(this.playerPos.x - pad.pos.x);
      const dz = Math.abs(this.playerPos.z - pad.pos.z);
      const dy = this.playerPos.y - (pad.pos.y + pad.size.y * 0.5);
      if (
        dx <= pad.size.x * 0.5 + 0.45 &&
        dz <= pad.size.z * 0.5 + 0.45 &&
        dy >= -0.6 &&
        dy <= 0.7 &&
        this.playerVel.y <= 4
      ) {
        this.playerVel.y = pad.boost;
        this.isGrounded = false;
        this.groundedPlatform = null;
        pad.bounceAnim = 1;
        soundFx.playBounce();
      }
    }

    // Collectibles
    for (const item of this.collectibles) {
      if (item.collected) continue;
      const distSq =
        (this.playerPos.x - item.group.position.x) ** 2 +
        (this.playerPos.y + 1.0 - item.group.position.y) ** 2 +
        (this.playerPos.z - item.group.position.z) ** 2;
      if (distSq < 2.2) {
        item.collected = true;
        item.group.visible = false;
        this.hudState.collected += 1;
        this.hudState.score += item.points;
        soundFx.playCollect();
        this.onCollectItem?.(item.id, item.points);
        this.emitLocalPlayerSync();

        if (
          (this.blueprint.winCondition.type === 'collect_all' &&
            this.hudState.collected >= this.hudState.totalCollectibles &&
            this.hudState.totalCollectibles > 0) ||
          (this.blueprint.winCondition.type === 'collect_count' &&
            this.hudState.collected >= this.hudState.targetCollectibles)
        ) {
          this.triggerWin();
        } else {
          this.onHudUpdate({ ...this.hudState });
        }
      }
    }

    // Goal Portal win check
    if (
      this.goalPortalPos &&
      this.blueprint.winCondition.type === 'reach_goal'
    ) {
      const distSq =
        (this.playerPos.x - this.goalPortalPos.x) ** 2 +
        (this.playerPos.y + 1.0 - this.goalPortalPos.y) ** 2 +
        (this.playerPos.z - this.goalPortalPos.z) ** 2;
      if (distSq < 3.6) {
        this.hudState.score += 100;
        this.triggerWin();
      }
    }

    // Invulnerability blink & Hazard check
    if (this.invulnTimer > 0) {
      this.invulnTimer -= delta;
      if (this.playerRig) {
        this.playerRig.root.visible = Math.floor(this.invulnTimer * 14) % 2 === 0;
      }
    } else {
      if (this.playerRig) this.playerRig.root.visible = true;
      for (const hz of this.hazards) {
        if (this.checkHazardHit(hz)) {
          this.handleDamage('Təhlükəyə toxundun!');
          break;
        }
      }
    }

    // Fall limit check
    if (this.playerPos.y < cfg.fallLimitY) {
      this.handleFallOff();
    }

    // Update character transform & animation
    if (this.playerRig) {
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
      const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
      animateRobloxCharacter(
        this.playerRig,
        horizSpeed / Math.max(1, cfg.speed),
        this.isGrounded,
        this.elapsed,
        delta
      );
    }

    this.updateContactShadow();
    this.updateCameraSmooth(delta);

    if (
      this.localLabelSprite &&
      this.localReactionUntil > 0 &&
      Date.now() > this.localReactionUntil
    ) {
      this.localLabelSprite.visible = false;
      this.localReactionUntil = 0;
    }

    this.syncTimer += delta;
    if (this.syncTimer >= 0.065) {
      this.syncTimer = 0;
      this.emitLocalPlayerSync();
    }

    this.hudTimer += delta;
    if (this.hudTimer >= 0.2) {
      this.hudTimer = 0;
      this.hudState.elapsedSeconds = Math.floor(this.elapsed);
      this.onHudUpdate({ ...this.hudState });
    }
  }

  private checkHazardHit(hz: RuntimeHazard): boolean {
    const px = this.playerPos.x;
    const py = this.playerPos.y + 0.9;
    const pz = this.playerPos.z;

    if (hz.kind === 'spinner') {
      // Transform player position into spinner's local space
      const dx = px - hz.group.position.x;
      const dz = pz - hz.group.position.z;
      const dy = Math.abs(py - hz.group.position.y);
      if (dy > hz.size.y * 0.5 + 0.8) return false;
      const cos = Math.cos(-hz.group.rotation.y);
      const sin = Math.sin(-hz.group.rotation.y);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      return (
        Math.abs(lx) <= hz.size.x * 0.5 + 0.35 &&
        Math.abs(lz) <= hz.size.z * 0.5 + 0.35
      );
    }

    return (
      Math.abs(px - hz.group.position.x) <= hz.size.x * 0.5 + 0.35 &&
      Math.abs(py - hz.group.position.y) <= hz.size.y * 0.5 + 0.75 &&
      Math.abs(pz - hz.group.position.z) <= hz.size.z * 0.5 + 0.35
    );
  }

  private handleDamage(reason: string): void {
    soundFx.playHit();
    this.hudState.lives -= 1;
    if (this.hudState.lives <= 0) {
      this.hudState.lives = 0;
      this.hudState.status = 'lost';
      this.hudState.message = reason;
      this.onHudUpdate({ ...this.hudState });
    } else {
      this.invulnTimer = 1.3;
      this.playerVel.y = 9.5;
      this.isGrounded = false;
      this.onHudUpdate({ ...this.hudState });
    }
  }

  private handleFallOff(): void {
    soundFx.playHit();
    this.hudState.lives -= 1;
    if (this.hudState.lives <= 0) {
      this.hudState.lives = 0;
      this.hudState.status = 'lost';
      this.hudState.message = 'Sərhəddən aşağı düşdün!';
      this.onHudUpdate({ ...this.hudState });
    } else {
      this.playerPos.copy(this.lastSafePos);
      this.playerVel.set(0, 0, 0);
      this.invulnTimer = 1.2;
      this.onHudUpdate({ ...this.hudState });
    }
  }

  private triggerWin(): void {
    soundFx.playWin();
    this.hudState.status = 'won';
    this.hudState.elapsedSeconds = Math.floor(this.elapsed);
    this.hudState.message = 'Təbriklər! Səviyyəni tamamladın!';
    this.onHudUpdate({ ...this.hudState });
  }

  private updateContactShadow(): void {
    if (!this.contactShadowMesh) return;
    let highestUnder = -999;
    for (const plat of this.platforms) {
      const px = plat.mesh.position.x;
      const py = plat.mesh.position.y;
      const pz = plat.mesh.position.z;
      const hw = plat.size.x / 2 + 0.2;
      const hd = plat.size.z / 2 + 0.2;
      if (
        Math.abs(this.playerPos.x - px) <= hw &&
        Math.abs(this.playerPos.z - pz) <= hd
      ) {
        const topY = py + plat.size.y / 2;
        if (topY <= this.playerPos.y + 0.15 && topY > highestUnder) {
          highestUnder = topY;
        }
      }
    }
    if (highestUnder > -900) {
      const heightAbove = Math.max(0, this.playerPos.y - highestUnder);
      const scale = Math.max(0.45, 1.0 - heightAbove * 0.08);
      this.contactShadowMesh.visible = true;
      this.contactShadowMesh.position.set(
        this.playerPos.x,
        highestUnder + 0.025,
        this.playerPos.z
      );
      this.contactShadowMesh.scale.setScalar(scale);
    } else {
      this.contactShadowMesh.visible = false;
    }
  }

  private updateCameraSmooth(delta: number): void {
    const targetY = this.playerPos.y + 1.65;
    _camTarget.set(this.playerPos.x, targetY, this.playerPos.z);

    const distH = Math.cos(this.camPitch) * this.camDistance;
    const distV = Math.sin(this.camPitch) * this.camDistance;
    _desiredCamPos.set(
      this.playerPos.x + Math.sin(this.camYaw) * distH,
      targetY + distV,
      this.playerPos.z + Math.cos(this.camYaw) * distH
    );

    const lambda = 10;
    this.camera.position.x = THREE.MathUtils.damp(
      this.camera.position.x,
      _desiredCamPos.x,
      lambda,
      delta
    );
    this.camera.position.y = THREE.MathUtils.damp(
      this.camera.position.y,
      _desiredCamPos.y,
      lambda,
      delta
    );
    this.camera.position.z = THREE.MathUtils.damp(
      this.camera.position.z,
      _desiredCamPos.z,
      lambda,
      delta
    );
    this.camera.lookAt(_camTarget);
  }

  // --- Multiplayer Sync Helpers ---
  private emitLocalPlayerSync(): void {
    if (!this.onLocalPlayerSync || !this.localUsername || this.mode !== 'play') {
      return;
    }
    const cfg = this.blueprint.playerConfig;
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    this.onLocalPlayerSync({
      username: this.localUsername,
      x: Number(this.playerPos.x.toFixed(3)),
      y: Number(this.playerPos.y.toFixed(3)),
      z: Number(this.playerPos.z.toFixed(3)),
      yaw: Number(this.playerYaw.toFixed(3)),
      speedNorm: Number((horizSpeed / Math.max(1, cfg.speed)).toFixed(2)),
      grounded: this.isGrounded,
      score: this.hudState.score,
    });
  }

  public showLocalReaction(text: string): void {
    if (!this.playerRig) return;
    if (!this.localLabelSprite) {
      const tex = this.drawOverheadTexture(text, true);
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(0, 2.75, 0);
      sprite.scale.set(2.4, 0.85, 1);
      this.playerRig.root.add(sprite);
      this.localLabelTex = tex;
      this.localLabelMat = mat;
      this.localLabelSprite = sprite;
    } else if (this.localLabelTex && this.localLabelMat) {
      this.localLabelTex.dispose();
      const nextTex = this.drawOverheadTexture(text, true);
      this.localLabelTex = nextTex;
      this.localLabelMat.map = nextTex;
      this.localLabelMat.needsUpdate = true;
    }
    this.localLabelSprite.visible = true;
    this.localReactionUntil = Date.now() + 4000;
  }

  private disposeLocalReactionSprite(): void {
    if (this.localLabelSprite && this.playerRig) {
      this.playerRig.root.remove(this.localLabelSprite);
    }
    this.localLabelMat?.dispose();
    this.localLabelTex?.dispose();
    this.localLabelSprite = null;
    this.localLabelMat = null;
    this.localLabelTex = null;
  }

  public applyCollectedIds(ids: string[]): void {
    ids.forEach((id) => this.markRemoteCollected(id));
  }

  public markRemoteCollected(itemId: string): void {
    const item = this.collectibles.find((c) => c.id === itemId);
    if (!item || item.collected) return;
    item.collected = true;
    item.group.visible = false;
    this.hudState.collected += 1;

    if (
      this.hudState.status === 'playing' &&
      ((this.blueprint.winCondition.type === 'collect_all' &&
        this.hudState.collected >= this.hudState.totalCollectibles &&
        this.hudState.totalCollectibles > 0) ||
        (this.blueprint.winCondition.type === 'collect_count' &&
          this.hudState.collected >= this.hudState.targetCollectibles))
    ) {
      this.triggerWin();
    } else {
      this.onHudUpdate({ ...this.hudState });
    }
  }

  private drawOverheadTexture(
    primary: string,
    reactionOnly = false,
    reactionText = ''
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 112;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (reactionOnly) {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.95)';
        this.roundRect(ctx, 48, 36, 224, 44, 14);
        ctx.fill();
        ctx.font = '700 22px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = '#111216';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(primary.slice(0, 18), 160, 58);
      } else {
        if (reactionText) {
          ctx.fillStyle = 'rgba(245, 158, 11, 0.95)';
          this.roundRect(ctx, 56, 8, 208, 36, 12);
          ctx.fill();
          ctx.font = '700 20px system-ui, -apple-system, sans-serif';
          ctx.fillStyle = '#111216';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(reactionText.slice(0, 18), 160, 26);
        }

        ctx.fillStyle = 'rgba(17, 18, 22, 0.85)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 2;
        this.roundRect(ctx, 36, 54, 248, 42, 12);
        ctx.fill();
        ctx.stroke();

        ctx.font = '700 22px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = '#F8FAFC';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(primary.slice(0, 18), 160, 75);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  public syncRemotePlayers(players: RemotePlayerState[]): void {
    this.lastRemoteSnapshot = players;
    const localKey = this.localUsername?.trim().toLowerCase();
    const activeKeys = new Set<string>();

    for (const p of players) {
      const key = p.username.trim().toLowerCase();
      if (!key || key === localKey) continue;
      activeKeys.add(key);

      const avatarKey = JSON.stringify(p.avatarConfig);
      const isReactionActive =
        p.reaction && Date.now() - p.reaction.at < 4500 ? p.reaction.text : '';
      const reactionAt = p.reaction?.at ?? 0;
      const labelKey = `${p.username}|${isReactionActive}`;

      let entry = this.remotePlayers.get(key);
      if (!entry) {
        const rig = buildRobloxCharacter(p.avatarConfig, 'klassik');
        rig.root.position.set(p.x, p.y, p.z);
        rig.root.rotation.y = p.yaw;

        const labelTex = this.drawOverheadTexture(
          p.username,
          false,
          isReactionActive
        );
        const labelMat = new THREE.SpriteMaterial({
          map: labelTex,
          transparent: true,
          depthWrite: false,
        });
        const labelSprite = new THREE.Sprite(labelMat);
        labelSprite.position.set(0, 2.75, 0);
        labelSprite.scale.set(2.7, 0.95, 1);
        rig.root.add(labelSprite);
        this.worldGroup.add(rig.root);

        entry = {
          username: p.username,
          avatarKey,
          rig,
          labelSprite,
          labelMat,
          labelTex,
          lastLabelKey: labelKey,
          reactionText: isReactionActive,
          reactionAt,
          targetPos: new THREE.Vector3(p.x, p.y, p.z),
          currentPos: new THREE.Vector3(p.x, p.y, p.z),
          targetYaw: p.yaw,
          currentYaw: p.yaw,
          speedNorm: p.speedNorm,
          grounded: p.grounded,
        };
        this.remotePlayers.set(key, entry);
      } else {
        if (entry.avatarKey !== avatarKey) {
          entry.rig.root.remove(entry.labelSprite);
          this.worldGroup.remove(entry.rig.root);
          entry.rig.dispose();

          const newRig = buildRobloxCharacter(p.avatarConfig, 'klassik');
          newRig.root.position.copy(entry.currentPos);
          newRig.root.rotation.y = entry.currentYaw;
          newRig.root.add(entry.labelSprite);
          this.worldGroup.add(newRig.root);
          entry.rig = newRig;
          entry.avatarKey = avatarKey;
        }

        if (entry.lastLabelKey !== labelKey) {
          entry.labelTex.dispose();
          const nextTex = this.drawOverheadTexture(
            p.username,
            false,
            isReactionActive
          );
          entry.labelTex = nextTex;
          entry.labelMat.map = nextTex;
          entry.labelMat.needsUpdate = true;
          entry.lastLabelKey = labelKey;
        }

        entry.reactionText = isReactionActive;
        entry.reactionAt = reactionAt;
        entry.targetPos.set(p.x, p.y, p.z);
        entry.targetYaw = p.yaw;
        entry.speedNorm = p.speedNorm;
        entry.grounded = p.grounded;
      }
    }

    for (const [key, entry] of this.remotePlayers.entries()) {
      if (!activeKeys.has(key)) {
        this.worldGroup.remove(entry.rig.root);
        entry.rig.dispose();
        entry.labelMat.dispose();
        entry.labelTex.dispose();
        this.remotePlayers.delete(key);
      }
    }
  }

  private updateRemotePlayers(delta: number): void {
    const now = Date.now();
    for (const entry of this.remotePlayers.values()) {
      if (entry.reactionText && now - entry.reactionAt >= 4500) {
        entry.reactionText = '';
        const cleanKey = `${entry.username}|`;
        if (entry.lastLabelKey !== cleanKey) {
          entry.labelTex.dispose();
          const nextTex = this.drawOverheadTexture(entry.username, false, '');
          entry.labelTex = nextTex;
          entry.labelMat.map = nextTex;
          entry.labelMat.needsUpdate = true;
          entry.lastLabelKey = cleanKey;
        }
      }

      entry.currentPos.lerp(entry.targetPos, Math.min(1, delta * 14));
      let diff = entry.targetYaw - entry.currentYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      entry.currentYaw += diff * Math.min(1, delta * 14);

      entry.rig.root.position.copy(entry.currentPos);
      entry.rig.root.rotation.y = entry.currentYaw;
      animateRobloxCharacter(
        entry.rig,
        entry.speedNorm,
        entry.grounded,
        this.elapsed,
        delta
      );
    }
  }

  private disposeRemotePlayers(): void {
    for (const entry of this.remotePlayers.values()) {
      this.worldGroup.remove(entry.rig.root);
      entry.rig.dispose();
      entry.labelMat.dispose();
      entry.labelTex.dispose();
    }
    this.remotePlayers.clear();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('wheel', this.handleWheel);
    dom.removeEventListener('contextmenu', this.preventContext);

    this.orbitControls?.dispose();
    this.clearWorld();
    this.pmremEnv.dispose();
    this.renderer.dispose();
  }
}
