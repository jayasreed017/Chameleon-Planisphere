'use strict';
const $ = id => document.getElementById(id);
const canvas = $('game'), ctx = canvas.getContext('2d');
const COLORS = ['#35f2ff', '#ff4fd8', '#ffe94d', '#55ff8a', '#a77bff'];
const LETTERS = ['C', 'M', 'Y', 'G', 'V'];

/* ---------- Level configurations ---------- */
const LEVELS = [{
  name: 'The Hidden Constellation', time: 120, energy: 60, colors: 4,
  start: [0, 0, 0, 0], wheel: [0, 1, 0, 2],
  patterns: [{ name: 'The Kite', target: [1, 2, 3, 0], edges: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2]] }]
}, {
  name: 'The Chromatic Tide', time: 150, energy: 60, colors: 5,
  start: [0, 2, 4, 1, 3, 0, 2], wheel: [0, 1, 0, 2, 0, 1, 0],
  patterns: [
    { name: 'The Serpent', target: [1, 2, 0, 3, 3, 2, 4], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]] },
    { name: 'The Lantern', target: [2, 4, 1, 3, 0, 2, 3], edges: [[0, 2], [2, 4], [4, 6], [6, 1], [1, 3], [3, 5], [5, 0]] },
    { name: 'The Crown', target: [3, 3, 2, 4, 1, 0, 4], edges: [[5, 0], [0, 1], [1, 2], [2, 6], [6, 0], [3, 4]] }]
}];

let state = 'start', level = 0, L, base, rot, spin = 0, selected, energy, time, score, bank = 0;
let index, portal, tide, tideTime, threat, attack, nextAttack, flash = 0, drag = null, clock = 0, audio;
const motes = Array.from({ length: 50 }, (_, i) => [(i * 173) % 800, (i * 311) % 800, 1 + i % 3]);

function beep(f, d = .12) {
  try {
    audio = audio || new AudioContext();
    audio.resume();
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.frequency.value = f;
    g.gain.setValueAtTime(.07, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + d);
  } catch (e) { /* sound is optional */ }
}
const say = m => { $('msg').textContent = m; };

/* ---------- Nodes and pattern matching ---------- */
const count = () => base.length;
const pigment = i => (base[i] + L.wheel[((i - rot) % count() + count()) % count()]) % L.colors;
const pattern = () => L.patterns[Math.min(index, L.patterns.length - 1)];
const matched = i => pigment(i) === pattern().target[i];
const matches = () => base.filter((_, i) => matched(i)).length;
function position(i) {
  const a = -Math.PI / 2 + i * Math.PI * 2 / count();
  return { x: 400 + Math.cos(a) * 300, y: 400 + Math.sin(a) * 300 };
}

/* ---------- State management ---------- */
function overlay(title, text, button) {
  $('title').textContent = title; $('text').textContent = text; $('go').textContent = button;
  $('overlay').className = ''; $('go').focus();
}
function load(n) {
  level = n; L = LEVELS[n];
  base = [...L.start]; rot = spin = index = threat = 0; selected = 0; portal = false; drag = attack = null;
  energy = L.energy; time = L.time; score = bank; tide = 1; tideTime = 12; nextAttack = 8;
  state = 'play'; $('overlay').className = 'hidden';
  say(n ? 'Match all 7 nodes, then press Space. The eyes wake soon.' : 'Step 1: press D to rotate the planisphere and watch the colours change.');
  hud();
}
function intro(n) {
  state = n ? 'intro' : 'tutorial';
  if (!n) overlay('How to play', 'Each node shows its pigment letter. The small badge outside it shows the target.\n\n1. Rotate the planisphere (A / D) to shift all nodes.\n2. Click a node, then use W / S to tune it.\n3. When all match, press Space.\n4. Press Space again to enter the portal.', 'Begin level 1');
  else overlay('Level 2: The Chromatic Tide', 'Complete 3 constellations with 60 pigment energy.\n\nEvery 12 seconds the tide flips. In EBB, W moves C→M→Y→G→V and D turns clockwise. In FLOOD both reverse.\n\nWhen eyes open on a mismatched node, match it before the ring closes, or threat rises. 4 threat ends the game.', 'Begin level 2');
}
function end(won, why) {
  attack = drag = null;
  if (!won) { state = 'over'; beep(110, .6); hud(); return overlay('Game over', `${why}\nScore: ${score}`, 'Retry level'); }
  score += Math.ceil(time) * 5 + energy * 10; beep(880, .5);
  if (level === 0) {
    state = 'complete'; bank = score;
    overlay('Level 1 complete', `You matched The Kite and entered the portal.\nScore: ${score}`, 'Continue');
  } else {
    state = 'victory';
    overlay('The sky is restored', `You completed all constellations and outwitted the predators.\nFinal score: ${score}`, 'Play again');
  }
  hud();
}
function pause() {
  if (state === 'play') { state = 'pause'; drag = null; overlay('Paused', 'The jungle holds its breath. Timers are stopped.', 'Resume'); }
  else if (state === 'pause') { state = 'play'; $('overlay').className = 'hidden'; }
}

