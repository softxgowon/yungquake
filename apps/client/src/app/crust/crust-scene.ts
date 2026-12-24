import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export const STAGE_START = [0, 6, 7.2, 12.5];
export const DURATION = 22;

const COLORS = { crust: 0xc4bfac, mantle: 0x68525c, deep: 0x3d1b26, fault: 0xff5a1f };
const SPOTS: [number, number][] = [[-1.2, -1.8], [0.5, -1.6], [-0.3, 1.2], [1.2, 1.8], [-1.3, 0.4]];

interface House { mesh: THREE.Mesh; group: THREE.Group; baseY: number; collapses: boolean; dir: number; phase: number }

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export class CrustScene {
  time = 0;
  paused = false;
  onStage: (stage: number) => void = () => undefined;

  private readonly host: HTMLElement;
  private readonly renderer = new THREE.WebGLRenderer({ antialias: true });
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  private readonly controls: OrbitControls;
  private readonly slabs = [new THREE.Group(), new THREE.Group()];
  private readonly houses: House[] = [];
  private readonly surface: THREE.Mesh;
  private readonly basePositions: Float32Array;
  private readonly faultPlane: THREE.Mesh;
  private readonly focus: THREE.Mesh;
  private readonly waves: THREE.Mesh[] = [];
  private readonly observer: ResizeObserver;
  private raf = 0;
  private last = 0;
  private stage = -1;

  constructor(host: HTMLElement) {
    this.host = host;
    this.renderer.setPixelRatio(devicePixelRatio);
    this.renderer.setClearColor(0x1b0b11);
    this.renderer.localClippingEnabled = true;
    host.appendChild(this.renderer.domElement);
    this.camera.position.set(7, 4.5, 9);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, -1.2, 0);
    this.controls.enableDamping = true;
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(5, 8, 6);
    this.scene.add(sun);

    const layers = [{ h: 0.6, y: 0, color: COLORS.crust }, { h: 2.2, y: -1.4, color: COLORS.mantle }, { h: 2.2, y: -3.6, color: COLORS.deep }];
    this.slabs.forEach((group, side) => {
      for (const l of layers) {
        const geo = new THREE.BoxGeometry(4, l.h, 6);
        const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: l.color, roughness: 0.9 }));
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0x1b0b11 }));
        mesh.position.y = edges.position.y = l.y;
        group.add(mesh, edges);
      }
      const road = new THREE.Mesh(new THREE.BoxGeometry(4, 0.02, 0.18), new THREE.MeshBasicMaterial({ color: COLORS.fault }));
      road.position.y = 0.32;
      group.add(road);
      group.position.x = side === 0 ? -2.02 : 2.02;
      this.scene.add(group);
      SPOTS.forEach(([x, z], i) => {
        const height = 0.5 + ((i * 37) % 5) * 0.12;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, height, 0.5), new THREE.MeshStandardMaterial({ color: 0xe8e2cc }));
        const baseY = 0.3 + height / 2;
        mesh.position.set(side === 0 ? x : -x, baseY, z);
        group.add(mesh);
        this.houses.push({ mesh, group, baseY, collapses: x > 0.3, dir: side === 0 ? 1 : -1, phase: i * 1.7 + side });
      });
    });

    const surfaceGeo = new THREE.PlaneGeometry(8, 6, 64, 48);
    surfaceGeo.rotateX(-Math.PI / 2);
    this.basePositions = (surfaceGeo.attributes['position'].array as Float32Array).slice();
    this.surface = new THREE.Mesh(surfaceGeo, new THREE.MeshBasicMaterial({ color: COLORS.crust, wireframe: true, transparent: true, opacity: 0.28 }));
    this.surface.position.y = 0.33;
    this.scene.add(this.surface);

    const faultGeo = new THREE.PlaneGeometry(6, 5);
    faultGeo.rotateY(Math.PI / 2);
    this.faultPlane = new THREE.Mesh(faultGeo, new THREE.MeshBasicMaterial({ color: COLORS.fault, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
    this.faultPlane.position.y = -2.2;
    this.scene.add(this.faultPlane);

    this.focus = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), new THREE.MeshBasicMaterial({ color: COLORS.fault }));
    this.focus.position.y = -1.5;
    this.scene.add(this.focus);

    const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0.33);
    for (const color of [COLORS.crust, COLORS.fault]) {
      const wave = new THREE.Mesh(
        new THREE.SphereGeometry(1, 32, 16),
        new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, clippingPlanes: [clip] }),
      );
      wave.position.y = -1.5;
      wave.visible = false;
      this.waves.push(wave);
      this.scene.add(wave);
    }

    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.resize();
    this.raf = requestAnimationFrame((t) => this.loop(t));
  }

  seek(t: number) {
    this.time = t;
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.observer.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private resize() {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private loop(now: number) {
    this.raf = requestAnimationFrame((t) => this.loop(t));
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0;
    this.last = now;
    if (!this.paused) {
      this.time += dt;
      if (this.time > DURATION) this.time = 0;
    }
    this.update(this.time);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  private height(x: number, z: number, front: number, fade: number) {
    const d = Math.hypot(x, z);
    const phase = d - front;
    return 0.45 * Math.exp(-0.15 * d) * Math.exp(-(phase * phase) / 4) * Math.cos(phase * 5) * fade;
  }

  private update(t: number) {
    const stage = STAGE_START.reduce((acc, start, i) => (t >= start ? i : acc), 0);
    if (stage !== this.stage) {
      this.stage = stage;
      this.onStage(stage);
    }

    const stress = t < 6 ? t / 6 : t < 6.3 ? 1 - (t - 6) / 0.3 : 0;
    const shear = t < 6 ? (t / 6) * 0.45 : t < 6.3 ? 0.45 - ((t - 6) / 0.3) * 0.3 : 0.15;
    this.slabs[0].position.z = -shear;
    this.slabs[1].position.z = shear;
    (this.faultPlane.material as THREE.MeshBasicMaterial).opacity = 0.12 + 0.6 * stress;
    this.focus.scale.setScalar(1 + (t > 6 && t < 7.5 ? 3 * (1 - (t - 6) / 1.5) : 0));

    const tw = t - 6.1;
    [3.2, 1.8].forEach((speed, i) => {
      const wave = this.waves[i];
      const r = Math.max(0.001, tw * speed);
      wave.visible = tw > 0 && r < 12;
      wave.scale.setScalar(r);
      (wave.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - r / 12) * 0.8;
    });

    const front = tw * 1.7;
    const fade = Math.max(0, 1 - tw / 9);
    const pos = this.surface.geometry.attributes['position'] as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, tw > 0 ? this.height(this.basePositions[i * 3], this.basePositions[i * 3 + 2], front, fade) : 0);
    }
    pos.needsUpdate = true;

    for (const h of this.houses) {
      const wx = h.group.position.x + h.mesh.position.x;
      const wz = h.group.position.z + h.mesh.position.z;
      const sway = tw > 0 ? 0.05 * Math.sin(t * 28 + h.phase) * fade : 0;
      const c = h.collapses ? clamp01((t - 9.5) / 2.5) : 0;
      h.mesh.position.y = h.baseY + (tw > 0 ? this.height(wx, wz, front, fade) : 0) - c * 0.18;
      h.mesh.rotation.z = sway + c * 0.9 * h.dir;
      h.mesh.scale.y = 1 - c * 0.55;
    }
  }
}
