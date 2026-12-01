// Mannequin 3D sur un canvas 2D : squelette articulé piloté par des angles, matériel, caméra orbitale.
// Une pose : { pitch, lean, arm:{sf,sa,ef,eh}, armL, armR, leg:{hf,ha,kf,af}, legL, legR } en degrés.
// sf flexion de l'épaule (bras vers l'avant), sa abduction (bras sur le côté), ef flexion du coude, eh direction du pli du coude
// (lettres f b u d i o : avant, arrière, haut, bas, intérieur, extérieur). hf flexion de hanche, ha abduction, kf genou, af pointe de pied.
// pitch incline tout le corps (90 : face au sol, -90 : allongé sur le dos), lean penche le buste depuis les hanches.

const R = Math.PI / 180;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(...a);
const unit = a => { const l = len(a) || 1; return mul(a, 1 / l); };
// Rotation de v autour de l'axe k (Rodrigues).
function rot(v, axis, deg) {
  const k = unit(axis), a = deg * R, c = Math.cos(a), s = Math.sin(a);
  return add(add(mul(v, c), mul(cross(k, v), s)), mul(k, dot(k, v) * (1 - c)));
}
const frame = (x, y, z) => ({ x, y, z });
const rotFrame = (f, axis, deg) => frame(rot(f.x, axis, deg), rot(f.y, axis, deg), rot(f.z, axis, deg));

// Longueurs en mètres, pour 1,78 m.
const L = { hip: 0.1, thigh: 0.44, shin: 0.43, spine: 0.5, sh: 0.19, uarm: 0.3, farm: 0.27, neck: 0.12, head: 0.11 };

function arm(T, chest, side, p) {
  const sh = add(chest, mul(T.x, side * L.sh));
  let u = rot(mul(T.y, -1), T.z, side * (p.sa || 0));
  u = rot(u, T.x, -(p.sf || 0));
  const hint = [...(p.eh || 'f')].reduce((h, c) => add(h, { f: T.z, b: mul(T.z, -1), u: T.y, d: mul(T.y, -1), i: mul(T.x, -side), o: mul(T.x, side) }[c] || [0, 0, 0]), [0, 0, 0]);
  let ax = cross(u, hint); if (len(ax) < 1e-3) ax = T.x;
  const f = rot(u, ax, p.ef || 0);
  const el = add(sh, mul(u, L.uarm)), wr = add(el, mul(f, L.farm));
  return { sh, el, wr, hand: add(wr, mul(f, 0.06)) };
}
function leg(P, pelvis, side, p) {
  const hip = add(pelvis, mul(P.x, side * L.hip));
  let t = rot(mul(P.y, -1), P.z, side * (p.ha || 0));
  t = rot(t, P.x, -(p.hf || 0));
  const s = rot(t, P.x, p.kf || 0), ft = unit(rot(s, P.x, -(90 - (p.af || 0))));
  const kn = add(hip, mul(t, L.thigh)), an = add(kn, mul(s, L.shin));
  return { hip, kn, an, heel: add(an, mul(ft, -0.05)), toe: add(an, mul(ft, 0.17)) };
}

