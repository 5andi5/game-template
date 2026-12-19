import * as THREE from 'three';
import { CONFIG } from './config';

/** A point on the pet's skin, in the space of an unscaled parent group (so attached items aren't squashed). */
export interface Surface {
  parent: THREE.Object3D;
  local: THREE.Vector3;
  /** Unit normal in parent space. */
  normal: THREE.Vector3;
}

export interface Mood {
  happiness: number;
  wet: boolean;
  petting: boolean;
}

export type PetAnim = 'hop' | 'shake' | 'refuse' | 'eat';
const ANIM_LENGTH: Record<PetAnim, number> = { hop: 0.6, shake: 1.1, refuse: 0.9, eat: CONFIG.meal.duration };

const SPHERE = new THREE.SphereGeometry(1, 32, 20);
const _m3 = new THREE.Matrix3();
const _q = new THREE.Quaternion();
const _ray = new THREE.Raycaster();

const mat = (color: string, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness });
const damp = (from: number, to: number, rate: number, dt: number) => THREE.MathUtils.damp(from, to, rate, dt);

export function surfaceFromHit(hit: THREE.Intersection): Surface | null {
  const parent = hit.object.parent;
  if (!parent || !hit.face) return null;
  const worldNormal = hit.face.normal.clone().applyMatrix3(_m3.getNormalMatrix(hit.object.matrixWorld)).normalize();
  return {
    parent,
    local: parent.worldToLocal(hit.point.clone()),
    normal: worldNormal.applyQuaternion(parent.getWorldQuaternion(_q).invert()).normalize(),
  };
}

/** A low-poly puppy built from primitives. Faces +Z in its own space. */
export class Pet {
  readonly root = new THREE.Group();
  /** Every mesh you can touch. */
  readonly skin: THREE.Mesh[] = [];
  /** Meshes mud can land on / tangles can grow on. */
  readonly dirtSurfaces: THREE.Mesh[] = [];
  readonly tangleSurfaces: THREE.Mesh[] = [];
  readonly snout: THREE.Mesh;
  /** Where treats are held while eating. */
  readonly mouth = new THREE.Object3D();
  /** Where the thought bubble floats. */
  readonly thoughtAnchor = new THREE.Object3D();

  private rig = new THREE.Group();
  private torso: THREE.Mesh;
  private neck = new THREE.Group();
  private head = new THREE.Group();
  private ears: THREE.Group[] = [];
  private tail = new THREE.Group();
  private eyes: THREE.Mesh[] = [];
  private tongue: THREE.Mesh;

  private time = 0;
  private blinkIn = 2;
  private blinkLeft = 0;
  private eyeOpen = 1;
  private yaw = 0;
  private roll = 0;
  private lookX = 0;
  private happy = 50;
  private anim: { kind: PetAnim; t: number } | null = null;

