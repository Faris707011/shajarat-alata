/* ============================================================
   حركة الكاميرا (GSAP ScrollTrigger) والبطاقات واللوحات
   ============================================================ */
(() => {
  gsap.registerPlugin(ScrollTrigger);
  const $ = id => document.getElementById(id);
  const { Scene, clamp, lerp, ease } = Garden;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const icon = n => `<svg class="icon" viewBox="0 0 48 48" aria-hidden="true">${ICONS[n]}</svg>`;
  const VEINS = '<svg class="veins" viewBox="0 0 350 230" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0C110 60 240 150 350 230M60 34C90 16 130 6 170 4M118 70C160 40 220 26 270 26M182 112C226 82 290 74 350 82M250 160C280 140 320 136 350 142M84 48C74 90 76 130 92 170M146 88C132 132 136 180 154 222M214 134C204 166 208 200 220 230"/></svg>';

  /* ---------- البطاقات ومسار التنقل ---------- */
  const signs = BRANCHES.map((b, i) => {
    const side = i % 2 ? -1 : 1, box = document.createElement('div'); // الأولى إلى اليمين
    box.className = 'sign'; box.id = b.id; box.style.zIndex = 50 - i;
    box.innerHTML = `<svg class="cords" viewBox="0 0 100 86" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="M24 0C23 30 25 60 24 86M76 0C77 30 75 60 76 86"/></svg>
      <button class="card ${b.tone} ${side < 0 ? 'left' : ''}" data-open="${b.id}" aria-haspopup="dialog">${VEINS}
        <span class="card-in"><span class="row">${icon(b.icon)}<h3>${b.title}</h3></span><p>${b.short}</p><span class="more">افتح الغصن</span></span></button>`;
    $('signs').appendChild(box);
    return { b, side, box, card: box.querySelector('.card') };
  });
  const stem = $('stem');
  BRANCHES.forEach(b => stem.insertAdjacentHTML('beforeend', `<button data-go="${b.id}" aria-label="${b.title}"><svg viewBox="0 0 24 22"><path d="M0 22C0 8 9 1 24 0 23 14 14 22 0 22Z"/></svg><span>${b.title}</span></button>`));
  const buds = [...stem.querySelectorAll('button')];

  /* ---------- القياسات ---------- */
  // موضع الباب داخل صورة المبنى (نسبة من الصورة الأصلية 4:3)
  const DOOR = { x0: .31193, x1: .48463, y0: .53406, y1: .7607 };
  const FIRST = 2300, STEP = 1650, stage = $('stage'), photo = $('photo'), door = $('door'), front = $('front'), closing = $('closing');
  const leaves = door.querySelectorAll('.leaf');
  const scene = new Scene($('garden'));
  const st = { k: 0, open: 0, z: -500, grow: 0, end: 0, bloom: 0 };
  let W, H, F, D, phone, ph, tl, dirty = false, built = null;

  function layout() {
    W = stage.clientWidth; H = stage.clientHeight; phone = W < 700;
    const tall = W < H;
    F = tall ? H * .8 : Math.max(H * .86, 520);
    D = F / (tall ? clamp(W / 560, 1, 1.35) : clamp(H / 880, 1, 1.4)); // بُعد البطاقة عند التوقف: أقرب على الشاشات الكبيرة
    // صورة المبنى: العرض كامل على الكمبيوتر، والمدخل والشعار في الوسط على الجوال
    const pw = tall ? Math.max(W, Math.min(W * 2.56, H * 1.16)) : W, pH = pw * .75, vh = innerHeight;
    const base = tall ? vh * .735 : clamp(pH * .605 + 8, vh * .76, vh * .95);
    ph = { w: pw, h: pH, x: tall ? W / 2 - pw * .318 : 0, y: base - pH * .82 };
    Object.assign(photo.style, { width: pw + 'px', height: pH * 1.6 + 'px' });
    const d = { x: DOOR.x0 * pw, y: pH * (.6 + DOOR.y0), w: (DOOR.x1 - DOOR.x0) * pw, h: (DOOR.y1 - DOOR.y0) * pH };
    Object.assign(door.style, { left: d.x + 'px', top: d.y + 'px', width: d.w + 'px', height: d.h + 'px' });
    // فتحة الباب في الصورة
    const X = u => (d.x + d.w * u).toFixed(1), Y = u => (d.y + d.h * u).toFixed(1), fh = (pH * 1.6).toFixed(1);
    photo.firstElementChild.style.clipPath = `path(evenodd,"M0 0H${pw}V${fh}H0ZM${X(.045)} ${Y(0)}H${X(1)}V${Y(.985)}H${X(.015)}Z")`;
    ph.cx = d.x + d.w * .51; ph.cy = d.y + d.h * .52;
    ph.max = 1.3 * Math.max(W / d.w, H / d.h);

    // أوراق قريبة من العين تؤطر المشهد
    [['fr', 1, .8, .52], ['fl', -1, .7, .3]].forEach(([id, side, m, off], n) => {
      const c = $(id), s = scene.limb[n], k = (tall ? W * .95 : Math.min(W * .34, 560)) * m / s.w;
      c.width = s.c.width; c.height = s.c.height; const g = c.getContext('2d');
      if (side < 0) { g.translate(c.width, 0); g.scale(-1, 1); } g.drawImage(s.c, 0, 0);
      Object.assign(c.style, { width: s.w * k + 'px', height: s.h * k + 'px', top: -s.h * k * (tall ? .3 : .42) + 'px', [side > 0 ? 'right' : 'left']: -s.w * k * (tall ? .12 : off) + 'px' });
    });

    // مواضع البطاقات في العمق
    signs.forEach((L, i) => {
      const cw = L.card.offsetWidth, ch = L.card.offsetHeight;
      L.w = cw; L.h = ch; L.z = FIRST + i * STEP;
      L.x = L.side * (tall ? Math.min(W * .02, 20) : clamp(W * .17, 0, 320));
      L.cy = tall ? 0 : -H * .005;                       // منتصف البطاقة بالنسبة إلى الأفق
      L.scale = phone ? .72 : W < 1000 ? .85 : 1;
      L.root = Math.abs(L.x) + (phone ? 300 : 400) * (phone ? .8 : 1);
      L.y = L.cy - ch / 2 - (phone ? 62 : 68);
    });
    const end = signs[signs.length - 1].z + 3300;
    scene.plan(signs, end, tall);
    scene.size(W, H, Math.min(devicePixelRatio || 1, phone ? 2 : 1.5));
    return end;
  }

  /* ---------- خط سير الكاميرا ---------- */
  function bind() {
    const kind = innerWidth < 700;
    if (built !== kind) { scene.build(kind); built = kind; }
    tl && (tl.scrollTrigger.kill(), tl.kill());
    const end = layout();
    Object.assign(st, { k: 0, open: 0, z: -500, grow: 0, end: 0, bloom: 0 });
    tl = gsap.timeline({ defaults: { ease: 'none' }, onUpdate: () => { dirty = true; } });
    // 1) الاقتراب من الباب ثم انفتاحه والعبور
    tl.to(st, { k: 1, duration: 2, ease: 'sine.inOut' }, 0)
      .to(st, { open: 1, duration: 1.05, ease: 'sine.inOut' }, .55)
      .to(st, { bloom: 1, duration: .5, ease: 'sine.in' }, 1.4).to(st, { bloom: 0, duration: .6, ease: 'sine.out' }, 1.9)
      .to(st, { z: 250, duration: 2, ease: 'sine.in' }, 0);
    // 2) محطة لكل بطاقة: سير ثم تمهّل
    signs.forEach((L, i) => {
      tl.to(st, { z: L.z - D - 25, duration: i ? 1 : 1.15, ease: i ? 'sine.inOut' : 'sine.out' })
        .addLabel(L.b.id, '+=.17').to(st, { z: L.z - D + 40, duration: .38 });
    });
    // 3) الشجرة المكتملة
    const stop = end - F / (phone ? .36 : .45) * (900 / Math.max(H, 640));
    tl.to(st, { z: stop, duration: 1.7, ease: 'sine.inOut' }).to(st, { grow: 1, duration: 1.7, ease: 'sine.inOut' }, '<.3')
      .to(st, { end: 1, duration: .5 }, '>-.35').addLabel('end').to({}, { duration: .12 });
    $('track').style.height = Math.round(tl.duration() * innerHeight * .8 + innerHeight) + 'px';
    ScrollTrigger.create({ animation: tl, start: 0, end: () => ScrollTrigger.maxScroll(window), scrub: calm ? true : .7 });
    ScrollTrigger.refresh(); render();
  }

  /* ---------- رسم اللحظة الحالية ---------- */
  function render() {
    const S = Math.exp(Math.log(ph.max) * st.k), t = ease(clamp(st.k * 1.25));
    const px = lerp(ph.x + ph.cx, W / 2, t), py = lerp(ph.y - ph.h * .6 + ph.cy, H * .5, t); // موضع الباب على الشاشة
    const inFront = st.k < .999;
    front.style.visibility = inFront ? 'visible' : 'hidden';
    if (inFront) {
      photo.style.transform = `translate(${px - ph.cx * S}px,${py - ph.cy * S}px) scale(${S})`;
      photo.style.opacity = 1 - clamp((st.k - .9) / .1);
      leaves[0].style.transform = `rotateY(${(-st.open * 104).toFixed(2)}deg)`; leaves[1].style.transform = `rotateY(${(st.open * 104).toFixed(2)}deg)`;
      leaves.forEach(e => e.style.setProperty('--sh', (st.open * .55).toFixed(2)));
      const o = 1 - clamp(st.k / .3); $('intro').style.opacity = o; $('intro').style.visibility = o ? '' : 'hidden';
      $('fr').style.transform = `translate(${st.k * 90}%,${-st.k * 40}%) scale(${1 + st.k * 1.6})`; $('fl').style.transform = `translate(${-st.k * 90}%,${-st.k * 40}%) scale(${1 + st.k * 1.6})`;
    }
    $('bloom').style.opacity = st.bloom * .96;
    // قبل العبور تُرى الحديقة من فتحة الباب
    const q = ease(clamp(st.k)), cx = lerp(px, W / 2, q), hy = lerp(py, H * .47, q), f = F * lerp(.42, 1, q);
    if (st.open > 0 || !inFront) scene.draw({ z: st.z, cx, hy, f, grow: st.grow });

    let lit = -1;
    signs.forEach((L, i) => {
      const d = L.z - st.z, k = f / d;
      if (d < F * 1.6) lit = i;
      const a = d <= 60 ? 0 : clamp((F * 2.5 - d) / (F * .9)) * clamp((d - D * .55) / (D * .3)) * (inFront ? 0 : 1);
      L.box.style.visibility = a > .01 ? 'visible' : 'hidden';
      if (a <= .01) return;
      const swing = Math.sin((d - D) / 210) * 1.3 * clamp(Math.abs(d - D) / 160), out = clamp((D - 60 - d) / D) * L.side * W * .9; // تنزاح جانباً عند المرور
      L.box.style.opacity = a;
      L.box.style.transform = `translate(${(cx + L.x * k + out - L.w / 2).toFixed(1)}px,${(hy + L.cy * k - L.h / 2).toFixed(1)}px) scale(${k.toFixed(4)}) rotate(${swing.toFixed(2)}deg)`;
      L.card.style.pointerEvents = d > F * 1.7 || d < D * .7 ? 'none' : '';
    });
    buds.forEach((b, i) => b.classList.toggle('lit', i <= lit));
    $('sap').style.transform = `scaleX(${clamp((st.z + F - FIRST) / (STEP * (signs.length - 1)))})`;
    closing.style.opacity = st.end; closing.style.visibility = st.end > .01 ? 'visible' : 'hidden';
    document.body.classList.toggle('on', !inFront && st.end < .3);
    document.body.classList.toggle('end', st.end > .3);
  }
  let slow = 0;
  gsap.ticker.add((t, delta) => { // رسمة واحدة لكل إطار، وتخفيف دقة الرسم إن كان الجهاز بطيئاً
    if (!dirty) { slow = 0; return; }
    dirty = false;
    slow = delta > 34 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 10 && scene.r > .75) { slow = 0; scene.size(W, H, Math.max(.75, scene.r * .75)); }
    render();
  });

  bind();
  if (document.fonts) document.fonts.ready.then(bind);
  let w0 = innerWidth, h0 = innerHeight, tm;
  addEventListener('resize', () => { // تجاهل تغيّر شريط المتصفح في الجوال
    if (innerWidth === w0 && Math.abs(innerHeight - h0) < 140) return;
    clearTimeout(tm); tm = setTimeout(() => { w0 = innerWidth; h0 = innerHeight; bind(); }, 160);
  });

  /* ---------- دخول المشهد الافتتاحي ---------- */
  if (!calm) gsap.timeline({ defaults: { ease: 'power3.out' } })
    .fromTo('.photo img,.door', { filter: 'brightness(1.5) saturate(.5)' }, { filter: 'brightness(1) saturate(1)', duration: 2, clearProps: 'filter' }, 0)
    .fromTo('.org', { opacity: 0 }, { opacity: 1, duration: 1 }, .5)
    .fromTo('.intro h1', { clipPath: 'inset(-20% 0 -20% 100%)' }, { clipPath: 'inset(-20% 0% -20% 0%)', duration: 1.6, ease: 'power2.inOut', clearProps: 'clipPath' }, .6)
    .fromTo('.side', { opacity: 0 }, { opacity: 1, duration: 1 }, 1.7);

  /* ---------- التنقل ---------- */
  const reach = label => tl.labels[label] / tl.duration() * ScrollTrigger.maxScroll(window);
  let ride;
  function travel(y) { // انتقال هادئ يمشي بك في الممر
    ride && ride.kill();
    if (calm) return window.scrollTo(0, y);
    const o = { y: window.scrollY }, far = Math.abs(y - o.y) / innerHeight;
    ride = gsap.to(o, { y, duration: clamp(1 + far * .32, 1.2, 4), ease: 'power1.inOut', onUpdate: () => window.scrollTo(0, o.y) });
  }
  for (const e of ['wheel', 'touchstart', 'keydown']) addEventListener(e, () => ride && ride.kill(), { passive: true });
  const go = id => id in tl.labels && travel(reach(id));

  /* ---------- لوحة القسم ---------- */
  const panel = $('panel'), pin = $('panelIn');
  const X_BTN = '<button class="x" data-close aria-label="إغلاق"><svg viewBox="0 0 18 18"><path d="M3 3l12 12M15 3 3 15"/></svg></button>';
  const tels = () => `<div class="acts">${SITE.phones.map(p => `<a class="tel" href="tel:${p.dial}">${p.label} <bdi dir="ltr">${p.show}</bdi></a>`).join('')}</div>`;
  /* محادثة واتساب مع الجمعية، والرسالة مكتوبة فيها مسبقاً */
  const waLink = t => `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(t || SITE.hello)}`;
  const chat = (t, label = 'راسل الجمعية على واتساب') => `<a class="btn wa" id="wa" href="${waLink(t)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-4A8.3 8.3 0 1 1 8.3 19Z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/></svg>${label}</a>`;
  const web = (href, label) => `<a class="tel" href="${href}" target="_blank" rel="noopener">${label}</a>`;
  $('waEnd').outerHTML = chat('', 'تواصل على واتساب').replace('id="wa"', '');
  let opener;
  function show(html) {
    pin.innerHTML = html; opener = document.activeElement;
    if (!panel.open) panel.showModal();
    pin.scrollTop = 0; document.documentElement.style.overflow = 'hidden';
    if (!calm) gsap.fromTo(panel, { opacity: 0, y: 46, rotation: -1.2, scale: .95 }, { opacity: 1, y: 0, rotation: 0, scale: 1, duration: .55, ease: 'power3.out', clearProps: 'transform' });
  }
  function open(id) {
    const b = BRANCHES.find(x => x.id === id); if (!b) return;
    const c = b.compose;
    show(`<header>${icon(b.icon)}<h2 id="panelTitle">${b.title}</h2>${X_BTN}</header>
      ${b.logo ? `<img class="about-logo" src="${$('brand').firstElementChild.src}" alt="شعار ${SITE.name}">` : ''}
      ${b.body.map(t => `<p>${t}</p>`).join('')}
      ${b.store ? `<div class="acts">${web(SITE.store, 'افتح متجر التبرع')}</div>` : ''}
      ${b.quote ? `<blockquote><small>${b.quoteTitle}</small>${b.quote}</blockquote>` : ''}
      ${b.list ? `<ul class="steps">${b.list.map(([h, t]) => `<li><b>${h}</b>${t}</li>`).join('')}</ul>` : ''}
      ${b.groups ? `<dl class="groups">${b.groups.map(([h, a]) => `<div><dt>${h}</dt><dd>${a.map(x => `<span>${x}</span>`).join('')}</dd></div>`).join('')}</dl><div class="acts">${chat('السلام عليكم، أرغب في معرفة المزيد عن مشاريع الجمعية.')}</div>` : ''}
      ${c ? `<fieldset><legend>${c.ask}</legend><div class="opts">${c.options.map((o, i) => `<label><input type="radio" name="opt" value="${i}" ${i ? '' : 'checked'}><span>${o}</span></label>`).join('')}</div></fieldset>
        <label class="msg-l" for="msg">رسالتك إلى الجمعية</label><textarea id="msg">${c.text(c.options[0])}</textarea>
        <div class="acts">${chat(c.text(c.options[0]), 'أرسلها على واتساب')}</div>` : ''}
      ${'chat' in b ? `<div class="acts">${chat(b.chat)}</div>` : ''}
      ${b.call ? tels() : ''}${b.link ? `<div class="acts">${web(SITE.site, 'الموقع الرسمي للجمعية')}</div>` : ''}`);
    if (!c) return;
    const sync = () => { $('wa').href = waLink($('msg').value); }; // الرابط يتبع نص الرسالة
    pin.querySelectorAll('[name=opt]').forEach(r => r.addEventListener('change', () => { $('msg').value = c.text(c.options[r.value]); sync(); }));
    $('msg').addEventListener('input', sync);
  }
  panel.addEventListener('close', () => { document.documentElement.style.overflow = ''; });
  panel.addEventListener('click', e => { if (e.target === panel) panel.close(); });
  $('indexBtn').addEventListener('click', () => show(`<header><h2 id="panelTitle">أغصان الشجرة</h2>${X_BTN}</header><div class="goto">${BRANCHES.map(b => `<button data-go="${b.id}"><b>${b.title}</b></button>`).join('')}</div>`));
  $('cue').addEventListener('click', () => go(BRANCHES[0].id));
  $('brand').addEventListener('click', () => travel(0));
  $('restart').addEventListener('click', () => travel(0));
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-open]'), g = e.target.closest('[data-go]');
    if (e.target.closest('[data-close]')) panel.close();
    else if (g) { panel.open && panel.close(); go(g.dataset.go); }
    else if (o) open(o.dataset.open);
  });
})();
