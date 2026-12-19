import * as THREE from 'three';
import { CONFIG } from './config';
import { TOOLS, type ToolId } from './tools';

export interface Needs {
  fullness: number;
  cleanliness: number;
  grooming: number;
  happiness: number;
}

export type PopKind = 'points' | 'bonus' | 'emoji';

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const _v = new THREE.Vector3();
const NAME = CONFIG.petName;

/** Latvian agreement: 1, 21, 31… punkts; everything else punkti. */
export const pointsWord = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? 'punkts' : 'punkti');

/** All the DOM around the canvas: needs bars, score, clock, toolbar, floating text, overlays. */
export class Ui {
  private toolButtons = new Map<ToolId, HTMLButtonElement>();
  private bars = new Map<keyof Needs, HTMLElement>();
  private score = $('#score');
  private scoreLabel = $('#score-label');
  private clock = $('#clock');
  private fx = $('#fx');
  private toastEl = $('#toast');
  private thoughtEl = $('#thought');
  private cursorEl = $('#cursor');
  private overlay = $('#overlay');
  private toastTimer = 0;
  private lastToast = '';
  private lastToastAt = 0;

  constructor(private camera: THREE.Camera) {
    const bar = $('#toolbar');
    TOOLS.forEach((tool, i) => {
      const button = document.createElement('button');
      button.className = 'tool';
      button.title = `${tool.label}: ${tool.hint} (${i + 1})`;
      button.innerHTML = `<span class="tool-icon"></span><span class="tool-label"></span><kbd>${i + 1}</kbd>`;
      button.querySelector('.tool-icon')!.textContent = tool.icon;
      button.querySelector('.tool-label')!.textContent = tool.label;
      bar.append(button);
      this.toolButtons.set(tool.id, button);
    });
    for (const el of document.querySelectorAll<HTMLElement>('[data-need]')) {
      this.bars.set(el.dataset.need as keyof Needs, el);
    }
  }

  onTool(cb: (id: ToolId) => void) {
    this.toolButtons.forEach((button, id) => button.addEventListener('click', () => cb(id)));
    window.addEventListener('keydown', (e) => {
      const tool = TOOLS[Number(e.key) - 1];
      if (tool) cb(tool.id);
    });
  }

  setTool(id: ToolId) {
    this.toolButtons.forEach((button, key) => button.classList.toggle('active', key === id));
    this.cursorEl.textContent = TOOLS.find((t) => t.id === id)!.icon;
  }

  setNeeds(needs: Needs) {
    for (const [key, el] of this.bars) {
      const value = Math.round(needs[key]);
      el.style.setProperty('--value', `${value}%`);
      el.classList.toggle('low', value < 30);
    }
  }

  setScore(score: number) {
    this.score.textContent = String(score);
    this.scoreLabel.textContent = pointsWord(score);
    this.score.classList.remove('bump');
    void this.score.offsetWidth; // restart the animation
    this.score.classList.add('bump');
  }

  setTime(seconds: number) {
    const s = Math.max(0, Math.ceil(seconds));
    this.clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    this.clock.classList.toggle('urgent', s <= 10 && s > 0);
  }

  private toScreen(world: THREE.Vector3): { x: number; y: number; visible: boolean } {
    _v.copy(world).project(this.camera);
    return { x: ((_v.x + 1) / 2) * window.innerWidth, y: ((1 - _v.y) / 2) * window.innerHeight, visible: _v.z < 1 };
  }

  /** Floating text that rises from a point in the world and fades. */
  pop(world: THREE.Vector3, text: string, kind: PopKind = 'points') {
    if (this.fx.childElementCount > 40) return;
    const { x, y } = this.toScreen(world);
    const el = document.createElement('div');
    el.className = `pop pop-${kind}`;
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.setProperty('--dx', `${(Math.random() - 0.5) * 40}px`);
    el.addEventListener('animationend', () => el.remove());
    this.fx.append(el);
  }

  toast(message: string) {
    const now = performance.now();
    if (message === this.lastToast && now - this.lastToastAt < 3000) return;
    this.lastToast = message;
    this.lastToastAt = now;
    this.toastEl.textContent = message;
    this.toastEl.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('show'), 2200);
  }

  /** Thought bubble above the pet showing what it wants most, or null to hide. */
  thought(world: THREE.Vector3, icon: string | null) {
    this.thoughtEl.classList.toggle('show', icon !== null);
    if (!icon) return;
    if (this.thoughtEl.textContent !== icon) this.thoughtEl.textContent = icon;
    const { x, y } = this.toScreen(world);
    this.thoughtEl.style.transform = `translate(${x}px, ${y}px)`;
  }

  cursor(x: number, y: number, visible: boolean) {
    this.cursorEl.classList.toggle('show', visible);
    this.cursorEl.style.transform = `translate(${x}px, ${y}px)`;
  }

  onMute(cb: () => boolean) {
    const button = $<HTMLButtonElement>('#mute');
    button.addEventListener('click', () => {
      const muted = cb();
      button.textContent = muted ? '🔇' : '🔊';
      button.setAttribute('aria-label', muted ? 'Ieslēgt skaņu' : 'Izslēgt skaņu');
    });
  }

  showStart(onStart: () => void) {
    const tools = TOOLS.map((t) => `<li><span>${t.icon}</span><b>${t.label}</b> ${t.hint}</li>`).join('');
    this.showOverlay(`
      <div class="badge">🐶</div>
      <h1>Iepazīsties ar ${NAME.acc}!</h1>
      <p>Vienu dienu parūpējies par savu kucēnu. Gādā, lai ${NAME.nom} būtu paēdis, tīrs, izķemmēts un laimīgs.
      Par katru rūpi, kas patiešām vajadzīga, saņem punktus.</p>
      <ul class="legend">${tools}</ul>
      <p class="small">Izvēlies rīku un velc ar to pa ${NAME.acc}. Velc fonu, lai paskatītos apkārt.</p>
      <button class="cta">Sākt dienu</button>`, onStart);
  }

  showEnd(result: { score: number; best: number; isBest: boolean; stars: number }, onRestart: () => void) {
    const stars = [1, 2, 3].map((n) => `<span class="${n <= result.stars ? 'on' : ''}" style="--n:${n}">★</span>`).join('');
    const line =
      result.stars === 3
        ? 'Labākais saimnieks pasaulē!'
        : result.stars === 2
          ? 'Ļoti laimīgs kucēns!'
          : result.stars === 1
            ? 'Jauka diena kopā.'
            : 'Rīt izdosies labāk!';
    this.showOverlay(`
      <div class="stars">${stars}</div>
      <h1>Diena galā!</h1>
      <p>${line}</p>
      <div class="final"><b>${result.score}</b><span>${pointsWord(result.score)}</span></div>
      <p class="small">${result.isBest ? '🏆 Jauns rekords!' : `Rekords: ${result.best}`}</p>
      <button class="cta">Spēlēt vēlreiz</button>`, onRestart);
  }

  private showOverlay(html: string, onButton: () => void) {
    const card = this.overlay.querySelector('.card')!;
    card.innerHTML = html;
    this.overlay.classList.add('show');
    const button = card.querySelector<HTMLButtonElement>('.cta')!;
    button.focus();
    button.addEventListener('click', () => {
      this.overlay.classList.remove('show');
      onButton();
    });
  }
}