// Squelette en coordonnées monde : x à droite, y en haut, z vers l'avant du corps.
export function skeleton(pose, base = {}) {
  let P = rotFrame(frame([1, 0, 0], [0, 1, 0], [0, 0, 1]), [1, 0, 0], pose.pitch || 0);
  const T = rotFrame(P, P.x, pose.lean || 0);
  let pelvis = [0, 0, 0];
  const chest = add(pelvis, mul(T.y, L.spine)), head = add(chest, mul(T.y, L.neck + L.head));
  const A = { L: arm(T, chest, -1, { ...pose.arm, ...pose.armL }), R: arm(T, chest, 1, { ...pose.arm, ...pose.armR }) };
  const G = { L: leg(P, pelvis, -1, { ...pose.leg, ...pose.legL }), R: leg(P, pelvis, 1, { ...pose.leg, ...pose.legR }) };
  const sk = { P, T, pelvis, chest, head, A, G };
  // Recalage : pieds au sol, mains sur la barre, bassin ou buste sur un point fixe.
  const hands = mul(add(A.L.hand, A.R.hand), 0.5);
  const feet = base.foot ? [G[base.foot].heel, G[base.foot].toe] : [G.L.heel, G.L.toe, G.R.heel, G.R.toe];
  let shift = [0, 0, 0];
  const m = base.mode || 'stand';
  if (m === 'stand') shift = [0, 0.04 - Math.min(...feet.map(p => p[1])), 0];
  else if (m === 'floor') shift = [0, 0.05 - Math.min(...allPoints(sk).map(p => p[1])), 0];
  else if (m === 'hang' || m === 'dips') { const y = m === 'hang' ? 2.3 : 1.2; shift = [0, y - hands[1], -hands[2]]; }
  else if (m === 'fixed') shift = sub(base.at, pelvis);
  else if (m === 'chest') shift = sub(base.at, chest);
  return move(sk, shift);
}
function allPoints(sk) { return [sk.pelvis, sk.chest, sk.head, ...['L', 'R'].flatMap(s => [...Object.values(sk.A[s]), ...Object.values(sk.G[s])])]; }
function move(sk, d) {
  const m = p => add(p, d), mm = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, m(v)]));
  return { ...sk, pelvis: m(sk.pelvis), chest: m(sk.chest), head: m(sk.head), A: { L: mm(sk.A.L), R: mm(sk.A.R) }, G: { L: mm(sk.G.L), R: mm(sk.G.R) } };
}

// Interpolation de deux poses (les lettres eh viennent de la seconde).
function lerpPose(a, b, t) {
  const o = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k], y = b[k];
    if (typeof (x ?? y) === 'number') o[k] = (x ?? 0) + ((y ?? 0) - (x ?? 0)) * t;
    else if (typeof (x ?? y) === 'object') o[k] = lerpPose(x || {}, y || {}, t);
    else o[k] = t < 0.5 ? x ?? y : y ?? x;
  }
  return o;
}
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