  constructor() {
    const c = CONFIG.colors;
    const fur = mat(c.fur);
    const light = mat(c.furLight);
    const dark = mat(c.dark, 0.35);
    const earMat = mat(c.ear);
    const pink = mat(c.pink, 0.6);

    this.root.rotation.y = CONFIG.petYaw;
    this.root.add(this.rig);

    // Body and legs.
    this.torso = this.part(fur, this.rig, [0, 0.95, 0], [0.62, 0.58, 0.95], 'dt');
    this.part(light, this.rig, [0, 1.0, 0.7], [0.42, 0.45, 0.36], 'd');
    const leg = new THREE.CapsuleGeometry(0.15, 0.4, 6, 14);
    for (const [x, z] of [[-0.32, 0.55], [0.32, 0.55], [-0.32, -0.55], [0.32, -0.55]]) {
      this.part(fur, this.rig, [x, 0.38, z], [1, 1, 1], 'd', leg);
      this.part(light, this.rig, [x, 0.09, z + 0.05], [0.17, 0.1, 0.21], 'd');
    }

    // Neck pivot (for nodding) and head.
    this.neck.position.set(0, 1.3, 0.72);
    this.rig.add(this.neck);
    this.head.position.set(0, 0.38, 0.12);
    this.neck.add(this.head);
    this.part(fur, this.head, [0, 0, 0], [0.5, 0.46, 0.46], 't');
    this.snout = this.part(light, this.head, [0, -0.12, 0.36], [0.26, 0.2, 0.28]);
    this.part(dark, this.head, [0, -0.03, 0.63], [0.085, 0.06, 0.06]);
    this.tongue = this.part(pink, this.head, [0, -0.27, 0.5], [0.075, 0.025, 0.1]);
    this.tongue.rotation.x = 0.5;
    for (const side of [-1, 1]) {
      const eye = this.part(dark, this.head, [side * 0.18, 0.07, 0.4], [0.065, 0.065, 0.065]);
      const shine = new THREE.Mesh(SPHERE, new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      shine.position.set(0.35, 0.4, 0.75);
      shine.scale.setScalar(0.3);
      eye.add(shine);
      this.eyes.push(eye);
      this.part(pink, this.head, [side * 0.3, -0.1, 0.34], [0.07, 0.045, 0.03]).material = new THREE.MeshStandardMaterial({
        color: c.pink,
        transparent: true,
        opacity: 0.55,
      });

      const pivot = new THREE.Group();
      pivot.position.set(side * 0.36, 0.26, -0.02);
      this.head.add(pivot);
      this.part(earMat, pivot, [0, -0.24, 0], [0.13, 0.3, 0.07], 't');
      this.ears.push(pivot);
    }
    this.mouth.position.set(0, -0.22, 0.62);
    this.thoughtAnchor.position.set(0.45, 0.75, 0);
    this.head.add(this.mouth, this.thoughtAnchor);

    // Collar with a little tag.
    const collar = this.part(mat(c.collar, 0.5), this.neck, [0, 0.02, 0.05], [1, 1, 1], '', new THREE.TorusGeometry(0.29, 0.05, 10, 32));
    collar.rotation.x = Math.PI / 2 - 0.35;
    this.part(mat(c.tag, 0.3), this.neck, [0, -0.06, 0.36], [0.06, 0.06, 0.025]);

    // Tail.
    this.tail.position.set(0, 1.2, -0.85);
    this.rig.add(this.tail);
    this.part(fur, this.tail, [0, 0.28, 0], [1, 1, 1], 't', new THREE.CapsuleGeometry(0.075, 0.42, 6, 12));
    this.part(light, this.tail, [0, 0.55, 0], [0.1, 0.1, 0.1]);
  }

  private part(
    material: THREE.Material,
    parent: THREE.Object3D,
    pos: [number, number, number],
    scale: [number, number, number],
    surfaces = '',
    geometry: THREE.BufferGeometry = SPHERE,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...pos);
    mesh.scale.set(...scale);
    mesh.castShadow = true;
    parent.add(mesh);
    this.skin.push(mesh);
    if (surfaces.includes('d')) this.dirtSurfaces.push(mesh);
    if (surfaces.includes('t')) this.tangleSurfaces.push(mesh);
    return mesh;
  }

  get busy(): boolean {
    return this.anim !== null && this.anim.kind !== 'hop';
  }

  play(kind: PetAnim) {
    this.anim = { kind, t: 0 };
  }

  /** Pointer x in normalized device coords (-1..1); the head follows it a little. */
  setLook(x: number) {
    this.lookX = x;
  }

  /**
   * A random visible point on one of `meshes`, preferring the side facing `viewer`.
   * Rejects points hidden inside other body parts and the underside.
   */
  randomSurface(meshes: THREE.Mesh[], viewer: THREE.Vector3): Surface | null {
    this.root.updateMatrixWorld(true);
    for (let i = 0; i < 20; i++) {
      const mesh = meshes[Math.floor(Math.random() * meshes.length)];
      const center = mesh.getWorldPosition(new THREE.Vector3());
      const dir = new THREE.Vector3().randomDirection();
      const toViewer = viewer.clone().sub(center).normalize();
      const facing = dir.dot(toViewer);
      if (facing < 0 && Math.random() < 0.85) dir.addScaledVector(toViewer, -2 * facing);
      if (dir.y < -0.4) continue;
      _ray.set(center.clone().addScaledVector(dir, 3), dir.clone().negate());
      const first = _ray.intersectObjects(this.skin, false)[0];
      if (first?.object === mesh) return surfaceFromHit(first);
    }
    return null;
  }

