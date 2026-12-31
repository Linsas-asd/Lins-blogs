// 山间手记 · 水墨晕染动效（涟漪版点击）
// 全屏画布负责：洇开的淡墨团 + 底部两层远山 + 漂浮墨点 + 鼠标淡墨痕。
// 点击 anywhere（包括卡片、链接、按钮）：一滴墨沉进纸面，
// 四圈涟漪缓缓荡开、中心墨色徐徐洇开、几粒细墨上浮——安静的一版。
// 系统开了「减少动态效果」时，只画一次静态墨色和远山，不做任何动画。
(function () {
  'use strict';

  var canvas = document.createElement('canvas');
  canvas.id = 'ink-bg';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  var ctx = canvas.getContext('2d');

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DPR = Math.min(window.devicePixelRatio || 1, 2);
  var W = 0;
  var H = 0;
  var washes = [];   // 背景墨团
  var ridges = [];   // 远山层
  var specks = [];   // 漂浮墨点
  var fx = [];       // 瞬时特效

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  /* ---------- 墨团 ---------- */

  function makeWash(anywhere) {
    return {
      x: rand(0, W),
      y: anywhere ? rand(0, H) : rand(-H * 0.3, -H * 0.1),
      r: rand(120, 320),
      vx: rand(-0.12, 0.12),
      vy: rand(-0.08, 0.08),
      a: rand(0.035, 0.075),
    };
  }

  function paintWash(x, y, r, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(58,54,46,' + a + ')');
    g.addColorStop(0.75, 'rgba(58,54,46,' + a * 0.35 + ')');
    g.addColorStop(1, 'rgba(58,54,46,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fill();
  }

  /* ---------- 远山 ---------- */
  // 每层用「周期为屏宽的正弦叠加」生成山脊线，水平漂移时首尾无缝。

  function makeRidge(baseFrac, amp, alpha, speed) {
    var k1 = 2 + ((Math.random() * 3) | 0);
    var k2 = 6 + ((Math.random() * 5) | 0);
    var k3 = 16 + ((Math.random() * 9) | 0);
    var p1 = rand(0, 6.28);
    var p2 = rand(0, 6.28);
    var p3 = rand(0, 6.28);
    var f = 6.2832 / W;
    var step = 16;
    var n = Math.ceil(W / step) + 1;
    var ys = [];
    for (var i = 0; i <= n; i++) {
      var x = i * step;
      ys.push(
        H * baseFrac +
        Math.sin(x * f * k1 + p1) * amp +
        Math.sin(x * f * k2 + p2) * amp * 0.45 +
        Math.sin(x * f * k3 + p3) * amp * 0.18
      );
    }
    return { ys: ys, step: step, alpha: alpha, speed: speed, dx: rand(0, W) };
  }

  function drawRidge(rg) {
    rg.dx = (rg.dx + rg.speed) % W;
    var n = rg.ys.length - 1;
    ctx.fillStyle = 'rgba(58,54,46,' + rg.alpha + ')';
    ctx.beginPath();
    ctx.moveTo(0, H + 2);
    for (var i = 0; i <= n; i++) {
      var px = i * rg.step - rg.dx;
      if (px < -rg.step) px += W * Math.ceil((-px) / W);
      ctx.lineTo(px, rg.ys[i]);
    }
    ctx.lineTo(W + 2, H + 2);
    ctx.closePath();
    ctx.fill();
  }

  /* ---------- 漂浮墨点 ---------- */

  function makeSpeck() {
    return {
      x: rand(0, W),
      y: rand(0, H),
      r: rand(1.2, 3),
      vy: rand(-0.18, -0.06),
      sway: rand(0.004, 0.012),
      ph: rand(0, 6.28),
      a: rand(0.08, 0.16),
    };
  }

  /* ---------- 初始化 ---------- */

  function init() {
    var small = W < 700;
    var i;
    washes = [];
    for (i = 0; i < (small ? 6 : 8); i++) washes.push(makeWash(true));

    ridges = [
      makeRidge(0.94, small ? 22 : 34, 0.05, 0.05),
      makeRidge(0.975, small ? 16 : 24, 0.085, 0.1),
    ];

    specks = [];
    for (i = 0; i < (small ? 14 : 26); i++) specks.push(makeSpeck());
  }

  /* ---------- 点击「涟漪落墨」 ---------- */

  function splash(x, y) {
    var big = W >= 700;
    // 沉进纸面的一滴墨，中心墨色缓缓洇开
    fx.push({ kind: 'sink', x: x, y: y, t: 0, life: 110, max: big ? 78 : 60 });
    // 一前一后荡开的涟漪圈
    var rings = big ? 4 : 3;
    for (var i = 0; i < rings; i++) {
      fx.push({
        kind: 'wring',
        x: x, y: y,
        r: 2,
        max: (big ? 60 : 44) + i * (big ? 44 : 32),
        t: -i * 14,
        w: 2.2 - i * 0.4,
      });
    }
    // 几粒细墨向上浮起
    var motes = big ? 6 : 4;
    for (i = 0; i < motes; i++) {
      fx.push({
        kind: 'mote',
        x: x + rand(-24, 24),
        y: y + rand(-12, 12),
        vy: rand(-0.5, -0.2),
        r: rand(1, 2.2),
        t: rand(0, 8),
        life: rand(50, 80),
        a: rand(0.2, 0.4),
      });
    }
    if (fx.length > 220) fx = fx.slice(-220);
  }

  /* ---------- 鼠标淡墨痕 ---------- */

  var lastTrail = 0;
  document.addEventListener('mousemove', function (e) {
    if (reduced) return;
    var now = performance.now();
    if (now - lastTrail < 65) return;
    lastTrail = now;
    fx.push({
      kind: 'blot',
      x: e.clientX + rand(-6, 6),
      y: e.clientY + rand(-6, 6),
      r: rand(4, 9),
      max: rand(12, 26),
      a: rand(0.05, 0.12),
      t: 0,
    });
    if (fx.length > 220) fx = fx.slice(-220);
  });

  // 只在输入类控件上不落墨，其余 anywhere（卡片、链接、按钮）都荡开涟漪
  document.addEventListener('click', function (e) {
    if (reduced) return;
    if (e.target.closest('input, textarea, select, label')) return;
    splash(e.clientX, e.clientY);
  });

  /* ---------- 各类瞬时特效的绘制 ---------- */

  // 沉进纸面的墨，中心慢慢洇开再淡去
  function drawSink(f) {
    if (f.t < 0) return;
    var p = Math.min(f.t / 30, 1);
    var r = 4 + (f.max - 4) * (1 - Math.pow(1 - p, 2));
    var a = 0.34 * (1 - f.t / f.life);
    paintWash(f.x, f.y, r, Math.max(0, a));
  }

  // 荡开的涟漪圈
  function drawWring(f) {
    if (f.t < 0) return;
    f.r += (f.max - f.r) * 0.055;
    var a = Math.max(0, 0.42 * (1 - f.t / 95));
    ctx.strokeStyle = 'rgba(58,54,46,' + a + ')';
    ctx.lineWidth = f.w;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, 7);
    ctx.stroke();
  }

  // 向上浮起的细墨
  function drawMote(f) {
    if (f.t < 0) return;
    f.y += f.vy;
    f.vy *= 0.985;
    var a = Math.max(0, f.a * (1 - f.t / f.life));
    ctx.fillStyle = 'rgba(58,54,46,' + a + ')';
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, 7);
    ctx.fill();
  }

  // 鼠标拖痕的淡墨点
  function drawBlot(f) {
    f.r += (f.max - f.r) * 0.06;
    var a = Math.max(0, f.a * (1 - Math.max(f.t, 0) / 80));
    paintWash(f.x, f.y, f.r, a);
  }

  /* ---------- 主循环 ---------- */

  function frame() {
    ctx.clearRect(0, 0, W, H);

    var i, b;
    for (i = 0; i < washes.length; i++) {
      b = washes[i];
      b.x += b.vx;
      b.y += b.vy;
      if (b.x < -b.r) b.x = W + b.r;
      if (b.x > W + b.r) b.x = -b.r;
      if (b.y < -b.r) b.y = H + b.r;
      if (b.y > H + b.r) b.y = -b.r;
      paintWash(b.x, b.y, b.r, b.a);
    }

    for (i = 0; i < ridges.length; i++) drawRidge(ridges[i]);

    for (i = 0; i < specks.length; i++) {
      b = specks[i];
      b.ph += b.sway * 16;
      b.x += Math.sin(b.ph) * 0.3;
      b.y += b.vy;
      if (b.y < -10) {
        b.y = H + 10;
        b.x = rand(0, W);
      }
      ctx.fillStyle = 'rgba(58,54,46,' + b.a + ')';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, 7);
      ctx.fill();
    }

    for (i = 0; i < fx.length; i++) {
      var f = fx[i];
      f.t += 1;
      if (f.kind === 'sink') drawSink(f);
      else if (f.kind === 'wring') drawWring(f);
      else if (f.kind === 'mote') drawMote(f);
      else drawBlot(f);
    }
    fx = fx.filter(function (f) {
      if (f.kind === 'sink' || f.kind === 'mote') return f.t < f.life;
      if (f.kind === 'wring') return f.t < 100;
      return f.t < 85;
    });

    requestAnimationFrame(frame);
  }

  /* ---------- 滚动浮现 ---------- */

  function setupReveal() {
    if (reduced || !('IntersectionObserver' in window)) return;
    document.documentElement.classList.add('fx-on');
    var els = document.querySelectorAll('.post-card, .cat-entry, .side .card, .archive-year');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        el.classList.add('rv-in');
        el.addEventListener('animationend', function () {
          el.classList.remove('rv', 'rv-in');
        }, { once: true });
        io.unobserve(el);
      });
    }, { threshold: 0.12 });
    els.forEach(function (el) {
      el.classList.add('rv');
      io.observe(el);
    });
  }

  /* ---------- 静态兜底（减少动态效果时） ---------- */

  function drawStatic() {
    ctx.clearRect(0, 0, W, H);
    var i;
    for (i = 0; i < washes.length; i++) paintWash(washes[i].x, washes[i].y, washes[i].r, washes[i].a);
    for (i = 0; i < ridges.length; i++) drawRidge(ridges[i]);
  }

  /* ---------- 启动 ---------- */

  var timer = null;
  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    init();
    if (reduced) drawStatic();
  }
  window.addEventListener('resize', function () {
    clearTimeout(timer);
    timer = setTimeout(resize, 150);
  });

  resize();
  if (!reduced) {
    requestAnimationFrame(frame);
    setupReveal();
  }
})();