// Primitives à dessiner : capsules (segments épais), sphères, faces de boîtes.
function body(sk, hl) {
  const on = k => hl.includes(k), out = [];
  const cap = (a, b, r, part) => out.push({ k: 'c', a, b, r, hl: on(part) });
  const bodyHl = on('torso');
  cap(sk.pelvis, sk.chest, 0.13, 'torso');
  cap(add(sk.chest, mul(sk.T.x, -L.sh)), add(sk.chest, mul(sk.T.x, L.sh)), 0.075, on('shoulder') ? 'shoulder' : 'torso');
  cap(add(sk.pelvis, mul(sk.P.x, -L.hip)), add(sk.pelvis, mul(sk.P.x, L.hip)), 0.09, bodyHl ? 'torso' : 'hips');
  cap(sk.chest, add(sk.chest, mul(sk.T.y, L.neck)), 0.05, 'neck');
  out.push({ k: 's', c: sk.head, r: L.head, hl: false });
  for (const s of ['L', 'R']) {
    const a = sk.A[s], g = sk.G[s];
    cap(a.sh, a.el, 0.055, 'uarm'); cap(a.el, a.wr, 0.045, 'farm'); out.push({ k: 's', c: a.hand, r: 0.045, hl: false });
    out.push({ k: 's', c: a.sh, r: 0.07, hl: on('shoulder') });
    cap(g.hip, g.kn, 0.075, 'thigh'); cap(g.kn, g.an, 0.055, 'shin'); cap(g.heel, g.toe, 0.04, 'foot');
  }
  return out;
}
function boxFaces(c, size, pitch = 0, col = 'bench') {
  const [w, h, d] = size.map(v => v / 2), out = [];
  const V = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => add(c, rot([x * w, y * h, z * d], [1, 0, 0], pitch)))));
  // Indices : bit 2 = x, bit 1 = y, bit 0 = z.
  for (const f of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]) out.push({ k: 'f', v: f.map(i => V[i]), col });
  return out;
}
function equipment(sk, eq) {
  const out = [];
  const bar = (a, b, r = 0.018, col = 'metal') => out.push({ k: 'c', a, b, r, col });
  for (const e of eq) {
    if (e.t === 'bench') {
      const [x, z] = e.at || [0, 0], l = e.len || 1.2, h = e.h || 0.45;
      out.push(...boxFaces([x, h - 0.04, z], [0.3, 0.08, l], 0, 'pad'));
      for (const dz of [-l / 2 + 0.12, l / 2 - 0.12]) out.push(...boxFaces([x, (h - 0.08) / 2, z + dz], [0.06, h - 0.08, 0.06], 0, 'frame'));
    } else if (e.t === 'pullup') {
      bar([-0.65, 2.3, 0], [0.65, 2.3, 0], 0.02);
      bar([-0.65, 2.3, 0], [-0.65, 2.3, -0.25], 0.03, 'frame'); bar([0.65, 2.3, 0], [0.65, 2.3, -0.25], 0.03, 'frame');
    } else if (e.t === 'dips') {
      for (const x of [-0.27, 0.27]) { bar([x, 1.2, -0.3], [x, 1.2, 0.3], 0.025); bar([x, 0, -0.3], [x, 1.2, -0.3], 0.03, 'frame'); bar([x, 0, 0.3], [x, 1.2, 0.3], 0.03, 'frame'); }
    } else if (e.t === 'db') {
      for (const s of e.side ? [e.side] : ['L', 'R']) {
        const c = sk.A[s].hand, ax = unit(e.axis === 'z' ? sk.T.z : e.axis === 'y' ? sk.T.y : sk.T.x);
        bar(add(c, mul(ax, -0.12)), add(c, mul(ax, 0.12)), 0.016);
        out.push({ k: 'c', a: add(c, mul(ax, -0.15)), b: add(c, mul(ax, -0.09)), r: 0.06, col: 'plate' });
        out.push({ k: 'c', a: add(c, mul(ax, 0.09)), b: add(c, mul(ax, 0.15)), r: 0.06, col: 'plate' });
      }
    } else if (e.t === 'db1') { // un haltère tenu à deux mains
      const c = mul(add(sk.A.L.hand, sk.A.R.hand), 0.5), ax = unit(sub(sk.A.L.el, sk.A.L.wr));
      bar(add(c, mul(ax, -0.1)), add(c, mul(ax, 0.1)), 0.018);
      out.push({ k: 'c', a: add(c, mul(ax, 0.08)), b: add(c, mul(ax, 0.15)), r: 0.08, col: 'plate' });
      out.push({ k: 'c', a: add(c, mul(ax, -0.15)), b: add(c, mul(ax, -0.08)), r: 0.08, col: 'plate' });
    } else if (e.t === 'bb') {
      const a = sk.A.L.hand, b = sk.A.R.hand, ax = unit(sub(b, a)), m = mul(add(a, b), 0.5);
      bar(add(m, mul(ax, -1)), add(m, mul(ax, 1)), 0.016);
      for (const k of [-1, 1]) out.push({ k: 'c', a: add(m, mul(ax, k * 0.78)), b: add(m, mul(ax, k * 0.86)), r: 0.2, col: 'plate' });
    } else if (e.t === 'cable') {
      const to = e.to;
      bar([to[0], 0, to[2]], [to[0], Math.max(to[1], 0.3) + 0.15, to[2]], 0.04, 'frame');
      out.push({ k: 's', c: to, r: 0.05, col: 'metal' });
      for (const s of e.side ? [e.side] : ['L', 'R']) out.push({ k: 'l', a: sk.A[s].hand, b: e.to2 && s === 'L' ? e.to2 : to });
      if (e.to2) { bar([e.to2[0], 0, e.to2[2]], [e.to2[0], e.to2[1] + 0.15, e.to2[2]], 0.04, 'frame'); out.push({ k: 's', c: e.to2, r: 0.05, col: 'metal' }); }
    } else if (e.t === 'pelvisDb') { // haltère posé sur les hanches (hip thrust)
      const c = add(sk.pelvis, mul(sk.P.z, 0.12));
      bar(add(c, mul(sk.P.x, -0.2)), add(c, mul(sk.P.x, 0.2)), 0.016);
      for (const k of [-1, 1]) out.push({ k: 'c', a: add(c, mul(sk.P.x, k * 0.16)), b: add(c, mul(sk.P.x, k * 0.22)), r: 0.07, col: 'plate' });
    } else if (e.t === 'handles') { // poignées de pompes sous les mains
      for (const s of ['L', 'R']) { const h = sk.A[s].hand; out.push(...boxFaces([h[0], 0.05, h[2]], [0.1, 0.1, 0.16], 0, 'frame')); }
    } else if (e.t === 'feetPlate') { // plateau de presse contre les pieds
      const f = ['L', 'R'].flatMap(s => [sk.G[s].heel, sk.G[s].toe]), c = mul(f.reduce(add), 1 / 4);
      out.push(...boxFaces(add(c, rot([0, 0, 0.05], [1, 0, 0], e.pitch)), [0.6, 0.45, 0.05], e.pitch, 'frame'));
    } else if (e.t === 'box') out.push(...boxFaces(e.c, e.s, e.pitch || 0, e.col || 'pad'));
  }
  return out;
}