  update(dt: number, mood: Mood) {
    this.time += dt;
    const t = this.time;
    this.happy = damp(this.happy, mood.happiness, 2, dt);
    const h = this.happy / 100;

    // Breathing, tail and ears all show the mood.
    this.torso.scale.y = 0.58 * (1 + Math.sin(t * 2.4) * 0.015);
    const wagSpeed = 5 + h * 11;
    this.tail.rotation.set(-(0.35 + (1 - h) * 1.1), 0, Math.sin(t * wagSpeed) * (0.12 + h * 0.6));
    let earLift = 0;

    let yaw = -CONFIG.petYaw * 0.8 + this.lookX * 0.5;
    let pitch = (1 - h) * 0.3;
    let headBob = 0;
    this.rig.position.set(mood.wet ? Math.sin(t * 55) * 0.012 : 0, 0, 0);
    this.rig.rotation.set(0, 0, 0);

    if (this.anim) {
      const a = this.anim;
      a.t += dt;
      const p = Math.min(a.t / ANIM_LENGTH[a.kind], 1);
      const fade = 1 - p;
      switch (a.kind) {
        case 'hop':
          this.rig.position.y = Math.sin(p * Math.PI) * 0.35;
          earLift = Math.sin(p * Math.PI) * 0.6;
          break;
        case 'shake':
          this.rig.rotation.z = Math.sin(p * Math.PI * 9) * 0.22 * fade;
          yaw += Math.sin(p * Math.PI * 9 + 1) * 0.3 * fade;
          earLift = Math.abs(Math.sin(p * Math.PI * 9)) * 0.8 * fade;
          break;
        case 'refuse':
          yaw += Math.sin(p * Math.PI * 4) * 0.55 * (1 - p * 0.5);
          pitch -= 0.15;
          break;
        case 'eat':
          yaw = -CONFIG.petYaw * 0.9;
          pitch += 0.25 * Math.sin(p * Math.PI);
          headBob = Math.sin(t * 22) * 0.025 * Math.sin(p * Math.PI);
          break;
      }
      if (p >= 1) this.anim = null;
    }

    this.yaw = damp(this.yaw, yaw, 6, dt);
    this.roll = damp(this.roll, mood.petting ? 0.22 : Math.sin(t * 0.7) * 0.04, 6, dt);
    this.head.rotation.set(0, this.yaw, this.roll);
    this.head.position.y = 0.38 + headBob;
    this.neck.rotation.x = damp(this.neck.rotation.x, pitch, 6, dt);
    this.ears.forEach((ear, i) => {
      const side = i === 0 ? -1 : 1;
      ear.rotation.z = side * (0.15 + h * 0.4 + earLift) + Math.sin(t * 3 + i) * 0.04;
      ear.rotation.x = (1 - h) * 0.3;
    });

    // Eyes blink now and then, and close contentedly while being petted or eating.
    this.blinkIn -= dt;
    if (this.blinkIn <= 0) {
      this.blinkLeft = 0.13;
      this.blinkIn = 2 + Math.random() * 3;
    }
    this.blinkLeft -= dt;
    const content = mood.petting || this.anim?.kind === 'eat';
    this.eyeOpen = damp(this.eyeOpen, content ? 0.2 : this.blinkLeft > 0 ? 0.1 : 1, 25, dt);
    for (const eye of this.eyes) eye.scale.y = 0.065 * this.eyeOpen;
    this.tongue.visible = h > 0.65 || mood.petting;
  }
}
