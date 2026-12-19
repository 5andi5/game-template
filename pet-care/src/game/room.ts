import * as THREE from 'three';

const mat = (color: string, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness });

function plankTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d')!;
  const tones = ['#e4c79c', '#dcbd8f', '#e9cfa6', '#d8b788'];
  for (let i = 0; i < 8; i++) {
    g.fillStyle = tones[i % tones.length];
    g.fillRect(0, i * 32, 256, 32);
    g.fillStyle = 'rgb(120 80 40 / 25%)';
    g.fillRect(0, i * 32 + 31, 256, 1);
    g.fillRect(((i * 97) % 200) + 20, i * 32, 1, 32);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = 8;
  return tex;
}

/** A cozy corner of a room: floor, two walls, a window, rug, plant and pet bed. */
export function createRoom(): THREE.Group {
  const room = new THREE.Group();
  const add = <T extends THREE.Object3D>(obj: T, x: number, y: number, z: number): T => {
    obj.position.set(x, y, z);
    obj.traverse((o) => {
      if (o instanceof THREE.Mesh) o.receiveShadow = o.castShadow = true;
    });
    room.add(obj);
    return obj;
  };

  const floor = add(new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: plankTexture(), roughness: 0.8 })), 0, 0, 0);
  floor.castShadow = false;
  add(new THREE.Mesh(new THREE.PlaneGeometry(30, 12), mat('#f7e4d0')), 0, 6, -5).castShadow = false;
  const side = add(new THREE.Mesh(new THREE.PlaneGeometry(30, 12), mat('#f1d9c2')), -6, 6, 0);
  side.rotation.y = Math.PI / 2;
  side.castShadow = false;
  add(new THREE.Mesh(new THREE.BoxGeometry(30, 0.3, 0.08), mat('#ffffff')), 0, 0.15, -4.96);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 30), mat('#ffffff')), -5.96, 0.15, 0);

  // Round rug under the pet.
  const rug = add(new THREE.Mesh(new THREE.CircleGeometry(2.4, 64).rotateX(-Math.PI / 2), mat('#9fd3d8')), 0, 0.006, 0.2);
  rug.castShadow = false;
  add(new THREE.Mesh(new THREE.RingGeometry(1.85, 2.0, 64).rotateX(-Math.PI / 2), mat('#ffffff')), 0, 0.008, 0.2).castShadow = false;

  // Window with a bright sky behind it.
  const win = new THREE.Group();
  win.add(new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.9), new THREE.MeshBasicMaterial({ color: '#bfe6ff' })));
  const frame = mat('#ffffff', 0.5);
  for (const [w, h, x, y] of [[2.8, 0.12, 0, 1.0], [2.8, 0.12, 0, -1.0], [0.12, 2.1, 1.35, 0], [0.12, 2.1, -1.35, 0], [0.07, 1.9, 0, 0], [2.6, 0.07, 0, 0]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), frame);
    bar.position.set(x, y, 0.04);
    win.add(bar);
  }
  add(win, 2.2, 3.1, -4.97);

  // Potted plant.
  const plant = new THREE.Group();
  plant.add(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.3, 0.7, 20), mat('#d9774b')));
  plant.children[0].position.y = 0.35;
  for (let i = 0; i < 7; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), mat(i % 2 ? '#5fae6b' : '#4c9a5c'));
    const a = (i / 7) * Math.PI * 2;
    leaf.position.set(Math.cos(a) * 0.25, 0.95 + (i % 3) * 0.22, Math.sin(a) * 0.25);
    leaf.scale.set(1, 1.3, 1);
    plant.add(leaf);
  }
  add(plant, -4.6, 0, -3.8);

  // Pet bed.
  const bed = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.22, 14, 36).rotateX(Math.PI / 2), mat('#ef8fa6'));
  rim.position.y = 0.22;
  const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.14, 36), mat('#ffd7e0'));
  cushion.position.y = 0.1;
  bed.add(rim, cushion);
  add(bed, 3.6, 0, -2.6);

  // Toy ball.
  add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), mat('#ffcf4a', 0.5)), -2.2, 0.2, 1.4);

  return room;
}