/* ---------- Pigment actions and resources ---------- */
function spend() {
  if (energy <= 0 || portal) return false;
  energy--; return true;
}
function after() {
  if (attack && matched(attack.node)) {
    attack = null; score += 50; beep(700); say('The predator loses its target. +50');
  } else if (level === 0) {
    const m = matches();
    say(m === count() ? 'All match. Press Space to reveal the constellation.'
      : `${m}/4 match. Step 2: click a wrong node, then press W or S.`);
  }
  if (energy === 0 && matches() < count()) end(false, 'Pigment energy ran out before the constellation was complete.');
  hud();
}
function rotate(dir) {
  if (!spend()) return;
  rot += dir * tide; beep(300 + 40 * (dir > 0)); after();
}
function shift(dir) {
  if (!spend()) return;
  base[selected] = (base[selected] + dir * tide + L.colors) % L.colors;
  beep(matched(selected) ? 660 : 220); after();
}
function swap(a, b) {
  if (!spend()) return;
  [base[a], base[b]] = [base[b], base[a]]; selected = b; beep(500); after();
}
function confirm() {
  if (portal) return end(true);
  const m = matches();
  if (m < count()) { score = Math.max(0, score - 10); flash = 1; beep(130, .3); say(`Only ${m}/${count()} nodes match. -10`); return hud(); }
  score += 300; index++; attack = null; nextAttack = 6; beep(523, .2); beep(784, .4);
  if (index === L.patterns.length) { portal = true; say('The sky portal is open. Press Space or click the centre.'); }
  else say(`Constellation revealed. Now form ${pattern().name}.`);
  if (!portal && energy === 0 && matches() < count()) end(false, 'Pigment energy ran out with constellations left.');
  hud();
}

/* ---------- Tide and predator AI ---------- */
function update(dt) {
  time = Math.max(0, time - dt);
  if (time === 0) return end(false, 'Time ran out.');
  if (level === 1 && !portal) {
    tideTime -= dt;
    if (tideTime <= 0) { tide = -tide; tideTime = 12; beep(180, .5); say(`The tide turns to ${tide > 0 ? 'EBB' : 'FLOOD'}. Controls ${tide > 0 ? 'run normally' : 'are reversed'}.`); }
    if (attack) {
      attack.left -= dt;
      if (attack.left <= 0) {
        const n = attack.node; attack = null; threat++; flash = 1; beep(90, .5);
        base[n] = (base[n] + 1) % L.colors; say('A predator struck and disturbed a pigment.');
        if (threat >= 4) return end(false, 'Predator threat reached its maximum.');
      }
    } else if ((nextAttack -= dt) <= 0) {
      const exposed = base.map((_, i) => i).filter(i => !matched(i));
      nextAttack = 5;
      if (exposed.length) {
        attack = { node: exposed[Math.floor(Math.random() * exposed.length)], left: 6 };
        beep(150, .3); say('Eyes in the vines. Fix the watched node before the ring closes.');
      }
    }
  }
  hud();
}
function hud() {
  const items = [`Level ${level + 1}`, `Score ${score}`, `Time ${Math.ceil(time)}s`, `Energy ${energy}`,
    `Constellations ${index}/${L.patterns.length}`];
  if (level) items.push(`Tide ${tide > 0 ? 'EBB ⟳' : 'FLOOD ⟲'} ${Math.ceil(tideTime)}s`, `Threat ${'●'.repeat(threat)}${'○'.repeat(Math.max(0, 4 - threat))}`);
  const html = items.map(t => `<span>${t}</span>`).join('');
  if ($('hud').innerHTML !== html) $('hud').innerHTML = html;
  $('goal').textContent = portal ? 'Activate the sky portal.' : `Form ${pattern().name}: ${matches()}/${count()} nodes match.`;
}

