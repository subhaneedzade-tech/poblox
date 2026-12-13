import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { AvatarConfig, AvatarStyle } from '../types/game';
import {
  createRobloxStudTexture,
  detectSoftwareWebGL,
} from './proceduralTextures';
import {
  animateRobloxCharacter,
  buildRobloxCharacter,
  type RobloxCharacterRig,
} from './robloxCharacter';

export class AvatarPreviewController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmremEnv: THREE.Texture;
  private rig: RobloxCharacterRig | null = null;
  private pedestal: THREE.Mesh;
  private pedestalGeo: THREE.BufferGeometry;
  private pedestalMat: THREE.Material;
  private pedestalTex: THREE.Texture;
  private isSoftwareGl: boolean;
  private disposed = false;
  private frameId = 0;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialColorOrConfig: string | AvatarConfig,
    initialStyle: AvatarStyle = 'klassik'
  ) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );

    const w = Math.max(200, container.clientWidth);
    const h = Math.max(200, container.clientHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.pmremEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.pmremEnv;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    this.camera.position.set(0, 2.0, 4.6);
    this.camera.lookAt(0, 1.25, 0);

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.9);
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(3, 5, 4);
    const rim = new THREE.DirectionalLight(0x60a5fa, 0.65);
    rim.position.set(-4, 3, -3);
    this.scene.add(hemi, key, rim);

    this.pedestalTex = createRobloxStudTexture(this.renderer, 2, 2, 'stud');
    this.pedestalGeo = new THREE.CylinderGeometry(1.35, 1.5, 0.35, 24);
    this.pedestalMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      map: this.pedestalTex,
      roughness: 0.4,
      metalness: 0.35,
    });
    this.pedestal = new THREE.Mesh(this.pedestalGeo, this.pedestalMat);
    this.pedestal.position.y = -0.18;
    this.scene.add(this.pedestal);

    this.setAvatar(initialColorOrConfig, initialStyle);

    this.resizeObserver = new ResizeObserver(() => {
      if (this.disposed) return;
      const cw = Math.max(200, this.container.clientWidth);
      const ch = Math.max(200, this.container.clientHeight);
      this.camera.aspect = cw / ch;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(cw, ch);
    });
    this.resizeObserver.observe(this.container);

    this.clock.start();
    this.tick();
  }

  public setAvatar(
    colorOrConfig: string | AvatarConfig,
    style: AvatarStyle = 'klassik'
  ): void {
    if (this.rig) {
      this.scene.remove(this.rig.root);
      this.rig.dispose();
    }
    this.rig = buildRobloxCharacter(colorOrConfig, style);
    this.scene.add(this.rig.root);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const delta = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += delta;

    if (this.rig) {
      this.rig.root.rotation.y = Math.sin(this.elapsed * 0.7) * 0.55;
      animateRobloxCharacter(this.rig, 0.35, true, this.elapsed, delta);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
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
          this.frameId = window.setTimeout(this.tick, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    if (this.rig) {
      this.rig.dispose();
    }
    this.pedestalGeo.dispose();
    this.pedestalMat.dispose();
    this.pedestalTex.dispose();
    this.pmremEnv.dispose();
    this.renderer.dispose();
  }
}
