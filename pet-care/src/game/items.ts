import * as THREE from 'three';
import { CONFIG } from './config';
import type { Surface } from './pet';

/** Things that sit on the pet's skin: mud to wash off, tangles to brush out, soap suds to dry off. */
export type ItemKind = 'dirt' | 'tangle' | 'foam';

export interface Item {
  kind: ItemKind;
  obj: THREE.Group;
  /** 1 = untouched, 0 = gone. Rubbing with the right tool lowers it. */
  hp: number;
  size: number;
  age: number;
  /** Seconds since it started popping away; -1 while alive. */
  dying: number;
  seed: number;
}

const BLOB = new THREE.SphereGeometry(1, 14, 10);
const CONE = new THREE.ConeGeometry(1, 1, 6).translate(0, 0.5, 0);
const DIRT = CONFIG.colors.dirt.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 1 }));
const TANGLE = new THREE.MeshStandardMaterial({ color: CONFIG.colors.tangle, roughness: 0.9 });
const FOAM = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  roughness: 0.2,
  emissive: '#cfe6ff',
  emissiveIntensity: 0.3,
  transparent: true,
  opacity: 0.9,
});
const UP = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3();
const rand = (a: number, b: number) => a + Math.random() * (b - a);

function build(kind: ItemKind, group: THREE.Group): number {
  if (kind === 'dirt') {
    const size = rand(0.08, 0.12);
    for (let i = 0; i < 3; i++) {
      const blob = new THREE.Mesh(BLOB, DIRT[i % DIRT.length]);
      const s = size * rand(0.6, 1);
      blob.scale.set(s, s * 0.3, s * rand(0.7, 1));
      blob.position.set(rand(-0.6, 0.6) * size, 0, rand(-0.6, 0.6) * size);
      group.add(blob);
    }
    return size;
  }
  if (kind === 'tangle') {
    const size = 0.16;
    for (let i = 0; i < 6; i++) {
      const tuft = new THREE.Mesh(CONE, TANGLE);
      tuft.scale.set(0.035, size * rand(0.7, 1.2), 0.035);
      tuft.position.set(rand(-0.04, 0.04), -0.02, rand(-0.04, 0.04));
      tuft.rotation.set(rand(-0.8, 0.8), 0, rand(-0.8, 0.8));
      group.add(tuft);
    }
    return size;
  }
  const size = rand(0.045, 0.09);
  const bubble = new THREE.Mesh(BLOB, FOAM);
  bubble.scale.setScalar(size);
  group.add(bubble);
  return size;
}

export class Items {
  readonly list: Item[] = [];

  add(kind: ItemKind, surface: Surface, jitter = 0): Item {
    const obj = new THREE.Group();
    const size = build(kind, obj);
    obj.position.copy(surface.local).addScaledVector(surface.normal, kind === 'foam' ? size * 0.3 : 0.005);
    if (jitter) obj.position.add(_v.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(jitter));
    obj.quaternion.setFromUnitVectors(UP, surface.normal);
    obj.rotateY(Math.random() * Math.PI * 2);
    obj.scale.setScalar(0.001);
    surface.parent.add(obj);
    const item: Item = { kind, obj, hp: 1, size, age: 0, dying: -1, seed: Math.random() * 10 };
    this.list.push(item);
    return item;
  }

  alive(kind: ItemKind): Item[] {
    return this.list.filter((i) => i.kind === kind && i.dying < 0);
  }

  count(kind: ItemKind): number {
    return this.alive(kind).length;
  }

  /** Sum of remaining hp: partly cleaned mud counts partly. */
  amount(kind: ItemKind): number {
    return this.alive(kind).reduce((sum, i) => sum + i.hp, 0);
  }

  near(kind: ItemKind, point: THREE.Vector3, radius: number): Item[] {
    return this.alive(kind).filter((i) => i.obj.getWorldPosition(_v).distanceTo(point) < radius + i.size * 0.5);
  }

  worldPosition(item: Item): THREE.Vector3 {
    return item.obj.getWorldPosition(new THREE.Vector3());
  }

  kill(item: Item) {
    if (item.dying < 0) item.dying = 0;
  }

  update(dt: number) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const item = this.list[i];
      item.age += dt;
      let scale = Math.min(1, item.age / 0.18);
      if (item.kind === 'foam') scale *= 1 + Math.sin(item.age * 5 + item.seed) * 0.07;
      else scale *= 0.45 + 0.55 * Math.max(item.hp, 0);
      if (item.dying >= 0) {
        item.dying += dt;
        const p = item.dying / 0.2;
        if (p >= 1) {
          item.obj.removeFromParent();
          this.list.splice(i, 1);
          continue;
        }
        scale *= item.kind === 'foam' ? 1 + p * 0.6 : 1 - p;
        if (item.kind === 'foam' && p > 0.5) scale *= (1 - p) * 2;
      }
      item.obj.scale.setScalar(Math.max(scale, 0.001));
    }
  }

  clear() {
    for (const item of this.list) item.obj.removeFromParent();
    this.list.length = 0;
  }
}