/* ---------- Rendering ---------- */
function circle(x, y, r, fill, stroke, width = 3) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}
function text(s, x, y, size = 24, color = '#0b0b22') {
  ctx.fillStyle = color; ctx.font = `bold ${size}px Georgia`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function line(a, b, color, width, bend = 0) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo((a.x + b.x) / 2 + bend, (a.y + b.y) / 2 + bend, b.x, b.y); ctx.stroke();
}
function draw() {
  circle(400, 400, 400, '#0d1033');
  for (const [x, y, r] of motes) circle((x + clock * r * 4 * tide + 8000) % 800, y + Math.sin(clock + x) * 8, r, '#bfffe0aa');
  for (const [a, b] of pattern().edges) {
    const A = position(a), B = position(b), on = matched(a) && matched(b);
    line(A, B, '#1d8f62', 9, Math.sin(clock + a) * 14);
    if (on) { ctx.shadowColor = '#ffd45c'; ctx.shadowBlur = 18; line(A, B, '#ffd45c', 4, Math.sin(clock + a) * 14); ctx.shadowBlur = 0; }
  }
  // planisphere: rings and pigment lenses turn smoothly
  spin += (rot - spin) * .15;
  circle(400, 400, 160, '#1b1552', '#ffd978', 5);
  for (let r = 0; r < 3; r++) {
    ctx.setLineDash([8 + r * 9, 12]); ctx.lineDashOffset = (r % 2 ? 1 : -1) * clock * 14 * tide;
    circle(400, 400, 70 + r * 30, null, '#8b6dff99', 2);
  }
  ctx.setLineDash([]);
  L.wheel.forEach((w, i) => {
    const a = -Math.PI / 2 + (i + spin) * Math.PI * 2 / count();
    const x = 400 + Math.cos(a) * 128, y = 400 + Math.sin(a) * 128;
    circle(x, y, 20, '#efeaff', '#ffd978'); text('+' + w, x, y, 18);
  });
  if (portal) {
    for (let i = 8; i > 0; i--) {
      ctx.beginPath(); ctx.arc(400, 400, i * 12, clock * 3 + i, clock * 3 + i + 4.5);
      ctx.strokeStyle = COLORS[i % 5]; ctx.lineWidth = 7; ctx.stroke();
    }
    text('PORTAL', 400, 400, 24, '#fff');
  } else text(pattern().name, 400, 400, 20, '#ffd978');
  base.forEach((_, i) => {
    const p = position(i), c = pigment(i), ok = matched(i), t = pattern().target[i];
    ctx.shadowColor = COLORS[c]; ctx.shadowBlur = ok ? 35 : 10;
    circle(p.x, p.y, 38, COLORS[c], i === selected ? '#fff' : ok ? '#ffd45c' : '#27285c', 6);
    ctx.shadowBlur = 0;
    text(LETTERS[c], p.x, p.y, 30);
    const bx = p.x + (p.x - 400) * .2, by = p.y + (p.y - 400) * .2;
    circle(bx, by, 17, COLORS[t], '#fff', 2); text(LETTERS[t], bx, by, 18);
  });
  if (attack) {
    const p = position(attack.node);
    for (const s of [-1, 1]) {
      circle(p.x + s * 20, p.y - 48, 13, '#ff3b3b', '#2a0610');
      circle(p.x + s * 20, p.y - 48, 4, '#111');
    }
    ctx.beginPath(); ctx.arc(p.x, p.y, 50, -1.57, -1.57 + 6.283 * attack.left / 6);
    ctx.strokeStyle = '#ff3b3b'; ctx.lineWidth = 7; ctx.stroke();
  }
  if (drag && drag.moved) circle(drag.x, drag.y, 22, COLORS[pigment(drag.node)] + 'aa', '#fff');
  if (flash > 0) { circle(400, 400, 400, `rgba(255,40,70,${flash * .3})`); flash -= .04; }
}

