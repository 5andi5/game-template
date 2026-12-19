import * as THREE from 'three';
import { CONFIG } from './config';
import type { Sfx } from './audio';
import type { Item, Items } from './items';
import { surfaceFromHit, type Pet } from './pet';
import type { ToolId } from './tools';
import type { Needs, Ui } from './ui';

const BEST_KEY = 'pet-care-best';
const NAME = CONFIG.petName;
const rand = (range: readonly [number, number]) => range[0] + Math.random() * (range[1] - range[0]);
const clamp100 = (v: number) => THREE.MathUtils.clamp(v, 0, 100);

function makeTreat(): THREE.Group {
  const treat = new THREE.Group();
  const bone = new THREE.MeshStandardMaterial({ color: '#f4e2c4', roughness: 0.7 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 10), bone);
  shaft.rotation.z = Math.PI / 2;
  treat.add(shaft);
  for (const x of [-0.12, 0.12]) {
    for (const y of [-0.035, 0.035]) {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), bone);
      knob.position.set(x, y, 0);
      treat.add(knob);
    }
  }
  treat.visible = false;
  return treat;
}

/** Rules: needs, what each tool does, and scoring. */
export class Game {
  running = false;
  score = 0;
  timeLeft: number = CONFIG.dayLength;
  fullness = 0;
  happiness = 0;

  private dirtTimer = 0;
  private tangleTimer = 0;
  private bonusTimer = 0;
  /** Mud removed since the pet was last dry; paid out as a bonus once fully dried. */
  private washedDirt = 0;
  private petGain = 0;
  private strokes = 0;
  private foamStroke = 0;
  private pettingUntil = 0;
  private now = 0;
  private meal: { t: number; before: number; chomps: number } | null = null;
  private treat = makeTreat();
  private onRestart: () => void = () => {};

  constructor(
    private pet: Pet,
    private items: Items,
    private ui: Ui,
    private sfx: Sfx,
    private camera: THREE.Camera,
  ) {
    pet.mouth.add(this.treat);
  }

  get wet(): boolean {
    return this.items.count('foam') > 0;
  }

  needs(): Needs {
    return {
      fullness: this.fullness,
      cleanliness: clamp100(100 - this.items.amount('dirt') * CONFIG.needWeight.dirt),
      grooming: clamp100(100 - this.items.amount('tangle') * CONFIG.needWeight.tangle),
      happiness: this.happiness,
    };
  }

  /** Puts everything back to the start of a day (without starting the clock). */
  reset() {
    this.items.clear();
    this.running = false;
    this.score = 0;
    this.timeLeft = CONFIG.dayLength;
    this.fullness = CONFIG.start.fullness;
    this.happiness = CONFIG.start.happiness;
    this.dirtTimer = rand(CONFIG.spawn.dirtEvery);
    this.tangleTimer = rand(CONFIG.spawn.tangleEvery);
    this.bonusTimer = CONFIG.happyBonusEvery;
    this.washedDirt = 0;
    this.meal = null;
    this.treat.visible = false;
    for (let i = 0; i < CONFIG.start.dirt; i++) this.spawnDirt();
    for (let i = 0; i < CONFIG.start.tangles; i++) this.spawnTangle();
    this.ui.setScore(0);
    this.ui.setTime(this.timeLeft);
  }

  start(onRestart: () => void) {
    this.reset();
    this.onRestart = onRestart;
    this.running = true;
    this.sfx.woof();
    this.pet.play('hop');
  }

  private spawnDirt(meshes = this.pet.dirtSurfaces): boolean {
    if (this.items.count('dirt') >= CONFIG.spawn.maxDirt) return false;
    const surface = this.pet.randomSurface(meshes, this.camera.position);
    if (surface) this.items.add('dirt', surface);
    return surface !== null;
  }

  private spawnTangle() {
    if (this.items.count('tangle') >= CONFIG.spawn.maxTangles) return;
    const surface = this.pet.randomSurface(this.pet.tangleSurfaces, this.camera.position);
    if (surface) this.items.add('tangle', surface);
  }

  private addPoints(points: number, at: THREE.Vector3, label?: string) {
    if (points <= 0) return;
    this.score += points;
    this.ui.setScore(this.score);
    this.ui.pop(at, label ? `${label} +${points}` : `+${points}`, label ? 'bonus' : 'points');
  }

