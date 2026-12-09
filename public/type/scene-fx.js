/* =========================================================================
   NekoType Deep Scene Atmosphere & Interactive Mouse FX Engine
   - bgCanvas (z-index: 0): Deep sky rays, stars, liquid caustics, ambient orbs
   - fgCanvas (z-index: 40, pointer-events: none): Raindrops, wind, leaves,
     sakura petals & REAL-TIME MOUSE HOVER / CLICK RIPPLES across cards/keys!
   ========================================================================= */

let bgCanvas = null;
let bgCtx = null;
let fgCanvas = null;
let fgCtx = null;

let activeTheme = "liquid-glass";
let rafId = null;
let width = 0;
let height = 0;
let dpr = 1;
let tick = 0;

let drops = [];
let splashes = [];
let windStreaks = [];
let leaves = [];
let bubbles = [];
let stars = [];
let meteors = [];

// Interactive Mouse / Pointer Effects
const pointer = { x: -999, y: -999, prevX: -999, prevY: -999, vx: 0, vy: 0, active: false, lastSpawnAt: 0 };
let pointerRipples = [];
let pointerParticles = [];

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function sizeOneCanvas(c, ctx) {
  if (!c || !ctx) return;
  c.width = Math.floor(width * dpr);
  c.height = Math.floor(height * dpr);
  c.style.width = `${width}px`;
  c.style.height = `${height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function resizeCanvases() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  sizeOneCanvas(bgCanvas, bgCtx);
  sizeOneCanvas(fgCanvas, fgCtx);
}

function seedParticles() {
  drops = Array.from({ length: 68 }, () => ({
    x: rand(0, width + 160),
    y: rand(-height, height),
    len: rand(12, 24),
    speed: rand(9, 15),
    wind: rand(-1.9, -1.1),
    alpha: rand(0.18, 0.42),
    splashY: rand(height * 0.65, height * 0.97),
  }));
  splashes = [];
  windStreaks = Array.from({ length: 14 }, () => ({
    x: rand(-200, width),
    y: rand(height * 0.10, height * 0.90),
    len: rand(80, 180),
    speed: rand(2.3, 4.8),
    amp: rand(6, 15),
    phase: rand(0, Math.PI * 2),
    alpha: rand(0.10, 0.24),
  }));
  leaves = Array.from({ length: 28 }, () => ({
    x: rand(-40, width),
    y: rand(-40, height),
    size: rand(5, 11),
    vx: rand(0.9, 2.4),
    vy: rand(0.55, 1.35),
    rot: rand(0, Math.PI * 2),
    vRot: rand(-0.03, 0.03),
    phase: rand(0, Math.PI * 2),
  }));
  bubbles = Array.from({ length: 34 }, () => ({
    x: rand(0, width),
    y: rand(0, height),
    r: rand(4, 18),
    vy: rand(0.45, 1.35),
    wobble: rand(0, Math.PI * 2),
    alpha: rand(0.14, 0.34),
  }));
  stars = Array.from({ length: 44 }, () => ({
    x: rand(0, width),
    y: rand(0, height * 0.65),
    r: rand(0.8, 2.1),
    phase: rand(0, Math.PI * 2),
  }));
  meteors = [];
}

function drawWindLines(ctx, colorRgb, mult = 1) {
  ctx.lineWidth = 1.4;
  for (const w of windStreaks) {
    w.x += w.speed * mult;
    w.phase += 0.03;
    if (w.x > width + 220) {
      w.x = -w.len - 40;
      w.y = rand(height * 0.10, height * 0.90);
    }
    ctx.strokeStyle = `rgba(${colorRgb}, ${w.alpha})`;
    ctx.beginPath();
    const y0 = w.y + Math.sin(w.phase) * w.amp;
    const cx = w.x + w.len * 0.5;
    const cy = y0 - w.amp * 1.1;
    const x1 = w.x + w.len;
    const y1 = w.y + Math.cos(w.phase) * w.amp;
    ctx.moveTo(w.x, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();
  }
}

function drawBackgroundScene(ctx) {
  if (activeTheme === "water-3d") {
    for (let i = 0; i < 4; i++) {
      const rx = ((tick * 0.55 + i * 260) % (width + 320)) - 160;
      const grad = ctx.createLinearGradient(rx, 0, rx + 110, height * 0.85);
      grad.addColorStop(0, "rgba(56, 189, 248, 0.18)");
      grad.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + 65, 0);
      ctx.lineTo(rx + 210, height * 0.85);
      ctx.lineTo(rx + 95, height * 0.85);
      ctx.closePath();
      ctx.fill();
    }
    for (const b of bubbles) {
      b.y -= b.vy;
      b.wobble += 0.04;
      const bx = b.x + Math.sin(b.wobble) * 8;
      if (b.y < -30) {
        b.y = height + 30;
        b.x = rand(0, width);
      }
      ctx.strokeStyle = `rgba(14, 165, 233, ${b.alpha + 0.18})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(bx, b.y, b.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 255, 255, ${b.alpha + 0.30})`;
      ctx.beginPath();
      ctx.arc(bx - b.r * 0.32, b.y - b.r * 0.32, Math.max(1.5, b.r * 0.22), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (activeTheme === "anime") {
    for (const st of stars) {
      const a = 0.28 + 0.45 * (0.5 + 0.5 * Math.sin(tick * 0.05 + st.phase));
      ctx.fillStyle = `rgba(255, 255, 255, ${a})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (Math.random() < 0.014 && meteors.length < 2) {
      meteors.push({ x: rand(width * 0.2, width * 0.9), y: rand(10, height * 0.3), vx: -9, vy: 5, life: 1 });
    }
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      m.x += m.vx;
      m.y += m.vy;
      m.life -= 0.04;
      if (m.life <= 0) {
        meteors.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = `rgba(255, 255, 255, ${m.life * 0.85})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(m.x - m.vx * 3.5, m.y - m.vy * 3.5);
      ctx.stroke();
    }
  } else if (activeTheme === "liquid-glass") {
    for (const b of bubbles.slice(0, 18)) {
      b.y -= b.vy * 0.55;
      b.wobble += 0.02;
      const bx = b.x + Math.sin(b.wobble) * 10;
      if (b.y < -40) {
        b.y = height + 40;
        b.x = rand(0, width);
      }
      const g = ctx.createRadialGradient(bx - b.r * 0.3, b.y - b.r * 0.3, 1, bx, b.y, b.r * 1.45);
      g.addColorStop(0, "rgba(255, 255, 255, 0.45)");
      g.addColorStop(1, "rgba(99, 102, 241, 0.06)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, b.y, b.r * 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawForegroundRain(ctx) {
  drawWindLines(ctx, "14, 165, 233", 1);
  ctx.lineCap = "round";
  for (const d of drops) {
    d.x += d.wind;
    d.y += d.speed;
    if (d.y >= d.splashY) {
      if (splashes.length < 36) {
        splashes.push({ x: d.x, y: d.splashY, r: 2, maxR: rand(12, 24), alpha: 0.38 });
      }
      d.x = rand(0, width + 180);
      d.y = rand(-120, -10);
      d.splashY = rand(height * 0.65, height * 0.97);
    }
    ctx.strokeStyle = `rgba(2, 132, 199, ${d.alpha})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x + d.wind * 1.6, d.y + d.len);
    ctx.stroke();
  }
  for (let i = splashes.length - 1; i >= 0; i--) {
    const s = splashes[i];
    s.r += 0.9;
    s.alpha *= 0.92;
    if (s.alpha < 0.03 || s.r > s.maxR) {
      splashes.splice(i, 1);
      continue;
    }
    ctx.strokeStyle = `rgba(14, 165, 233, ${s.alpha})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, s.r, s.r * 0.35, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawForegroundLeavesOrPetals(ctx, kind) {
  if (kind === "forest") drawWindLines(ctx, "16, 185, 129", 1);
  else if (kind === "farmland") drawWindLines(ctx, "217, 119, 6", 1.15);
  else if (kind === "anime") drawWindLines(ctx, "244, 114, 182", 1);
  else if (kind === "japan") drawWindLines(ctx, "225, 29, 72", 0.85);

  for (const lf of leaves) {
    // Gentle pointer cursor wind repulsion when mouse touches near leaves!
    if (pointer.active) {
      const dx = lf.x - pointer.x;
      const dy = lf.y - pointer.y;
      const distSq = dx * dx + dy * dy;
      if (distSq > 1 && distSq < 11000) {
        const push = (1 - Math.sqrt(distSq) / 105) * 1.3;
        lf.x += (dx / Math.sqrt(distSq)) * push + pointer.vx * 0.12;
        lf.y += (dy / Math.sqrt(distSq)) * push + pointer.vy * 0.12;
      }
    }

    if (kind === "farmland") {
      lf.x += lf.vx * 1.35;
      lf.y += Math.sin(tick * 0.04 + lf.phase) * 0.55 + 0.2;
      if (lf.x > width + 30) {
        lf.x = -20;
        lf.y = rand(height * 0.15, height * 0.92);
      }
      ctx.fillStyle = "rgba(245, 158, 11, 0.42)";
      ctx.beginPath();
      ctx.arc(lf.x, lf.y, Math.max(1.8, lf.size * 0.24), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lf.x, lf.y);
      ctx.lineTo(lf.x - 9, lf.y - 4);
      ctx.stroke();
    } else {
      lf.x += lf.vx * (kind === "japan" ? 0.85 : 1.0) + Math.sin(tick * 0.02 + lf.phase) * 0.45;
      lf.y += lf.vy * (kind === "japan" ? 0.78 : 1.0);
      lf.rot += lf.vRot;
      if (lf.x > width + 30 || lf.y > height + 30) {
        lf.x = rand(-80, width * 0.8);
        lf.y = rand(-40, -10);
      }
      ctx.save();
      ctx.translate(lf.x, lf.y);
      ctx.rotate(lf.rot);
      if (kind === "forest") {
        ctx.fillStyle = "rgba(16, 185, 129, 0.30)";
        ctx.beginPath();
        ctx.ellipse(0, 0, lf.size, lf.size * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = kind === "japan" && lf.size > 8 ? "rgba(225, 29, 72, 0.26)" : "rgba(244, 114, 182, 0.36)";
        ctx.beginPath();
        ctx.moveTo(0, -lf.size * 0.55);
        ctx.quadraticCurveTo(lf.size * 0.75, 0, 0, lf.size * 0.55);
        ctx.quadraticCurveTo(-lf.size * 0.55, 0, 0, -lf.size * 0.55);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

function drawPointerFx(ctx) {
  // Subtle Liquid Glass cursor spotlight halo on water/liquid-glass/anime/forest
  if (pointer.active && pointer.x > 0) {
    const glowColor =
      activeTheme === "water" || activeTheme === "water-3d"
        ? "14, 165, 233"
        : activeTheme === "forest"
          ? "16, 185, 129"
          : activeTheme === "farmland"
            ? "245, 158, 11"
            : activeTheme === "anime" || activeTheme === "japan"
              ? "236, 72, 153"
              : "99, 102, 241";
    const g = ctx.createRadialGradient(pointer.x, pointer.y, 2, pointer.x, pointer.y, 85);
    g.addColorStop(0, `rgba(${glowColor}, 0.14)`);
    g.addColorStop(0.5, `rgba(${glowColor}, 0.05)`);
    g.addColorStop(1, `rgba(${glowColor}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 85, 0, Math.PI * 2);
    ctx.fill();
  }

  // Concentric Mouse Water Ripples / Shockwaves
  for (let i = pointerRipples.length - 1; i >= 0; i--) {
    const rp = pointerRipples[i];
    rp.r += rp.speed;
    rp.alpha *= 0.92;
    if (rp.alpha < 0.02 || rp.r >= rp.maxR) {
      pointerRipples.splice(i, 1);
      continue;
    }
    ctx.strokeStyle = `rgba(${rp.rgb}, ${rp.alpha})`;
    ctx.lineWidth = rp.lw;
    ctx.beginPath();
    if (rp.flat) {
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.58, 0, 0, Math.PI * 2);
    } else {
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
    }
    ctx.stroke();
  }

  // Mouse Trail Petals / Leaves / Bubbles / Droplets / Sparkles
  for (let i = pointerParticles.length - 1; i >= 0; i--) {
    const p = pointerParticles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += p.gravity;
    p.rot += p.vRot;
    p.alpha *= 0.94;
    if (p.alpha < 0.03) {
      pointerParticles.splice(i, 1);
      continue;
    }
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    if (p.shape === "petal" || p.shape === "leaf") {
      ctx.fillStyle = `rgba(${p.rgb}, ${p.alpha})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.shape === "ring") {
      ctx.strokeStyle = `rgba(${p.rgb}, ${p.alpha})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = `rgba(${p.rgb}, ${p.alpha})`;
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function spawnPointerTrail(x, y, isBurst = false) {
  if (activeTheme === "minimal") return;
  const count = isBurst ? 9 : 2;
  if (activeTheme === "water" || activeTheme === "water-3d") {
    if (isBurst || Math.random() < 0.45) {
      pointerRipples.push({
        x,
        y,
        r: isBurst ? 6 : 3,
        maxR: isBurst ? 56 : 32,
        speed: isBurst ? 2.1 : 1.35,
        alpha: isBurst ? 0.55 : 0.34,
        lw: isBurst ? 1.8 : 1.2,
        flat: true,
        rgb: activeTheme === "water-3d" ? "56, 189, 248" : "14, 165, 233",
      });
    }
    for (let i = 0; i < count; i++) {
      pointerParticles.push({
        x: x + rand(-6, 6),
        y: y + rand(-6, 6),
        vx: rand(-1.5, 1.5),
        vy: isBurst ? rand(-2.8, -0.4) : rand(-1.4, -0.3),
        gravity: isBurst ? 0.08 : -0.02,
        size: rand(2.2, 5.2),
        rot: 0,
        vRot: 0,
        alpha: isBurst ? 0.65 : 0.42,
        shape: "ring",
        rgb: "14, 165, 233",
      });
    }
  } else if (activeTheme === "forest" || activeTheme === "farmland") {
    const rgb = activeTheme === "forest" ? "16, 185, 129" : "245, 158, 11";
    for (let i = 0; i < count; i++) {
      pointerParticles.push({
        x: x + rand(-8, 8),
        y: y + rand(-8, 8),
        vx: rand(0.4, 2.2) + pointer.vx * 0.15,
        vy: rand(-1.2, 1.0),
        gravity: 0.02,
        size: rand(4, 7.5),
        rot: rand(0, Math.PI * 2),
        vRot: rand(-0.08, 0.08),
        alpha: isBurst ? 0.65 : 0.46,
        shape: activeTheme === "forest" ? "leaf" : "dot",
        rgb,
      });
    }
  } else if (activeTheme === "anime" || activeTheme === "japan") {
    const rgb = activeTheme === "japan" ? "225, 29, 72" : "244, 114, 182";
    for (let i = 0; i < count; i++) {
      pointerParticles.push({
        x: x + rand(-8, 8),
        y: y + rand(-8, 8),
        vx: rand(-1.2, 1.8) + pointer.vx * 0.1,
        vy: rand(-1.1, 1.3),
        gravity: 0.025,
        size: rand(4.5, 8),
        rot: rand(0, Math.PI * 2),
        vRot: rand(-0.09, 0.09),
        alpha: isBurst ? 0.7 : 0.5,
        shape: "petal",
        rgb,
      });
    }
  } else {
    // liquid-glass prism ripple + glowing droplet
    if (isBurst) {
      pointerRipples.push({
        x, y, r: 5, maxR: 48, speed: 1.9, alpha: 0.45, lw: 1.5, flat: false, rgb: "99, 102, 241",
      });
    }
    pointerParticles.push({
      x: x + rand(-5, 5),
      y: y + rand(-5, 5),
      vx: rand(-0.9, 0.9),
      vy: rand(-1.3, -0.2),
      gravity: -0.01,
      size: rand(2.5, 5.5),
      rot: 0,
      vRot: 0,
      alpha: isBurst ? 0.55 : 0.35,
      shape: "dot",
      rgb: "129, 140, 248",
    });
  }
  if (pointerParticles.length > 90) pointerParticles.splice(0, pointerParticles.length - 90);
  if (pointerRipples.length > 28) pointerRipples.splice(0, pointerRipples.length - 28);
}

function renderFrame() {
  if (document.hidden || activeTheme === "minimal") {
    if (bgCtx) bgCtx.clearRect(0, 0, width, height);
    if (fgCtx) fgCtx.clearRect(0, 0, width, height);
    rafId = null;
    return;
  }
  tick += 1;
  if (bgCtx) {
    bgCtx.clearRect(0, 0, width, height);
    drawBackgroundScene(bgCtx);
  }
  if (fgCtx) {
    fgCtx.clearRect(0, 0, width, height);
    if (activeTheme === "water") drawForegroundRain(fgCtx);
    else if (activeTheme === "water-3d") drawWindLines(fgCtx, "56, 189, 248", 0.9);
    else if (activeTheme === "forest" || activeTheme === "farmland" || activeTheme === "anime" || activeTheme === "japan") {
      drawForegroundLeavesOrPetals(fgCtx, activeTheme);
    }
    drawPointerFx(fgCtx);
  }

  rafId = window.requestAnimationFrame(renderFrame);
}

export function setSceneThemeFx(themeId) {
  activeTheme = themeId || "liquid-glass";
  pointerRipples = [];
  pointerParticles = [];
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    if (bgCtx) bgCtx.clearRect(0, 0, width, height);
    if (fgCtx) fgCtx.clearRect(0, 0, width, height);
    return;
  }
  if (activeTheme === "minimal") {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (bgCtx) bgCtx.clearRect(0, 0, width, height);
    if (fgCtx) fgCtx.clearRect(0, 0, width, height);
    return;
  }
  if (!rafId) rafId = window.requestAnimationFrame(renderFrame);
}

export function initSceneFx(bgCanvasEl, initialTheme, fgCanvasEl = null) {
  bgCanvas = bgCanvasEl;
  fgCanvas = fgCanvasEl;
  bgCtx = bgCanvas ? bgCanvas.getContext("2d") : null;
  fgCtx = fgCanvas ? fgCanvas.getContext("2d") : null;
  resizeCanvases();
  seedParticles();

  window.addEventListener("resize", () => {
    resizeCanvases();
    seedParticles();
  });

  window.addEventListener("pointermove", (e) => {
    pointer.vx = e.clientX - (pointer.prevX < 0 ? e.clientX : pointer.prevX);
    pointer.vy = e.clientY - (pointer.prevY < 0 ? e.clientY : pointer.prevY);
    pointer.prevX = e.clientX;
    pointer.prevY = e.clientY;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
    const now = performance.now();
    if (now - pointer.lastSpawnAt > 28 && (Math.abs(pointer.vx) + Math.abs(pointer.vy) > 2)) {
      pointer.lastSpawnAt = now;
      spawnPointerTrail(e.clientX, e.clientY, false);
    }
  }, { passive: true });

  window.addEventListener("pointerdown", (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
    spawnPointerTrail(e.clientX, e.clientY, true);
  }, { passive: true });

  window.addEventListener("pointerleave", () => {
    pointer.active = false;
  });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && activeTheme !== "minimal" && !rafId) {
      rafId = window.requestAnimationFrame(renderFrame);
    }
  });
  setSceneThemeFx(initialTheme);
}
