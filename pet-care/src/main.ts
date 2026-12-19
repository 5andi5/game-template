import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sfx } from './game/audio';
import { Game } from './game/game';
import { Items } from './game/items';
import { Pet } from './game/pet';
import { createRoom } from './game/room';
import type { ToolId } from './game/tools';
import { Ui } from './game/ui';

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;

// --- Renderer, scene, camera ----------------------------------------------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f3dcc6');

const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
const TARGET = new THREE.Vector3(0, 1.0, 0);
const VIEW_DIR = new THREE.Vector3(0, 0.3, 1).normalize();
const VIEW_DISTANCE = 6;

scene.add(new THREE.HemisphereLight('#fff6ea', '#d8b596', 1.4));
const sun = new THREE.DirectionalLight('#fff1dc', 2.0);
sun.position.set(3, 7, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = sun.shadow.camera.bottom = -6;
sun.shadow.camera.right = sun.shadow.camera.top = 6;
sun.shadow.bias = -0.0005;
sun.shadow.radius = 4;
scene.add(sun);
const fill = new THREE.DirectionalLight('#cfe6ff', 0.6);
fill.position.set(-5, 3, 2);
scene.add(fill);

scene.add(createRoom());
const pet = new Pet();
scene.add(pet.root);

// --- Game -----------------------------------------------------------------
const items = new Items();
const ui = new Ui(camera);
const sfx = new Sfx();
const game = new Game(pet, items, ui, sfx, camera);

let tool: ToolId = 'hand';
ui.setTool(tool);
ui.onTool((id) => {
  tool = id;
  ui.setTool(id);
});
ui.onMute(() => (sfx.muted = !sfx.muted));

// --- Pointer input ----------------------------------------------------------
// Registered before OrbitControls so a press on the pet can switch the camera
// controls off before they see the event: dragging on the pet uses the tool,
// dragging the background turns the camera.
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let rubbing = false;
let last = { x: 0, y: 0 };

function hitPet(e: PointerEvent): THREE.Intersection | null {
  ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  return raycaster.intersectObjects(pet.skin, false)[0] ?? null;
}

canvas.addEventListener('pointerdown', (e) => {
  sfx.unlock();
  const hit = game.running ? hitPet(e) : null;
  controls.enabled = !hit;
  if (!hit) return;
  rubbing = true;
  last = { x: e.clientX, y: e.clientY };
  canvas.setPointerCapture(e.pointerId);
  game.press(tool, hit);
  ui.cursor(e.clientX, e.clientY, true);
});

canvas.addEventListener('pointermove', (e) => {
  pet.setLook((e.clientX / window.innerWidth) * 2 - 1);
  ui.cursor(e.clientX, e.clientY, e.pointerType === 'mouse' || rubbing);
  if (!rubbing) return;
  const px = Math.hypot(e.clientX - last.x, e.clientY - last.y);
  last = { x: e.clientX, y: e.clientY };
  const hit = hitPet(e);
  if (hit && px > 0) game.rub(tool, hit, px);
});

const release = (e: PointerEvent) => {
  rubbing = false;
  controls.enabled = true;
  if (e.pointerType !== 'mouse') ui.cursor(e.clientX, e.clientY, false);
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('pointerleave', (e) => {
  if (!rubbing) ui.cursor(e.clientX, e.clientY, false);
});

const controls = new OrbitControls(camera, canvas);
controls.target.copy(TARGET);
controls.enablePan = false;
controls.enableDamping = true;
controls.minDistance = 3.5;
controls.maxDistance = 11;
controls.minPolarAngle = 0.5;
controls.maxPolarAngle = 1.45;
controls.minAzimuthAngle = -1.3;
controls.maxAzimuthAngle = 1.3;

// --- Layout ---------------------------------------------------------------
function resize() {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  // Back off on narrow (portrait) screens so the whole pet stays in view.
  const distance = VIEW_DISTANCE * THREE.MathUtils.clamp(1.3 / aspect, 1, 1.9);
  camera.position.copy(TARGET).addScaledVector(VIEW_DIR, distance);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

// --- Start / loop -----------------------------------------------------------
/** Starts a day; the end screen's "Play again" starts the next one. */
function startDay() {
  game.start(startDay);
}
game.reset();
ui.showStart(() => {
  sfx.unlock();
  startDay();
});

const timer = new THREE.Timer();
timer.connect(document); // pauses delta while the tab is hidden
renderer.setAnimationLoop((time) => {
  timer.update(time);
  const dt = THREE.MathUtils.clamp(timer.getDelta(), 0, 1 / 20);
  controls.update(dt);
  game.update(dt);
  renderer.render(scene, camera);
});

// Expose for debugging in the browser console during development.
if (import.meta.env.DEV) {
  Object.assign(window, { THREE, scene, pet, items, game });
}