  private cheer(amount: number) {
    this.happiness = clamp100(this.happiness + amount);
  }

  private anchor(): THREE.Vector3 {
    return this.pet.thoughtAnchor.getWorldPosition(new THREE.Vector3());
  }

  update(dt: number) {
    this.now += dt;
    if (this.running) this.tick(dt);

    const needs = this.needs();
    this.pet.update(dt, { happiness: needs.happiness, wet: this.wet, petting: this.now < this.pettingUntil });
    this.items.update(dt);
    this.ui.setNeeds(needs);
    this.ui.thought(this.anchor(), this.running && !this.meal ? this.wish(needs) : null);
  }

  private tick(dt: number) {
    const { decay, spawn } = CONFIG;
    this.timeLeft -= dt;
    this.ui.setTime(this.timeLeft);
    if (this.timeLeft <= 0) {
      this.finish();
      return;
    }

    this.fullness = clamp100(this.fullness - decay.fullness * dt);
    const needs = this.needs();
    let loss = decay.happiness;
    for (const value of [needs.fullness, needs.cleanliness, needs.grooming]) if (value < 30) loss += decay.unmetNeed;
    if (this.wet) loss += decay.wet;
    this.happiness = clamp100(this.happiness - loss * dt);

    if ((this.dirtTimer -= dt) <= 0) {
      this.dirtTimer = rand(spawn.dirtEvery);
      this.spawnDirt();
    }
    if ((this.tangleTimer -= dt) <= 0) {
      this.tangleTimer = rand(spawn.tangleEvery);
      if (!this.wet) this.spawnTangle();
    }
    if ((this.bonusTimer -= dt) <= 0) {
      this.bonusTimer = CONFIG.happyBonusEvery;
      const n = this.needs();
      if (!this.wet && Math.min(n.fullness, n.cleanliness, n.grooming, n.happiness) >= 70) {
        this.addPoints(CONFIG.points.happyBonus, this.anchor(), 'Laimīgs kucēns!');
        this.sfx.chime();
      }
    }
    if (this.meal) this.chew(dt);
  }

  /** What the pet would like most right now, shown in a thought bubble. */
  private wish(needs: Needs): string | null {
    if (this.wet) return '💨';
    const wants: [number, string][] = [
      [needs.fullness, '🦴'],
      [needs.cleanliness, '🧽'],
      [needs.grooming, '🪮'],
      [needs.happiness, '✋'],
    ];
    const [value, icon] = wants.sort((a, b) => a[0] - b[0])[0];
    return value < 40 ? icon : null;
  }

  private finish() {
    this.running = false;
    this.timeLeft = 0;
    const best = Number(localStorage.getItem(BEST_KEY) ?? 0);
    const isBest = this.score > best;
    if (isBest) localStorage.setItem(BEST_KEY, String(this.score));
    const stars = CONFIG.stars.filter((s) => this.score >= s).length;
    this.sfx.chime();
    this.pet.play('hop');
    this.ui.showEnd({ score: this.score, best: Math.max(best, this.score), isBest, stars }, this.onRestart);
  }

  // --- Tools ----------------------------------------------------------------

  /** Pointer pressed on the pet. */
  press(tool: ToolId, hit: THREE.Intersection) {
    if (tool === 'food') this.feed();
    else this.rub(tool, hit, 4);
  }

  private feed() {
    if (!this.running || this.meal || this.pet.busy) return;
    if (this.fullness > CONFIG.meal.notHungryAbove) {
      this.pet.play('refuse');
      this.sfx.boop();
      this.ui.toast(`${NAME.nom} pašlaik nav izsalcis`);
      return;
    }
    this.meal = { t: 0, before: this.fullness, chomps: 0 };
    this.treat.visible = true;
    this.treat.scale.setScalar(1);
    this.pet.play('eat');
  }

