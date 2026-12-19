import './style.css';
import site, { type Game } from 'virtual:site';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// --- Header ---------------------------------------------------------------
document.title = site.title;
const title = document.querySelector<HTMLHeadingElement>('#title')!;
// One span per letter so they can rise in one after another.
[...site.title].forEach((char, i) => {
  const span = el('span', 'letter', char === ' ' ? '\u00a0' : char);
  span.style.setProperty('--i', String(i));
  title.append(span);
});
title.setAttribute('aria-label', site.title);
document.querySelector('#tagline')!.textContent = site.tagline;
const n = site.games.length;
// Latvian agreement: 1, 21, 31… spēle; everything else spēles.
const gamesWord = n % 10 === 1 && n % 100 !== 11 ? 'spēle' : 'spēles';
document.querySelector('#count')!.textContent = `${n} ${gamesWord} · spēlē pārlūkā`;

if (site.sourceUrl) {
  const source = document.querySelector<HTMLAnchorElement>('#source')!;
  source.href = site.sourceUrl;
  source.hidden = false;
}

// --- Game cards -----------------------------------------------------------
function gameCard(game: Game, index: number): HTMLLIElement {
  const item = el('li', 'card');
  const [c1, c2 = c1, c3 = c2] = game.colors;
  item.style.setProperty('--c1', c1);
  item.style.setProperty('--c2', c2);
  item.style.setProperty('--c3', c3);
  item.style.setProperty('--i', String(index));

  const link = el('a', 'card-link');
  link.href = `./${game.slug}/`;

  const art = el('div', 'art');
  art.append(el('div', 'blob'), el('div', 'floor'));
  if (game.cover) {
    const img = el('img', 'cover');
    img.src = `./${game.slug}/${game.cover}`;
    img.alt = '';
    img.loading = 'lazy';
    art.append(img);
  } else if (/\.(svg|png|webp|jpe?g|gif)$/i.test(game.icon)) {
    const img = el('img', 'icon');
    img.src = `./${game.slug}/${game.icon}`;
    img.alt = '';
    art.append(img);
  } else {
    art.append(el('span', 'icon', game.icon));
  }

  const body = el('div', 'body');
  body.append(el('h2', undefined, game.title), el('p', undefined, game.description));
  if (game.tags.length) {
    const tags = el('ul', 'tags');
    for (const tag of game.tags) tags.append(el('li', undefined, tag));
    body.append(tags);
  }
  const play = el('span', 'play', 'Spēlēt');
  play.insertAdjacentHTML(
    'beforeend',
    '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  );
  body.append(play);

  link.append(art, body);
  item.append(link);
  if (!reducedMotion) addTilt(item);
  return item;
}

function comingSoonCard(index: number): HTMLLIElement {
  const item = el('li', 'card soon');
  item.style.setProperty('--i', String(index));
  const inner = el('div', 'soon-inner');
  inner.append(el('span', 'soon-icon', '+'), el('h2', undefined, 'Drīzumā vēl spēles'), el('p', undefined, 'Top jaunas pasaules. Ielūkojies vēlāk!'));
  item.append(inner);
  item.setAttribute('aria-hidden', 'true');
  return item;
}

/** Tilts the card toward the pointer and moves a light spot with it. */
function addTilt(card: HTMLElement) {
  let frame = 0;
  card.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      card.style.setProperty('--rx', `${(0.5 - y) * 10}deg`);
      card.style.setProperty('--ry', `${(x - 0.5) * 12}deg`);
      card.style.setProperty('--mx', `${x * 100}%`);
      card.style.setProperty('--my', `${y * 100}%`);
    });
  });
  card.addEventListener('pointerleave', () => {
    cancelAnimationFrame(frame);
    card.style.setProperty('--rx', '0deg');
    card.style.setProperty('--ry', '0deg');
  });
}

const grid = document.querySelector<HTMLUListElement>('#games')!;
site.games.forEach((game, i) => grid.append(gameCard(game, i)));
grid.append(comingSoonCard(site.games.length));

// --- Starry background ------------------------------------------------------
const canvas = document.querySelector<HTMLCanvasElement>('#sky')!;
const ctx = canvas.getContext('2d')!;
const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

interface Star { x: number; y: number; z: number; r: number; phase: number; hue: number }
interface Meteor { x: number; y: number; vx: number; vy: number; life: number }
let stars: Star[] = [];
let meteors: Meteor[] = [];
let width = 0;
let height = 0;

function resize() {
  const dpr = Math.min(window.devicePixelRatio, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const count = Math.round((width * height) / 5000);
  stars = Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    z: Math.random() ** 2, // most stars far away, a few close
    r: 0.4 + Math.random() * 1.2,
    phase: Math.random() * Math.PI * 2,
    hue: [220, 260, 320, 30][Math.floor(Math.random() * 4)],
  }));
}

function draw(time: number) {
  const t = time / 1000;
  pointer.x += (pointer.tx - pointer.x) * 0.05;
  pointer.y += (pointer.ty - pointer.y) * 0.05;
  ctx.clearRect(0, 0, width, height);

  for (const s of stars) {
    const depth = 0.2 + s.z;
    // Slow upward drift plus pointer parallax; near stars move more.
    const y = (((s.y - t * 6 * depth) % height) + height) % height;
    const px = s.x + pointer.x * 30 * depth;
    const py = y + pointer.y * 30 * depth + (window.scrollY * depth * -0.15);
    const twinkle = 0.55 + 0.45 * Math.sin(t * (1 + s.z * 2) + s.phase);
    ctx.globalAlpha = twinkle * (0.35 + s.z * 0.65);
    ctx.fillStyle = `hsl(${s.hue} 90% 85%)`;
    ctx.beginPath();
    ctx.arc(px, ((py % height) + height) % height, s.r * (0.6 + s.z), 0, Math.PI * 2);
    ctx.fill();
  }

  if (Math.random() < 0.006 && meteors.length < 2) {
    meteors.push({ x: Math.random() * width * 0.8 + width * 0.2, y: Math.random() * height * 0.4, vx: -9, vy: 4, life: 1 });
  }
  meteors = meteors.filter((m) => m.life > 0);
  for (const m of meteors) {
    m.x += m.vx;
    m.y += m.vy;
    m.life -= 0.012;
    const grad = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 12, m.y - m.vy * 12);
    grad.addColorStop(0, 'rgb(255 255 255 / 90%)');
    grad.addColorStop(1, 'rgb(255 120 200 / 0%)');
    ctx.globalAlpha = Math.max(m.life, 0);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(m.x, m.y);
    ctx.lineTo(m.x - m.vx * 12, m.y - m.vy * 12);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (!reducedMotion) requestAnimationFrame(draw);
}

window.addEventListener('resize', () => {
  resize();
  if (reducedMotion) draw(0);
});
window.addEventListener('pointermove', (e) => {
  pointer.tx = e.clientX / width - 0.5;
  pointer.ty = e.clientY / height - 0.5;
});
resize();
requestAnimationFrame(draw);
