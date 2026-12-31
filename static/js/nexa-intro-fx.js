/* ==========================================================================
   NEXA 3D CINEMA INTRO — TELEMETRY, SATELLITES & ANKARA HOLOGRAM FX MODULE
   Self-contained IIFE exposing window.NXA_INTRO_FX for Three.js r128.
   Zero external image dependencies (100% procedural CanvasTexture optics).
   ========================================================================== */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------------------
     1. Coordinate Helper — Exact Earth SphereGeometry UV Alignment
     ------------------------------------------------------------------------ */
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
    const s = 256;
    const half = s * 0.5;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d');
    ctx.translate(half, half);

    if (mode === 'inner') {
      // 3 segmented golden arcs
      const r = half * 0.80;
      ctx.strokeStyle = 'rgba(243,215,153,0.92)';
      ctx.lineWidth = 4.5;
      for (let i = 0; i < 3; i++) {
        const start = (i * Math.PI * 2) / 3 + 0.18;
        const end = start + (Math.PI * 2) / 3 - 0.42;
        ctx.beginPath();
        ctx.arc(0, 0, r, start, end);
        ctx.stroke();
      }
      // Subtle inner hairline
      ctx.strokeStyle = 'rgba(255,244,214,0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      ctx.stroke();
    } else if (mode === 'mid') {
      // Hairline targeting circle with 4 cardinal precision ticks + fine degree ticks
      const r = half * 0.84;
      ctx.strokeStyle = 'rgba(243,215,153,0.58)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI * 2) / 24;
        const isCardinal = i % 6 === 0;
        const len = isCardinal ? 16 : 6;
        ctx.strokeStyle = isCardinal ? 'rgba(255,248,225,0.95)' : 'rgba(212,175,106,0.48)';
        ctx.lineWidth = isCardinal ? 3.2 : 1.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r - len), Math.sin(a) * (r - len));
        ctx.lineTo(Math.cos(a) * (r + 4), Math.sin(a) * (r + 4));
        ctx.stroke();
      }
    } else {
      // Outer precision 4-quadrant aerospace lock brackets
      const r = half * 0.88;
      ctx.strokeStyle = 'rgba(212,175,106,0.72)';
      ctx.lineWidth = 3.0;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        ctx.beginPath();
        ctx.arc(0, 0, r, a - 0.24, a + 0.24);
        ctx.stroke();
      }
      // Subtle cyan-gold outer telemetry dashed halo
      ctx.strokeStyle = 'rgba(125,211,252,0.34)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 9]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
      ctx.stroke();
    }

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

    // Reusable scratch vectors for zero-GC updates
    const scratchOrigin = new THREE.Vector3(0, 0.13, 0);
    const scratchAxis = new THREE.Vector3();
    const scratchRight = new THREE.Vector3(1, 0, 0);
    const scratchUp = new THREE.Vector3(0, 1, 0);
    const scratchPos = new THREE.Vector3();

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

    return { group: group, update: update, dispose: dispose };
  }

  /* ------------------------------------------------------------------------
     3. createSatelliteConstellation(THREE)
     3 inclined hairline orbital gyro rings (radius 1.24, 1.31, 1.38) +
     3 miniature 3D articulated satellites (gold metallic bus cube + twin
     blue solar panel wings + nadir dish + blinking cyan/gold nav beacon).
     ------------------------------------------------------------------------ */
  function createSatelliteConstellation(THREE) {
    const group = new THREE.Group();
    group.name = 'nxaSatelliteConstellation';

    const ownedGeometries = [];
    const ownedMaterials = [];
    const ownedTextures = [];

    // Shared satellite geometries
    const busGeo = new THREE.BoxGeometry(0.022, 0.016, 0.018);
    const panelGeo = new THREE.BoxGeometry(0.044, 0.0018, 0.015);
    const strutGeo = new THREE.BoxGeometry(0.012, 0.0022, 0.0022);
    const dishGeo = new THREE.ConeGeometry(0.0065, 0.006, 10, 1, true);
    ownedGeometries.push(busGeo, panelGeo, strutGeo, dishGeo);

    // Shared articulated satellite materials
    const busMat = new THREE.MeshPhongMaterial({
      color: 0xf3d799,
      emissive: 0x4a3512,
      specular: 0xfff8e7,
      shininess: 95,
    });
    const strutMat = new THREE.MeshBasicMaterial({ color: 0xd4af6a });
    const panelMat = new THREE.MeshPhongMaterial({
      color: 0x1d4ed8,
      emissive: 0x0c2459,
      specular: 0x93c5fd,
      shininess: 80,
    });
    const dishMat = new THREE.MeshPhongMaterial({
      color: 0xe2e8f0,
      emissive: 0x1e293b,
      specular: 0xffffff,
      shininess: 65,
      side: THREE.DoubleSide,
    });
    ownedMaterials.push(busMat, strutMat, panelMat, dishMat);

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
    ownedTextures.push(cyanBeaconTex, goldBeaconTex);

    const orbitSpecs = [
      {
        radius: 1.24,
        rotX: Math.PI * 0.42,
        rotY: 0.24,
        rotZ: 0.12,
        ringColor: 0xd4af6a,
        ringOpacity: 0.24,
        speed: 0.42,
        baseAngle: 0.55,
        precess: 0.018,
        beaconTex: cyanBeaconTex,
        blinkFreq: 5.2,
      },
      {
        radius: 1.31,
        rotX: Math.PI * 0.61,
        rotY: -0.48,
        rotZ: -0.26,
        ringColor: 0x93c5fd,
        ringOpacity: 0.18,
        speed: -0.33,
        baseAngle: 2.65,
        precess: -0.014,
        beaconTex: goldBeaconTex,
        blinkFreq: 4.1,
      },
      {
        radius: 1.38,
        rotX: Math.PI * 0.28,
        rotY: 0.72,
        rotZ: 0.44,
        ringColor: 0xf3d799,
        ringOpacity: 0.15,
        speed: 0.26,
        baseAngle: 4.45,
        precess: 0.011,
        beaconTex: cyanBeaconTex,
        blinkFreq: 6.0,
      },
    ];

    const orbits = orbitSpecs.map((spec) => {
      const orbitGroup = new THREE.Group();
      orbitGroup.rotation.set(spec.rotX, spec.rotY, spec.rotZ);
      group.add(orbitGroup);

      // Hairline orbital gyro ring
      const ringGeo = new THREE.TorusGeometry(spec.radius, 0.0012, 10, 180);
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

      // Articulated 3D satellite assembly
      const satGroup = new THREE.Group();

      const bus = new THREE.Mesh(busGeo, busMat);
      satGroup.add(bus);

      // Left & right solar panel wings + struts
      const leftStrut = new THREE.Mesh(strutGeo, strutMat);
      leftStrut.position.set(-0.016, 0, 0);
      satGroup.add(leftStrut);

      const rightStrut = new THREE.Mesh(strutGeo, strutMat);
      rightStrut.position.set(0.016, 0, 0);
      satGroup.add(rightStrut);

      const leftPanel = new THREE.Mesh(panelGeo, panelMat);
      leftPanel.position.set(-0.042, 0, 0);
      satGroup.add(leftPanel);

      const rightPanel = new THREE.Mesh(panelGeo, panelMat);
      rightPanel.position.set(0.042, 0, 0);
      satGroup.add(rightPanel);

      // Nadir telemetry dish pointing toward Earth
      const dish = new THREE.Mesh(dishGeo, dishMat);
      dish.position.set(0, -0.011, 0);
      dish.rotation.x = Math.PI;
      satGroup.add(dish);

      // Blinking cyan/gold nav beacon sprite
      const beaconMat = new THREE.SpriteMaterial({
        map: spec.beaconTex,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        opacity: 0.9,
      });
      ownedMaterials.push(beaconMat);
      const beacon = new THREE.Sprite(beaconMat);
      beacon.position.set(0, 0.014, 0);
      beacon.scale.set(0.056, 0.056, 1);
      satGroup.add(beacon);

      orbitGroup.add(satGroup);

      return {
        orbitGroup: orbitGroup,
        satGroup: satGroup,
        beacon: beacon,
        spec: spec,
      };
    });

    function update(t) {
      const time = typeof t === 'number' ? t : 0;
      for (let i = 0; i < orbits.length; i++) {
        const o = orbits[i];
        const sp = o.spec;
        // Subtle gyroscopic ring precession
        o.orbitGroup.rotation.z = sp.rotZ + time * sp.precess;

        // Smooth orbital motion along the XY plane of the torus
        const angle = sp.baseAngle + time * sp.speed;
        const x = Math.cos(angle) * sp.radius;
        const y = Math.sin(angle) * sp.radius;
        o.satGroup.position.set(x, y, 0);

        // Align satellite nadir (-Y) toward Earth center and wings perpendicular to orbit
        o.satGroup.rotation.z = angle - Math.PI * 0.5;
        o.satGroup.rotation.y = Math.sin(time * 0.9 + i) * 0.18;

        // Smooth aerospace nav-beacon blink
        const blink = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(time * sp.blinkFreq + i * 2.1), 3.0);
        o.beacon.material.opacity = blink;
        const bScale = 0.038 + 0.032 * blink;
        o.beacon.scale.set(bScale, bScale, 1);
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
     5. createAnkaraHologramLock(THREE, globeGroup)
     At Ankara (39.92, 32.85, surface radius 1.005), aligned along the outward
     surface normal:
       - Vertical golden holographic light pillar (0.14 units tall, additive fade)
       - 3 counter-rotating concentric targeting reticle rings + 2 expanding
         radar shockwaves
       - 5 subtle golden micro-corridor nodes clustered tightly around Ankara
         (Çankaya, Beytepe, İncek, Oran, Yaşamkent) blooming when progress > 0.55
     ------------------------------------------------------------------------ */
  function createAnkaraHologramLock(THREE, globeGroup) {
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

    // 1. Vertical golden holographic light pillar (0.14 units tall along local +Z)
    const PILLAR_HEIGHT = 0.14;
    const pillarTex = makePillarTexture(THREE);
    ownedTextures.push(pillarTex);

    const outerPillarGeo = new THREE.CylinderGeometry(0.0038, 0.0125, PILLAR_HEIGHT, 24, 1, true);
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

    // Inner razor core beam for crisp holographic luxury
    const corePillarGeo = new THREE.CylinderGeometry(0.0010, 0.0026, PILLAR_HEIGHT, 12, 1, true);
    corePillarGeo.rotateX(Math.PI * 0.5);
    corePillarGeo.translate(0, 0, PILLAR_HEIGHT * 0.5);
    const corePillarMat = new THREE.MeshBasicMaterial({
      map: pillarTex,
      color: 0xfff8e7,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      opacity: 0.90,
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
    anchorBeacon.scale.set(0.11, 0.11, 1);
    anchorGroup.add(anchorBeacon);

    // 2. Three counter-rotating concentric targeting reticle rings
    const reticleSpecs = [
      { mode: 'inner', size: 0.048, z: 0.004, speed: 0.78, baseOpacity: 0.88 },
      { mode: 'mid', size: 0.078, z: 0.006, speed: -0.52, baseOpacity: 0.76 },
      { mode: 'outer', size: 0.112, z: 0.008, speed: 0.34, baseOpacity: 0.68 },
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

    // 2 expanding radar shockwaves
    const shockGeo = new THREE.RingGeometry(0.012, 0.0155, 48);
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
      mesh.position.set(0, 0, 0.003);
      anchorGroup.add(mesh);
      return { mesh: mesh, offset: offset };
    });

    // 3. Five subtle golden micro-corridor nodes clustered tightly around Ankara
    // Directional bearings reflect real geography relative to central Ankara (39.92, 32.85)
    const corridorSpecs = [
      { name: 'Çankaya', dx: 0.006, dy: -0.015, delay: 0.00 },
      { name: 'Beytepe', dx: -0.022, dy: -0.011, delay: 0.04 },
      { name: 'İncek', dx: -0.019, dy: -0.026, delay: 0.08 },
      { name: 'Oran', dx: 0.014, dy: -0.025, delay: 0.11 },
      { name: 'Yaşamkent', dx: -0.032, dy: -0.002, delay: 0.14 },
    ];

    const microRingGeo = new THREE.RingGeometry(0.0032, 0.0048, 20);
    ownedGeometries.push(microRingGeo);

    const corridorNodes = corridorSpecs.map((spec) => {
      // Slight curvature drop in Z so cluster hugs the unit sphere
      const distSq = spec.dx * spec.dx + spec.dy * spec.dy;
      const zCurve = 0.0025 - distSq * 0.48;

      // Glowing micro-node sprite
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
      anchorGroup.add(sprite);

      // Subtle micro targeting halo around each prestige district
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
      anchorGroup.add(ring);

      // Ultra-fine golden filament connecting district node to Ankara core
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
      anchorGroup.add(filament);

      return {
        name: spec.name,
        sprite: sprite,
        ring: ring,
        filament: filament,
        delay: spec.delay,
      };
    });

    function smoothstep(edge0, edge1, x) {
      const v = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
      return v * v * (3 - 2 * v);
    }

    function update(t, progress) {
      const time = typeof t === 'number' ? t : 0;
      const prog = typeof progress === 'number' ? Math.max(0, Math.min(1, progress)) : 0;

      // Holographic lock intensifies during orbital descent
      const lockFactor = smoothstep(0.45, 0.78, prog);

      // 1. Holographic light pillar breathing & height growth
      const pillarPulse = 0.90 + 0.12 * Math.sin(time * 3.6);
      const pillarScaleZ = 0.52 + 0.48 * lockFactor;
      outerPillar.scale.set(1.0 + 0.06 * Math.sin(time * 2.5), 1.0 + 0.06 * Math.sin(time * 2.5), pillarScaleZ);
      outerPillarMat.opacity = (0.36 + 0.42 * lockFactor) * pillarPulse;
      corePillar.scale.set(1, 1, pillarScaleZ);
      corePillarMat.opacity = (0.48 + 0.46 * lockFactor) * pillarPulse;

      const beaconSc = (0.095 + 0.045 * lockFactor) * (0.94 + 0.08 * Math.sin(time * 4.5));
      anchorBeacon.scale.set(beaconSc, beaconSc, 1);

      // 2. Counter-rotating targeting reticle rings (tighten slightly on lock)
      const lockTighten = 1.18 - 0.22 * lockFactor;
      for (let i = 0; i < reticles.length; i++) {
        const r = reticles[i];
        r.mesh.rotation.z = time * r.spec.speed;
        const sc = lockTighten * (1.0 + 0.025 * Math.sin(time * 2.8 + i * 1.4));
        r.mesh.scale.set(sc, sc, 1);
        r.mesh.material.opacity = r.spec.baseOpacity * (0.45 + 0.55 * lockFactor);
      }

      // 3. Expanding radar shockwaves
      for (let s = 0; s < shockwaves.length; s++) {
        const sw = shockwaves[s];
        const p = (time * 0.68 + sw.offset) % 1.0;
        const sc = 1.0 + p * 3.9;
        sw.mesh.scale.set(sc, sc, 1);
        sw.mesh.material.opacity = (0.62 + 0.26 * lockFactor) * Math.pow(1.0 - p, 1.3);
      }

      // 4. Five Ankara prestige micro-corridor nodes bloom during final descent (progress > 0.55)
      for (let n = 0; n < corridorNodes.length; n++) {
        const node = corridorNodes[n];
        const startP = 0.55 + node.delay;
        const bloom = smoothstep(startP, Math.min(0.95, startP + 0.16), prog);
        if (bloom > 0.001) {
          const twinkle = 0.88 + 0.16 * Math.sin(time * 4.4 + n * 1.35);
          const spSc = 0.026 * bloom * twinkle;
          node.sprite.visible = true;
          node.sprite.scale.set(spSc, spSc, 1);
          node.sprite.material.opacity = 0.92 * bloom;

          const rSc = 0.65 + 0.55 * bloom + 0.10 * Math.sin(time * 3.2 + n);
          node.ring.visible = true;
          node.ring.scale.set(rSc, rSc, 1);
          node.ring.material.opacity = 0.58 * bloom;

          node.filament.visible = true;
          node.filament.material.opacity = 0.42 * bloom;
        } else {
          node.sprite.visible = false;
          node.ring.visible = false;
          node.filament.visible = false;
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
     Public API Exposure
     ------------------------------------------------------------------------ */
  global.NXA_INTRO_FX = {
    latLngToV3: latLngToV3,
    createAnamorphicSunSystem: createAnamorphicSunSystem,
    createSatelliteConstellation: createSatelliteConstellation,
    createGlobalCapitalNetwork: createGlobalCapitalNetwork,
    createAnkaraHologramLock: createAnkaraHologramLock,
  };
})(window);