  private chew(dt: number) {
    const meal = this.meal!;
    meal.t += dt;
    const p = meal.t / CONFIG.meal.duration;
    const chomps = Math.floor(p * 4);
    if (chomps > meal.chomps) {
      meal.chomps = chomps;
      this.sfx.munch();
    }
    this.treat.scale.setScalar(Math.max(0.001, 1 - chomps / 4));
    if (p < 1) return;

    this.meal = null;
    this.treat.visible = false;
    this.fullness = clamp100(this.fullness + CONFIG.meal.fill);
    const mouth = this.pet.mouth.getWorldPosition(new THREE.Vector3());
    this.addPoints(CONFIG.points.mealBase + Math.round((100 - meal.before) / 8), mouth, 'Ņam!');
    this.cheer(6);
    this.pet.play('hop');
    this.sfx.woof();
    if (Math.random() < CONFIG.meal.messyChance && this.spawnDirt([this.pet.snout])) {
      this.ui.toast(`Ak vai! ${NAME.dat} drupačas uz purniņa`);
    }
  }

  /** Pointer dragged across the pet by `px` pixels. */
  rub(tool: ToolId, hit: THREE.Intersection, px: number) {
    if (!this.running) return;
    const amount = Math.min(px, 60);
    const radius = CONFIG.toolRadius;
    const { effort, points } = CONFIG;

    switch (tool) {
      case 'sponge': {
        const near = this.items.near('dirt', hit.point, radius);
        for (const dirt of near) {
          dirt.hp -= amount / effort.dirt;
          if (dirt.hp <= 0) this.clean(dirt, points.dirt, 4, '🫧');
        }
        if (this.items.count('dirt') === 0 && !this.wet) this.ui.toast(`${NAME.nom} jau ir tīrs`);
        // Scrubbing leaves suds behind, which then need drying.
        this.foamStroke += amount;
        const surface = surfaceFromHit(hit);
        while (this.foamStroke > 14 && surface) {
          this.foamStroke -= 14;
          if (this.items.count('foam') < 150) this.items.add('foam', surface, 0.07);
          this.sfx.bubble();
        }
        break;
      }
      case 'towel': {
        if (!this.wet) {
          this.ui.toast(`${NAME.nom} jau ir sauss`);
          break;
        }
        for (const foam of this.items.near('foam', hit.point, radius + 0.05)) {
          foam.hp -= amount / effort.foam;
          if (foam.hp <= 0) {
            this.items.kill(foam);
            this.sfx.bubble();
          }
        }
        if (!this.wet) this.dried();
        break;
      }
      case 'brush': {
        if (this.wet) {
          this.ui.toast(`Vispirms nosusini ${NAME.acc}`);
          break;
        }
        for (const tangle of this.items.near('tangle', hit.point, radius)) {
          tangle.hp -= amount / effort.tangle;
          if (tangle.hp <= 0) this.clean(tangle, points.tangle, 4, '✨');
        }
        this.cheer(amount * 0.01);
        this.stroke(amount, hit.point, '✨', () => this.sfx.sparkle());
        break;
      }
      case 'hand': {
        const before = this.happiness;
        this.cheer(amount * 0.04);
        this.petGain += this.happiness - before;
        while (this.petGain >= points.petEvery) {
          this.petGain -= points.petEvery;
          this.addPoints(1, hit.point);
        }
        this.pettingUntil = this.now + 0.35;
        this.stroke(amount, hit.point, '❤️', () => this.sfx.heart());
        break;
      }
      case 'food':
        break;
    }
  }

  /** Every so often during a stroke, puff out a little emoji. */
  private stroke(amount: number, at: THREE.Vector3, emoji: string, sound: () => void) {
    this.strokes += amount;
    if (this.strokes < 70) return;
    this.strokes = 0;
    this.ui.pop(at, emoji, 'emoji');
    sound();
  }

  private clean(item: Item, reward: number, joy: number, emoji: string) {
    const at = this.items.worldPosition(item);
    this.items.kill(item);
    if (item.kind === 'dirt') this.washedDirt++;
    this.addPoints(reward, at);
    this.ui.pop(at, emoji, 'emoji');
    this.cheer(joy);
    this.sfx.pop();
  }

  private dried() {
    const { dryBase, dryPerDirt } = CONFIG.points;
    if (this.washedDirt > 0) {
      this.addPoints(dryBase + dryPerDirt * this.washedDirt, this.anchor(), 'Tīrs un spīdīgs!');
      this.sfx.chime();
    }
    this.washedDirt = 0;
    this.cheer(8);
    this.pet.play('shake');
  }
}
