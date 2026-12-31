/* ==========================================================================
   NEXA 3D CINEMA INTRO — PLANETARY GLSL SHADER & DEEP-SPACE ENGINE (IMAX V7)
   Three.js r128 WebGL1 GLSL Ultra-Photorealistic NASA/ISS Earth, Dual-Layer
   Volumetric Clouds, ISS Blue-Diamond Rayleigh/Mie Atmosphere, Polar Aurora
   Borealis, and 5,500-Star Milky Way + Champagne Nebula + Shooting Stars.
   Exposes: window.NXA_INTRO_SHADERS
   ========================================================================== */
(function (global) {
  'use strict';

  function resolveSunDir(THREE, sunDir) {
    if (sunDir && typeof sunDir.clone === 'function') {
      return sunDir.clone().normalize();
    }
    return new THREE.Vector3(-1.32, 0.56, 0.42).normalize();
  }

  /* ------------------------------------------------------------------------
     1. PHOTOREALISTIC EARTH SURFACE SHADER MATERIAL (IMAX V7)
     Uniforms:
       uDayTex, uNightTex, uCloudTex, uSunDir, uCloudOffset, uTime, uZoomDetail
     Features:
     - Zero-pixelation close-up detail synthesis (3-octave 3D FBM terrain
       micro-topography normal perturbation + Anatolian plateau ridge relief)
     - Crisp procedural golden urban-grid light sparks on night/twilight side
       that sharpen city blobs into ISS night-photo grids as uZoomDetail -> 1
     - Orbital Sunrise Rim Burst (Mie forward-scattering golden-cyan flare)
     - Shallow turquoise coastal shelf tint + deep sapphire abyssal oceans +
       animated wave micro-normal dual-lobe Fresnel ocean sun-glint
     - Dynamic drifting cloud shadow projection with sun-parallax UV shift
     - 4-band Rayleigh twilight/sunset scattering along day-night terminator
     ------------------------------------------------------------------------ */
  function createEarthMaterial(THREE, opts) {
    var cfg = opts || {};
    var sunVec = resolveSunDir(THREE, cfg.sunDir);

    return new THREE.ShaderMaterial({
      uniforms: {
        uDayTex: { value: cfg.dayTex || null },
        uNightTex: { value: cfg.nightTex || null },
        uCloudTex: { value: cfg.cloudTex || null },
        uSunDir: { value: sunVec },
        uCloudOffset: { value: 0.0 },
        uTime: { value: 0.0 },
        uZoomDetail: { value: 0.0 }
      },
      vertexShader: [
        'varying vec2 vUv;',
        'varying vec3 vLocalPos;',
        'varying vec3 vWorldNormal;',
        'varying vec3 vWorldPos;',
        'void main() {',
        '  vUv = uv;',
        '  vLocalPos = normalize(position);',
        '  vec4 wp = modelMatrix * vec4(position, 1.0);',
        '  vWorldPos = wp.xyz;',
        '  vWorldNormal = normalize(mat3(modelMatrix) * normal);',
        '  gl_Position = projectionMatrix * viewMatrix * wp;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'precision highp float;',
        'uniform sampler2D uDayTex;',
        'uniform sampler2D uNightTex;',
        'uniform sampler2D uCloudTex;',
        'uniform vec3 uSunDir;',
        'uniform float uCloudOffset;',
        'uniform float uTime;',
        'uniform float uZoomDetail;',
        'varying vec2 vUv;',
        'varying vec3 vLocalPos;',
        'varying vec3 vWorldNormal;',
        'varying vec3 vWorldPos;',
        '',
        'float sq(float x) {',
        '  return x * x;',
        '}',
        '',
        'float luma(vec3 c) {',
        '  return dot(c, vec3(0.299, 0.587, 0.114));',
        '}',
        '',
        'float hash21(vec2 p) {',
        '  p = fract(p * vec2(123.34, 456.21));',
        '  p += dot(p, p + 45.32);',
        '  return fract(p.x * p.y);',
        '}',
        '',
        'float hash31(vec3 p) {',
        '  p = fract(p * vec3(0.1031, 0.1030, 0.0973));',
        '  p += dot(p, p.yxz + 33.33);',
        '  return fract((p.x + p.y) * p.z);',
        '}',
        '',
        'float vnoise3(vec3 p) {',
        '  vec3 i = floor(p);',
        '  vec3 f = fract(p);',
        '  f = f * f * (3.0 - 2.0 * f);',
        '  float n000 = hash31(i + vec3(0.0, 0.0, 0.0));',
        '  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));',
        '  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));',
        '  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));',
        '  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));',
        '  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));',
        '  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));',
        '  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));',
        '  float nx00 = mix(n000, n100, f.x);',
        '  float nx10 = mix(n010, n110, f.x);',
        '  float nx01 = mix(n001, n101, f.x);',
        '  float nx11 = mix(n011, n111, f.x);',
        '  float nxy0 = mix(nx00, nx10, f.y);',
        '  float nxy1 = mix(nx01, nx11, f.y);',
        '  return mix(nxy0, nxy1, f.z);',
        '}',
        '',
        'float fbm3(vec3 p) {',
        '  float sum = 0.0;',
        '  float amp = 0.54;',
        '  for (int i = 0; i < 3; i++) {',
        '    sum += amp * vnoise3(p);',
        '    p = p * 2.18 + vec3(17.3, 31.7, 11.9);',
        '    amp *= 0.48;',
        '  }',
        '  return sum;',
        '}',
        '',
        'float oceanMaskSample(vec3 col) {',
        '  float bDom = col.b - max(col.r, col.g);',
        '  float lum = luma(col);',
        '  return smoothstep(0.015, 0.125, bDom) * (1.0 - smoothstep(0.45, 0.72, lum));',
        '}',
        '',
        'void main() {',
        '  vec3 N0 = normalize(vWorldNormal);',
        '  vec3 L = normalize(uSunDir);',
        '  vec3 V = normalize(cameraPosition - vWorldPos);',
        '  float zoom = clamp(uZoomDetail, 0.0, 1.0);',
        '',
        '  vec3 dayCol = texture2D(uDayTex, vUv).rgb;',
        '  vec3 nightCol = texture2D(uNightTex, vUv).rgb;',
        '',
        '  // Accurate ocean vs. land classification (protects ice/snow caps as land)',
        '  float isOcean = oceanMaskSample(dayCol);',
        '  float landMask = 1.0 - isOcean;',
        '',
        '  // 4-tap central-difference macro terrain + coastal shelf proximity',
        '  vec2 texEps = vec2(0.0011, 0.0011);',
        '  vec3 sR = texture2D(uDayTex, vec2(fract(vUv.x + texEps.x), vUv.y)).rgb;',
        '  vec3 sL = texture2D(uDayTex, vec2(fract(vUv.x - texEps.x), vUv.y)).rgb;',
        '  vec3 sU = texture2D(uDayTex, vec2(vUv.x, clamp(vUv.y + texEps.y, 0.001, 0.999))).rgb;',
        '  vec3 sD = texture2D(uDayTex, vec2(vUv.x, clamp(vUv.y - texEps.y, 0.001, 0.999))).rgb;',
        '  float hR = luma(sR);',
        '  float hL = luma(sL);',
        '  float hU = luma(sU);',
        '  float hD = luma(sD);',
        '  float gradX = (hR - hL) * 2.5;',
        '  float gradY = (hU - hD) * 2.0;',
        '',
        '  // Wider coastal neighbor check for shallow turquoise continental shelf tint',
        '  vec2 coastEps = vec2(0.0034, 0.0034);',
        '  float landNear = (1.0 - oceanMaskSample(sR)) + (1.0 - oceanMaskSample(sL))',
        '                 + (1.0 - oceanMaskSample(sU)) + (1.0 - oceanMaskSample(sD));',
        '  float landWide = (1.0 - oceanMaskSample(texture2D(uDayTex, vec2(fract(vUv.x + coastEps.x), vUv.y)).rgb))',
        '                 + (1.0 - oceanMaskSample(texture2D(uDayTex, vec2(fract(vUv.x - coastEps.x), vUv.y)).rgb))',
        '                 + (1.0 - oceanMaskSample(texture2D(uDayTex, vec2(vUv.x, clamp(vUv.y + coastEps.y, 0.001, 0.999))).rgb))',
        '                 + (1.0 - oceanMaskSample(texture2D(uDayTex, vec2(vUv.x, clamp(vUv.y - coastEps.y, 0.001, 0.999))).rgb));',
        '  float coastProx = clamp(landNear * 0.22 + landWide * 0.16, 0.0, 1.0) * isOcean;',
        '',
        '  // Orthonormal tangent frame on sphere for zero-seam 3D procedural micro-relief',
        '  vec3 upAxis = abs(N0.y) < 0.98 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);',
        '  vec3 T = normalize(cross(upAxis, N0));',
        '  vec3 B = cross(N0, T);',
        '',
        '  // Zero-pixelation close-up procedural 3-octave FBM micro-topography',
        '  // (Anatolian plateau ridges, mountain valleys, mineral/vegetation breakup)',
        '  vec3 locT = normalize(cross(abs(vLocalPos.y) < 0.98 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), vLocalPos));',
        '  vec3 locB = cross(vLocalPos, locT);',
        '  float detailScale = mix(52.0, 138.0, zoom);',
        '  vec3 pDetail = vLocalPos * detailScale;',
        '  float f0 = fbm3(pDetail);',
        '  float ridge0 = 1.0 - abs(f0 * 2.0 - 1.0);',
        '  float fEps = 0.018;',
        '  float fX = fbm3(pDetail + locT * (fEps * detailScale * 0.025));',
        '  float fY = fbm3(pDetail + locB * (fEps * detailScale * 0.025));',
        '  float dProcX = (fX - f0) * 18.0;',
        '  float dProcY = (fY - f0) * 18.0;',
        '',
        '  // Perturb land normal with macro texture gradient + crisp FBM micro-ridges',
        '  float microBumpGain = mix(0.16, 0.54, zoom);',
        '  vec3 landNormal = normalize(N0 + (T * (gradX * 0.24 + dProcX * microBumpGain) + B * (gradY * 0.20 + dProcY * microBumpGain)) * landMask);',
        '',
        '  // Subtle animated ocean swell micro-normal for crisp ISS specular glints',
        '  float waveN = vnoise3(vLocalPos * 120.0 + vec3(uTime * 0.16, -uTime * 0.11, uTime * 0.09)) - 0.5;',
        '  float waveM = vnoise3(vLocalPos * 195.0 - vec3(uTime * 0.12, uTime * 0.14, -uTime * 0.08)) - 0.5;',
        '  vec3 oceanNormal = normalize(N0 + (T * waveN + B * waveM) * (0.045 + 0.035 * zoom));',
        '  vec3 N = normalize(mix(landNormal, oceanNormal, isOcean));',
        '',
        '  // Enrich albedo: shallow turquoise coastlines, deep sapphire oceans, crisp land micro-grain',
        '  vec3 deepOceanCol = dayCol * vec3(0.68, 0.84, 1.16);',
        '  vec3 shallowTurq = vec3(0.05, 0.44, 0.56);',
        '  vec3 refinedOcean = mix(deepOceanCol, mix(dayCol, shallowTurq, 0.52), coastProx);',
        '  // Procedural plateau/ridge micro-contrast kills texture softness during close-up dive',
        '  float microAlbedo = 1.0 + ((f0 - 0.52) * 0.24 + (ridge0 - 0.55) * 0.16) * zoom;',
        '  vec3 refinedLand = dayCol * microAlbedo;',
        '  // Warm-ochre Anatolian ridge highlight on sunlit grazing slopes',
        '  refinedLand += vec3(0.045, 0.032, 0.016) * max(ridge0 - 0.68, 0.0) * zoom;',
        '  vec3 surfaceCol = mix(refinedLand, refinedOcean, isOcean);',
        '',
        '  // Lighting terms',
        '  float baseNdotL = dot(N0, L);',
        '  float grazingBoost = 0.65 + 0.78 * (1.0 - clamp(abs(baseNdotL), 0.0, 1.0));',
        '  float reliefDot = dot(N, L);',
        '  float ndotl = mix(baseNdotL, reliefDot, 0.55 + 0.35 * landMask) + (gradX * 0.42 + gradY * 0.32) * landMask * grazingBoost * 0.16;',
        '',
        '  // Smooth physical day/night transition',
        '  float dayFactor = smoothstep(-0.16, 0.24, ndotl);',
        '  float sunDiffuse = max(ndotl, 0.0);',
        '',
        '  // Dynamic drifting cloud shadow projection with sun-parallax UV shift',
        '  vec2 parallaxShift = vec2(0.0048 * (1.0 - clamp(baseNdotL, 0.0, 1.0) * 0.45), -0.0028);',
        '  vec2 shadowUv = vec2(fract(vUv.x + uCloudOffset + parallaxShift.x), clamp(vUv.y + parallaxShift.y, 0.001, 0.999));',
        '  float cloudDensity = smoothstep(0.16, 0.86, texture2D(uCloudTex, shadowUv).r);',
        '  float cloudShadowMul = 1.0 - cloudDensity * 0.40 * dayFactor;',
        '',
        '  // Crisp Dual-Lobe Fresnel Ocean Sun-Glint Specular',
        '  vec3 H = normalize(L + V);',
        '  float NdotH = max(dot(N, H), 0.0001);',
        '  float NdotV = max(dot(N0, V), 0.0);',
        '  float fresnelOcean = 0.04 + 0.96 * pow(max(1.0 - NdotV, 0.0001), 4.8);',
        '  float specMirror = pow(NdotH, 165.0) * 1.18;',
        '  float specSilk   = pow(NdotH, 28.0) * 0.26;',
        '  float oceanGlint = (specMirror + specSilk) * (0.42 + 0.58 * fresnelOcean) * isOcean * smoothstep(0.0, 0.22, baseNdotL) * cloudShadowMul;',
        '  vec3 glintColor = mix(vec3(1.0, 0.95, 0.86), vec3(1.0, 0.70, 0.38), exp(-sq((baseNdotL - 0.08) * 4.5)));',
        '',
        '  // Lit day hemisphere with natural solar warmth + cool atmospheric sky fill',
        '  vec3 sunColor = mix(vec3(1.0, 0.85, 0.68), vec3(1.0, 0.98, 0.95), smoothstep(0.0, 0.45, sunDiffuse));',
        '  vec3 litDay = surfaceCol * (vec3(0.15, 0.19, 0.28) + sunColor * 1.08 * pow(max(sunDiffuse, 0.0001), 0.86) * step(0.0001, sunDiffuse)) * cloudShadowMul',
        '              + glintColor * oceanGlint;',
        '',
        '  // Warm twinkling golden night city lights + close-up procedural urban grid sparks',
        '  vec2 cityCell = floor(vUv * vec2(440.0, 220.0));',
        '  float cellRnd = hash21(cityCell);',
        '  float shimmerA = sin(uTime * (2.2 + cellRnd * 3.8) + cellRnd * 6.2831);',
        '  float shimmerB = sin(uTime * 1.7 + vUv.x * 190.0 - vUv.y * 110.0);',
        '  float twinkle = 0.88 + 0.14 * (0.65 * shimmerA + 0.35 * shimmerB);',
        '  float nightLum = luma(nightCol);',
        '  float cityMask = smoothstep(0.035, 0.52, nightLum);',
        '',
        '  // High-frequency urban arterial grid & pinpoint light sparks (activates with uZoomDetail)',
        '  vec2 gridUvA = vUv * vec2(2200.0, 1100.0);',
        '  vec2 gridCellA = floor(gridUvA);',
        '  vec2 gridFracA = fract(gridUvA) - 0.5;',
        '  float roadLineX = smoothstep(0.16, 0.03, abs(gridFracA.x));',
        '  float roadLineY = smoothstep(0.16, 0.03, abs(gridFracA.y));',
        '  float roadMask = clamp((roadLineX + roadLineY) * 0.65, 0.0, 1.0) * smoothstep(0.32, 0.82, hash21(gridCellA));',
        '  vec2 sparkCell = floor(vUv * vec2(3800.0, 1900.0));',
        '  float sparkRnd = hash21(sparkCell);',
        '  float sparkTwinkle = 0.72 + 0.28 * sin(uTime * (3.0 + sparkRnd * 4.5) + sparkRnd * 6.2831);',
        '  float sparkPin = smoothstep(0.68, 0.96, sparkRnd) * sparkTwinkle;',
        '  float urbanDetail = (roadMask * 0.55 + sparkPin * 1.35) * smoothstep(0.02, 0.38, nightLum) * landMask;',
        '  vec3 urbanSparkCol = mix(vec3(1.00, 0.78, 0.38), vec3(1.00, 0.94, 0.78), sparkRnd) * urbanDetail * zoom * 1.45;',
        '',
        '  vec3 warmCity = nightCol * mix(vec3(1.15, 0.95, 0.72), vec3(1.46, 1.08, 0.58), cityMask) * 1.65 * twinkle;',
        '  warmCity = warmCity * (1.0 - zoom * 0.18) + urbanSparkCol;',
        '',
        '  // Subtle moonlit dark-side ocean/continent depth',
        '  vec3 nightAmbient = surfaceCol * vec3(0.024, 0.042, 0.088);',
        '  vec3 litNight = nightAmbient + warmCity * (1.0 - cloudDensity * 0.28);',
        '',
        '  vec3 color = mix(litNight, litDay, dayFactor);',
        '',
        '  // Twilight urban sparkle persistence during close-up golden-hour dive',
        '  float twilightUrban = smoothstep(0.34, -0.08, baseNdotL) * dayFactor * zoom;',
        '  color += urbanSparkCol * twilightUrban * 0.62;',
        '',
        '  // Multi-band sunset/twilight Rayleigh scattering along the day-night terminator',
        '  float bandGold    = exp(-sq((baseNdotL - 0.06) * 6.2));',
        '  float bandAmber   = exp(-sq((baseNdotL + 0.005) * 6.8));',
        '  float bandCrimson = exp(-sq((baseNdotL + 0.055) * 7.6));',
        '  float bandViolet  = exp(-sq((baseNdotL + 0.115) * 7.0));',
        '  color += vec3(1.00, 0.76, 0.34) * bandGold    * 0.17;',
        '  color += vec3(0.98, 0.44, 0.12) * bandAmber   * 0.29;',
        '  color += vec3(0.76, 0.14, 0.10) * bandCrimson * 0.22;',
        '  color += vec3(0.30, 0.14, 0.48) * bandViolet  * 0.18;',
        '',
        '  // Orbital Sunrise Rim Burst: Mie forward-scattering golden-cyan horizon flare',
        '  float rimFresnel = pow(max(1.0 - NdotV, 0.0001), 3.3);',
        '  float rimTight   = pow(max(1.0 - NdotV, 0.0001), 6.2);',
        '  float sunForward = pow(max(dot(-V, L), 0.0001), 4.0);',
        '  float terminatorGlow = clamp(bandAmber + bandCrimson * 0.72 + bandGold * 0.45, 0.0, 1.0);',
        '  vec3 dayRim   = vec3(0.22, 0.66, 1.00);',
        '  vec3 nightRim = vec3(0.08, 0.24, 0.56);',
        '  vec3 goldRim  = vec3(1.00, 0.76, 0.40);',
        '  vec3 cyanBurst = vec3(0.58, 0.90, 1.00);',
        '  vec3 rimTint = mix(nightRim, dayRim, dayFactor);',
        '  rimTint = mix(rimTint, goldRim, clamp(terminatorGlow * 0.85 + dayFactor * 0.18, 0.0, 1.0));',
        '  color += rimTint * rimFresnel * (0.44 + 0.50 * dayFactor + 0.38 * terminatorGlow);',
        '  // Forward-scattered orbital sunrise diamond flare on sunward limb',
        '  vec3 sunriseFlare = mix(cyanBurst, vec3(1.00, 0.84, 0.52), clamp(terminatorGlow * 0.75 + 0.25, 0.0, 1.0));',
        '  color += sunriseFlare * rimTight * sunForward * (0.65 + 0.85 * smoothstep(-0.22, 0.35, baseNdotL));',
        '',
        '  gl_FragColor = vec4(color, 1.0);',
        '}'
      ].join('\n')
    });
  }

  /* ------------------------------------------------------------------------
     2A. SINGLE CLOUD SPHERE SHADER MATERIAL (Backward Compatible)
     Also supports optional config: { cloudTex, sunDir, layerMode, uvOffset, opacity }
     layerMode: 0 = dense lower cumulus (default), 1 = high-altitude wispy cirrus
     ------------------------------------------------------------------------ */
  function createCloudMaterial(THREE, opts) {
    var cfg = opts || {};
    var sunVec = resolveSunDir(THREE, cfg.sunDir);
    var isUpper = cfg.layerMode === 'upper' || cfg.layerMode === 1;
    var uvOff = cfg.uvOffset || { x: 0.0, y: 0.0 };
    var opacityScale = typeof cfg.opacity === 'number' ? cfg.opacity : (isUpper ? 0.42 : 0.78);

    return new THREE.ShaderMaterial({
      uniforms: {
        uCloudTex: { value: cfg.cloudTex || null },
        uSunDir: { value: sunVec },
        uTime: { value: 0.0 },
        uLayerType: { value: isUpper ? 1.0 : 0.0 },
        uUvOffset: { value: new THREE.Vector2(uvOff.x || 0.0, uvOff.y || 0.0) },
        uOpacityScale: { value: opacityScale }
      },
      vertexShader: [
        'varying vec2 vUv;',
        'varying vec3 vLocalPos;',
        'varying vec3 vWorldNormal;',
        'varying vec3 vWorldPos;',
        'void main() {',
        '  vUv = uv;',
        '  vLocalPos = normalize(position);',
        '  vec4 wp = modelMatrix * vec4(position, 1.0);',
        '  vWorldPos = wp.xyz;',
        '  vWorldNormal = normalize(mat3(modelMatrix) * normal);',
        '  gl_Position = projectionMatrix * viewMatrix * wp;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'precision highp float;',
        'uniform sampler2D uCloudTex;',
        'uniform vec3 uSunDir;',
        'uniform float uTime;',
        'uniform float uLayerType;',
        'uniform vec2 uUvOffset;',
        'uniform float uOpacityScale;',
        'varying vec2 vUv;',
        'varying vec3 vLocalPos;',
        'varying vec3 vWorldNormal;',
        'varying vec3 vWorldPos;',
        '',
        'float hash31(vec3 p) {',
        '  p = fract(p * vec3(0.1031, 0.1030, 0.0973));',
        '  p += dot(p, p.yxz + 33.33);',
        '  return fract((p.x + p.y) * p.z);',
        '}',
        '',
        'float vnoise3(vec3 p) {',
        '  vec3 i = floor(p);',
        '  vec3 f = fract(p);',
        '  f = f * f * (3.0 - 2.0 * f);',
        '  float n000 = hash31(i + vec3(0.0, 0.0, 0.0));',
        '  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));',
        '  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));',
        '  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));',
        '  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));',
        '  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));',
        '  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));',
        '  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));',
        '  float nx00 = mix(n000, n100, f.x);',
        '  float nx10 = mix(n010, n110, f.x);',
        '  float nx01 = mix(n001, n101, f.x);',
        '  float nx11 = mix(n011, n111, f.x);',
        '  return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);',
        '}',
        '',
        'void main() {',
        '  vec3 N = normalize(vWorldNormal);',
        '  vec3 L = normalize(uSunDir);',
        '  vec3 V = normalize(cameraPosition - vWorldPos);',
        '  float isUpper = uLayerType;',
        '',
        '  // UV with optional layer offset + gentle cirrus shear',
        '  vec2 uvSample = vec2(fract(vUv.x + uUvOffset.x), clamp(vUv.y + uUvOffset.y, 0.002, 0.998));',
        '  vec3 cSample = texture2D(uCloudTex, uvSample).rgb;',
        '  float cloudLum = dot(cSample, vec3(0.333, 0.334, 0.333));',
        '',
        '  // Procedural wispy breakup for close-up cumulus edges & upper cirrus filaments',
        '  float fineA = vnoise3(vLocalPos * mix(38.0, 26.0, isUpper) + vec3(uTime * 0.02, 0.0, -uTime * 0.015));',
        '  float fineB = vnoise3(vLocalPos * vec3(14.0, 58.0, 14.0) + vec3(0.0, uTime * 0.012, uTime * 0.025));',
        '  float wispMod = mix(0.84 + 0.32 * fineA, 0.55 + 0.75 * (fineA * 0.55 + fineB * 0.45), isUpper);',
        '  float density = clamp(cloudLum * wispMod, 0.0, 1.0);',
        '',
        '  // Sun-facing cloud-top volumetric puff relief',
        '  float cShift = texture2D(uCloudTex, vec2(fract(uvSample.x + 0.0018), uvSample.y)).r;',
        '  float puffRelief = clamp((cloudLum - cShift) * 1.65, -0.22, 0.28) * (1.0 - 0.45 * isUpper);',
        '',
        '  // Upper cirrus catches twilight sunlight slightly past the surface terminator',
        '  float termShift = mix(0.0, 0.045, isUpper);',
        '  float ndotl = dot(N, L) + puffRelief * 0.26 + termShift;',
        '  float dayMix = smoothstep(-0.18, 0.30, ndotl);',
        '  float sTerm = (ndotl + 0.015) * 5.2;',
        '  float dTerm = (ndotl + 0.075) * 5.8;',
        '  float sunsetBand = exp(-(sTerm * sTerm));',
        '  float duskCoral  = exp(-(dTerm * dTerm));',
        '',
        '  // Volumetric lighting palette: crisp sunlit white -> coral-amber terminator -> deep indigo night',
        '  vec3 dayCol = mix(vec3(0.98, 0.99, 1.00), vec3(0.93, 0.97, 1.00), isUpper);',
        '  vec3 nightCol = mix(vec3(0.035, 0.068, 0.165), vec3(0.055, 0.105, 0.225), isUpper);',
        '  vec3 sunsetAmber = vec3(1.00, 0.60, 0.28);',
        '  vec3 sunsetCoral = vec3(0.98, 0.40, 0.48);',
        '',
        '  vec3 col = mix(nightCol, dayCol, dayMix);',
        '  col = mix(col, sunsetAmber, sunsetBand * mix(0.74, 0.62, isUpper));',
        '  col += sunsetCoral * duskCoral * mix(0.32, 0.38, isUpper);',
        '',
        '  // Mie silver-lining forward scattering at grazing limb toward the sun',
        '  float limb = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 2.4);',
        '  float sunFwd = pow(max(dot(-V, L), 0.0001), 3.2);',
        '  col += mix(vec3(0.10, 0.24, 0.48), vec3(1.00, 0.90, 0.76), dayMix) * limb * 0.18;',
        '  col += vec3(1.00, 0.88, 0.70) * limb * sunFwd * (0.35 + 0.45 * sunsetBand);',
        '',
        '  // Smooth alpha extraction (dense lower cumulus vs. translucent high-altitude cirrus)',
        '  float rawAlpha = mix(smoothstep(0.12, 0.80, density), smoothstep(0.24, 0.88, density), isUpper);',
        '  float lightAlpha = mix(0.30, 0.64, clamp(dayMix + sunsetBand * 0.38, 0.0, 1.0));',
        '  float alpha = rawAlpha * lightAlpha * uOpacityScale;',
        '  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.78));',
        '}'
      ].join('\n'),
      transparent: true,
      depthWrite: false
    });
  }

  /* ------------------------------------------------------------------------
     2B. DUAL-LAYER VOLUMETRIC CLOUDS (IMAX V7)
     Returns { group, lowerClouds, upperClouds, update(t, sunDir) }:
     - lowerClouds (r=1.011): dense sunlit cumulus with coral-amber sunset
       terminator illumination + dark indigo night underside
     - upperClouds (r=1.019): high-altitude translucent wispy cirrus rotating
       at a faster drift speed + UV offset for true 3D atmospheric parallax
     ------------------------------------------------------------------------ */
  function createCloudLayers(THREE, opts) {
    var cfg = opts || {};
    var sunVec = resolveSunDir(THREE, cfg.sunDir);
    var group = new THREE.Group();
    group.name = 'nxaCloudLayersGroup';

    var lowerMat = createCloudMaterial(THREE, {
      cloudTex: cfg.cloudTex || null,
      sunDir: sunVec,
      layerMode: 'lower',
      uvOffset: { x: 0.0, y: 0.0 },
      opacity: 0.96
    });
    var lowerClouds = new THREE.Mesh(new THREE.SphereGeometry(1.011, 72, 72), lowerMat);
    lowerClouds.name = 'nxaLowerCumulusClouds';
    group.add(lowerClouds);

    var upperMat = createCloudMaterial(THREE, {
      cloudTex: cfg.cloudTex || null,
      sunDir: sunVec,
      layerMode: 'upper',
      uvOffset: { x: 0.37, y: 0.065 },
      opacity: 0.46
    });
    var upperClouds = new THREE.Mesh(new THREE.SphereGeometry(1.019, 64, 64), upperMat);
    upperClouds.name = 'nxaUpperCirrusClouds';
    upperClouds.rotation.z = 0.055; // Slight jet-stream inclination for true 3D parallax
    group.add(upperClouds);

    function update(t, sunDir) {
      var timeVal = typeof t === 'number' ? t : 0.0;
      lowerMat.uniforms.uTime.value = timeVal;
      upperMat.uniforms.uTime.value = timeVal;
      // Distinct drift speeds create unmistakable orbital 3D cloud-deck parallax
      lowerClouds.rotation.y = timeVal * 0.0105;
      upperClouds.rotation.y = timeVal * 0.0178 + 0.12;
      if (sunDir && typeof sunDir.clone === 'function') {
        var normSun = sunDir.clone().normalize();
        lowerMat.uniforms.uSunDir.value.copy(normSun);
        upperMat.uniforms.uSunDir.value.copy(normSun);
      }
    }

    return {
      group: group,
      lowerClouds: lowerClouds,
      upperClouds: upperClouds,
      update: update
    };
  }

  /* ------------------------------------------------------------------------
     3. ISS BLUE-DIAMOND ATMOSPHERE LAYERS + POLAR AURORA BOREALIS (IMAX V7)
     Returns { group, innerAtmo, outerAtmo, auroraMesh, update(t, sunDir) }:
     - innerAtmo:  r=1.032, AdditiveBlending, BackSide (razor-crisp ISS Blue-Diamond limb)
     - outerAtmo:  r=1.155, AdditiveBlending, BackSide (Rayleigh/Mie solar-side halo)
     - auroraMesh: r=1.024, ethereal emerald-green-cyan-violet Polar Aurora ribbons
     ------------------------------------------------------------------------ */
  function createAtmosphereLayers(THREE, sunDir) {
    var sunVec = resolveSunDir(THREE, sunDir);
    var group = new THREE.Group();
    group.name = 'nxaAtmosphereGroup';

    // 3A. Razor-Crisp ISS Blue-Diamond Horizon Limb (radius 1.032, AdditiveBlending, BackSide)
    var innerMat = new THREE.ShaderMaterial({
      uniforms: {
        uSunDir: { value: sunVec.clone() }
      },
      vertexShader: [
        'varying vec3 vWorldNormal;',
        'varying vec3 vWorldPos;',
        'void main() {',
        '  vec4 wp = modelMatrix * vec4(position, 1.0);',
        '  vWorldPos = wp.xyz;',
        '  vWorldNormal = normalize(mat3(modelMatrix) * normal);',
        '  gl_Position = projectionMatrix * viewMatrix * wp;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'precision highp float;',
        'uniform vec3 uSunDir;',
        'varying vec3 vWorldNormal;',
        'varying vec3 vWorldPos;',
        'void main() {',
        '  vec3 N = normalize(vWorldNormal);',
        '  vec3 V = normalize(cameraPosition - vWorldPos);',
        '  vec3 L = normalize(uSunDir);',
        '',
        '  // BackSide geometry: -dot(N, V) is 0.0 at outer edge (1.032) and ~0.247 at Earth limb (1.0)',
        '  float viewDot = max(0.0, -dot(N, V));',
        '  float limbNorm = clamp(viewDot / 0.255, 0.0001, 1.0);',
        '  float limbCrisp = pow(limbNorm, 2.35) * step(0.0005, viewDot);',
        '  float diamondCore = pow(limbNorm, 5.2) * step(0.0005, viewDot);',
        '',
        '  float ndotl = dot(N, L);',
        '  float sunSide = smoothstep(-0.32, 0.52, ndotl);',
        '  float twX = (ndotl + 0.025) * 4.6;',
        '  float twilight = exp(-(twX * twX));',
        '  float sunForward = pow(max(dot(-V, L), 0.0001), 4.5);',
        '',
        '  vec3 issDiamond   = vec3(0.46, 0.86, 1.00);',
        '  vec3 rayleighBlue = vec3(0.18, 0.62, 1.00);',
        '  vec3 deepCobalt   = vec3(0.08, 0.30, 0.78);',
        '  vec3 sunriseGold  = vec3(1.00, 0.64, 0.28);',
        '',
        '  vec3 col = mix(deepCobalt, rayleighBlue, sunSide);',
        '  col = mix(col, issDiamond, clamp(diamondCore * 0.85 + sunForward * 0.35, 0.0, 1.0));',
        '  col = mix(col, sunriseGold, clamp(twilight * 0.64 + sunForward * twilight * 0.35, 0.0, 1.0));',
        '',
        '  float intensity = limbCrisp * (0.24 + 0.94 * sunSide + 0.48 * twilight + 0.65 * sunForward * sunSide)',
        '                  + diamondCore * (0.22 + 0.55 * sunSide + 0.45 * sunForward);',
        '',
        '  gl_FragColor = vec4(col * intensity, clamp(intensity, 0.0, 1.0));',
        '}'
      ].join('\n'),
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false
    });
    var innerAtmo = new THREE.Mesh(new THREE.SphereGeometry(1.032, 72, 72), innerMat);
    innerAtmo.name = 'nxaInnerAtmosphere';
    group.add(innerAtmo);

    // 3B. Wide Rayleigh/Mie Solar-Side Scattering Halo (radius 1.155, AdditiveBlending, BackSide)
    var outerMat = new THREE.ShaderMaterial({
      uniforms: {
        uSunDir: { value: sunVec.clone() }
      },
      vertexShader: [
        'varying vec3 vWorldNormal;',
        'varying vec3 vWorldPos;',
        'void main() {',
        '  vec4 wp = modelMatrix * vec4(position, 1.0);',
        '  vWorldPos = wp.xyz;',
        '  vWorldNormal = normalize(mat3(modelMatrix) * normal);',
        '  gl_Position = projectionMatrix * viewMatrix * wp;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'precision highp float;',
        'uniform vec3 uSunDir;',
        'varying vec3 vWorldNormal;',
        'varying vec3 vWorldPos;',
        'void main() {',
        '  vec3 N = normalize(vWorldNormal);',
        '  vec3 V = normalize(cameraPosition - vWorldPos);',
        '  vec3 L = normalize(uSunDir);',
        '',
        '  // BackSide geometry: -dot(N, V) is 0.0 at outer edge (1.155) and ~0.50 at Earth limb (1.0)',
        '  float viewDot = max(0.0, -dot(N, V));',
        '  float corona = pow(clamp(viewDot / 0.515, 0.0001, 1.0), 3.25) * step(0.0005, viewDot);',
        '',
        '  float ndotl = dot(N, L);',
        '  float sunBias = smoothstep(-0.42, 0.62, ndotl);',
        '  float shX = (ndotl + 0.02) * 3.8;',
        '  float sunsetHalo = exp(-(shX * shX));',
        '  // Mie forward scattering dramatically brightens the sunward orbital sunrise limb',
        '  float mieFwd = pow(max(dot(-V, L), 0.0001), 3.8);',
        '',
        '  vec3 outerBlue   = vec3(0.12, 0.48, 0.98);',
        '  vec3 outerCyan   = vec3(0.36, 0.78, 1.00);',
        '  vec3 sunriseGold = vec3(1.00, 0.72, 0.36);',
        '  vec3 col = mix(outerBlue, outerCyan, clamp(sunBias * 0.45 + mieFwd * 0.35, 0.0, 1.0));',
        '  col = mix(col, sunriseGold, clamp(sunsetHalo * 0.42 + mieFwd * 0.48, 0.0, 0.85));',
        '',
        '  float alpha = corona * (0.12 + 0.54 * sunBias + 0.28 * sunsetHalo + 0.72 * mieFwd * (0.35 + 0.65 * sunBias));',
        '  gl_FragColor = vec4(col * alpha, clamp(alpha, 0.0, 0.92));',
        '}'
      ].join('\n'),
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false
    });
    var outerAtmo = new THREE.Mesh(new THREE.SphereGeometry(1.155, 64, 64), outerMat);
    outerAtmo.name = 'nxaOuterAtmosphere';
    group.add(outerAtmo);

    // 3C. Ethereal Polar Aurora Borealis Green-Emerald-Violet Ribbons (radius 1.024)
    var auroraMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
        uSunDir: { value: sunVec.clone() }
      },
      vertexShader: [
        'varying vec3 vLocalPos;',
        'varying vec3 vWorldNormal;',
        'varying vec3 vWorldPos;',
        'void main() {',
        '  vLocalPos = normalize(position);',
        '  vec4 wp = modelMatrix * vec4(position, 1.0);',
        '  vWorldPos = wp.xyz;',
        '  vWorldNormal = normalize(mat3(modelMatrix) * normal);',
        '  gl_Position = projectionMatrix * viewMatrix * wp;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'precision highp float;',
        'uniform float uTime;',
        'uniform vec3 uSunDir;',
        'varying vec3 vLocalPos;',
        'varying vec3 vWorldNormal;',
        'varying vec3 vWorldPos;',
        '',
        'void main() {',
        '  vec3 N = normalize(vWorldNormal);',
        '  vec3 V = normalize(cameraPosition - vWorldPos);',
        '  vec3 L = normalize(uSunDir);',
        '',
        '  // Latitude sine (y in [-1, 1]): northern & southern auroral ovals',
        '  float lat = vLocalPos.y;',
        '  float lon = atan(vLocalPos.z, vLocalPos.x);',
        '',
        '  // Organic drifting auroral oval ribbon wobble',
        '  float ovalWave = 0.024 * sin(lon * 3.0 + uTime * 0.42)',
        '                 + 0.015 * cos(lon * 5.0 - uTime * 0.62)',
        '                 + 0.008 * sin(lon * 8.0 + uTime * 0.95);',
        '  float nDist = (lat - (0.916 + ovalWave)) * 27.0;',
        '  float sDist = (lat + (0.924 - ovalWave * 0.8)) * 29.0;',
        '  float northBand = exp(-(nDist * nDist));',
        '  float southBand = exp(-(sDist * sDist)) * 0.44;',
        '  float ovalMask = northBand + southBand;',
        '  if (ovalMask < 0.005) discard;',
        '',
        '  // Multi-harmonic shimmering vertical magnetic curtain folds',
        '  float curtainA = 0.5 + 0.5 * sin(lon * 15.0 + uTime * 1.18 + sin(lon * 4.0 - uTime * 0.48) * 2.5);',
        '  float curtainB = 0.5 + 0.5 * sin(lon * 29.0 - uTime * 1.72 + lat * 20.0);',
        '  float curtainC = 0.5 + 0.5 * cos(lon * 44.0 + uTime * 2.25 - lat * 12.0);',
        '  float curtain = pow(max(curtainA * 0.54 + curtainB * 0.30 + curtainC * 0.16, 0.0001), 1.5);',
        '',
        '  // Stronger on the dark/twilight polar hemisphere, softly visible at grazing angles',
        '  float ndotl = dot(N, L);',
        '  float nightWeight = smoothstep(0.32, -0.22, ndotl);',
        '  float viewGrazing = 0.45 + 0.55 * pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 1.35);',
        '',
        '  // Luminous emerald-green core -> electric cyan mid -> ethereal violet upper crown',
        '  vec3 emerald = vec3(0.10, 0.98, 0.52);',
        '  vec3 cyan    = vec3(0.08, 0.82, 0.98);',
        '  vec3 violet  = vec3(0.62, 0.24, 0.94);',
        '  vec3 col = mix(emerald, cyan, curtainB * 0.52);',
        '  col = mix(col, violet, clamp(smoothstep(0.918, 0.968, abs(lat)) * 0.62 + curtainC * 0.22, 0.0, 0.85));',
        '',
        '  float intensity = ovalMask * curtain * (0.28 + 0.72 * nightWeight) * viewGrazing * 0.72;',
        '  gl_FragColor = vec4(col * intensity, clamp(intensity, 0.0, 0.88));',
        '}'
      ].join('\n'),
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      transparent: true,
      depthWrite: false
    });
    var auroraMesh = new THREE.Mesh(new THREE.SphereGeometry(1.024, 96, 48), auroraMat);
    auroraMesh.name = 'nxaPolarAurora';
    group.add(auroraMesh);

    function update(t, newSunDir) {
      auroraMat.uniforms.uTime.value = typeof t === 'number' ? t : 0.0;
      if (newSunDir && typeof newSunDir.clone === 'function') {
        var normSun = newSunDir.clone().normalize();
        innerMat.uniforms.uSunDir.value.copy(normSun);
        outerMat.uniforms.uSunDir.value.copy(normSun);
        auroraMat.uniforms.uSunDir.value.copy(normSun);
      }
    }

    return {
      group: group,
      innerAtmo: innerAtmo,
      outerAtmo: outerAtmo,
      auroraMesh: auroraMesh,
      update: update
    };
  }

  /* ------------------------------------------------------------------------
     4. 5,500-STAR POWER-LAW MILKY WAY + CHAMPAGNE NEBULA + SHOOTING STARS (V7)
     Returns { group, stars, nebula, shootingStars, update(t) }:
     - 5,500 twinkling stars with realistic astronomical power-law magnitude
       (abundant faint dust pinpoints + select bright golden/blue giants with
       subtle 4-point diffraction sparkle)
     - 2 occasional subtle high-altitude shooting star streaks (100% GPU GLSL)
     - Deep indigo / champagne Milky Way volumetric nebula backdrop
     ------------------------------------------------------------------------ */
  function createStarfieldAndNebula(THREE) {
    var group = new THREE.Group();
    group.name = 'nxaStarfieldAndNebula';

    // 4A. Deep Indigo / Champagne Milky Way Nebula Backdrop Shell
    var nebulaMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 }
      },
      vertexShader: [
        'varying vec3 vDir;',
        'void main() {',
        '  vDir = normalize(position);',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'precision highp float;',
        'uniform float uTime;',
        'varying vec3 vDir;',
        '',
        'float gyroid(vec3 p) {',
        '  return dot(sin(p), cos(p.yzx));',
        '}',
        '',
        'float fbmDust(vec3 p) {',
        '  float n = 0.0;',
        '  float amp = 0.52;',
        '  for (int i = 0; i < 4; i++) {',
        '    n += amp * gyroid(p);',
        '    p = p * 2.08 + vec3(1.7, 2.3, 1.1);',
        '    amp *= 0.50;',
        '  }',
        '  return n;',
        '}',
        '',
        'void main() {',
        '  vec3 d = normalize(vDir);',
        '',
        '  // Inclined Milky Way galactic plane (~34 deg tilt)',
        '  vec3 galNormal = normalize(vec3(0.28, 0.82, -0.50));',
        '  float galDist = abs(dot(d, galNormal)) * 3.35;',
        '  float galacticBand = exp(-(galDist * galDist));',
        '  float coreBand = exp(-(galDist * galDist * 2.4));',
        '',
        '  float drift = uTime * 0.012;',
        '  float n1 = fbmDust(d * 3.2 + vec3(drift, 0.0, -drift));',
        '  float n2 = fbmDust(d * 6.5 - vec3(0.0, drift, drift));',
        '  float dustMask = smoothstep(-0.28, 0.96, n1 * 0.70 + n2 * 0.40);',
        '  float champagneLane = smoothstep(0.14, 1.02, n2 * 0.78 + n1 * 0.42) * galacticBand;',
        '  // Subtle dark cosmic rift along the galactic equator',
        '  float darkRift = smoothstep(0.25, 0.88, n1 * 0.6 - n2 * 0.5) * coreBand;',
        '',
        '  // Deep midnight indigo + royal sapphire + warm champagne galactic dust',
        '  vec3 deepIndigo    = vec3(0.025, 0.052, 0.145);',
        '  vec3 nebulaSapphire = vec3(0.055, 0.105, 0.245);',
        '  vec3 champagneDust = vec3(0.32, 0.25, 0.15);',
        '',
        '  vec3 col = mix(deepIndigo, nebulaSapphire, dustMask * 0.68) * (0.26 + 0.74 * galacticBand);',
        '  col += champagneDust * champagneLane * 0.40;',
        '  col *= (1.0 - darkRift * 0.42);',
        '',
        '  float alpha = clamp((0.18 + 0.54 * galacticBand) * (0.34 + 0.66 * dustMask), 0.0, 0.64);',
        '  gl_FragColor = vec4(col, alpha);',
        '}'
      ].join('\n'),
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false
    });
    var nebulaShell = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 32), nebulaMat);
    nebulaShell.name = 'nxaNebulaBackdrop';
    group.add(nebulaShell);

    // 4B. 5,500-Star Power-Law Twinkling Field (faint dust + select bright golden/blue giants)
    var starCount = 5500;
    var positions = new Float32Array(starCount * 3);
    var colors = new Float32Array(starCount * 3);
    var sizes = new Float32Array(starCount);
    var brights = new Float32Array(starCount);
    var phases = new Float32Array(starCount);
    var speeds = new Float32Array(starCount);

    var galN = new THREE.Vector3(0.28, 0.82, -0.50).normalize();
    var galU = new THREE.Vector3(1, 0, 0).cross(galN).normalize();
    var galV = galN.clone().cross(galU).normalize();
    var tmpDir = new THREE.Vector3();

    for (var i = 0; i < starCount; i++) {
      var isMilkyWay = i < 2450; // ~44.5% concentrated along inclined galactic band
      var radius = isMilkyWay ? (20.0 + Math.random() * 28.0) : (15.0 + Math.random() * 37.0);

      if (isMilkyWay) {
        var lon = Math.random() * Math.PI * 2.0;
        var latSpread = ((Math.random() + Math.random() + Math.random()) / 3.0 - 0.5) * 0.56;
        var cosLat = Math.cos(latSpread);
        var sinLat = Math.sin(latSpread);
        tmpDir
          .copy(galU).multiplyScalar(Math.cos(lon) * cosLat)
          .addScaledVector(galV, Math.sin(lon) * cosLat)
          .addScaledVector(galN, sinLat)
          .normalize();
      } else {
        var u = Math.random() * 2.0 - 1.0;
        var theta = Math.random() * Math.PI * 2.0;
        var sinPhi = Math.sqrt(Math.max(0.0, 1.0 - u * u));
        tmpDir.set(sinPhi * Math.cos(theta), u, sinPhi * Math.sin(theta));
      }

      positions[i * 3]     = tmpDir.x * radius;
      positions[i * 3 + 1] = tmpDir.y * radius;
      positions[i * 3 + 2] = tmpDir.z * radius;

      // Steep astronomical brightness power-law: abundant faint dust, rare brilliant giants
      var rMag = Math.random();
      var mag = Math.pow(rMag, 4.2);
      var isGiant = rMag > 0.986;

      var pick = Math.random();
      if (isGiant) {
        // Select bright golden K/M giant or sapphire-blue O/B supergiant
        if (pick < 0.52) {
          colors[i * 3]     = 1.00;
          colors[i * 3 + 1] = 0.84 + Math.random() * 0.08;
          colors[i * 3 + 2] = 0.54 + Math.random() * 0.14;
        } else {
          colors[i * 3]     = 0.64 + Math.random() * 0.14;
          colors[i * 3 + 1] = 0.84 + Math.random() * 0.10;
          colors[i * 3 + 2] = 1.00;
        }
        sizes[i] = 3.8 + Math.random() * 2.4;
        brights[i] = 1.0;
      } else {
        if (pick < 0.22) {
          // Warm champagne-gold star
          colors[i * 3]     = 1.00;
          colors[i * 3 + 1] = 0.85 + Math.random() * 0.08;
          colors[i * 3 + 2] = 0.60 + Math.random() * 0.14;
        } else if (pick < 0.54) {
          // Cool blue-white star
          colors[i * 3]     = 0.70 + Math.random() * 0.16;
          colors[i * 3 + 1] = 0.84 + Math.random() * 0.12;
          colors[i * 3 + 2] = 1.00;
        } else {
          // Crisp white star
          colors[i * 3]     = 0.94 + Math.random() * 0.06;
          colors[i * 3 + 1] = 0.95 + Math.random() * 0.05;
          colors[i * 3 + 2] = 0.98 + Math.random() * 0.02;
        }
        sizes[i] = isMilkyWay ? (0.95 + mag * 3.2) : (1.05 + mag * 3.8);
        brights[i] = 0.34 + 0.66 * Math.pow(rMag, 1.8);
      }

      phases[i] = Math.random() * Math.PI * 2.0;
      speeds[i] = 1.1 + Math.random() * 3.6;
    }

    var starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    starGeo.setAttribute('aBright', new THREE.BufferAttribute(brights, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    starGeo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

    var pixelRatio = Math.min(global.devicePixelRatio || 1, 2);
    var starMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
        uPixelRatio: { value: pixelRatio }
      },
      vertexShader: [
        'attribute vec3 aColor;',
        'attribute float aSize;',
        'attribute float aBright;',
        'attribute float aPhase;',
        'attribute float aSpeed;',
        'uniform float uTime;',
        'uniform float uPixelRatio;',
        'varying vec3 vColor;',
        'varying float vTwinkle;',
        'varying float vGiant;',
        'void main() {',
        '  vColor = aColor;',
        '  vGiant = smoothstep(0.92, 1.0, aBright);',
        '  vTwinkle = aBright * (0.66 + 0.34 * sin(uTime * aSpeed + aPhase));',
        '  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);',
        '  float dist = max(-mvPosition.z, 1.0);',
        '  gl_PointSize = clamp(aSize * uPixelRatio * (34.0 / dist), 1.1, 11.5);',
        '  gl_Position = projectionMatrix * mvPosition;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'precision highp float;',
        'varying vec3 vColor;',
        'varying float vTwinkle;',
        'varying float vGiant;',
        'void main() {',
        '  vec2 uv = gl_PointCoord - vec2(0.5);',
        '  float d2 = dot(uv, uv);',
        '  if (d2 > 0.25) discard;',
        '  float core = exp(-d2 * 34.0);',
        '  float halo = exp(-d2 * 9.5) * 0.44;',
        '  // Subtle 4-point optical diffraction cross on select giant stars',
        '  float spikeX = exp(-abs(uv.y) * 32.0) * exp(-abs(uv.x) * 6.0);',
        '  float spikeY = exp(-abs(uv.x) * 32.0) * exp(-abs(uv.y) * 6.0);',
        '  float spikes = (spikeX + spikeY) * 0.42 * vGiant;',
        '  float alpha = clamp((core + halo + spikes) * vTwinkle, 0.0, 1.0);',
        '  vec3 finalCol = mix(vColor, vec3(1.0), clamp(core * 0.48 + spikes * 0.35, 0.0, 1.0));',
        '  gl_FragColor = vec4(finalCol, alpha);',
        '}'
      ].join('\n'),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false
    });

    var starPoints = new THREE.Points(starGeo, starMat);
    starPoints.name = 'nxaStarfieldPoints';
    group.add(starPoints);

    // 4C. 2 Occasional Subtle High-Altitude Shooting Star Streaks (100% GPU GLSL)
    var shootingStars = new THREE.Group();
    shootingStars.name = 'nxaShootingStars';

    var streakConfigs = [
      {
        start: new THREE.Vector3(-18.0, 11.5, -24.0),
        end: new THREE.Vector3(-5.5, 4.2, -26.5),
        width: 0.075,
        period: 6.4,
        phase: 1.15,
        duration: 0.85,
        color: new THREE.Color(0.84, 0.94, 1.00)
      },
      {
        start: new THREE.Vector3(16.5, 13.0, -22.0),
        end: new THREE.Vector3(4.0, 6.2, -25.0),
        width: 0.07,
        period: 8.2,
        phase: 4.35,
        duration: 0.92,
        color: new THREE.Color(1.00, 0.91, 0.74)
      }
    ];

    var streakMats = [];
    for (var s = 0; s < streakConfigs.length; s++) {
      var sc = streakConfigs[s];
      var segDir = sc.end.clone().sub(sc.start);
      var midPt = sc.start.clone().add(sc.end).multiplyScalar(0.5);
      var sideVec = segDir.clone().cross(midPt).normalize().multiplyScalar(sc.width);

      var sPos = new Float32Array([
        sc.start.x - sideVec.x, sc.start.y - sideVec.y, sc.start.z - sideVec.z,
        sc.start.x + sideVec.x, sc.start.y + sideVec.y, sc.start.z + sideVec.z,
        sc.end.x - sideVec.x,   sc.end.y - sideVec.y,   sc.end.z - sideVec.z,
        sc.end.x + sideVec.x,   sc.end.y + sideVec.y,   sc.end.z + sideVec.z
      ]);
      var sUv = new Float32Array([
        0.0, 0.0,
        0.0, 1.0,
        1.0, 0.0,
        1.0, 1.0
      ]);
      var sGeo = new THREE.BufferGeometry();
      sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
      sGeo.setAttribute('uv', new THREE.BufferAttribute(sUv, 2));
      sGeo.setIndex([0, 1, 2, 1, 3, 2]);

      var sMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0.0 },
          uPeriod: { value: sc.period },
          uPhase: { value: sc.phase },
          uDuration: { value: sc.duration },
          uColor: { value: sc.color }
        },
        vertexShader: [
          'varying vec2 vUv;',
          'void main() {',
          '  vUv = uv;',
          '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
          '}'
        ].join('\n'),
        fragmentShader: [
          'precision highp float;',
          'uniform float uTime;',
          'uniform float uPeriod;',
          'uniform float uPhase;',
          'uniform float uDuration;',
          'uniform vec3 uColor;',
          'varying vec2 vUv;',
          'void main() {',
          '  float cyc = mod(uTime + uPhase, uPeriod);',
          '  if (cyc > uDuration) discard;',
          '  float p = cyc / uDuration;',
          '  float head = p * 1.18;',
          '  float tailLen = 0.34;',
          '  float distBehind = head - vUv.x;',
          '  if (distBehind < 0.0 || distBehind > tailLen) discard;',
          '  float along = pow(max(1.0 - distBehind / tailLen, 0.0001), 2.4);',
          '  float ay = (vUv.y - 0.5) * 4.8;',
          '  float across = exp(-(ay * ay));',
          '  float env = sin(p * 3.14159265);',
          '  float hb = distBehind * 28.0;',
          '  float headGlow = exp(-(hb * hb)) * 0.85;',
          '  float alpha = clamp((along * 0.72 + headGlow) * across * env * 0.82, 0.0, 1.0);',
          '  vec3 col = mix(uColor, vec3(1.0), clamp(headGlow, 0.0, 1.0));',
          '  gl_FragColor = vec4(col * alpha, alpha);',
          '}'
        ].join('\n'),
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false
      });

      var sMesh = new THREE.Mesh(sGeo, sMat);
      sMesh.name = 'nxaShootingStar_' + s;
      shootingStars.add(sMesh);
      streakMats.push(sMat);
    }
    group.add(shootingStars);

    function update(t) {
      var timeVal = typeof t === 'number' ? t : 0.0;
      starMat.uniforms.uTime.value = timeVal;
      nebulaMat.uniforms.uTime.value = timeVal;
      for (var k = 0; k < streakMats.length; k++) {
        streakMats[k].uniforms.uTime.value = timeVal;
      }
      group.rotation.y = timeVal * 0.0045;
    }

    return {
      group: group,
      stars: starPoints,
      nebula: nebulaShell,
      shootingStars: shootingStars,
      update: update
    };
  }

  global.NXA_INTRO_SHADERS = {
    createEarthMaterial: createEarthMaterial,
    createCloudMaterial: createCloudMaterial,
    createCloudLayers: createCloudLayers,
    createAtmosphereLayers: createAtmosphereLayers,
    createStarfieldAndNebula: createStarfieldAndNebula
  };
})(window);
