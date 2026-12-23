/* ============================================================
   الحديقة خلف باب الجمعية
   الأشجار والأغصان تُرسم بالبرمجة مرة واحدة، ثم توضع في عمق
   ثلاثي الأبعاد وتمر الكاميرا بينها بحسب التمرير.
   ============================================================ */
const Garden = (() => {
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const rng = seed => () => { // عشوائية ثابتة: الحديقة نفسها في كل زيارة
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const FOG = [233, 236, 211];
  const fogged = (c, a) => `rgb(${c.map((v, i) => Math.round(lerp(v, FOG[i], a))).join()})`;
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.ceil(w), height: Math.ceil(h) });

  /* ---------- هيكل شجرة أو غصن: فروع وأوراق لكل منها وقت ظهور ---------- */
  const LEAF = [['#163d2c', '#0f2e21'], ['#21543a', '#183f2c'], ['#2f6d45', '#235437'], ['#4a8650', '#386b40'], ['#6f9f56', '#567f45'], ['#94b768', '#769854']];
  function branch(T, R, x, y, a, bend, len, w, depth, t0, o) {
    const n = Math.max(6, Math.round(len / 16)), pts = [{ x, y, a }], ph = R() * 9;
    for (let i = 1; i <= n; i++) {
      const u = i / n, b = a + bend * u + .1 * Math.sin(u * 7 + ph);
      x += Math.cos(b) * len / n; y += Math.sin(b) * len / n; pts.push({ x, y, a: b });
    }
    const t1 = t0 + o.pace * (depth ? .8 : 1);
    T.wood.push({ pts, w, w1: depth >= o.depth ? .8 : w * .5, t0, t1 });
    if (depth < o.depth) {
      const kids = o.kids[depth];
      for (let i = 0; i < kids; i++) {
        const u = depth ? .28 + .72 * (i + R() * .6) / kids : .55 + .45 * i / (kids - 1), p = pts[Math.min(n, Math.round(u * n))];
        const s = i % 2 ? 1 : -1, spread = depth ? .5 + R() * .55 : .25 + .95 * Math.abs(i - (kids - 1) / 2) / ((kids - 1) / 2);
        const dir = depth ? p.a + s * spread : p.a + (i < (kids - 1) / 2 ? -1 : 1) * spread * (.85 + R() * .3);
        branch(T, R, p.x, p.y, dir, (R() - .5) * .5 + o.droop * Math.cos(dir), len * o.ratio[depth] * (.75 + R() * .45), w * .52, depth + 1, lerp(t0, t1, u), o);
      }
    }
    if (depth >= o.leafFrom) {
      const m = Math.round(len / o.gap);
      for (let i = 0; i <= m; i++) {
        const u = .15 + .85 * i / m, p = pts[Math.round(u * n)];
        T.leaves.push({ x: p.x + (R() - .5) * 16, y: p.y + (R() - .5) * 16, a: p.a + (i % 2 ? 1 : -1) * (.5 + R() * .7), s: o.leaf * (.7 + R() * .6), t: lerp(t0, t1, u) + .02, r: R() });
      }
    }
  }
  function shade(T) { // الضوء من أعلى اليسار
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const l of T.leaves) { x0 = Math.min(x0, l.x); x1 = Math.max(x1, l.x); y0 = Math.min(y0, l.y); y1 = Math.max(y1, l.y); }
    for (const w of T.wood) for (const p of w.pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    T.box = { x0: x0 - 50, x1: x1 + 50, y0: y0 - 50, y1: Math.max(y1, 0) + (T.flat ? 50 : 6) };
    for (const l of T.leaves) l.k = clamp(.6 - .3 * ((l.x - x0) / (x1 - x0) - .5) * 2 - .5 * ((l.y - y0) / (y1 - y0) - .42) * 2 + (l.r - .5) * .75);
    T.leaves.sort((a, b) => a.k - b.k);
    return T;
  }
  function tree(seed, big) {
    const R = rng(seed), T = { wood: [], leaves: [] };
    branch(T, R, 0, 0, -Math.PI / 2 + (R() - .5) * .12, (R() - .5) * .22, big ? 430 : 500 + R() * 130, big ? 48 : 31 + R() * 8, 0, 0,
      { depth: 3, kids: big ? [8, 5, 5] : [6, 4, 4], ratio: big ? [1.02, .55, .52] : [.6, .56, .52], pace: .26, droop: big ? .16 : .06, leafFrom: 2, gap: big ? 9 : 10, leaf: big ? 25 : 27 });
    return shade(T);
  }
  function hanging(seed, len) { // غصن أفقي تتدلى منه البطاقة، جذره عند 0 ويمتد يساراً
    const R = rng(seed), T = { wood: [], leaves: [], flat: true };
    branch(T, R, 0, 0, Math.PI + .16, -.34, len, 15, 0, 0, { depth: 2, kids: [11, 4], ratio: [.27, .55], pace: .4, droop: 0, leafFrom: 1, gap: 9, leaf: 27 });
    return shade(T);
  }

  const upper = new Path2D('M0 0C.2-.26.62-.3 1 .02.66.05.3.03 0 0Z'), lower = new Path2D('M0 0C.18.24.6.28 1 .02.66.03.3.02 0 0Z');
  function paint(g, T, p) {
    const q = p * 1.12;
    g.lineJoin = 'round';
    for (const w of T.wood) {
      const k = clamp((q - w.t0) / (w.t1 - w.t0)); if (!k) continue;
      const n = w.pts.length - 1, m = Math.max(1, Math.round(k * n)), thick = .4 + .6 * clamp((q - w.t0) / .7);
      const wd = i => lerp(w.w, w.w1, i / n) * thick * Math.sqrt(clamp((k * n - i + .4) / (n * .3))) * (w.t0 ? 1 : T.flat ? 1 - .55 * Math.exp(-i / 1.2) : 1 + 1.1 * Math.exp(-i / 1.6));
      const rib = (a, b, c) => {
        g.beginPath();
        for (let i = 0; i <= m; i++) { const r = w.pts[i], h = wd(i); g.lineTo(r.x - Math.sin(r.a) * h * a * -1, r.y - Math.cos(r.a) * h * a); }
        for (let i = m; i >= 0; i--) { const r = w.pts[i], h = wd(i); g.lineTo(r.x + Math.sin(r.a) * h * b, r.y - Math.cos(r.a) * h * b); }
        g.fillStyle = c; g.fill();
      };
      const L = Math.sin(w.pts[0].a) < -.7 ? -1 : Math.cos(w.pts[0].a) > 0 ? 1 : -1; // الجهة المضاءة
      rib(-1, 1, '#38281b');
      if (w.w > 3) { rib(-.2 * L, 1 * L, '#5a4230'); rib(.25 * L, .92 * L, '#7d6046'); rib(.55 * L, .82 * L, '#a08262'); }
      if (w.w > 14) { // ألياف اللحاء
        g.lineWidth = 1.2;
        for (let j = 0; j < 11; j++) {
          const u = j / 5.5 - .95; g.beginPath(); let on = 0;
          for (let i = 0; i <= m; i++) { const r = w.pts[i], h = wd(i) * (u + .06 * Math.sin(i * 1.1 + j)); if (Math.sin(i * .9 + j * 2.4) > -.35) { g[on ? 'lineTo' : 'moveTo'](r.x + Math.sin(r.a) * h, r.y - Math.cos(r.a) * h); on = 1; } else on = 0; }
          g.strokeStyle = j % 3 ? 'rgba(34,22,13,.55)' : 'rgba(214,184,146,.35)'; g.stroke();
        }
      }
    }
    const M = g.getTransform(), leaf = (l, s, dx, dy, a, b) => {
      const c = Math.cos(l.a) * s, d = Math.sin(l.a) * s;
      g.setTransform(M.a * c, M.d * d, -M.a * d, M.d * c, M.e + M.a * (l.x + dx), M.f + M.d * (l.y + dy));
      g.fillStyle = a; g.fill(upper); g.fillStyle = b; g.fill(lower);
    };
    const live = T.leaves.map(l => [l, ease(clamp((q - l.t - .02) / .12))]).filter(v => v[1] > 0);
    if (!T.flat) for (const [l, k] of live) if (l.r < .6) leaf(l, l.s * k * 1.35, 5, 14, '#1b4a35', '#163f2d'); // عمق التاج
    for (const [l, k] of live) { const c = LEAF[Math.min(5, l.k * 6 | 0)]; leaf(l, l.s * k, 0, 0, c[0], c[1]); }
    g.setTransform(M);
  }

  /* ---------- تحويل الرسم إلى صورة في الذاكرة مع نسخة بلون الضباب ---------- */
  function sprite(T, q, p = 1) {
    const b = T.box, c = canvas((b.x1 - b.x0) * q, (b.y1 - b.y0) * q), g = c.getContext('2d');
    g.setTransform(q, 0, 0, q, -b.x0 * q, -b.y0 * q); paint(g, T, p);
    const m = canvas(c.width / 3, c.height / 3), h = m.getContext('2d');
    h.drawImage(c, 0, 0, m.width, m.height); h.globalCompositeOperation = 'source-in'; h.fillStyle = `rgb(${FOG})`; h.fillRect(0, 0, m.width, m.height);
    return { c, m, x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0 };
  }
  function grass(seed, q) {
    const R = rng(seed), W = 340, H = 120, c = canvas(W * q, H * q), g = c.getContext('2d'); g.scale(q, q);
    for (let i = 0; i < 420; i++) {
      const x = 20 + R() * 300, dome = 1 - Math.pow((x - 170) / 165, 2), h = (22 + R() * 74) * Math.max(.25, dome), l = (R() - .5) * 46, y = H - R() * 8, t = i / 420 * .6 + R() * .4;
      g.beginPath(); g.moveTo(x - 2, y); g.quadraticCurveTo(x, y - h * .6, x + l, y - h); g.quadraticCurveTo(x + 3, y - h * .5, x + 2.4, y); g.fillStyle = LEAF[clamp(t * 6 | 0, 0, 5)][R() < .5 ? 0 : 1]; g.fill();
    }
    g.globalCompositeOperation = 'destination-out'; const d = g.createLinearGradient(0, H - 26, 0, H); d.addColorStop(0, 'rgba(0,0,0,0)'); d.addColorStop(1, '#000'); g.fillStyle = d; g.fillRect(0, H - 26, W, 26);
    const m = canvas(c.width / 2, c.height / 2), h = m.getContext('2d');
    h.drawImage(c, 0, 0, m.width, m.height); h.globalCompositeOperation = 'source-in'; h.fillStyle = `rgb(${FOG})`; h.fillRect(0, 0, m.width, m.height);
    return { c, m, x: -W / 2, y: -H, w: W, h: H };
  }

  /* ---------- المشهد ---------- */
  class Scene {
    constructor(cv) { this.cv = cv; this.g = cv.getContext('2d'); }
    build(phone) {
      const q = phone ? .62 : .85;
      this.trees = [3, 11, 24, 37, 58].map(s => sprite(tree(s), q));
      this.limb = [5, 16].map(s => sprite(hanging(s, 640), phone ? 1.1 : 1.35));
      this.tufts = [1, 2, 3].map(s => grass(s, q * 1.3));
      const T = tree(91, true); this.grand = [.34, .5, .66, .82, 1].map(p => sprite(T, phone ? .5 : .7, p));
      const R = rng(8); this.ridge = [[96, 0], [66, 1], [40, 2]].map(([h, n]) => { const a = R() * 9, b = R() * 9; return Array.from({ length: 81 }, (_, i) => h * (.35 + Math.abs(Math.sin(i * .085 + a)) * .75 + Math.abs(Math.sin(i * .21 + b)) * .3 + R() * .03)); });
    }
    /* stations: مواضع البطاقات، end: موضع الشجرة الكبرى */
    plan(stations, end, phone) {
      const R = rng(33), k = phone ? .8 : 1; this.items = []; this.end = end;
      for (let z = 60; z < end; z += 330) for (const s of [-1, 1]) {
        const wide = z > end - 2500 ? 520 : 0, zz = z + R() * 150;   // ساحة مفتوحة حول الشجرة الكبرى
        if (z > end - 150) continue;
        if (stations.some(t => t.side === s && zz > t.z - 520 && zz < t.z + 60)) continue; // مساحة مفتوحة أمام البطاقة
        this.items.push({ z: zz, x: s * (500 + R() * 130 + wide) * k, i: R() * 5 | 0, s: .82 + R() * .42, flip: R() < .5 });
        if (R() < .7) this.items.push({ z: z + R() * 200, x: s * (1050 + R() * 700 + wide) * k, i: R() * 5 | 0, s: .95 + R() * .5, flip: R() < .5 });
      }
      for (let z = 0; z < end + 900; z += 46) for (const s of [-1, 1]) this.items.push({ z: z + R() * 60, x: s * (225 + Math.pow(R(), 2) * 190) * k, tuft: R() * 3 | 0, s: .34 + R() * .42, flip: R() < .5 });
      stations.forEach((t, n) => { this.items.push({ z: t.z + 60, x: t.side * t.root, i: n % 5, s: 1.12, flip: t.side < 0 }); this.items.push({ z: t.z + 6, limb: n % 2, st: t }); });
      this.items.push({ z: end, x: 0, grand: true, s: 1 });
      this.items.sort((a, b) => b.z - a.z);
      this.path = k * 205;
    }
    size(w, h, dpr) { this.w = w; this.h = h; this.r = dpr; this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr); }
    /* v: {z, cx, hy, f, grow} */
    draw(v) {
      const { g, w, h } = this, { z: cam, cx, hy, f } = v, H = 175, P = this.path;
      g.setTransform(this.r, 0, 0, this.r, 0, 0);
      // السماء والضوء
      let s = g.createLinearGradient(0, 0, 0, hy); s.addColorStop(0, '#b9d2bd'); s.addColorStop(.55, '#dfe8cc'); s.addColorStop(1, '#fbf6df');
      g.fillStyle = s; g.fillRect(0, 0, w, hy + 1);
      // جبال رجال ألمع في الأفق
      const mk = Math.max(w, h) / 80 * 1.15, ms = Math.max(.6, h / 700) * (f / 760);
      this.ridge.forEach((r, n) => { g.beginPath(); g.moveTo(0, hy + 2); r.forEach((y, i) => g.lineTo(cx + (i - 40) * mk, hy - y * ms * 1.5)); g.lineTo(w, hy + 2); g.closePath(); g.fillStyle = ['#d3dfc4', '#c3d3b6', '#b2c6a8'][n]; g.fill(); });
      // الأرض
      s = g.createLinearGradient(0, hy, 0, h); s.addColorStop(0, '#d9e2bd'); s.addColorStop(.12, '#a9bf88'); s.addColorStop(.45, '#6d9356'); s.addColorStop(1, '#3f7043');
      g.fillStyle = s; g.fillRect(0, hy, w, h - hy);
      // ممر الحجر: ألواح تمر تحت الكاميرا
      const row = 118, first = Math.floor((cam + 70) / row), sy = d => hy + H * f / d;
      g.beginPath(); g.moveTo(cx - P * f / 4200, sy(4200)); g.lineTo(cx + P * f / 4200, sy(4200)); g.lineTo(cx + P * f / 60, sy(60)); g.lineTo(cx - P * f / 60, sy(60)); g.closePath();
      g.fillStyle = '#a99a78'; g.fill();
      for (let i = first + 32; i >= first; i--) {
        const a = Math.max(i * row + 5 - cam, 40), b = (i + 1) * row - 5 - cam; if (b <= 42) continue;
        const R = rng(i * 7 + 3), fa = Math.pow(clamp((b - 350) / 3400), .7), cut = [-1, -.5 + (R() - .5) * .34, .06 + (R() - .5) * .3, .56 + (R() - .5) * .26, 1];
        for (let j = 0; j < 4; j++) {
          const t = R(), l = cut[j] * P + 5, r = cut[j + 1] * P - 5;
          g.beginPath(); g.moveTo(cx + l * f / b, sy(b)); g.lineTo(cx + r * f / b, sy(b)); g.lineTo(cx + r * f / a, sy(a)); g.lineTo(cx + l * f / a, sy(a)); g.closePath();
          g.fillStyle = fogged([206 + t * 26, 194 + t * 24, 160 + t * 26], fa); g.fill();
        }
        if (R() < .8 && b > 150) { // ظلال الأوراق على الممر
          g.fillStyle = `rgba(70,84,48,${.15 * (1 - fa)})`; g.beginPath();
          for (let n = 0; n < 9; n++) { const x = (R() - .5) * 2 * P, d = lerp(a, b, R()), q = 9 + R() * 24, X = cx + x * f / d, Y = sy(d); g.moveTo(X + q * f / d, Y); g.ellipse(X, Y, q * f / d, q * .8 * f / d * H / d, 0, 0, 7); }
          g.fill();
        }
      }
      // وهج عند نهاية الطريق
      s = g.createRadialGradient(cx, hy, 0, cx, hy, Math.max(w, h) * .55 * f / 760); s.addColorStop(0, 'rgba(255,250,226,.95)'); s.addColorStop(.35, 'rgba(255,248,218,.4)'); s.addColorStop(1, 'rgba(255,248,218,0)');
      g.fillStyle = s; g.fillRect(0, 0, w, h);
      // الأشجار من البعيد إلى القريب
      for (const o of this.items) {
        const d = o.z - cam; if (d < 90 || d > (o.tuft !== undefined ? 2600 : 4300)) continue;
        const k = f / d, near = o.tuft !== undefined ? clamp((d - 90) / 170) : o.limb !== undefined ? clamp((d - 260) / 260) : clamp((d - 330) / 330), far = clamp(((o.tuft !== undefined ? 2600 : 4300) - d) / 700);
        let S, x, y, sc, fog = Math.pow(clamp((d - 420) / 3300), .72) * .93;
        if (o.limb !== undefined) { S = this.limb[o.limb]; x = o.st.root * o.st.side; y = o.st.y; sc = k * o.st.scale; }
        else { S = o.grand ? null : o.tuft !== undefined ? this.tufts[o.tuft] : this.trees[o.i]; x = o.x; y = H; sc = k * o.s; }
        const X = cx + x * k, Y = hy + (o.limb !== undefined ? y : H) * k;
        if (o.grand) {
          const n = this.grand.length - 1, q = clamp(v.grow) * n, i = Math.min(n - 1, q | 0); fog *= .32;
          this.put(this.grand[i], X, Y, sc, 1, far, fog); if (q > i) this.put(this.grand[i + 1], X, Y, sc, 1, far * ease(q - i), fog);
          continue;
        }
        // الأشجار تكبر كلما اقتربت منها
        const gr = o.tuft !== undefined ? 1 : lerp(.42, 1, ease(clamp((3300 - d) / 1900)));
        this.put(S, X, Y, sc * gr, o.limb !== undefined ? o.st.side : o.flip ? -1 : 1, near * far, fog);
      }
      // ضوء الصباح ينسكب بين الأشجار
      s = g.createRadialGradient(cx, hy - h * .12, 0, cx, hy - h * .12, Math.max(w, h) * .6); s.addColorStop(0, 'rgba(255,248,214,.36)'); s.addColorStop(.4, 'rgba(255,246,208,.1)'); s.addColorStop(1, 'rgba(255,246,208,0)');
      g.fillStyle = s; g.fillRect(0, 0, w, h);
    }
    put(S, X, Y, s, flip, a, fog) {
      const W = S.w * s, H = S.h * s, l = flip > 0 ? X + S.x * s : X - (S.x + S.w) * s;
      if (a <= .01 || l > this.w || l + W < 0) return;
      const { g, r } = this;
      if (flip > 0) g.setTransform(r, 0, 0, r, l * r, (Y + S.y * s) * r); else g.setTransform(-r, 0, 0, r, (l + W) * r, (Y + S.y * s) * r);
      g.globalAlpha = a; g.drawImage(S.c, 0, 0, W, H);
      if (fog > .02) { g.globalAlpha = a * fog; g.drawImage(S.m, 0, 0, W, H); }
      g.globalAlpha = 1; g.setTransform(r, 0, 0, r, 0, 0);
    }
  }
  return { Scene, clamp, lerp, ease, hanging, sprite };
})();