/* ---------- Input and collision detection ---------- */
function point(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * 800 / r.width, y: (e.clientY - r.top) * 800 / r.height };
}
const hit = p => base.findIndex((_, i) => Math.hypot(p.x - position(i).x, p.y - position(i).y) < 48);
canvas.addEventListener('pointerdown', e => {
  if (state !== 'play') return;
  const p = point(e), n = hit(p);
  if (portal && Math.hypot(p.x - 400, p.y - 400) < 110) return end(true);
  if (n < 0 || e.button > 0) return;
  drag = { node: n, again: n === selected, sx: p.x, sy: p.y, ...p, moved: false };
  selected = n; canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => {
  if (!drag) return;
  Object.assign(drag, point(e));
  if (Math.hypot(drag.x - drag.sx, drag.y - drag.sy) > 15) drag.moved = true;
});
canvas.addEventListener('pointerup', e => {
  if (!drag || state !== 'play') return;
  const d = drag, n = hit(point(e)); drag = null;
  if (d.moved) { if (n >= 0 && n !== d.node) swap(d.node, n); }
  else if (d.again) shift(1);
});
canvas.addEventListener('pointercancel', () => { drag = null; });
canvas.addEventListener('contextmenu', e => {
  e.preventDefault();
  const n = hit(point(e));
  if (state === 'play' && n >= 0) { selected = n; shift(-1); }
});
const ACTIONS = {
  a: () => rotate(-1), arrowleft: () => rotate(-1), d: () => rotate(1), arrowright: () => rotate(1),
  w: () => shift(1), arrowup: () => shift(1), s: () => shift(-1), arrowdown: () => shift(-1), ' ': confirm
};
function press(k) {
  if (k === 'escape') return pause();
  if (k === 'r') { if (['play', 'pause', 'over'].includes(state)) load(level); return; }
  if (state === 'play' && ACTIONS[k]) ACTIONS[k]();
}
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (state === 'play' && ACTIONS[k]) { e.preventDefault(); if (document.activeElement) document.activeElement.blur(); }
  if (!(e.repeat && k === ' ')) press(k);
});
$('pad').addEventListener('click', e => { if (e.target.dataset.k) press(e.target.dataset.k); });
$('go').addEventListener('click', () => {
  if (state === 'pause') pause();
  else if (state === 'start') intro(0);
  else if (state === 'tutorial') load(0);
  else if (state === 'complete') intro(1);
  else if (state === 'intro') load(1);
  else if (state === 'over') load(level);
  else { bank = 0; intro(0); }
});

/* ---------- Animation loop ---------- */
let last = 0;
function loop(now) {
  const dt = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now;
  if (state !== 'pause') clock += dt;
  if (state === 'play') update(dt);
  draw();
  requestAnimationFrame(loop);
}
load(0); state = 'start';
overlay('Chameleon Planisphere', 'Deep in the chromatic jungle, the stars have lost their colours. Restore the constellations to open the sky portal.', 'Start game');
requestAnimationFrame(loop);