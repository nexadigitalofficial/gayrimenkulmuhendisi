/* ==========================================================================
   NEXA 3D CINEMA INTRO V7 — ORBITAL VFX, MICRO-SATELLITES, ANKARA HOLOGRAM
   & STRATOSPHERIC CLOUD-BREAK MODULE
   Self-contained IIFE exposing window.NXA_INTRO_FX for Three.js r128.
   Zero external image dependencies (100% procedural CanvasTexture optics).
   ========================================================================== */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------------------
     1. Math & Coordinate Helpers — Exact Earth SphereGeometry UV Alignment
     ------------------------------------------------------------------------ */
  function smoothstep(edge0, edge1, x) {
    const v = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return v * v * (3 - 2 * v);
  }

  function latLngToV3(THREE, lat, lng, radius) {
    const r = typeof radius === 'number' ? radius : 1;
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lng + 180) * (Math.PI / 180);
    return new THREE.Vector3(
      -r * Math.sin(phi) * Math.cos(theta),
      r * Math.cos(phi),
      r * Math.sin(phi) * Math.sin(theta)
    );
  }

  /* ------------------------------------------------------------------------
     Procedural Canvas Texture Generators (Zero External Assets)
     ------------------------------------------------------------------------ */
  function makeRadialGlowTexture(THREE, innerColor, midColor, outerColor, size) {
    const s = size || 128;
    const half = s * 0.5;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0.0, innerColor);
    grad.addColorStop(0.22, midColor);
    grad.addColorStop(0.56, outerColor);
    grad.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeStarburstTexture(THREE) {
    const s = 256;
    const half = s * 0.5;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d');

    // Soft bright core
    const core = ctx.createRadialGradient(half, half, 0, half, half, half * 0.72);
    core.addColorStop(0.0, 'rgba(255,255,255,1)');
    core.addColorStop(0.14, 'rgba(255,244,214,0.88)');
    core.addColorStop(0.42, 'rgba(212,175,106,0.24)');
    core.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, s, s);

    // Subtle 6-point cinema diffraction spikes
    ctx.save();
    ctx.translate(half, half);
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      const spike = ctx.createLinearGradient(-half, 0, half, 0);
      spike.addColorStop(0.0, 'rgba(255,255,255,0)');
      spike.addColorStop(0.42, 'rgba(243,215,153,0.16)');
      spike.addColorStop(0.5, 'rgba(255,255,255,0.65)');
      spike.addColorStop(0.58, 'rgba(243,215,153,0.16)');
      spike.addColorStop(1.0, 'rgba(255,255,255,0)');
      ctx.fillStyle = spike;
      ctx.fillRect(-half, -1.2, s, 2.4);
      ctx.restore();
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeAnamorphicStreakTexture(THREE, variant) {
    const w = 512;
    const h = 64;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');

    if (variant === 'razor') {
      // Ultra-thin Panavision cobalt-cyan optical flare line
      const grad = ctx.createLinearGradient(0, 32, w, 32);
      grad.addColorStop(0.0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.18, 'rgba(56,189,248,0.10)');
      grad.addColorStop(0.38, 'rgba(96,165,250,0.42)');
      grad.addColorStop(0.50, 'rgba(235,248,255,0.92)');
      grad.addColorStop(0.62, 'rgba(96,165,250,0.42)');
      grad.addColorStop(0.82, 'rgba(56,189,248,0.10)');
      grad.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 29, w, 6);
    } else {
      // Primary wide blue-gold anamorphic streak
      const grad = ctx.createLinearGradient(0, 32, w, 32);
      grad.addColorStop(0.0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.16, 'rgba(59,130,246,0.12)');
      grad.addColorStop(0.32, 'rgba(125,211,252,0.28)');
      grad.addColorStop(0.45, 'rgba(243,215,153,0.68)');
      grad.addColorStop(0.50, 'rgba(255,252,240,0.98)');
      grad.addColorStop(0.55, 'rgba(243,215,153,0.68)');
      grad.addColorStop(0.68, 'rgba(125,211,252,0.28)');
      grad.addColorStop(0.84, 'rgba(59,130,246,0.12)');
      grad.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 25, w, 14);

      // Soft vertical bloom around center
      const vGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, 2, w * 0.5, h * 0.5, w * 0.44);
      vGrad.addColorStop(0.0, 'rgba(255,248,225,0.62)');
      vGrad.addColorStop(0.35, 'rgba(212,175,106,0.18)');
      vGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, w, h);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeLensGhostTexture(THREE, style, coreRgba, rimRgba) {
    const s = 128;
    const half = s * 0.5;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d');

    if (style === 'hex') {
      // Soft hexagonal cinema aperture bokeh
      ctx.save();
      ctx.translate(half, half);
      ctx.beginPath();
      const r = half * 0.72;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + Math.PI / 6;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
      grad.addColorStop(0.0, coreRgba);
      grad.addColorStop(0.75, rimRgba);
      grad.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 2.0;
      ctx.strokeStyle = rimRgba;
      ctx.stroke();
      ctx.restore();
    } else if (style === 'ring') {
      // Chromatic optical ring ghost
      const grad = ctx.createRadialGradient(half, half, half * 0.45, half, half, half * 0.92);
      grad.addColorStop(0.0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.55, coreRgba);
      grad.addColorStop(0.78, rimRgba);
      grad.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s, s);
    } else {
      // Soft chromatic bokeh orb
      const grad = ctx.createRadialGradient(half, half, 0, half, half, half * 0.85);
      grad.addColorStop(0.0, coreRgba);
      grad.addColorStop(0.60, rimRgba);
      grad.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s, s);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makePillarTexture(THREE) {
    const w = 64;
    const h = 256;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');

    // Vertical holographic beam fade (bottom = bright anchor, top = fades to 0)
    const grad = ctx.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0.0, 'rgba(255,250,235,0.96)');
    grad.addColorStop(0.14, 'rgba(243,215,153,0.78)');
    grad.addColorStop(0.45, 'rgba(212,175,106,0.34)');
    grad.addColorStop(0.80, 'rgba(180,140,70,0.09)');
    grad.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal holographic scan bands
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let y = 0; y < h; y += 8) {
      ctx.fillRect(0, y, w, 2);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeReticleTexture(THREE, mode) {
    const s = 512;
    const half = s * 0.5;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d');
    ctx.translate(half, half);

    if (mode === 'inner') {
      // 3 razor-thin segmented golden arcs
      const r = half * 0.80;
      ctx.strokeStyle = 'rgba(255,244,214,0.95)';
      ctx.lineWidth = 3.2;
      for (let i = 0; i < 3; i++) {
        const start = (i * Math.PI * 2) / 3 + 0.16;
        const end = start + (Math.PI * 2) / 3 - 0.40;
        ctx.beginPath();
        ctx.arc(0, 0, r, start, end);
        ctx.stroke();
      }
      // Subtle inner precision hairline
      ctx.strokeStyle = 'rgba(243,215,153,0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      ctx.stroke();
    } else if (mode === 'mid') {
      // Razor-thin targeting circle with 4 cardinal precision ticks + fine degree ticks
      const r = half * 0.84;
      ctx.strokeStyle = 'rgba(243,215,153,0.62)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 36; i++) {
        const a = (i * Math.PI * 2) / 36;
        const isCardinal = i % 9 === 0;
        const isMajor = i % 3 === 0;
        const len = isCardinal ? 26 : isMajor ? 13 : 6;
        ctx.strokeStyle = isCardinal
          ? 'rgba(255,250,235,0.96)'
          : isMajor
            ? 'rgba(243,215,153,0.62)'
            : 'rgba(212,175,106,0.36)';
        ctx.lineWidth = isCardinal ? 2.6 : 1.4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r - len), Math.sin(a) * (r - len));
        ctx.lineTo(Math.cos(a) * (r + 5), Math.sin(a) * (r + 5));
        ctx.stroke();
      }
    } else {
      // Outer precision 4-quadrant aerospace lock brackets
      const r = half * 0.88;
      ctx.strokeStyle = 'rgba(243,215,153,0.78)';
      ctx.lineWidth = 2.6;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        ctx.beginPath();
        ctx.arc(0, 0, r, a - 0.22, a + 0.22);
        ctx.stroke();
      }
      // Subtle cyan-gold outer telemetry dashed halo
      ctx.strokeStyle = 'rgba(125,211,252,0.40)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 13]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeSolarPanelTexture(THREE) {
    const w = 256;
    const h = 128;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');

    // Deep photovoltaic silicon wafer base gradient
    const baseGrad = ctx.createLinearGradient(0, 0, w, h);
    baseGrad.addColorStop(0.0, '#091638');
    baseGrad.addColorStop(0.45, '#132c6b');
    baseGrad.addColorStop(0.75, '#0e2254');
    baseGrad.addColorStop(1.0, '#07122e');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // Individual silicon photovoltaic cells (8 cols x 4 rows) with subtle tonal variation
    const cols = 8;
    const rows = 4;
    const cellW = w / cols;
    const cellH = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const shade = ((r * 7 + col * 13) % 5) * 0.025;
        ctx.fillStyle = 'rgba(56,120,235,' + (0.08 + shade).toFixed(3) + ')';
        ctx.fillRect(col * cellW + 2, r * cellH + 2, cellW - 4, cellH - 4);
      }
    }

    // Crisp silver-cyan micro-grid cell separators
    ctx.strokeStyle = 'rgba(147,197,253,0.42)';
    ctx.lineWidth = 1.2;
    for (let col = 1; col < cols; col++) {
      const x = Math.round(col * cellW) + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, 3);
      ctx.lineTo(x, h - 3);
      ctx.stroke();
    }
    for (let r = 1; r < rows; r++) {
      const y = Math.round(r * cellH) + 0.5;
      ctx.beginPath();
      ctx.moveTo(3, y);
      ctx.lineTo(w - 3, y);
      ctx.stroke();
    }

    // Gleaming gold busbar lines running longitudinally across every wafer row
    ctx.strokeStyle = 'rgba(243,215,153,0.88)';
    ctx.lineWidth = 1.8;
    for (let r = 0; r < rows; r++) {
      const yMid = (r + 0.5) * cellH;
      ctx.beginPath();
      ctx.moveTo(4, yMid);
      ctx.lineTo(w - 4, yMid);
      ctx.stroke();
    }

    // Subtle specular solar sheen diagonal highlight
    const sheen = ctx.createLinearGradient(0, 0, w * 0.85, h);
    sheen.addColorStop(0.0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.46, 'rgba(191,219,254,0.16)');
    sheen.addColorStop(0.52, 'rgba(255,248,225,0.22)');
    sheen.addColorStop(0.60, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);

    // Metallic gold outer structural bezel
    ctx.strokeStyle = 'rgba(212,175,106,0.92)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeWakeTrailTexture(THREE, rgbHead, rgbTail) {
    const w = 128;
    const h = 16;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');

    // Horizontal fade: right (u=1) = satellite head, left (u=0) = fading orbital wake tail
    const hGrad = ctx.createLinearGradient(0, 0, w, 0);
    hGrad.addColorStop(0.0, 'rgba(' + rgbTail + ',0)');
    hGrad.addColorStop(0.35, 'rgba(' + rgbTail + ',0.16)');
    hGrad.addColorStop(0.76, 'rgba(' + rgbHead + ',0.55)');
    hGrad.addColorStop(0.96, 'rgba(255,252,240,0.92)');
    hGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, 0, w, h);

    // Soft vertical feathering so the ribbon has no harsh edges
    ctx.globalCompositeOperation = 'destination-in';
    const vGrad = ctx.createLinearGradient(0, 0, 0, h);
    vGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
    vGrad.addColorStop(0.32, 'rgba(0,0,0,0.85)');
    vGrad.addColorStop(0.50, 'rgba(0,0,0,1)');
    vGrad.addColorStop(0.68, 'rgba(0,0,0,0.85)');
    vGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, w, h);

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeHexScanGridTexture(THREE) {
    const s = 512;
    const half = s * 0.5;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d');

    const hexR = 22;
    const dx = hexR * 1.5;
    const dy = hexR * Math.sqrt(3);

    function drawHex(cx, cy, r) {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }

    // Honeycomb hexagonal holographic scan mesh
    for (let col = -9; col <= 9; col++) {
      for (let row = -9; row <= 9; row++) {
        const cx = half + col * dx;
        const cy = half + row * dy + (Math.abs(col) % 2 === 1 ? dy * 0.5 : 0);
        const dist = Math.hypot(cx - half, cy - half) / (half * 0.92);
        if (dist > 1.0) continue;
        const alpha = Math.pow(1 - dist, 1.55) * 0.52;
        ctx.strokeStyle = dist < 0.45
          ? 'rgba(243,215,153,' + alpha.toFixed(3) + ')'
          : 'rgba(125,211,252,' + (alpha * 0.85).toFixed(3) + ')';
        ctx.lineWidth = dist < 0.35 ? 1.5 : 1.1;
        drawHex(cx, cy, hexR * 0.92);
      }
    }

    // Subtle concentric holographic range hairlines
    ctx.strokeStyle = 'rgba(243,215,153,0.22)';
    ctx.lineWidth = 1.1;
    [0.32, 0.60, 0.84].forEach((f) => {
      ctx.beginPath();
      ctx.arc(half, half, half * f, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Smooth circular edge mask so grid never clips squarely
    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createRadialGradient(half, half, half * 0.12, half, half, half * 0.96);
    mask.addColorStop(0.0, 'rgba(0,0,0,1)');
    mask.addColorStop(0.68, 'rgba(0,0,0,0.75)');
    mask.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, s, s);

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeHexScanSweepTexture(THREE) {
    const s = 256;
    const half = s * 0.5;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d');
    ctx.translate(half, half);

    // Subtle 55-degree radar sweep wedge with bright leading edge
    const steps = 28;
    const arcSpan = 0.95;
    for (let i = 0; i < steps; i++) {
      const f0 = i / steps;
      const f1 = (i + 1) / steps;
      const a0 = -arcSpan * (1 - f0);
      const a1 = -arcSpan * (1 - f1);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, half * 0.92, a0, a1);
      ctx.closePath();
      ctx.fillStyle = 'rgba(243,215,153,' + (Math.pow(f1, 2.2) * 0.24).toFixed(3) + ')';
      ctx.fill();
    }

    // Crisp leading scan laser ray
    const rayGrad = ctx.createLinearGradient(0, 0, half * 0.92, 0);
    rayGrad.addColorStop(0.0, 'rgba(255,250,235,0.85)');
    rayGrad.addColorStop(0.65, 'rgba(243,215,153,0.45)');
    rayGrad.addColorStop(1.0, 'rgba(243,215,153,0)');
    ctx.strokeStyle = rayGrad;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(half * 0.92, 0);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeVolumetricCloudWispTexture(THREE, variant) {
    const s = 256;
    const half = s * 0.5;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d');

    const isWarm = variant === 'warm';
    const puffs = isWarm
      ? [
          { x: 0.50, y: 0.50, r: 0.44, a: 0.34, col: '255,244,224' },
          { x: 0.36, y: 0.46, r: 0.34, a: 0.28, col: '243,222,188' },
          { x: 0.65, y: 0.52, r: 0.36, a: 0.26, col: '206,228,252' },
          { x: 0.48, y: 0.36, r: 0.30, a: 0.24, col: '255,248,236' },
          { x: 0.56, y: 0.62, r: 0.32, a: 0.22, col: '186,216,250' },
          { x: 0.26, y: 0.56, r: 0.26, a: 0.18, col: '226,236,248' },
          { x: 0.74, y: 0.42, r: 0.25, a: 0.18, col: '252,235,204' },
          { x: 0.42, y: 0.60, r: 0.24, a: 0.20, col: '245,232,210' },
        ]
      : [
          { x: 0.50, y: 0.50, r: 0.45, a: 0.32, col: '214,234,255' },
          { x: 0.35, y: 0.52, r: 0.36, a: 0.26, col: '248,238,220' },
          { x: 0.64, y: 0.46, r: 0.35, a: 0.28, col: '190,220,252' },
          { x: 0.52, y: 0.35, r: 0.28, a: 0.22, col: '244,248,255' },
          { x: 0.44, y: 0.63, r: 0.30, a: 0.20, col: '238,220,190' },
          { x: 0.25, y: 0.44, r: 0.24, a: 0.17, col: '200,226,252' },
          { x: 0.75, y: 0.56, r: 0.24, a: 0.17, col: '230,240,255' },
        ];

    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      const cx = p.x * s;
      const cy = p.y * s;
      const rad = p.r * s;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0.0, 'rgba(' + p.col + ',' + p.a + ')');
      g.addColorStop(0.45, 'rgba(' + p.col + ',' + (p.a * 0.46).toFixed(3) + ')');
      g.addColorStop(1.0, 'rgba(' + p.col + ',0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    }

    // Ultra-soft circular vignette so sprite quad boundaries are 100% invisible
    ctx.globalCompositeOperation = 'destination-in';
    const vig = ctx.createRadialGradient(half, half, half * 0.08, half, half, half);
    vig.addColorStop(0.0, 'rgba(0,0,0,1)');
    vig.addColorStop(0.58, 'rgba(0,0,0,0.68)');
    vig.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, s, s);

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  /* ------------------------------------------------------------------------
     2. createAnamorphicSunSystem(THREE, sunDirWorld)
     Cinema-grade optical flare chain: soft radial sun corona, wide horizontal
     blue-gold anamorphic streak, and 4 chromatic optical lens ghosts aligned
     along the sun-to-center optical axis with mouse parallax & shimmer.
     ------------------------------------------------------------------------ */
  function createAnamorphicSunSystem(THREE, sunDirWorld) {
    const group = new THREE.Group();
    group.name = 'nxaAnamorphicSunSystem';

    const ownedTextures = [];
    const ownedMaterials = [];

    const sunDir = (sunDirWorld && typeof sunDirWorld.clone === 'function')
      ? sunDirWorld.clone().normalize()
      : new THREE.Vector3(-1.32, 0.56, 0.42).normalize();

    const SUN_DIST = 6.4;
    const sunBasePos = sunDir.clone().multiplyScalar(SUN_DIST);

    function makeSprite(tex, opacity, scaleX, scaleY) {
      ownedTextures.push(tex);
      const mat = new THREE.SpriteMaterial({
        map: tex,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        opacity: opacity,
      });
      ownedMaterials.push(mat);
      const sp = new THREE.Sprite(mat);
      sp.scale.set(scaleX, scaleY, 1);
      sp.renderOrder = 10;
      group.add(sp);
      return sp;
    }

    // 1. Soft radial sun corona
    const coronaTex = makeRadialGlowTexture(
      THREE,
      'rgba(255,255,255,0.98)',
      'rgba(255,232,184,0.68)',
      'rgba(212,175,106,0.18)',
      256
    );
    const coronaSprite = makeSprite(coronaTex, 0.90, 4.9, 4.9);
    coronaSprite.position.copy(sunBasePos);

    // 2. Crisp optical starburst core
    const coreTex = makeStarburstTexture(THREE);
    const coreSprite = makeSprite(coreTex, 0.88, 1.85, 1.85);
    coreSprite.position.copy(sunBasePos);

    // 3. Wide horizontal blue-gold anamorphic streak + secondary cyan razor streak
    const primaryStreakTex = makeAnamorphicStreakTexture(THREE, 'primary');
    const primaryStreak = makeSprite(primaryStreakTex, 0.74, 10.8, 0.78);
    primaryStreak.position.copy(sunBasePos);

    const razorStreakTex = makeAnamorphicStreakTexture(THREE, 'razor');
    const razorStreak = makeSprite(razorStreakTex, 0.46, 13.4, 0.24);
    razorStreak.position.copy(sunBasePos);

    // 4. Four chromatic optical lens ghosts (gold / cyan / amber / blue-gold)
    const ghostSpecs = [
      {
        axis: 0.48,
        scale: 0.85,
        baseOpacity: 0.34,
        parallax: 0.35,
        phase: 0.0,
        tex: makeLensGhostTexture(THREE, 'hex', 'rgba(243,215,153,0.42)', 'rgba(212,175,106,0.18)'),
      },
      {
        axis: -0.24,
        scale: 1.35,
        baseOpacity: 0.32,
        parallax: -0.55,
        phase: 1.4,
        tex: makeLensGhostTexture(THREE, 'ring', 'rgba(96,165,250,0.34)', 'rgba(56,189,248,0.22)'),
      },
      {
        axis: -0.56,
        scale: 0.92,
        baseOpacity: 0.38,
        parallax: -0.85,
        phase: 2.7,
        tex: makeLensGhostTexture(THREE, 'hex', 'rgba(251,191,36,0.44)', 'rgba(245,158,11,0.16)'),
      },
      {
        axis: -0.94,
        scale: 1.78,
        baseOpacity: 0.24,
        parallax: -1.15,
        phase: 4.1,
        tex: makeLensGhostTexture(THREE, 'orb', 'rgba(147,197,253,0.32)', 'rgba(243,215,153,0.14)'),
      },
    ];

    const ghosts = ghostSpecs.map((spec) => {
      const sp = makeSprite(spec.tex, spec.baseOpacity, spec.scale, spec.scale);
      sp.position.copy(sunBasePos).multiplyScalar(spec.axis);
      return { sprite: sp, spec: spec };
    });

    // Reusable scratch vectors for zero-GC updates & screen projection
    const scratchOrigin = new THREE.Vector3(0, 0.13, 0);
    const scratchAxis = new THREE.Vector3();
    const scratchRight = new THREE.Vector3(1, 0, 0);
    const scratchUp = new THREE.Vector3(0, 1, 0);
    const scratchPos = new THREE.Vector3();
    const scratchSunProj = new THREE.Vector3();
    const scratchCamFwd = new THREE.Vector3();
    const scratchToSun = new THREE.Vector3();
    const sunScreenResult = { x: 0.2, y: 0.72, visible: true };

    function getSunScreenPos(camera) {
      if (!camera) {
        sunScreenResult.x = 0.2;
        sunScreenResult.y = 0.72;
        sunScreenResult.visible = false;
        return sunScreenResult;
      }
      if (camera.updateMatrixWorld) camera.updateMatrixWorld();
      scratchSunProj.copy(coronaSprite.position);
      scratchToSun.copy(scratchSunProj).sub(camera.position).normalize();
      scratchCamFwd.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
      const inFront = scratchToSun.dot(scratchCamFwd) > 0.05;

      scratchSunProj.project(camera);
      const u = scratchSunProj.x * 0.5 + 0.5;
      const v = scratchSunProj.y * 0.5 + 0.5;
      const onOrNearScreen =
        inFront &&
        scratchSunProj.z <= 1.0 &&
        u >= -0.35 &&
        u <= 1.35 &&
        v >= -0.35 &&
        v <= 1.35;

      sunScreenResult.x = u;
      sunScreenResult.y = v;
      sunScreenResult.visible = onOrNearScreen;
      return sunScreenResult;
    }

    function update(t, camera, mouseX, mouseY) {
      const time = typeof t === 'number' ? t : 0;
      const mx = typeof mouseX === 'number' ? mouseX : 0;
      const my = typeof mouseY === 'number' ? mouseY : 0;

      // Extract camera right/up vectors for cinema optical-plane parallax
      if (camera && camera.matrixWorld) {
        scratchRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
        scratchUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
      } else {
        scratchRight.set(1, 0, 0);
        scratchUp.set(0, 1, 0);
      }

      // Subtle atmospheric shimmer on corona & anamorphic streaks
      const shimmer = 1.0 + 0.055 * Math.sin(time * 2.4) + 0.025 * Math.sin(time * 5.7);
      const streakShimmer = 1.0 + 0.08 * Math.sin(time * 3.1 + 0.8);

      // Sun base shifts very subtly with parallax
      scratchPos
        .copy(sunBasePos)
        .addScaledVector(scratchRight, -mx * 0.45)
        .addScaledVector(scratchUp, my * 0.35);

      coronaSprite.position.copy(scratchPos);
      coronaSprite.scale.set(4.9 * shimmer, 4.9 * shimmer, 1);
      coronaSprite.material.opacity = 0.88 * shimmer;

      coreSprite.position.copy(scratchPos);
      coreSprite.scale.set(1.85 * shimmer, 1.85 * shimmer, 1);

      primaryStreak.position.copy(scratchPos);
      primaryStreak.scale.set(10.8 * streakShimmer, 0.78 * (0.96 + 0.06 * shimmer), 1);
      primaryStreak.material.opacity = Math.min(0.95, 0.72 * streakShimmer);

      razorStreak.position.copy(scratchPos);
      razorStreak.scale.set(13.4 * streakShimmer, 0.24, 1);
      razorStreak.material.opacity = 0.42 + 0.10 * Math.sin(time * 4.2);

      // Optical axis from scene center to sun
      scratchAxis.copy(scratchPos).sub(scratchOrigin);

      for (let i = 0; i < ghosts.length; i++) {
        const g = ghosts[i];
        const sp = g.spec;
        const pulse = 0.90 + 0.12 * Math.sin(time * 2.1 + sp.phase);
        g.sprite.position
          .copy(scratchOrigin)
          .addScaledVector(scratchAxis, sp.axis)
          .addScaledVector(scratchRight, mx * sp.parallax * 2.2)
          .addScaledVector(scratchUp, -my * sp.parallax * 1.6);
        const sc = sp.scale * (0.96 + 0.05 * Math.sin(time * 1.7 + sp.phase));
        g.sprite.scale.set(sc, sc, 1);
        g.sprite.material.opacity = sp.baseOpacity * pulse;
      }
    }

    function dispose() {
      for (let i = 0; i < ownedMaterials.length; i++) {
        try { ownedMaterials[i].dispose(); } catch (_) {}
      }
      for (let i = 0; i < ownedTextures.length; i++) {
        try { ownedTextures[i].dispose(); } catch (_) {}
      }
      if (group.parent) group.parent.remove(group);
      group.clear();
    }

    return {
      group: group,
      update: update,
      getSunScreenPos: getSunScreenPos,
      dispose: dispose,
    };
  }

  /* ------------------------------------------------------------------------
     3. createSatelliteConstellation(THREE)
     3 inclined hairline orbital gyro rings (radius 1.24, 1.31, 1.38) +
     3 sleek micro-orbital 3D satellites (~0.35x proportions) with procedural
     photovoltaic solar-cell + gold busbar wings, parabolic nadir comms dish,
     fading orbital wake trail, nav beacon, and smooth camera-proximity fade
     (opacity -> 0 within 0.85 units of camera so close-ups never photobomb).
     ------------------------------------------------------------------------ */
  function createSatelliteConstellation(THREE) {
    const group = new THREE.Group();
    group.name = 'nxaSatelliteConstellation';

    const ownedGeometries = [];
    const ownedMaterials = [];
    const ownedTextures = [];

    // Helper: build a sleek curved orbital wake ribbon trailing behind angle 0
    function buildWakeRibbonGeometry(radius, arcLen, halfWidth, segments) {
      const segs = segments || 24;
      const positions = new Float32Array((segs + 1) * 2 * 3);
      const uvs = new Float32Array((segs + 1) * 2 * 2);
      const indices = [];

      for (let i = 0; i <= segs; i++) {
        const u = i / segs; // 0 = tail, 1 = satellite head
        const a = -arcLen * (1 - u);
        const taper = 0.25 + 0.75 * u;
        const rInner = radius - halfWidth * taper;
        const rOuter = radius + halfWidth * taper;
        const ca = Math.cos(a);
        const sa = Math.sin(a);

        const baseV = i * 2;
        positions[baseV * 3] = ca * rInner;
        positions[baseV * 3 + 1] = sa * rInner;
        positions[baseV * 3 + 2] = 0;

        positions[(baseV + 1) * 3] = ca * rOuter;
        positions[(baseV + 1) * 3 + 1] = sa * rOuter;
        positions[(baseV + 1) * 3 + 2] = 0;

        uvs[baseV * 2] = u;
        uvs[baseV * 2 + 1] = 0;
        uvs[(baseV + 1) * 2] = u;
        uvs[(baseV + 1) * 2 + 1] = 1;

        if (i < segs) {
          const i0 = baseV;
          const i1 = baseV + 1;
          const i2 = baseV + 2;
          const i3 = baseV + 3;
          indices.push(i0, i1, i2, i1, i3, i2);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      return geo;
    }

    // Shared sleek micro-orbital geometries (~0.35x realistic scale)
    const busGeo = new THREE.BoxGeometry(0.0080, 0.0058, 0.0066);
    const panelGeo = new THREE.BoxGeometry(0.0172, 0.00065, 0.0056);
    const strutGeo = new THREE.BoxGeometry(0.0044, 0.00075, 0.00075);
    const dishGeo = new THREE.SphereGeometry(0.0029, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42);
    const hornGeo = new THREE.CylinderGeometry(0.00022, 0.00042, 0.0024, 6);
    ownedGeometries.push(busGeo, panelGeo, strutGeo, dishGeo, hornGeo);

    // Procedural photovoltaic solar-cell + gold busbar CanvasTexture
    const solarPanelTex = makeSolarPanelTexture(THREE);
    const cyanWakeTex = makeWakeTrailTexture(THREE, '125,211,252', '56,189,248');
    const goldWakeTex = makeWakeTrailTexture(THREE, '243,215,153', '212,175,106');
    const cyanBeaconTex = makeRadialGlowTexture(
      THREE,
      'rgba(255,255,255,1)',
      'rgba(56,189,248,0.85)',
      'rgba(14,165,233,0.18)',
      64
    );
    const goldBeaconTex = makeRadialGlowTexture(
      THREE,
      'rgba(255,255,255,1)',
      'rgba(243,215,153,0.88)',
      'rgba(212,175,106,0.20)',
      64
    );
    ownedTextures.push(solarPanelTex, cyanWakeTex, goldWakeTex, cyanBeaconTex, goldBeaconTex);

    const orbitSpecs = [
      {
        radius: 1.24,
        rotX: Math.PI * 0.42,
        rotY: 0.24,
        rotZ: 0.12,
        ringColor: 0xd4af6a,
        ringOpacity: 0.22,
        speed: 0.42,
        baseAngle: 0.55,
        precess: 0.018,
        beaconTex: cyanBeaconTex,
        wakeTex: cyanWakeTex,
        blinkFreq: 5.2,
      },
      {
        radius: 1.31,
        rotX: Math.PI * 0.61,
        rotY: -0.48,
        rotZ: -0.26,
        ringColor: 0x93c5fd,
        ringOpacity: 0.17,
        speed: -0.33,
        baseAngle: 2.65,
        precess: -0.014,
        beaconTex: goldBeaconTex,
        wakeTex: goldWakeTex,
        blinkFreq: 4.1,
      },
      {
        radius: 1.38,
        rotX: Math.PI * 0.28,
        rotY: 0.72,
        rotZ: 0.44,
        ringColor: 0xf3d799,
        ringOpacity: 0.14,
        speed: 0.26,
        baseAngle: 4.45,
        precess: 0.011,
        beaconTex: cyanBeaconTex,
        wakeTex: cyanWakeTex,
        blinkFreq: 6.0,
      },
    ];

    const orbits = orbitSpecs.map((spec) => {
      const orbitGroup = new THREE.Group();
      orbitGroup.rotation.set(spec.rotX, spec.rotY, spec.rotZ);
      group.add(orbitGroup);

      // Hairline orbital gyro ring
      const ringGeo = new THREE.TorusGeometry(spec.radius, 0.0010, 10, 180);
      const ringMat = new THREE.MeshBasicMaterial({
        color: spec.ringColor,
        transparent: true,
        opacity: spec.ringOpacity,
        depthWrite: false,
      });
      ownedGeometries.push(ringGeo);
      ownedMaterials.push(ringMat);
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      orbitGroup.add(ringMesh);

      // Subtle fading orbital wake trail ribbon along the orbit behind the satellite
      const wakeArc = spec.speed >= 0 ? 0.30 : -0.30;
      const wakeGeo = buildWakeRibbonGeometry(spec.radius, wakeArc, 0.0032, 24);
      const wakeMat = new THREE.MeshBasicMaterial({
        map: spec.wakeTex,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        opacity: 0.52,
      });
      ownedGeometries.push(wakeGeo);
      ownedMaterials.push(wakeMat);
      const wakeMesh = new THREE.Mesh(wakeGeo, wakeMat);
      orbitGroup.add(wakeMesh);

      // Per-satellite transparent materials so each satellite fades independently near camera
      const busMat = new THREE.MeshPhongMaterial({
        color: 0xf3d799,
        emissive: 0x4a3512,
        specular: 0xfff8e7,
        shininess: 105,
        transparent: true,
        opacity: 1.0,
      });
      const strutMat = new THREE.MeshBasicMaterial({
        color: 0xd4af6a,
        transparent: true,
        opacity: 1.0,
      });
      const panelMat = new THREE.MeshPhongMaterial({
        map: solarPanelTex,
        emissive: 0x1e3a8a,
        emissiveMap: solarPanelTex,
        emissiveIntensity: 0.38,
        specular: 0xbae6fd,
        shininess: 95,
        transparent: true,
        opacity: 1.0,
      });
      const dishMat = new THREE.MeshPhongMaterial({
        color: 0xe2e8f0,
        emissive: 0x1e293b,
        specular: 0xffffff,
        shininess: 85,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 1.0,
      });
      const beaconMat = new THREE.SpriteMaterial({
        map: spec.beaconTex,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        opacity: 0.88,
      });
      ownedMaterials.push(busMat, strutMat, panelMat, dishMat, beaconMat);

      // Articulated micro-orbital 3D satellite assembly
      const satGroup = new THREE.Group();

      const bus = new THREE.Mesh(busGeo, busMat);
      satGroup.add(bus);

      // Left & right gold struts + textured photovoltaic solar wings
      const leftStrut = new THREE.Mesh(strutGeo, strutMat);
      leftStrut.position.set(-0.0060, 0, 0);
      satGroup.add(leftStrut);

      const rightStrut = new THREE.Mesh(strutGeo, strutMat);
      rightStrut.position.set(0.0060, 0, 0);
      satGroup.add(rightStrut);

      const leftPanel = new THREE.Mesh(panelGeo, panelMat);
      leftPanel.position.set(-0.0162, 0, 0);
      satGroup.add(leftPanel);

      const rightPanel = new THREE.Mesh(panelGeo, panelMat);
      rightPanel.position.set(0.0162, 0, 0);
      satGroup.add(rightPanel);

      // Parabolic nadir comms dish + central feed horn pointing toward Earth
      const dish = new THREE.Mesh(dishGeo, dishMat);
      dish.position.set(0, -0.0024, 0);
      dish.rotation.x = Math.PI;
      satGroup.add(dish);

      const horn = new THREE.Mesh(hornGeo, strutMat);
      horn.position.set(0, -0.0056, 0);
      satGroup.add(horn);

      // Blinking cyan/gold nav beacon sprite
      const beacon = new THREE.Sprite(beaconMat);
      beacon.position.set(0, 0.0054, 0);
      beacon.scale.set(0.022, 0.022, 1);
      satGroup.add(beacon);

      orbitGroup.add(satGroup);

      return {
        orbitGroup: orbitGroup,
        ringMat: ringMat,
        wakeMesh: wakeMesh,
        wakeMat: wakeMat,
        satGroup: satGroup,
        satMaterials: [busMat, strutMat, panelMat, dishMat],
        beacon: beacon,
        spec: spec,
      };
    });

    // Zero-GC scratch vectors for camera-proximity fade
    const scratchSatWorld = new THREE.Vector3();
    const scratchOrigin = new THREE.Vector3(0, 0.13, 0);

    function update(t, camera) {
      const time = typeof t === 'number' ? t : 0;
      const hasCam = !!(camera && camera.position);
      const camCenterDist = hasCam ? camera.position.distanceTo(scratchOrigin) : 3.5;
      // Gently soften orbital gyro rings during deep Ankara close-up
      const ringCloseFade = smoothstep(1.35, 2.05, camCenterDist);

      for (let i = 0; i < orbits.length; i++) {
        const o = orbits[i];
        const sp = o.spec;
        // Subtle gyroscopic ring precession
        o.orbitGroup.rotation.z = sp.rotZ + time * sp.precess;
        o.ringMat.opacity = sp.ringOpacity * (0.28 + 0.72 * ringCloseFade);

        // Smooth orbital motion along the XY plane of the torus
        const angle = sp.baseAngle + time * sp.speed;
        const x = Math.cos(angle) * sp.radius;
        const y = Math.sin(angle) * sp.radius;
        o.satGroup.position.set(x, y, 0);

        // Align satellite nadir (-Y) toward Earth center and wings perpendicular to orbit
        o.satGroup.rotation.z = angle - Math.PI * 0.5;
        o.satGroup.rotation.y = Math.sin(time * 0.9 + i) * 0.18;

        // Rotate orbital wake ribbon to trail directly behind satellite
        o.wakeMesh.rotation.z = angle;

        // Smooth camera-proximity fade: opacity -> 0 whenever within 0.85 units of camera
        let camFade = 1.0;
        if (hasCam) {
          o.orbitGroup.updateMatrixWorld(true);
          o.satGroup.getWorldPosition(scratchSatWorld);
          const camDist = scratchSatWorld.distanceTo(camera.position);
          camFade = smoothstep(0.85, 1.32, camDist);
        }

        if (camFade <= 0.002) {
          o.satGroup.visible = false;
          o.wakeMesh.visible = false;
        } else {
          o.satGroup.visible = true;
          o.wakeMesh.visible = true;

          for (let m = 0; m < o.satMaterials.length; m++) {
            o.satMaterials[m].opacity = camFade;
          }
          o.wakeMat.opacity = 0.52 * camFade * (0.40 + 0.60 * ringCloseFade);

          // Smooth aerospace nav-beacon blink
          const blink = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(time * sp.blinkFreq + i * 2.1), 3.0);
          o.beacon.material.opacity = blink * camFade;
          const bScale = 0.015 + 0.015 * blink;
          o.beacon.scale.set(bScale, bScale, 1);
        }
      }
    }

    function dispose() {
      for (let i = 0; i < ownedGeometries.length; i++) {
        try { ownedGeometries[i].dispose(); } catch (_) {}
      }
      for (let i = 0; i < ownedMaterials.length; i++) {
        try { ownedMaterials[i].dispose(); } catch (_) {}
      }
      for (let i = 0; i < ownedTextures.length; i++) {
        try { ownedTextures[i].dispose(); } catch (_) {}
      }
      if (group.parent) group.parent.remove(group);
      group.clear();
    }

    return { group: group, update: update, dispose: dispose };
  }

  /* ------------------------------------------------------------------------
     4. createGlobalCapitalNetwork(THREE, globeGroup, overlayEl)
     Global hubs -> Ankara (39.92, 32.85) elevated 3D geodesic arcs, 7-segment
     HDR optical bokeh comet streams, pulsing hub beacons, clickable screen-
     projected .nxa-globe-hub-label DOM elements, and pulseHub(hubIndex).
     ------------------------------------------------------------------------ */
  function createGlobalCapitalNetwork(THREE, globeGroup, overlayEl) {
    const ANKARA = { lat: 39.92, lng: 32.85 };
    const HUBS = [
      { name: 'NEW YORK', lat: 40.71, lng: -74.00 },
      { name: 'LONDON', lat: 51.50, lng: -0.12 },
      { name: 'ZURICH', lat: 47.37, lng: 8.54 },
      { name: 'MOSCOW', lat: 55.75, lng: 37.61 },
      { name: 'DUBAI', lat: 25.20, lng: 55.27 },
      { name: 'ISTANBUL', lat: 41.00, lng: 28.97 },
    ];

    const networkGroup = new THREE.Group();
    networkGroup.name = 'nxaGlobalCapitalNetwork';
    if (globeGroup) globeGroup.add(networkGroup);

    const ownedGeometries = [];
    const ownedMaterials = [];
    const ownedTextures = [];
    const domLabels = [];

    const cometTex = makeRadialGlowTexture(
      THREE,
      'rgba(255,255,255,1)',
      'rgba(243,215,153,0.85)',
      'rgba(212,175,106,0.22)',
      128
    );
    const burstTex = makeRadialGlowTexture(
      THREE,
      'rgba(255,255,255,1)',
      'rgba(186,230,253,0.90)',
      'rgba(243,215,153,0.30)',
      128
    );
    ownedTextures.push(cometTex, burstTex);

    const hubRingGeo = new THREE.RingGeometry(0.008, 0.012, 28);
    ownedGeometries.push(hubRingGeo);

    const ankPos = latLngToV3(THREE, ANKARA.lat, ANKARA.lng, 1.005);
    const unitZ = new THREE.Vector3(0, 0, 1);

    const arcEntries = HUBS.map((hub, idx) => {
      const start = latLngToV3(THREE, hub.lat, hub.lng, 1.005);
      const startDir = start.clone().normalize();
      const mid = start.clone().add(ankPos).multiplyScalar(0.5);
      const chordDist = start.distanceTo(ankPos);
      mid.normalize().multiplyScalar(1.0 + Math.min(0.42, 0.10 + chordDist * 0.25));

      const curve = new THREE.QuadraticBezierCurve3(start, mid, ankPos);

      // Subtle gold geodesic tube
      const tubeGeo = new THREE.TubeGeometry(curve, 64, 0.0013, 8, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: 0xf3d799,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      });
      ownedGeometries.push(tubeGeo);
      ownedMaterials.push(tubeMat);
      const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
      networkGroup.add(tubeMesh);

      // Pulsing hub surface beacon sprite
      const hubMat = new THREE.SpriteMaterial({
        map: cometTex,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        opacity: 0.88,
      });
      ownedMaterials.push(hubMat);
      const hubBeacon = new THREE.Sprite(hubMat);
      hubBeacon.position.copy(startDir).multiplyScalar(1.011);
      hubBeacon.scale.set(0.056, 0.056, 1);
      networkGroup.add(hubBeacon);

      // Expanding hub surface pulse ring
      const hubRingMat = new THREE.MeshBasicMaterial({
        color: 0xf3d799,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      });
      ownedMaterials.push(hubRingMat);
      const hubRing = new THREE.Mesh(hubRingGeo, hubRingMat);
      hubRing.position.copy(startDir).multiplyScalar(1.009);
      hubRing.quaternion.setFromUnitVectors(unitZ, startDir);
      networkGroup.add(hubRing);

      // 7-segment tapering HDR optical bokeh comet stream flowing toward Ankara
      const tail = [];
      for (let seg = 0; seg < 7; seg++) {
        const frac = seg / 6;
        const baseOpacity = Math.max(0.10, 0.96 * Math.pow(1 - frac, 1.45));
        const baseScale = 0.086 * (1 - frac * 0.68);
        const spMat = new THREE.SpriteMaterial({
          map: cometTex,
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
          opacity: baseOpacity,
        });
        ownedMaterials.push(spMat);
        const sp = new THREE.Sprite(spMat);
        sp.scale.set(baseScale, baseScale, 1);
        sp.visible = false;
        networkGroup.add(sp);
        tail.push({
          sprite: sp,
          lag: seg * 0.017,
          baseOpacity: baseOpacity,
          baseScale: baseScale,
        });
      }

      // Dedicated high-energy pulse burst (5 sprites) triggered by pulseHub(idx)
      const burstTail = [];
      for (let b = 0; b < 5; b++) {
        const frac = b / 4;
        const bMat = new THREE.SpriteMaterial({
          map: burstTex,
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
          opacity: 1.0 - frac * 0.72,
        });
        ownedMaterials.push(bMat);
        const bSp = new THREE.Sprite(bMat);
        const bSc = 0.135 * (1 - frac * 0.55);
        bSp.scale.set(bSc, bSc, 1);
        bSp.visible = false;
        networkGroup.add(bSp);
        burstTail.push({
          sprite: bSp,
          lag: b * 0.022,
          baseOpacity: 1.0 - frac * 0.72,
        });
      }

      // Screen-projected DOM hub label
      let labelEl = null;
      let onClick = null;
      if (overlayEl && typeof document !== 'undefined') {
        labelEl = document.createElement('div');
        labelEl.className = 'nxa-globe-hub-label';
        labelEl.setAttribute('data-hub-index', String(idx));
        labelEl.textContent = hub.name;
        labelEl.style.opacity = '0';
        labelEl.style.pointerEvents = 'none';
        onClick = function (e) {
          if (e && e.stopPropagation) e.stopPropagation();
          pulseHub(idx);
        };
        labelEl.addEventListener('click', onClick);
        overlayEl.appendChild(labelEl);
        domLabels.push({ el: labelEl, onClick: onClick });
      }

      return {
        index: idx,
        hub: hub,
        start: start,
        curve: curve,
        tubeMat: tubeMat,
        hubBeacon: hubBeacon,
        hubRing: hubRing,
        tail: tail,
        burstTail: burstTail,
        labelEl: labelEl,
        phase: idx * 0.165,
        speed: 0.54 + (idx % 3) * 0.06,
        burstStartTime: -10,
        burstActive: false,
        lastTime: 0,
      };
    });

    let currentTime = 0;

    function pulseHub(hubIndex) {
      const idx = typeof hubIndex === 'number' ? hubIndex : -1;
      if (idx < 0 || idx >= arcEntries.length) return;
      const entry = arcEntries[idx];
      entry.burstStartTime = currentTime;
      entry.burstActive = true;
      if (entry.labelEl) {
        entry.labelEl.classList.add('is-pulsing');
        setTimeout(function () {
          if (entry.labelEl) entry.labelEl.classList.remove('is-pulsing');
        }, 700);
      }
    }

    // Reusable scratch vectors for zero-GC screen projection
    const scratchWorldPos = new THREE.Vector3();
    const scratchNormal = new THREE.Vector3();
    const scratchCamDir = new THREE.Vector3();
    const scratchProj = new THREE.Vector3();
    const scratchAnkWorld = new THREE.Vector3();
    const scratchAnkProj = new THREE.Vector3();
    const scratchGlobeCenter = new THREE.Vector3();
    const scratchPoint = new THREE.Vector3();

    function update(t, camera, w, h) {
      const time = typeof t === 'number' ? t : 0;
      currentTime = time;

      const viewW = typeof w === 'number' && w > 0 ? w : (global.innerWidth || 1280);
      const viewH = typeof h === 'number' && h > 0 ? h : (global.innerHeight || 720);

      if (globeGroup) globeGroup.updateMatrixWorld(true);

      // Compute globe world center & Ankara projected screen coordinates
      let ankOnFront = false;
      let ankScreenX = -9999;
      let ankScreenY = -9999;

      if (camera && globeGroup) {
        scratchGlobeCenter.setFromMatrixPosition(globeGroup.matrixWorld);
        scratchAnkWorld.copy(ankPos).applyMatrix4(globeGroup.matrixWorld);
        scratchNormal.copy(scratchAnkWorld).sub(scratchGlobeCenter).normalize();
        scratchCamDir.copy(camera.position).sub(scratchAnkWorld).normalize();
        ankOnFront = scratchNormal.dot(scratchCamDir) > 0.12;
        if (ankOnFront) {
          scratchAnkProj.copy(scratchAnkWorld).project(camera);
          ankScreenX = (scratchAnkProj.x * 0.5 + 0.5) * viewW;
          ankScreenY = (-scratchAnkProj.y * 0.5 + 0.5) * viewH;
        }
      }

      for (let i = 0; i < arcEntries.length; i++) {
        const entry = arcEntries[i];

        // 1. Primary 7-segment HDR bokeh comet stream
        const headT = (time * entry.speed + entry.phase) % 1.0;
        for (let s = 0; s < entry.tail.length; s++) {
          const seg = entry.tail[s];
          const st = headT - seg.lag;
          if (st >= 0 && st <= 1) {
            seg.sprite.visible = true;
            entry.curve.getPoint(st, scratchPoint);
            seg.sprite.position.copy(scratchPoint);
            // Slight HDR sparkle on head segment
            if (s === 0) {
              const sc = seg.baseScale * (0.92 + 0.14 * Math.sin(time * 8.0 + i));
              seg.sprite.scale.set(sc, sc, 1);
            }
          } else {
            seg.sprite.visible = false;
          }
        }

        // 2. Extra bright surge burst when pulseHub(idx) was triggered
        let burstBoost = 0;
        if (entry.burstActive) {
          const burstAge = time - entry.burstStartTime;
          const burstDuration = 0.85;
          if (burstAge >= 0 && burstAge <= burstDuration + 0.15) {
            const bHeadT = burstAge / burstDuration;
            burstBoost = Math.max(0, 1 - burstAge / (burstDuration + 0.15));
            for (let b = 0; b < entry.burstTail.length; b++) {
              const bSeg = entry.burstTail[b];
              const bt = bHeadT - bSeg.lag;
              if (bt >= 0 && bt <= 1) {
                bSeg.sprite.visible = true;
                entry.curve.getPoint(bt, scratchPoint);
                bSeg.sprite.position.copy(scratchPoint);
                bSeg.sprite.material.opacity = bSeg.baseOpacity * (0.55 + 0.45 * (1 - bt));
              } else {
                bSeg.sprite.visible = false;
              }
            }
          } else {
            entry.burstActive = false;
            for (let b = 0; b < entry.burstTail.length; b++) {
              entry.burstTail[b].sprite.visible = false;
            }
          }
        }

        // 3. Tube opacity & pulsing hub beacon / ring
        entry.tubeMat.opacity = 0.36 + burstBoost * 0.48;
        const hubPulse = 0.85 + 0.22 * Math.sin(time * 3.0 + i * 1.1) + burstBoost * 0.75;
        const bSc = 0.052 * hubPulse;
        entry.hubBeacon.scale.set(bSc, bSc, 1);

        const ringP = (time * 0.65 + i * 0.18) % 1.0;
        const ringSc = 1.0 + ringP * (2.6 + burstBoost * 1.8);
        entry.hubRing.scale.set(ringSc, ringSc, 1);
        entry.hubRing.material.opacity = (0.55 + burstBoost * 0.35) * (1.0 - ringP);

        // 4. Screen-space DOM label projection (visible only when facing camera & clear of Ankara)
        if (entry.labelEl && camera && globeGroup) {
          scratchWorldPos.copy(entry.start).applyMatrix4(globeGroup.matrixWorld);
          scratchNormal.copy(scratchWorldPos).sub(scratchGlobeCenter).normalize();
          scratchCamDir.copy(camera.position).sub(scratchWorldPos).normalize();
          const facing = scratchNormal.dot(scratchCamDir);

          if (facing > 0.30) {
            scratchProj.copy(scratchWorldPos).project(camera);
            const sx = (scratchProj.x * 0.5 + 0.5) * viewW;
            const sy = (-scratchProj.y * 0.5 + 0.5) * viewH;

            const inBounds = sx > 28 && sx < viewW - 88 && sy > 36 && sy < viewH - 36 && scratchProj.z < 1;
            let overlapsAnkara = false;
            if (ankOnFront) {
              const dx = sx - ankScreenX;
              const dy = sy - ankScreenY;
              overlapsAnkara = (dx * dx + dy * dy) < (74 * 74);
            }

            if (inBounds && !overlapsAnkara) {
              const fade = Math.min(1, (facing - 0.30) / 0.25);
              entry.labelEl.style.left = sx.toFixed(1) + 'px';
              entry.labelEl.style.top = sy.toFixed(1) + 'px';
              entry.labelEl.style.opacity = (fade * 0.92).toFixed(3);
              entry.labelEl.style.pointerEvents = 'auto';
              entry.labelEl.style.cursor = 'pointer';
            } else {
              entry.labelEl.style.opacity = '0';
              entry.labelEl.style.pointerEvents = 'none';
            }
          } else {
            entry.labelEl.style.opacity = '0';
            entry.labelEl.style.pointerEvents = 'none';
          }
        }
      }
    }

    function dispose() {
      for (let i = 0; i < domLabels.length; i++) {
        try {
          domLabels[i].el.removeEventListener('click', domLabels[i].onClick);
          if (domLabels[i].el.parentNode) domLabels[i].el.parentNode.removeChild(domLabels[i].el);
        } catch (_) {}
      }
      domLabels.length = 0;

      for (let i = 0; i < ownedGeometries.length; i++) {
        try { ownedGeometries[i].dispose(); } catch (_) {}
      }
      for (let i = 0; i < ownedMaterials.length; i++) {
        try { ownedMaterials[i].dispose(); } catch (_) {}
      }
      for (let i = 0; i < ownedTextures.length; i++) {
        try { ownedTextures[i].dispose(); } catch (_) {}
      }
      if (networkGroup.parent) networkGroup.parent.remove(networkGroup);
      networkGroup.clear();
    }

    return {
      group: networkGroup,
      hubs: HUBS.slice(),
      update: update,
      pulseHub: pulseHub,
      dispose: dispose,
    };
  }

  /* ------------------------------------------------------------------------
     5. createAnkaraHologramLock(THREE, globeGroup, overlayEl)
     At Ankara (39.92, 32.85, surface radius 1.005), aligned along the outward
     surface normal:
       - Sleek translucent golden-white vertical light spire
       - Subtle animated hexagonal holographic scan grid + sweep projected
         tangent to Anatolia
       - 3 razor-thin counter-rotating orbital reticles + 2 expanding radar
         pulse rings
       - 5 glowing prestige corridor vertical micro-needles (Çankaya, Beytepe,
         İncek, Oran, Yaşamkent) rising gracefully when progress > 0.52, with
         subtle screen-projected DOM micro-tags (.nxa-corridor-pin) when
         closely locked (progress > 0.68)
     ------------------------------------------------------------------------ */
  function createAnkaraHologramLock(THREE, globeGroup, overlayEl) {
    const ANKARA_LAT = 39.92;
    const ANKARA_LNG = 32.85;
    const SURFACE_R = 1.005;

    const anchorPos = latLngToV3(THREE, ANKARA_LAT, ANKARA_LNG, SURFACE_R);
    const normal = anchorPos.clone().normalize();

    const anchorGroup = new THREE.Group();
    anchorGroup.name = 'nxaAnkaraHologramLock';
    anchorGroup.position.copy(anchorPos);
    anchorGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    if (globeGroup) globeGroup.add(anchorGroup);

    const ownedGeometries = [];
    const ownedMaterials = [];
    const ownedTextures = [];
    const corridorPins = [];

    const hostOverlay =
      overlayEl ||
      (typeof document !== 'undefined' ? document.getElementById('nxaGlobeIntroOverlay') : null);

    // 1. Sleek translucent golden-white vertical light spire (0.145 units tall along local +Z)
    const PILLAR_HEIGHT = 0.145;
    const pillarTex = makePillarTexture(THREE);
    ownedTextures.push(pillarTex);

    const outerPillarGeo = new THREE.CylinderGeometry(0.0028, 0.0105, PILLAR_HEIGHT, 24, 1, true);
    outerPillarGeo.rotateX(Math.PI * 0.5);
    outerPillarGeo.translate(0, 0, PILLAR_HEIGHT * 0.5);
    const outerPillarMat = new THREE.MeshBasicMaterial({
      map: pillarTex,
      color: 0xf3d799,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
    ownedGeometries.push(outerPillarGeo);
    ownedMaterials.push(outerPillarMat);
    const outerPillar = new THREE.Mesh(outerPillarGeo, outerPillarMat);
    anchorGroup.add(outerPillar);

    // Inner razor golden-white core beam
    const corePillarGeo = new THREE.CylinderGeometry(0.0008, 0.0020, PILLAR_HEIGHT, 12, 1, true);
    corePillarGeo.rotateX(Math.PI * 0.5);
    corePillarGeo.translate(0, 0, PILLAR_HEIGHT * 0.5);
    const corePillarMat = new THREE.MeshBasicMaterial({
      map: pillarTex,
      color: 0xfffdf5,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      opacity: 0.92,
    });
    ownedGeometries.push(corePillarGeo);
    ownedMaterials.push(corePillarMat);
    const corePillar = new THREE.Mesh(corePillarGeo, corePillarMat);
    anchorGroup.add(corePillar);

    // Surface radiant anchor beacon sprite
    const glowTex = makeRadialGlowTexture(
      THREE,
      'rgba(255,255,255,1)',
      'rgba(243,215,153,0.92)',
      'rgba(212,175,106,0.22)',
      128
    );
    ownedTextures.push(glowTex);

    const anchorBeaconMat = new THREE.SpriteMaterial({
      map: glowTex,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: 0.95,
    });
    ownedMaterials.push(anchorBeaconMat);
    const anchorBeacon = new THREE.Sprite(anchorBeaconMat);
    anchorBeacon.position.set(0, 0, 0.005);
    anchorBeacon.scale.set(0.105, 0.105, 1);
    anchorGroup.add(anchorBeacon);

    // 2. Subtle animated hexagonal holographic scan grid + sweep tangent to Anatolia
    const hexGridTex = makeHexScanGridTexture(THREE);
    const hexSweepTex = makeHexScanSweepTexture(THREE);
    ownedTextures.push(hexGridTex, hexSweepTex);

    const hexGridGeo = new THREE.PlaneGeometry(0.165, 0.165);
    const hexGridMat = new THREE.MeshBasicMaterial({
      map: hexGridTex,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      opacity: 0.0,
    });
    ownedGeometries.push(hexGridGeo);
    ownedMaterials.push(hexGridMat);
    const hexGridMesh = new THREE.Mesh(hexGridGeo, hexGridMat);
    hexGridMesh.position.set(0, 0, 0.0022);
    anchorGroup.add(hexGridMesh);

    const hexSweepGeo = new THREE.PlaneGeometry(0.145, 0.145);
    const hexSweepMat = new THREE.MeshBasicMaterial({
      map: hexSweepTex,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      opacity: 0.0,
    });
    ownedGeometries.push(hexSweepGeo);
    ownedMaterials.push(hexSweepMat);
    const hexSweepMesh = new THREE.Mesh(hexSweepGeo, hexSweepMat);
    hexSweepMesh.position.set(0, 0, 0.0028);
    anchorGroup.add(hexSweepMesh);

    // 3. Three razor-thin counter-rotating orbital reticles
    const reticleSpecs = [
      { mode: 'inner', size: 0.046, z: 0.004, speed: 0.78, baseOpacity: 0.90 },
      { mode: 'mid', size: 0.076, z: 0.006, speed: -0.52, baseOpacity: 0.78 },
      { mode: 'outer', size: 0.110, z: 0.008, speed: 0.34, baseOpacity: 0.70 },
    ];

    const reticles = reticleSpecs.map((spec) => {
      const tex = makeReticleTexture(THREE, spec.mode);
      ownedTextures.push(tex);
      const geo = new THREE.PlaneGeometry(spec.size, spec.size);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        opacity: spec.baseOpacity,
      });
      ownedGeometries.push(geo);
      ownedMaterials.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(0, 0, spec.z);
      anchorGroup.add(mesh);
      return { mesh: mesh, spec: spec };
    });

    // 2 expanding radar pulse rings
    const shockGeo = new THREE.RingGeometry(0.0115, 0.0140, 56);
    ownedGeometries.push(shockGeo);
    const shockwaves = [0.0, 0.5].map((offset) => {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf3d799,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        opacity: 0.8,
      });
      ownedMaterials.push(mat);
      const mesh = new THREE.Mesh(shockGeo, mat);
      mesh.position.set(0, 0, 0.0032);
      anchorGroup.add(mesh);
      return { mesh: mesh, offset: offset };
    });

    // 4. Five glowing prestige corridor vertical micro-needles + DOM micro-tags (.nxa-corridor-pin)
    const corridorSpecs = [
      { name: 'Çankaya', dx: 0.010, dy: -0.015, height: 0.036, delay: 0.00, nudgeX: 16, nudgeY: -10 },
      { name: 'Beytepe', dx: -0.024, dy: -0.010, height: 0.032, delay: 0.035, nudgeX: -18, nudgeY: -14 },
      { name: 'İncek', dx: -0.020, dy: -0.028, height: 0.030, delay: 0.065, nudgeX: -16, nudgeY: 14 },
      { name: 'Oran', dx: 0.018, dy: -0.026, height: 0.031, delay: 0.095, nudgeX: 18, nudgeY: 12 },
      { name: 'Yaşamkent', dx: -0.035, dy: 0.004, height: 0.028, delay: 0.12, nudgeX: -22, nudgeY: -4 },
    ];

    const microRingGeo = new THREE.RingGeometry(0.0028, 0.0042, 24);
    const needleUnitGeo = new THREE.CylinderGeometry(0.00035, 0.00105, 1.0, 10, 1, true);
    needleUnitGeo.rotateX(Math.PI * 0.5);
    needleUnitGeo.translate(0, 0, 0.5); // base at z=0, grows along +Z
    ownedGeometries.push(microRingGeo, needleUnitGeo);

    const corridorNodes = corridorSpecs.map((spec, idx) => {
      const distSq = spec.dx * spec.dx + spec.dy * spec.dy;
      const zCurve = 0.0022 - distSq * 0.48;

      // Vertical glowing holographic micro-needle rising out of the surface
      const needleMat = new THREE.MeshBasicMaterial({
        map: pillarTex,
        color: 0xfff4d6,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      });
      ownedMaterials.push(needleMat);
      const needle = new THREE.Mesh(needleUnitGeo, needleMat);
      needle.position.set(spec.dx, spec.dy, zCurve);
      needle.scale.set(1, 1, 0.0001);
      needle.visible = false;
      anchorGroup.add(needle);

      // Glowing tip beacon sprite riding at the top of the micro-needle
      const spMat = new THREE.SpriteMaterial({
        map: glowTex,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      });
      ownedMaterials.push(spMat);
      const sprite = new THREE.Sprite(spMat);
      sprite.position.set(spec.dx, spec.dy, zCurve + 0.002);
      sprite.scale.set(0.001, 0.001, 1);
      sprite.visible = false;
      anchorGroup.add(sprite);

      // Subtle micro targeting halo at needle base
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xf3d799,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      });
      ownedMaterials.push(ringMat);
      const ring = new THREE.Mesh(microRingGeo, ringMat);
      ring.position.set(spec.dx, spec.dy, zCurve + 0.001);
      ring.visible = false;
      anchorGroup.add(ring);

      // Ultra-fine golden filament connecting corridor base to Ankara core
      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0.003),
        new THREE.Vector3(spec.dx, spec.dy, zCurve + 0.001),
      ]);
      const lineMat = new THREE.LineBasicMaterial({
        color: 0xd4af6a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      });
      ownedGeometries.push(lineGeo);
      ownedMaterials.push(lineMat);
      const filament = new THREE.Line(lineGeo, lineMat);
      filament.visible = false;
      anchorGroup.add(filament);

      // Subtle DOM micro-tag (.nxa-corridor-pin) shown during close-up lock (progress > 0.68)
      let pinEl = null;
      if (hostOverlay && typeof document !== 'undefined') {
        pinEl = document.createElement('div');
        pinEl.className = 'nxa-corridor-pin';
        pinEl.setAttribute('data-corridor', spec.name);
        pinEl.setAttribute('data-corridor-index', String(idx));
        pinEl.textContent = spec.name;
        pinEl.style.opacity = '0';
        pinEl.style.pointerEvents = 'none';
        hostOverlay.appendChild(pinEl);
        corridorPins.push(pinEl);
      }

      return {
        name: spec.name,
        dx: spec.dx,
        dy: spec.dy,
        zCurve: zCurve,
        height: spec.height,
        nudgeX: spec.nudgeX,
        nudgeY: spec.nudgeY,
        needle: needle,
        sprite: sprite,
        ring: ring,
        filament: filament,
        pinEl: pinEl,
        delay: spec.delay,
      };
    });

    // Zero-GC scratch vectors for corridor DOM micro-tag projection
    const scratchTipLocal = new THREE.Vector3();
    const scratchTipWorld = new THREE.Vector3();
    const scratchTipProj = new THREE.Vector3();

    function update(t, progress, camera, w, h) {
      const time = typeof t === 'number' ? t : 0;
      const prog = typeof progress === 'number' ? Math.max(0, Math.min(1, progress)) : 0;

      const viewW = typeof w === 'number' && w > 0 ? w : (global.innerWidth || 1280);
      const viewH = typeof h === 'number' && h > 0 ? h : (global.innerHeight || 720);

      // Holographic lock intensifies during orbital descent
      const lockFactor = smoothstep(0.42, 0.76, prog);
      // Soft dissolve near the very end into cloud-break finale
      const endFade = 1.0 - smoothstep(0.90, 0.99, prog);

      // 1. Sleek golden-white vertical light spire breathing & height growth
      const pillarPulse = 0.90 + 0.12 * Math.sin(time * 3.6);
      const pillarScaleZ = 0.50 + 0.50 * lockFactor;
      const spireWidth = 1.0 + 0.05 * Math.sin(time * 2.5);
      outerPillar.scale.set(spireWidth, spireWidth, pillarScaleZ);
      outerPillarMat.opacity = (0.34 + 0.44 * lockFactor) * pillarPulse * endFade;
      corePillar.scale.set(1, 1, pillarScaleZ);
      corePillarMat.opacity = (0.48 + 0.46 * lockFactor) * pillarPulse * endFade;

      const beaconSc = (0.090 + 0.045 * lockFactor) * (0.94 + 0.08 * Math.sin(time * 4.5));
      anchorBeacon.scale.set(beaconSc, beaconSc, 1);
      anchorBeaconMat.opacity = 0.95 * endFade;

      // 2. Animated hexagonal holographic scan grid + rotating sweep tangent to Anatolia
      const hexReveal = smoothstep(0.40, 0.70, prog) * endFade;
      hexGridMesh.visible = hexReveal > 0.005;
      hexSweepMesh.visible = hexReveal > 0.005;
      if (hexReveal > 0.005) {
        hexGridMesh.rotation.z = time * 0.06;
        const hexPulse = 0.88 + 0.12 * Math.sin(time * 2.4);
        const hexSc = 0.86 + 0.18 * lockFactor;
        hexGridMesh.scale.set(hexSc, hexSc, 1);
        hexGridMat.opacity = 0.58 * hexReveal * hexPulse;

        hexSweepMesh.rotation.z = -time * 1.15;
        hexSweepMesh.scale.set(hexSc, hexSc, 1);
        hexSweepMat.opacity = 0.65 * hexReveal;
      }

      // 3. Three razor-thin counter-rotating orbital reticles (tighten smoothly on lock)
      const lockTighten = 1.18 - 0.22 * lockFactor;
      for (let i = 0; i < reticles.length; i++) {
        const r = reticles[i];
        r.mesh.rotation.z = time * r.spec.speed;
        const sc = lockTighten * (1.0 + 0.022 * Math.sin(time * 2.8 + i * 1.4));
        r.mesh.scale.set(sc, sc, 1);
        r.mesh.material.opacity = r.spec.baseOpacity * (0.45 + 0.55 * lockFactor) * endFade;
      }

      // 4. Expanding radar pulse rings
      for (let s = 0; s < shockwaves.length; s++) {
        const sw = shockwaves[s];
        const p = (time * 0.68 + sw.offset) % 1.0;
        const sc = 1.0 + p * 3.9;
        sw.mesh.scale.set(sc, sc, 1);
        sw.mesh.material.opacity = (0.60 + 0.28 * lockFactor) * Math.pow(1.0 - p, 1.3) * endFade;
      }

      // 5. Five glowing prestige corridor vertical micro-needles (rise when progress > 0.52)
      //    + subtle DOM micro-tags (.nxa-corridor-pin) when closely locked (progress > 0.68)
      const pinFade = smoothstep(0.68, 0.77, prog) * (1.0 - smoothstep(0.89, 0.96, prog));
      const canProjectPins = !!(camera && pinFade > 0.01);
      if (canProjectPins) {
        anchorGroup.updateMatrixWorld(true);
      }

      for (let n = 0; n < corridorNodes.length; n++) {
        const node = corridorNodes[n];
        const startP = 0.52 + node.delay;
        const rise = smoothstep(startP, Math.min(0.92, startP + 0.16), prog);

        if (rise > 0.002 && endFade > 0.005) {
          const twinkle = 0.88 + 0.14 * Math.sin(time * 4.4 + n * 1.35);
          const curHeight = Math.max(0.0005, node.height * rise);

          node.needle.visible = true;
          node.needle.scale.set(1, 1, curHeight);
          node.needle.material.opacity = 0.86 * rise * endFade;

          const spSc = 0.022 * rise * twinkle;
          node.sprite.visible = true;
          node.sprite.position.set(node.dx, node.dy, node.zCurve + curHeight);
          node.sprite.scale.set(spSc, spSc, 1);
          node.sprite.material.opacity = 0.94 * rise * endFade;

          const rSc = 0.65 + 0.52 * rise + 0.08 * Math.sin(time * 3.2 + n);
          node.ring.visible = true;
          node.ring.scale.set(rSc, rSc, 1);
          node.ring.material.opacity = 0.56 * rise * endFade;

          node.filament.visible = true;
          node.filament.material.opacity = 0.42 * rise * endFade;

          if (node.pinEl) {
            if (canProjectPins) {
              scratchTipLocal.set(node.dx, node.dy, node.zCurve + curHeight + 0.004);
              scratchTipWorld.copy(scratchTipLocal).applyMatrix4(anchorGroup.matrixWorld);
              scratchTipProj.copy(scratchTipWorld).project(camera);

              const sx = (scratchTipProj.x * 0.5 + 0.5) * viewW + node.nudgeX;
              const sy = (-scratchTipProj.y * 0.5 + 0.5) * viewH + node.nudgeY;
              const inBounds =
                scratchTipProj.z < 1.0 &&
                sx > 24 &&
                sx < viewW - 76 &&
                sy > 32 &&
                sy < viewH - 44;

              if (inBounds) {
                node.pinEl.style.left = sx.toFixed(1) + 'px';
                node.pinEl.style.top = sy.toFixed(1) + 'px';
                node.pinEl.style.opacity = (pinFade * rise * 0.94).toFixed(3);
                node.pinEl.classList.add('is-active');
              } else {
                node.pinEl.style.opacity = '0';
                node.pinEl.classList.remove('is-active');
              }
            } else {
              node.pinEl.style.opacity = '0';
              node.pinEl.classList.remove('is-active');
            }
          }
        } else {
          node.needle.visible = false;
          node.sprite.visible = false;
          node.ring.visible = false;
          node.filament.visible = false;
          if (node.pinEl) {
            node.pinEl.style.opacity = '0';
            node.pinEl.classList.remove('is-active');
          }
        }
      }
    }

    function dispose() {
      for (let i = 0; i < corridorPins.length; i++) {
        try {
          if (corridorPins[i].parentNode) corridorPins[i].parentNode.removeChild(corridorPins[i]);
        } catch (_) {}
      }
      corridorPins.length = 0;

      for (let i = 0; i < ownedGeometries.length; i++) {
        try { ownedGeometries[i].dispose(); } catch (_) {}
      }
      for (let i = 0; i < ownedMaterials.length; i++) {
        try { ownedMaterials[i].dispose(); } catch (_) {}
      }
      for (let i = 0; i < ownedTextures.length; i++) {
        try { ownedTextures[i].dispose(); } catch (_) {}
      }
      if (anchorGroup.parent) anchorGroup.parent.remove(anchorGroup);
      anchorGroup.clear();
    }

    return {
      anchorPos: anchorPos,
      group: anchorGroup,
      update: update,
      dispose: dispose,
    };
  }

  /* ------------------------------------------------------------------------
     6. createCloudBreakOverlay(THREE)
     Stratospheric Cloud-Break Finale:
     6 ultra-soft procedural volumetric cloud-wisp sprites positioned around
     the camera's forward corridor (-Z). Invisible (opacity: 0) until
     finaleZoom > 0.15, then gracefully rushing past the camera edges with
     warm golden-blue atmospheric scattering into Ankara.
     Works cleanly whether attached to `camera` OR `scene` (pass optional
     `camera` as 3rd arg to `update(t, finaleZoom, camera)` if on `scene`).
     ------------------------------------------------------------------------ */
  function createCloudBreakOverlay(THREE) {
    const group = new THREE.Group();
    group.name = 'nxaStratosphericCloudBreak';
    group.visible = false;

    const ownedMaterials = [];
    const ownedTextures = [];

    const warmWispTex = makeVolumetricCloudWispTexture(THREE, 'warm');
    const coolWispTex = makeVolumetricCloudWispTexture(THREE, 'cool');
    ownedTextures.push(warmWispTex, coolWispTex);

    // 6 volumetric wisps arranged radially around the camera's forward corridor
    const wispSpecs = [
      { angle: 0.25, radius: 0.56, zStart: -1.65, zEnd: -0.22, baseScale: 1.05, maxOpacity: 0.52, rotSpeed: 0.14, phase: 0.0, tex: warmWispTex },
      { angle: 1.32, radius: 0.52, zStart: -1.50, zEnd: -0.18, baseScale: 1.18, maxOpacity: 0.48, rotSpeed: -0.12, phase: 0.8, tex: coolWispTex },
      { angle: 2.38, radius: 0.58, zStart: -1.72, zEnd: -0.25, baseScale: 1.12, maxOpacity: 0.50, rotSpeed: 0.11, phase: 1.7, tex: warmWispTex },
      { angle: 3.42, radius: 0.54, zStart: -1.58, zEnd: -0.20, baseScale: 1.24, maxOpacity: 0.46, rotSpeed: -0.15, phase: 2.5, tex: coolWispTex },
      { angle: 4.48, radius: 0.60, zStart: -1.78, zEnd: -0.28, baseScale: 1.08, maxOpacity: 0.52, rotSpeed: 0.13, phase: 3.3, tex: warmWispTex },
      { angle: 5.52, radius: 0.50, zStart: -1.45, zEnd: -0.16, baseScale: 1.20, maxOpacity: 0.48, rotSpeed: -0.10, phase: 4.2, tex: coolWispTex },
    ];

    const wisps = wispSpecs.map((spec) => {
      const mat = new THREE.SpriteMaterial({
        map: spec.tex,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        opacity: 0,
      });
      ownedMaterials.push(mat);
      const sp = new THREE.Sprite(mat);
      sp.scale.set(spec.baseScale, spec.baseScale, 1);
      sp.renderOrder = 20;
      group.add(sp);
      return { sprite: sp, mat: mat, spec: spec };
    });

    function update(t, finaleZoom, camera) {
      const time = typeof t === 'number' ? t : 0;
      const fz = typeof finaleZoom === 'number' ? Math.max(0, Math.min(1, finaleZoom)) : 0;

      // Sync to camera automatically if caller attached group to scene instead of camera
      if (camera && group.parent !== camera) {
        group.position.copy(camera.position);
        group.quaternion.copy(camera.quaternion);
      }

      if (fz <= 0.15) {
        group.visible = false;
        for (let i = 0; i < wisps.length; i++) {
          wisps[i].mat.opacity = 0;
        }
        return;
      }

      group.visible = true;
      const rush = smoothstep(0.15, 1.0, fz);
      // Soft atmospheric bell envelope: glides in gently, blooms warm-blue, stays silky into dissolve
      const fadeIn = smoothstep(0.15, 0.52, fz);
      const tailSoft = 1.0 - 0.18 * smoothstep(0.84, 1.0, fz);
      const env = fadeIn * tailSoft;

      for (let i = 0; i < wisps.length; i++) {
        const w = wisps[i];
        const sp = w.spec;
        // Staggered cloud plunge toward camera along +Z while sweeping radially past viewport edges
        const localRush = Math.max(0, Math.min(1, rush * 1.15 - (i % 3) * 0.06));
        const z = sp.zStart + (sp.zEnd - sp.zStart) * Math.pow(localRush, 1.25);
        const rad = sp.radius * (0.92 + localRush * 1.32);
        const driftAngle = sp.angle + Math.sin(time * 0.7 + sp.phase) * 0.08;

        w.sprite.position.set(
          Math.cos(driftAngle) * rad,
          Math.sin(driftAngle) * rad * 0.72,
          z
        );

        const sc = sp.baseScale * (0.78 + localRush * 1.75);
        w.sprite.scale.set(sc * 1.22, sc * 0.92, 1);
        w.mat.rotation = sp.phase + time * sp.rotSpeed;
        w.mat.opacity = sp.maxOpacity * env * (0.85 + 0.15 * Math.sin(time * 2.2 + sp.phase));
      }
    }

    function dispose() {
      for (let i = 0; i < ownedMaterials.length; i++) {
        try { ownedMaterials[i].dispose(); } catch (_) {}
      }
      for (let i = 0; i < ownedTextures.length; i++) {
        try { ownedTextures[i].dispose(); } catch (_) {}
      }
      if (group.parent) group.parent.remove(group);
      group.clear();
    }

    return {
      group: group,
      update: update,
      dispose: dispose,
    };
  }

  /* ------------------------------------------------------------------------
     Public API Exposure
     ------------------------------------------------------------------------ */
  global.NXA_INTRO_FX = {
    latLngToV3: latLngToV3,
    createAnamorphicSunSystem: createAnamorphicSunSystem,
    createSatelliteConstellation: createSatelliteConstellation,
    createGlobalCapitalNetwork: createGlobalCapitalNetwork,
    createAnkaraHologramLock: createAnkaraHologramLock,
    createCloudBreakOverlay: createCloudBreakOverlay,
  };
})(window);