const COL = {
  body: [176, 196, 216], hl: [0, 212, 255], pad: [14, 74, 138], frame: [58, 72, 98], metal: [170, 184, 204], plate: [40, 52, 74],
};
const shade = (c, k) => `rgb(${c.map(v => Math.round(Math.min(255, v * k))).join(',')})`;

// Monte une animation dans un canvas. Renvoie { stop }.
export function mount(canvas, ex, { onPhase, fixed } = {}) {
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const base = ex.base || {}, eq = ex.eq || [], hl = ex.hl || [];
  const A = ex.a, B = ex.b || ex.a;
  const tempo = ex.tempo || [1, 0.4, 2, 0.6]; // effort, maintien, retour contrôlé, pause
  const total = tempo.reduce((a, b) => a + b);
  // Cadrage calculé une fois sur les deux positions extrêmes.
  const pts = [A, B].flatMap(p => { const sk = skeleton(p, base); return [...allPoints(sk), ...equipment(sk, eq).flatMap(e => e.v || [e.a, e.b, e.c].filter(Boolean))]; });
  pts.push([0, 0, 0]);
  const lo = [0, 1, 2].map(i => Math.min(...pts.map(p => p[i]))), hi = [0, 1, 2].map(i => Math.max(...pts.map(p => p[i])));
  const target = mul(add(lo, hi), 0.5), radius = len(sub(hi, lo)) / 2 + 0.1;
  let yaw = ex.yaw ?? 35, pitch = 12, drag = null, idle = 0, raf = 0, t0 = performance.now(), lastPhase = -1;

  function project(p, W, H, cy, sy, cp, sp, scale) {
    let [x, y, z] = sub(p, target);
    [x, z] = [x * cy - z * sy, x * sy + z * cy];
    [y, z] = [y * cp - z * sp, y * sp + z * cp];
    const f = 4.2 / (4.2 - z * 0.9);
    return [W / 2 + x * f * scale, H / 2 - y * f * scale, z, f];
  }
  function draw(now) {
    const dpr = devicePixelRatio || 1, W = canvas.clientWidth, H = canvas.clientHeight;
    if (!W) return;
    if (canvas.width !== Math.round(W * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    // Temps du mouvement : effort (ease), maintien, retour lent, pause.
    let s = ((now - t0) / 1000) % total, t, ph;
    if (s < tempo[0]) { t = ease(s / tempo[0]); ph = 0; }
    else if ((s -= tempo[0]) < tempo[1]) { t = 1; ph = 1; }
    else if ((s -= tempo[1]) < tempo[2]) { t = 1 - ease(s / tempo[2]); ph = 2; }
    else { t = 0; ph = 3; }
    if (fixed != null) t = fixed;
    if (ph !== lastPhase) { lastPhase = ph; onPhase?.(ph, tempo[ph]); }
    if (!drag && !reduce && now - idle > 2500) yaw += 0.08; // rotation lente quand on ne touche pas
    const sk = skeleton(lerpPose(A, B, t), base);
    const cy = Math.cos(yaw * R), sy = Math.sin(yaw * R), cp = Math.cos(pitch * R), sp = Math.sin(pitch * R);
    const scale = Math.min(W, H) * 0.47 / radius;
    const P = p => project(p, W, H, cy, sy, cp, sp, scale);

    // Sol : ombre et cercles.
    const gc = [sk.pelvis[0], 0, sk.pelvis[2]];
    for (const [r, a] of [[0.9, 0.10], [0.6, 0.16]]) {
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) { const q = P([gc[0] + Math.cos(i / 40 * 2 * Math.PI) * r, 0, gc[2] + Math.sin(i / 40 * 2 * Math.PI) * r]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
      ctx.strokeStyle = `rgba(0,212,255,${a})`; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.beginPath();
    for (let i = 0; i <= 30; i++) { const q = P([gc[0] + Math.cos(i / 30 * 2 * Math.PI) * 0.45, 0, gc[2] + Math.sin(i / 30 * 2 * Math.PI) * 0.3]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fill();

    const prims = [...equipment(sk, eq), ...body(sk, hl)].map(o => {
      if (o.k === 'f') { const v = o.v.map(P); return { ...o, pv: v, z: v.reduce((a, q) => a + q[2], 0) / v.length }; }
      if (o.k === 's') { const c = P(o.c); return { ...o, pc: c, z: c[2] }; }
      const a = P(o.a), b = P(o.b); return { ...o, pa: a, pb: b, z: (a[2] + b[2]) / 2 };
    }).sort((a, b) => a.z - b.z);

    for (const o of prims) {
      const near = 0.78 + 0.22 * Math.max(-1, Math.min(1, o.z / radius)); // plus clair au premier plan
      if (o.k === 'f') {
        const [a, b, c] = o.pv, area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        if (area <= 0) continue; // face cachée
        const n = unit(cross(sub(o.v[1], o.v[0]), sub(o.v[2], o.v[0]))), light = 0.55 + 0.45 * Math.max(0, dot(n, unit([-0.3, 1, 0.5])));
        ctx.beginPath(); o.pv.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath();
        ctx.fillStyle = shade(COL[o.col], light * near); ctx.fill();
        ctx.strokeStyle = 'rgba(0,212,255,.12)'; ctx.lineWidth = 0.6; ctx.stroke();
        continue;
      }
      if (o.k === 'l') { ctx.beginPath(); ctx.moveTo(o.pa[0], o.pa[1]); ctx.lineTo(o.pb[0], o.pb[1]); ctx.strokeStyle = 'rgba(230,237,243,.55)'; ctx.lineWidth = 1.2; ctx.stroke(); continue; }
      const col = o.col ? COL[o.col] : o.hl ? COL.hl : COL.body;
      if (o.k === 's') {
        const [x, y, , f] = o.pc, r = o.r * f * scale;
        const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
        g.addColorStop(0, shade(col, 1.15 * near)); g.addColorStop(1, shade(col, 0.55 * near));
        ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fillStyle = g; ctx.fill();
        continue;
      }
      const w = o.r * 2 * scale * (o.pa[3] + o.pb[3]) / 2;
      ctx.lineCap = 'round';
      if (o.hl) { ctx.shadowColor = 'rgba(0,212,255,.55)'; ctx.shadowBlur = 14; }
      ctx.beginPath(); ctx.moveTo(o.pa[0], o.pa[1]); ctx.lineTo(o.pb[0], o.pb[1]);
      ctx.strokeStyle = shade(col, 0.5 * near); ctx.lineWidth = w + 1.5; ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = shade(col, 0.88 * near); ctx.lineWidth = w; ctx.stroke();
      // Reflet décalé vers la lumière (haut gauche) : donne le volume.
      const dx = -w * 0.16, dy = -w * 0.16;
      ctx.beginPath(); ctx.moveTo(o.pa[0] + dx, o.pa[1] + dy); ctx.lineTo(o.pb[0] + dx, o.pb[1] + dy);
      ctx.strokeStyle = shade(col, 1.22 * near); ctx.lineWidth = w * 0.35; ctx.stroke();
    }
  }
  function loop(now) {
    if (!canvas.isConnected) return;
    draw(now); raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);

  canvas.style.touchAction = 'none';
  canvas.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, yaw, pitch }; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => { if (!drag) return; yaw = drag.yaw - (e.clientX - drag.x) * 0.5; pitch = Math.max(-10, Math.min(60, drag.pitch + (e.clientY - drag.y) * 0.3)); };
  canvas.onpointerup = canvas.onpointercancel = () => { drag = null; idle = performance.now(); };
  canvas.ondblclick = () => { yaw = ex.yaw ?? 35; pitch = 12; };
  return { stop: () => cancelAnimationFrame(raf) };
}
