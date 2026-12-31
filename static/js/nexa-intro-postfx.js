/* ==========================================================================
   NEXA 3D CINEMA INTRO — MULTI-PASS HDR POST-PROCESSING & IMAX COMPOSITOR
   Zero-external-CDN, pure Three.js r128 WebGL1-safe Post-Processing Pipeline:
   - Pass 1: Full-res (DPR <= 1.5) Scene Capture into offscreen WebGLRenderTarget
   - Pass 2: Smooth-knee Bright-Pass Extract + 2-Iteration Separable 9-Tap
             Gaussian Optical Bloom (quarter-res ping-pong targets)
   - Pass 3: Final IMAX Cinema Compositor (Anamorphic Edge Chromatic Aberration,
             12-Sample Screen-Space Volumetric Sun God-Rays, ACES Filmic
             Tone-Mapping, Teal-Shadows / Champagne-Gold-Highlights Grading,
             Cinema Vignette, and Finale White-Gold Atmospheric Bloom)
   Exposes: window.NXA_INTRO_POSTFX
   ========================================================================== */
(function (global) {
  'use strict';

  var FULLSCREEN_VERT = [
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  gl_Position = vec4(position.xy, 0.0, 1.0);',
    '}'
  ].join('\n');

  /* ------------------------------------------------------------------------
     PASS 2A: BRIGHT-PASS EXTRACT (4-tap anti-firefly downsample + smooth knee)
     Extracts HDR peaks (sun corona, golden night cities, aurora, Ankara
     hologram beam, bokeh comets) above luminance threshold 0.62.
     ------------------------------------------------------------------------ */
  var BRIGHT_PASS_FRAG = [
    'precision highp float;',
    'uniform sampler2D uSceneTex;',
    'uniform vec2 uTexelSize;',
    'uniform float uThreshold;',
    'uniform float uSoftKnee;',
    'varying vec2 vUv;',
    '',
    'float luma(vec3 c) {',
    '  return dot(c, vec3(0.2126, 0.7152, 0.0722));',
    '}',
    '',
    'void main() {',
    '  vec2 o = uTexelSize * 1.25;',
    '  vec3 c0 = texture2D(uSceneTex, clamp(vUv + vec2(-o.x, -o.y), 0.001, 0.999)).rgb;',
    '  vec3 c1 = texture2D(uSceneTex, clamp(vUv + vec2( o.x, -o.y), 0.001, 0.999)).rgb;',
    '  vec3 c2 = texture2D(uSceneTex, clamp(vUv + vec2(-o.x,  o.y), 0.001, 0.999)).rgb;',
    '  vec3 c3 = texture2D(uSceneTex, clamp(vUv + vec2( o.x,  o.y), 0.001, 0.999)).rgb;',
    '  vec3 col = (c0 + c1 + c2 + c3) * 0.25;',
    '',
    '  float lum = luma(col);',
    '  float knee = max(uThreshold * uSoftKnee, 0.0001);',
    '  float soft = clamp(lum - uThreshold + knee, 0.0, 2.0 * knee);',
    '  soft = (soft * soft) / max(4.0 * knee, 0.0001);',
    '  float contrib = max(soft, lum - uThreshold) / max(lum, 0.0001);',
    '  vec3 bright = col * clamp(contrib, 0.0, 2.5) * 1.45;',
    '  gl_FragColor = vec4(bright, 1.0);',
    '}'
  ].join('\n');

  /* ------------------------------------------------------------------------
     PASS 2B: SEPARABLE 9-TAP GAUSSIAN OPTICAL BLOOM BLUR
     Run in 2 full H+V ping-pong iterations with widening spread for silky
     Hollywood optical halation.
     ------------------------------------------------------------------------ */
  var BLUR_9TAP_FRAG = [
    'precision highp float;',
    'uniform sampler2D uInputTex;',
    'uniform vec2 uDirection;',
    'varying vec2 vUv;',
    '',
    'void main() {',
    '  vec3 sum = texture2D(uInputTex, vUv).rgb * 0.2270270270;',
    '',
    '  vec2 off1 = uDirection * 1.0;',
    '  vec2 off2 = uDirection * 2.0;',
    '  vec2 off3 = uDirection * 3.0;',
    '  vec2 off4 = uDirection * 4.0;',
    '',
    '  sum += texture2D(uInputTex, clamp(vUv + off1, 0.001, 0.999)).rgb * 0.1945945946;',
    '  sum += texture2D(uInputTex, clamp(vUv - off1, 0.001, 0.999)).rgb * 0.1945945946;',
    '',
    '  sum += texture2D(uInputTex, clamp(vUv + off2, 0.001, 0.999)).rgb * 0.1216216216;',
    '  sum += texture2D(uInputTex, clamp(vUv - off2, 0.001, 0.999)).rgb * 0.1216216216;',
    '',
    '  sum += texture2D(uInputTex, clamp(vUv + off3, 0.001, 0.999)).rgb * 0.0540540541;',
    '  sum += texture2D(uInputTex, clamp(vUv - off3, 0.001, 0.999)).rgb * 0.0540540541;',
    '',
    '  sum += texture2D(uInputTex, clamp(vUv + off4, 0.001, 0.999)).rgb * 0.0162162162;',
    '  sum += texture2D(uInputTex, clamp(vUv - off4, 0.001, 0.999)).rgb * 0.0162162162;',
    '',
    '  gl_FragColor = vec4(sum, 1.0);',
    '}'
  ].join('\n');

  /* ------------------------------------------------------------------------
     PASS 3: FINAL IMAX CINEMA COMPOSITOR
     - Subtle Radial Anamorphic Chromatic Aberration (0.0018 edge-only)
     - Optical Bloom Composite (bloomRT_A * uBloomStrength)
     - 12-Sample Screen-Space Volumetric Sun God-Rays (warm gold-amber shafts)
     - Filmic ACES Tone-Mapping
     - Luxury Teal-Shadows / Champagne-Gold-Highlights Color Grading
     - Subtle Cinema Vignette + Anti-Banding Micro-Dither
     - uFinaleFlash Soft Atmospheric White-Gold Bloom Transition
     ------------------------------------------------------------------------ */
  var COMPOSITE_FRAG = [
    'precision highp float;',
    'uniform sampler2D uSceneTex;',
    'uniform sampler2D uBloomTex;',
    'uniform vec2 uResolution;',
    'uniform vec2 uSunScreenPos;',
    'uniform float uSunVisible;',
    'uniform float uFinaleFlash;',
    'uniform float uBloomStrength;',
    'uniform float uTime;',
    'varying vec2 vUv;',
    '',
    'vec3 acesToneMap(vec3 x) {',
    '  const float a = 2.51;',
    '  const float b = 0.03;',
    '  const float c = 2.43;',
    '  const float d = 0.59;',
    '  const float e = 0.14;',
    '  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);',
    '}',
    '',
    'float ditherHash(vec2 p) {',
    '  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);',
    '}',
    '',
    'void main() {',
    '  vec2 centered = vUv - 0.5;',
    '  float dist2 = dot(centered, centered);',
    '  float aspect = uResolution.x / max(uResolution.y, 1.0);',
    '',
    '  // 1. Subtle Radial Anamorphic Chromatic Aberration (edge-only, razor-sharp center)',
    '  float edgeMask = smoothstep(0.06, 0.46, dist2);',
    '  vec2 caDir = centered * vec2(1.25, 0.72);',
    '  vec2 caOffset = caDir * (0.0018 * edgeMask);',
    '  float rCh = texture2D(uSceneTex, clamp(vUv + caOffset, 0.001, 0.999)).r;',
    '  float gCh = texture2D(uSceneTex, vUv).g;',
    '  float bCh = texture2D(uSceneTex, clamp(vUv - caOffset, 0.001, 0.999)).b;',
    '  vec3 color = vec3(rCh, gCh, bCh);',
    '',
    '  // 2. Optical Bloom Composite',
    '  vec3 bloom = texture2D(uBloomTex, vUv).rgb;',
    '  color += bloom * uBloomStrength;',
    '',
    '  // 3. Screen-Space Volumetric Sun God-Rays (12-sample radial light-shaft march)',
    '  float sunBounds = 1.0 - smoothstep(0.95, 1.85, length(uSunScreenPos - 0.5));',
    '  float rayWeight = clamp(uSunVisible, 0.0, 1.0) * sunBounds;',
    '  if (rayWeight > 0.001) {',
    '    vec2 deltaUv = (vUv - uSunScreenPos) * (0.68 / 12.0);',
    '    vec2 sampleUv = vUv;',
    '    float decay = 1.0;',
    '    vec3 rayAccum = vec3(0.0);',
    '    for (int i = 0; i < 12; i++) {',
    '      sampleUv -= deltaUv;',
    '      vec2 cUv = clamp(sampleUv, 0.001, 0.999);',
    '      vec3 tap = texture2D(uBloomTex, cUv).rgb;',
    '      float tapLum = dot(tap, vec3(0.299, 0.587, 0.114));',
    '      float mask = smoothstep(0.10, 0.72, tapLum);',
    '      rayAccum += tap * mask * decay;',
    '      decay *= 0.87;',
    '    }',
    '    rayAccum *= (1.0 / 12.0);',
    '    float sunDist = length((vUv - uSunScreenPos) * vec2(aspect, 1.0));',
    '    float radialFalloff = exp(-sunDist * 1.42);',
    '    vec3 shaftTint = vec3(1.0, 0.86, 0.62);',
    '    color += rayAccum * shaftTint * (0.62 * rayWeight * (0.42 + 0.58 * radialFalloff));',
    '  }',
    '',
    '  // 4. Filmic ACES Tone-Mapping',
    '  color *= 1.08;',
    '  color = acesToneMap(color);',
    '',
    '  // 5. Luxury Teal-Shadows / Champagne-Gold-Highlights Color Grading',
    '  float lum = dot(color, vec3(0.2126, 0.7152, 0.0722));',
    '  float shadowMask = 1.0 - smoothstep(0.0, 0.46, lum);',
    '  float highlightMask = smoothstep(0.42, 0.92, lum);',
    '  vec3 tealLift = vec3(0.010, 0.036, 0.056);',
    '  vec3 champagneTint = vec3(1.048, 1.012, 0.942);',
    '  color = mix(color, color * vec3(0.92, 1.01, 1.08) + tealLift * 0.42, shadowMask * 0.42);',
    '  color = mix(color, color * champagneTint, highlightMask * 0.56);',
    '',
    '  // Gentle cinema S-curve contrast',
    '  color = clamp(color, 0.0, 1.0);',
    '  color = mix(color, color * color * (3.0 - 2.0 * color), 0.12);',
    '',
    '  // 6. Subtle Cinema Vignette',
    '  float vigDist = length(centered * vec2(1.16, 1.0));',
    '  float vignette = 1.0 - smoothstep(0.48, 1.08, vigDist) * 0.34;',
    '  color *= vignette;',
    '',
    '  // 7. Finale Flash — Soft Atmospheric White-Gold Bloom Transition',
    '  float flash = clamp(uFinaleFlash, 0.0, 1.0);',
    '  if (flash > 0.0001) {',
    '    float flashCurve = flash * flash * (3.0 - 2.0 * flash);',
    '    float centerGlow = exp(-dist2 * 2.4);',
    '    vec3 warmGold = vec3(1.0, 0.88, 0.64);',
    '    vec3 whiteGold = vec3(1.0, 0.965, 0.875);',
    '    color += warmGold * (centerGlow * flashCurve * 0.68);',
    '    color = mix(color, whiteGold, clamp(flashCurve * 0.92, 0.0, 1.0));',
    '  }',
    '',
    '  // Subtle 8-bit anti-banding micro-dither',
    '  float n = (ditherHash(gl_FragCoord.xy + fract(uTime * 0.17) * 64.0) - 0.5) / 255.0;',
    '  color = clamp(color + n, 0.0, 1.0);',
    '',
    '  gl_FragColor = vec4(color, 1.0);',
    '}'
  ].join('\n');

  function safeNumber(val, fallback) {
    return (typeof val === 'number' && isFinite(val)) ? val : fallback;
  }

  function clamp01(val) {
    if (val < 0) return 0;
    if (val > 1) return 1;
    return val;
  }

  function computeDpr(renderer) {
    var pr = 1;
    try {
      if (renderer && typeof renderer.getPixelRatio === 'function') {
        pr = renderer.getPixelRatio();
      } else if (typeof global !== 'undefined' && global.devicePixelRatio) {
        pr = global.devicePixelRatio;
      }
    } catch (e) {
      pr = 1;
    }
    pr = safeNumber(pr, 1);
    if (pr < 1) pr = 1;
    if (pr > 1.5) pr = 1.5;
    return pr;
  }

  function createFallbackComposer(renderer) {
    var disposed = false;
    return {
      isFallback: true,
      render: function (scene, camera) {
        if (disposed || !renderer || !scene || !camera) return;
        try {
          renderer.render(scene, camera);
        } catch (e) {
          // Swallow to keep intro animation loop alive
        }
      },
      resize: function () {},
      dispose: function () {
        disposed = true;
      }
    };
  }

  /* ------------------------------------------------------------------------
     PUBLIC FACTORY: createCinemaComposer(THREE, renderer, width, height)
     Returns: { render(scene, camera, opts), resize(w, h), dispose() }
     ------------------------------------------------------------------------ */
  function createCinemaComposer(THREE, renderer, width, height) {
    if (
      !THREE ||
      !renderer ||
      !renderer.capabilities ||
      typeof THREE.WebGLRenderTarget !== 'function' ||
      typeof THREE.ShaderMaterial !== 'function'
    ) {
      return createFallbackComposer(renderer);
    }

    var sceneRT = null;
    var bloomRT_A = null;
    var bloomRT_B = null;
    var quadGeo = null;
    var brightMat = null;
    var blurMat = null;
    var compositeMat = null;
    var quadMesh = null;
    var postScene = null;
    var postCamera = null;

    var rtW = 2;
    var rtH = 2;
    var bloomW = 2;
    var bloomH = 2;
    var fallbackMode = false;
    var disposed = false;

    function calcSizes(w, h) {
      var logicalW = Math.max(2, Math.floor(safeNumber(w, 1280)));
      var logicalH = Math.max(2, Math.floor(safeNumber(h, 720)));
      var dpr = computeDpr(renderer);
      rtW = Math.max(2, Math.floor(logicalW * dpr));
      rtH = Math.max(2, Math.floor(logicalH * dpr));
      bloomW = Math.max(2, Math.floor(rtW / 4));
      bloomH = Math.max(2, Math.floor(rtH / 4));
    }

    function disposeResources() {
      try { if (sceneRT) sceneRT.dispose(); } catch (e) {}
      try { if (bloomRT_A) bloomRT_A.dispose(); } catch (e) {}
      try { if (bloomRT_B) bloomRT_B.dispose(); } catch (e) {}
      try { if (brightMat) brightMat.dispose(); } catch (e) {}
      try { if (blurMat) blurMat.dispose(); } catch (e) {}
      try { if (compositeMat) compositeMat.dispose(); } catch (e) {}
      try { if (quadGeo) quadGeo.dispose(); } catch (e) {}

      sceneRT = null;
      bloomRT_A = null;
      bloomRT_B = null;
      brightMat = null;
      blurMat = null;
      compositeMat = null;
      quadGeo = null;
      quadMesh = null;
      postScene = null;
      postCamera = null;
    }

    try {
      calcSizes(width, height);

      var rtBaseOpts = {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        type: THREE.UnsignedByteType,
        wrapS: THREE.ClampToEdgeWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        generateMipmaps: false,
        stencilBuffer: false
      };

      sceneRT = new THREE.WebGLRenderTarget(rtW, rtH, {
        minFilter: rtBaseOpts.minFilter,
        magFilter: rtBaseOpts.magFilter,
        format: rtBaseOpts.format,
        type: rtBaseOpts.type,
        wrapS: rtBaseOpts.wrapS,
        wrapT: rtBaseOpts.wrapT,
        generateMipmaps: false,
        depthBuffer: true,
        stencilBuffer: false
      });

      bloomRT_A = new THREE.WebGLRenderTarget(bloomW, bloomH, {
        minFilter: rtBaseOpts.minFilter,
        magFilter: rtBaseOpts.magFilter,
        format: rtBaseOpts.format,
        type: rtBaseOpts.type,
        wrapS: rtBaseOpts.wrapS,
        wrapT: rtBaseOpts.wrapT,
        generateMipmaps: false,
        depthBuffer: false,
        stencilBuffer: false
      });

      bloomRT_B = new THREE.WebGLRenderTarget(bloomW, bloomH, {
        minFilter: rtBaseOpts.minFilter,
        magFilter: rtBaseOpts.magFilter,
        format: rtBaseOpts.format,
        type: rtBaseOpts.type,
        wrapS: rtBaseOpts.wrapS,
        wrapT: rtBaseOpts.wrapT,
        generateMipmaps: false,
        depthBuffer: false,
        stencilBuffer: false
      });

      var PlaneGeoCtor = THREE.PlaneBufferGeometry || THREE.PlaneGeometry;
      quadGeo = new PlaneGeoCtor(2, 2);

      brightMat = new THREE.ShaderMaterial({
        uniforms: {
          uSceneTex: { value: sceneRT.texture },
          uTexelSize: { value: new THREE.Vector2(1.0 / rtW, 1.0 / rtH) },
          uThreshold: { value: 0.62 },
          uSoftKnee: { value: 0.45 }
        },
        vertexShader: FULLSCREEN_VERT,
        fragmentShader: BRIGHT_PASS_FRAG,
        depthTest: false,
        depthWrite: false,
        toneMapped: false
      });

      blurMat = new THREE.ShaderMaterial({
        uniforms: {
          uInputTex: { value: null },
          uDirection: { value: new THREE.Vector2(1.0 / bloomW, 0.0) }
        },
        vertexShader: FULLSCREEN_VERT,
        fragmentShader: BLUR_9TAP_FRAG,
        depthTest: false,
        depthWrite: false,
        toneMapped: false
      });

      compositeMat = new THREE.ShaderMaterial({
        uniforms: {
          uSceneTex: { value: sceneRT.texture },
          uBloomTex: { value: bloomRT_A.texture },
          uResolution: { value: new THREE.Vector2(rtW, rtH) },
          uSunScreenPos: { value: new THREE.Vector2(0.5, 0.5) },
          uSunVisible: { value: 0.0 },
          uFinaleFlash: { value: 0.0 },
          uBloomStrength: { value: 0.78 },
          uTime: { value: 0.0 }
        },
        vertexShader: FULLSCREEN_VERT,
        fragmentShader: COMPOSITE_FRAG,
        depthTest: false,
        depthWrite: false,
        toneMapped: false
      });

      quadMesh = new THREE.Mesh(quadGeo, compositeMat);
      quadMesh.frustumCulled = false;

      postScene = new THREE.Scene();
      postScene.add(quadMesh);
      postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    } catch (initErr) {
      disposeResources();
      return createFallbackComposer(renderer);
    }

    function render(scene, camera, opts) {
      if (disposed || !scene || !camera) return;

      if (fallbackMode) {
        try {
          renderer.render(scene, camera);
        } catch (e) {}
        return;
      }

      var cfg = opts || {};
      var timeVal = safeNumber(cfg.time, 0.0);
      var sunPos = cfg.sunScreenPos;
      var sunX = (sunPos && typeof sunPos.x === 'number' && isFinite(sunPos.x)) ? sunPos.x : 0.5;
      var sunY = (sunPos && typeof sunPos.y === 'number' && isFinite(sunPos.y)) ? sunPos.y : 0.5;
      var sunVisible = clamp01(safeNumber(cfg.sunVisible, 0.0));
      var finaleFlash = clamp01(safeNumber(cfg.finaleFlash, 0.0));
      var bloomStrength = Math.max(0.0, safeNumber(cfg.bloomStrength, 0.78));

      var prevAutoClear = renderer.autoClear;

      try {
        // PASS 1: Scene Capture into full-res sceneRT
        renderer.setRenderTarget(sceneRT);
        renderer.autoClear = true;
        renderer.render(scene, camera);

        // PASS 2A: Bright-Pass Extract (sceneRT -> bloomRT_A)
        renderer.autoClear = false;
        brightMat.uniforms.uSceneTex.value = sceneRT.texture;
        quadMesh.material = brightMat;
        renderer.setRenderTarget(bloomRT_A);
        renderer.render(postScene, postCamera);

        // PASS 2B: 2-Iteration Separable 9-Tap Gaussian Optical Bloom
        var invBW = 1.0 / bloomW;
        var invBH = 1.0 / bloomH;
        quadMesh.material = blurMat;

        // Iteration 1 (tight optical core)
        blurMat.uniforms.uInputTex.value = bloomRT_A.texture;
        blurMat.uniforms.uDirection.value.set(invBW * 1.0, 0.0);
        renderer.setRenderTarget(bloomRT_B);
        renderer.render(postScene, postCamera);

        blurMat.uniforms.uInputTex.value = bloomRT_B.texture;
        blurMat.uniforms.uDirection.value.set(0.0, invBH * 1.0);
        renderer.setRenderTarget(bloomRT_A);
        renderer.render(postScene, postCamera);

        // Iteration 2 (wide Hollywood halation)
        blurMat.uniforms.uInputTex.value = bloomRT_A.texture;
        blurMat.uniforms.uDirection.value.set(invBW * 1.85, 0.0);
        renderer.setRenderTarget(bloomRT_B);
        renderer.render(postScene, postCamera);

        blurMat.uniforms.uInputTex.value = bloomRT_B.texture;
        blurMat.uniforms.uDirection.value.set(0.0, invBH * 1.85);
        renderer.setRenderTarget(bloomRT_A);
        renderer.render(postScene, postCamera);

        // PASS 3: Final IMAX Cinema Compositor -> Screen (null render target)
        compositeMat.uniforms.uSceneTex.value = sceneRT.texture;
        compositeMat.uniforms.uBloomTex.value = bloomRT_A.texture;
        compositeMat.uniforms.uTime.value = timeVal;
        compositeMat.uniforms.uSunScreenPos.value.set(sunX, sunY);
        compositeMat.uniforms.uSunVisible.value = sunVisible;
        compositeMat.uniforms.uFinaleFlash.value = finaleFlash;
        compositeMat.uniforms.uBloomStrength.value = bloomStrength;

        quadMesh.material = compositeMat;
        renderer.setRenderTarget(null);
        renderer.render(postScene, postCamera);
        renderer.autoClear = prevAutoClear;
      } catch (renderErr) {
        // Bulletproof fallback: switch permanently to direct render without throwing
        renderer.autoClear = prevAutoClear;
        try { renderer.setRenderTarget(null); } catch (e) {}
        disposeResources();
        fallbackMode = true;
        try {
          renderer.render(scene, camera);
        } catch (e2) {}
      }
    }

    function resize(w, h) {
      if (disposed || fallbackMode) return;
      if (typeof w !== 'number' || typeof h !== 'number' || !isFinite(w) || !isFinite(h) || w <= 0 || h <= 0) {
        return;
      }
      try {
        calcSizes(w, h);
        if (sceneRT) sceneRT.setSize(rtW, rtH);
        if (bloomRT_A) bloomRT_A.setSize(bloomW, bloomH);
        if (bloomRT_B) bloomRT_B.setSize(bloomW, bloomH);
        if (brightMat) brightMat.uniforms.uTexelSize.value.set(1.0 / rtW, 1.0 / rtH);
        if (compositeMat) compositeMat.uniforms.uResolution.value.set(rtW, rtH);
      } catch (resizeErr) {
        disposeResources();
        fallbackMode = true;
      }
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      disposeResources();
    }

    return {
      isFallback: false,
      render: render,
      resize: resize,
      dispose: dispose
    };
  }

  global.NXA_INTRO_POSTFX = {
    createCinemaComposer: createCinemaComposer
  };
})(typeof window !== 'undefined' ? window : this);
