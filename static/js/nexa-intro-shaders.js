/* ==========================================================================
   NEXA 3D CINEMA INTRO — PLANETARY GLSL SHADER & DEEP-SPACE ENGINE
   Three.js r128 WebGL1 GLSL Photorealistic Earth, Clouds, Rayleigh Atmosphere,
   Polar Aurora Borealis, and 5,000-Star Milky Way + Volumetric Nebula Backdrop.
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
     1. PHOTOREALISTIC EARTH SURFACE SHADER MATERIAL
     - 4-tap procedural terrain micro-relief bump shading (land-masked)
     - Schlick Fresnel dual-lobe ocean sun-glint specular (ocean-masked)
     - Dynamic drifting cloud shadow projection with sun-parallax UV shift
     - 4-band Rayleigh twilight/sunset scattering along day-night terminator
     - Animated twinkling golden night city lights (UV hash + uTime shimmer)
     - Subtle blue-gold horizon atmospheric rim glow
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
        uTime: { value: 0.0 }
      },
      vertexShader: [
        'varying vec2 vUv;',
        'varying vec3 vWorldNormal;',
        'varying vec3 vWorldPos;',
        'void main() {',
        '  vUv = uv;',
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
        'varying vec2 vUv;',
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
        'void main() {',
        '  vec3 N = normalize(vWorldNormal);',
        '  vec3 L = normalize(uSunDir);',
        '  vec3 V = normalize(cameraPosition - vWorldPos);',
        '',
        '  vec3 dayCol = texture2D(uDayTex, vUv).rgb;',
        '  vec3 nightCol = texture2D(uNightTex, vUv).rgb;',
        '',
        '  // Accurate ocean vs. land classification (protects ice/snow caps as land)',
        '  float blueDom = dayCol.b - max(dayCol.r, dayCol.g);',
        '  float dayLuma = luma(dayCol);',
        '  float isOcean = smoothstep(0.015, 0.125, blueDom) * (1.0 - smoothstep(0.45, 0.72, dayLuma));',
        '  float landMask = 1.0 - isOcean;',
        '',
        '  // 4-tap central-difference procedural terrain micro-relief bump (land-masked)',
        '  vec2 texEps = vec2(0.0012, 0.0012);',
        '  float hR = luma(texture2D(uDayTex, vec2(fract(vUv.x + texEps.x), vUv.y)).rgb);',
        '  float hL = luma(texture2D(uDayTex, vec2(fract(vUv.x - texEps.x), vUv.y)).rgb);',
        '  float hU = luma(texture2D(uDayTex, vec2(vUv.x, clamp(vUv.y + texEps.y, 0.001, 0.999))).rgb);',
        '  float hD = luma(texture2D(uDayTex, vec2(vUv.x, clamp(vUv.y - texEps.y, 0.001, 0.999))).rgb);',
        '  float gradX = (hR - hL) * 2.4;',
        '  float gradY = (hU - hD) * 1.9;',
        '',
        '  // Project terrain gradient onto sun direction for crisp grazing mountain relief',
        '  float baseNdotL = dot(N, L);',
        '  float grazingBoost = 0.65 + 0.75 * (1.0 - clamp(abs(baseNdotL), 0.0, 1.0));',
        '  float reliefBump = (gradX * 0.75 + gradY * 0.55) * landMask * grazingBoost;',
        '  float ndotl = baseNdotL + reliefBump * 0.24;',
        '',
        '  // Smooth physical day/night transition',
        '  float dayFactor = smoothstep(-0.16, 0.24, ndotl);',
        '  float sunDiffuse = max(ndotl, 0.0);',
        '',
        '  // Dynamic drifting cloud shadow projection with sun-parallax UV shift',
        '  vec2 parallaxShift = vec2(0.0048 * (1.0 - clamp(baseNdotL, 0.0, 1.0) * 0.45), -0.0028);',
        '  vec2 shadowUv = vec2(fract(vUv.x + uCloudOffset + parallaxShift.x), clamp(vUv.y + parallaxShift.y, 0.001, 0.999));',
        '  float cloudDensity = smoothstep(0.16, 0.86, texture2D(uCloudTex, shadowUv).r);',
        '  float cloudShadowMul = 1.0 - cloudDensity * 0.38 * dayFactor;',
        '',
        '  // Physical Fresnel ocean sun-glint specular reflection (ocean-masked)',
        '  vec3 H = normalize(L + V);',
        '  float NdotH = max(dot(N, H), 0.0001);',
        '  float NdotV = max(dot(N, V), 0.0);',
        '  float fresnelOcean = 0.04 + 0.96 * pow(max(1.0 - NdotV, 0.0001), 4.5);',
        '  float specTight = pow(NdotH, 92.0) * 0.85;',
        '  float specBroad = pow(NdotH, 22.0) * 0.24;',
        '  float oceanGlint = (specTight + specBroad) * (0.45 + 0.55 * fresnelOcean) * isOcean * smoothstep(0.0, 0.22, baseNdotL) * cloudShadowMul;',
        '  vec3 glintColor = mix(vec3(1.0, 0.94, 0.82), vec3(1.0, 0.72, 0.42), exp(-sq((baseNdotL - 0.08) * 4.5)));',
        '',
        '  // Lit day hemisphere with subtle warm sunlight + cool sky fill',
        '  vec3 sunColor = mix(vec3(1.0, 0.86, 0.70), vec3(1.0, 0.98, 0.95), smoothstep(0.0, 0.45, sunDiffuse));',
        '  vec3 litDay = dayCol * (vec3(0.16, 0.20, 0.28) + sunColor * 1.06 * pow(max(sunDiffuse, 0.0001), 0.88) * step(0.0001, sunDiffuse)) * cloudShadowMul',
        '              + glintColor * oceanGlint;',
        '',
        '  // Warm twinkling golden night city lights on the dark hemisphere',
        '  vec2 cityCell = floor(vUv * vec2(420.0, 210.0));',
        '  float cellRnd = hash21(cityCell);',
        '  float shimmerA = sin(uTime * (2.2 + cellRnd * 3.8) + cellRnd * 6.2831);',
        '  float shimmerB = sin(uTime * 1.7 + vUv.x * 190.0 - vUv.y * 110.0);',
        '  float twinkle = 0.88 + 0.14 * (0.65 * shimmerA + 0.35 * shimmerB);',
        '  float cityMask = smoothstep(0.04, 0.55, luma(nightCol));',
        '  vec3 warmCity = nightCol * mix(vec3(1.15, 0.95, 0.72), vec3(1.42, 1.06, 0.58), cityMask) * 1.62 * twinkle;',
        '  // Subtle moonlit dark-side ocean/continent depth',
        '  vec3 nightAmbient = dayCol * vec3(0.025, 0.042, 0.085);',
        '  vec3 litNight = nightAmbient + warmCity * (1.0 - cloudDensity * 0.28);',
        '',
        '  vec3 color = mix(litNight, litDay, dayFactor);',
        '',
        '  // Multi-band sunset/twilight Rayleigh scattering along the day-night terminator',
        '  float bandGold    = exp(-sq((baseNdotL - 0.06) * 6.2));',
        '  float bandAmber   = exp(-sq((baseNdotL + 0.005) * 6.8));',
        '  float bandCrimson = exp(-sq((baseNdotL + 0.055) * 7.6));',
        '  float bandViolet  = exp(-sq((baseNdotL + 0.115) * 7.0));',
        '  color += vec3(1.00, 0.76, 0.34) * bandGold    * 0.16;',
        '  color += vec3(0.98, 0.44, 0.12) * bandAmber   * 0.28;',
        '  color += vec3(0.76, 0.14, 0.10) * bandCrimson * 0.22;',
        '  color += vec3(0.30, 0.14, 0.48) * bandViolet  * 0.18;',
        '',
        '  // Subtle blue-gold horizon atmospheric rim glow',
        '  float rimFresnel = pow(max(1.0 - NdotV, 0.0001), 3.4);',
        '  float terminatorGlow = clamp(bandAmber + bandCrimson * 0.7, 0.0, 1.0);',
        '  vec3 dayRim = vec3(0.24, 0.62, 1.00);',
        '  vec3 nightRim = vec3(0.08, 0.24, 0.56);',
        '  vec3 goldRim = vec3(0.98, 0.74, 0.40);',
        '  vec3 rimTint = mix(nightRim, dayRim, dayFactor);',
        '  rimTint = mix(rimTint, goldRim, clamp(terminatorGlow * 0.85 + dayFactor * 0.18, 0.0, 1.0));',
        '  color += rimTint * rimFresnel * (0.42 + 0.48 * dayFactor + 0.35 * terminatorGlow);',
        '',
        '  gl_FragColor = vec4(color, 1.0);',
        '}'
      ].join('\n')
    });
  }

  /* ------------------------------------------------------------------------
     2. 3D CLOUD SPHERE SHADER MATERIAL (for radius ~1.014)
     - Bright white sunlit clouds with subtle luminance top-relief
     - Warm orange-pink / coral twilight glow along the sunset terminator
     - Deep indigo-dark shading on the night hemisphere
     - Smooth alpha extraction from cloud luminance
     ------------------------------------------------------------------------ */
  function createCloudMaterial(THREE, opts) {
    var cfg = opts || {};
    var sunVec = resolveSunDir(THREE, cfg.sunDir);

    return new THREE.ShaderMaterial({
      uniforms: {
        uCloudTex: { value: cfg.cloudTex || null },
        uSunDir: { value: sunVec },
        uTime: { value: 0.0 }
      },
      vertexShader: [
        'varying vec2 vUv;',
        'varying vec3 vWorldNormal;',
        'varying vec3 vWorldPos;',
        'void main() {',
        '  vUv = uv;',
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
        'varying vec2 vUv;',
        'varying vec3 vWorldNormal;',
        'varying vec3 vWorldPos;',
        '',
        'void main() {',
        '  vec3 N = normalize(vWorldNormal);',
        '  vec3 L = normalize(uSunDir);',
        '  vec3 V = normalize(cameraPosition - vWorldPos);',
        '',
        '  vec3 cSample = texture2D(uCloudTex, vUv).rgb;',
        '  float cloudLum = dot(cSample, vec3(0.333, 0.334, 0.333));',
        '',
        '  // Subtle cloud-top thickness relief',
        '  float cShift = texture2D(uCloudTex, vec2(fract(vUv.x + 0.0016), vUv.y)).r;',
        '  float puffRelief = clamp((cloudLum - cShift) * 1.4, -0.18, 0.22);',
        '',
        '  float ndotl = dot(N, L) + puffRelief * 0.25;',
        '  float dayMix = smoothstep(-0.18, 0.30, ndotl);',
        '  float sTerm = (ndotl + 0.015) * 5.2;',
        '  float dTerm = (ndotl + 0.07) * 6.0;',
        '  float sunsetBand = exp(-(sTerm * sTerm));',
        '  float duskPink = exp(-(dTerm * dTerm));',
        '',
        '  // Day white -> Sunset orange-pink -> Night deep indigo',
        '  vec3 dayCol = vec3(0.98, 0.99, 1.00);',
        '  vec3 nightCol = vec3(0.05, 0.09, 0.20);',
        '  vec3 sunsetOrange = vec3(1.00, 0.62, 0.34);',
        '  vec3 sunsetPink = vec3(0.96, 0.42, 0.52);',
        '',
        '  vec3 col = mix(nightCol, dayCol, dayMix);',
        '  col = mix(col, sunsetOrange, sunsetBand * 0.68);',
        '  col += sunsetPink * duskPink * 0.30;',
        '',
        '  // Subtle atmospheric forward-scatter lift at limb',
        '  float limb = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 2.5);',
        '  col += mix(vec3(0.10, 0.22, 0.45), vec3(0.95, 0.88, 0.78), dayMix) * limb * 0.16;',
        '',
        '  // Smooth alpha extraction from cloud luminance (slightly lighter on night side)',
        '  float alpha = smoothstep(0.10, 0.82, cloudLum) * mix(0.32, 0.58, dayMix + sunsetBand * 0.35);',
        '  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.72));',
        '}'
      ].join('\n'),
      transparent: true,
      depthWrite: false
    });
  }

  /* ------------------------------------------------------------------------
     3. ATMOSPHERE LAYERS + POLAR AURORA BOREALIS
     Returns { group, innerAtmo, outerAtmo, auroraMesh, update(t) }:
     - innerAtmo:  radius 1.036, AdditiveBlending, BackSide (crisp Rayleigh limb)
     - outerAtmo:  radius 1.150, AdditiveBlending, BackSide (wide deep-space corona)
     - auroraMesh: radius 1.024, animated emerald-cyan Polar Aurora Borealis ribbon
     ------------------------------------------------------------------------ */
  function createAtmosphereLayers(THREE, sunDir) {
    var sunVec = resolveSunDir(THREE, sunDir);
    var group = new THREE.Group();
    group.name = 'nxaAtmosphereGroup';

    // 3A. Crisp Inner Rayleigh Horizon Limb (radius 1.036, AdditiveBlending, BackSide)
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
        '  // BackSide geometry: -dot(N, V) is 0.0 at outer edge (1.036) and ~0.26 at Earth limb (1.0)',
        '  float viewDot = max(0.0, -dot(N, V));',
        '  float limb = pow(clamp(viewDot / 0.28, 0.0001, 1.0), 1.9) * step(0.0005, viewDot);',
        '',
        '  float ndotl = dot(N, L);',
        '  float sunSide = smoothstep(-0.35, 0.55, ndotl);',
        '  float twX = (ndotl + 0.03) * 4.4;',
        '  float twilight = exp(-(twX * twX));',
        '',
        '  vec3 rayleighBlue = vec3(0.24, 0.66, 1.00);',
        '  vec3 deepCyan     = vec3(0.10, 0.36, 0.82);',
        '  vec3 sunsetGold   = vec3(1.00, 0.58, 0.26);',
        '',
        '  vec3 col = mix(deepCyan, rayleighBlue, sunSide);',
        '  col = mix(col, sunsetGold, twilight * 0.58);',
        '  float intensity = limb * (0.28 + 0.88 * sunSide + 0.42 * twilight);',
        '',
        '  gl_FragColor = vec4(col * intensity, clamp(intensity, 0.0, 1.0));',
        '}'
      ].join('\n'),
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false
    });
    var innerAtmo = new THREE.Mesh(new THREE.SphereGeometry(1.036, 72, 72), innerMat);
    innerAtmo.name = 'nxaInnerAtmosphere';
    group.add(innerAtmo);

    // 3B. Wide Outer Deep-Space Atmospheric Corona (radius 1.15, AdditiveBlending, BackSide)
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
        '  // BackSide geometry: -dot(N, V) is 0.0 at outer edge (1.15) and ~0.49 at Earth limb (1.0)',
        '  float viewDot = max(0.0, -dot(N, V));',
        '  float corona = pow(clamp(viewDot / 0.52, 0.0001, 1.0), 3.4) * step(0.0005, viewDot);',
        '',
        '  float ndotl = dot(N, L);',
        '  float sunBias = smoothstep(-0.45, 0.65, ndotl);',
        '  float shX = (ndotl + 0.02) * 3.8;',
        '  float sunsetHalo = exp(-(shX * shX));',
        '',
        '  vec3 outerBlue = vec3(0.14, 0.48, 0.96);',
        '  vec3 outerGold = vec3(0.92, 0.64, 0.34);',
        '  vec3 col = mix(outerBlue, outerGold, sunsetHalo * 0.34);',
        '  float alpha = corona * (0.14 + 0.52 * sunBias + 0.22 * sunsetHalo);',
        '',
        '  gl_FragColor = vec4(col * alpha, clamp(alpha, 0.0, 0.85));',
        '}'
      ].join('\n'),
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false
    });
    var outerAtmo = new THREE.Mesh(new THREE.SphereGeometry(1.15, 64, 64), outerMat);
    outerAtmo.name = 'nxaOuterAtmosphere';
    group.add(outerAtmo);

    // 3C. Animated Polar Aurora Borealis Ribbon Shader (high northern latitudes)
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
        '  // Latitude sine (y in [-1, 1]): northern auroral oval around 63N - 77N (y ~ 0.89 - 0.97)',
        '  float lat = vLocalPos.y;',
        '  float lon = atan(vLocalPos.z, vLocalPos.x);',
        '',
        '  // Organic drifting auroral oval center wobble',
        '  float ovalWave = 0.022 * sin(lon * 3.0 + uTime * 0.45)',
        '                 + 0.014 * cos(lon * 5.0 - uTime * 0.65);',
        '  float nDist = (lat - (0.918 + ovalWave)) * 26.0;',
        '  float sDist = (lat + (0.925 - ovalWave * 0.8)) * 28.0;',
        '  float northBand = exp(-(nDist * nDist));',
        '  float southBand = exp(-(sDist * sDist)) * 0.42;',
        '  float ovalMask = northBand + southBand;',
        '  if (ovalMask < 0.005) discard;',
        '',
        '  // Shimmering vertical magnetic curtain folds',
        '  float curtainA = 0.5 + 0.5 * sin(lon * 14.0 + uTime * 1.15 + sin(lon * 4.0 - uTime * 0.5) * 2.4);',
        '  float curtainB = 0.5 + 0.5 * sin(lon * 27.0 - uTime * 1.65 + lat * 18.0);',
        '  float curtain = pow(max(curtainA * 0.65 + curtainB * 0.35, 0.0001), 1.55);',
        '',
        '  // Stronger on the dark/twilight polar hemisphere, softly visible at grazing angles',
        '  float ndotl = dot(N, L);',
        '  float nightWeight = smoothstep(0.32, -0.22, ndotl);',
        '  float viewGrazing = 0.45 + 0.55 * pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 1.4);',
        '',
        '  // Emerald green core -> cyan mid -> faint violet upper glow',
        '  vec3 emerald = vec3(0.10, 0.96, 0.54);',
        '  vec3 cyan    = vec3(0.08, 0.78, 0.98);',
        '  vec3 violet  = vec3(0.56, 0.24, 0.88);',
        '  vec3 col = mix(emerald, cyan, curtainB * 0.62);',
        '  col = mix(col, violet, smoothstep(0.92, 0.97, abs(lat)) * 0.45);',
        '',
        '  float intensity = ovalMask * curtain * (0.30 + 0.70 * nightWeight) * viewGrazing * 0.68;',
        '  gl_FragColor = vec4(col * intensity, clamp(intensity, 0.0, 0.85));',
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

    function update(t) {
      auroraMat.uniforms.uTime.value = t;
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
     4. 5,000-STAR TWINKLING MILKY WAY + VOLUMETRIC NEBULA BACKDROP
     Returns { group, update(t) }:
     - 5,000-star custom GLSL Points with per-star twinkle phase, color temp
       (warm gold / cool blue / crisp white), and inclined Milky Way band
     - Subtle volumetric deep-space nebula sky-shell (deep indigo + faint warm
       gold galactic dust, tasteful & non-distracting)
     ------------------------------------------------------------------------ */
  function createStarfieldAndNebula(THREE) {
    var group = new THREE.Group();
    group.name = 'nxaStarfieldAndNebula';

    // 4A. Volumetric Deep-Space Nebula Backdrop Shell (BackSide procedural GLSL)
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
        '  float galDist = abs(dot(d, galNormal)) * 3.4;',
        '  float galacticBand = exp(-(galDist * galDist));',
        '',
        '  float drift = uTime * 0.015;',
        '  float n1 = fbmDust(d * 3.2 + vec3(drift, 0.0, -drift));',
        '  float n2 = fbmDust(d * 6.4 - vec3(0.0, drift, drift));',
        '  float dustMask = smoothstep(-0.25, 0.95, n1 * 0.72 + n2 * 0.38);',
        '  float warmLane = smoothstep(0.18, 1.05, n2 * 0.8 + n1 * 0.4) * galacticBand;',
        '',
        '  // Deep cosmic indigo + faint warm gold galactic dust',
        '  vec3 deepIndigo = vec3(0.035, 0.065, 0.165);',
        '  vec3 nebulaBlue = vec3(0.065, 0.115, 0.255);',
        '  vec3 warmGoldDust = vec3(0.24, 0.17, 0.09);',
        '',
        '  vec3 col = mix(deepIndigo, nebulaBlue, dustMask * 0.65) * (0.28 + 0.72 * galacticBand);',
        '  col += warmGoldDust * warmLane * 0.36;',
        '',
        '  float alpha = clamp((0.18 + 0.52 * galacticBand) * (0.35 + 0.65 * dustMask), 0.0, 0.62);',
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

    // 4B. 5,000-Star Custom GLSL Points (per-star twinkle + color temperature + Milky Way band)
    var starCount = 5000;
    var positions = new Float32Array(starCount * 3);
    var colors = new Float32Array(starCount * 3);
    var sizes = new Float32Array(starCount);
    var phases = new Float32Array(starCount);
    var speeds = new Float32Array(starCount);

    // Orthonormal basis for inclined Milky Way plane matching nebula galNormal
    var galN = new THREE.Vector3(0.28, 0.82, -0.50).normalize();
    var galU = new THREE.Vector3(1, 0, 0).cross(galN).normalize();
    var galV = galN.clone().cross(galU).normalize();
    var tmpDir = new THREE.Vector3();

    for (var i = 0; i < starCount; i++) {
      var isMilkyWay = i < 2100; // 42% concentrated along inclined galactic band
      var radius = isMilkyWay ? (20.0 + Math.random() * 28.0) : (15.0 + Math.random() * 36.0);

      if (isMilkyWay) {
        var lon = Math.random() * Math.PI * 2.0;
        // Approximate Gaussian latitude spread around galactic equator
        var latSpread = ((Math.random() + Math.random() + Math.random()) / 3.0 - 0.5) * 0.58;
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

      // Color temperature distribution: warm gold, cool blue-white, pure white
      var pick = Math.random();
      if (pick < 0.22) {
        // Warm gold / K-type star
        colors[i * 3]     = 1.00;
        colors[i * 3 + 1] = 0.84 + Math.random() * 0.08;
        colors[i * 3 + 2] = 0.58 + Math.random() * 0.14;
      } else if (pick < 0.52) {
        // Cool blue-white / B-A type star
        colors[i * 3]     = 0.68 + Math.random() * 0.16;
        colors[i * 3 + 1] = 0.83 + Math.random() * 0.12;
        colors[i * 3 + 2] = 1.00;
      } else {
        // Crisp white / F-G type star
        colors[i * 3]     = 0.94 + Math.random() * 0.06;
        colors[i * 3 + 1] = 0.95 + Math.random() * 0.05;
        colors[i * 3 + 2] = 0.98 + Math.random() * 0.02;
      }

      // Power-law star magnitude distribution (mostly fine pinpoints, occasional bright beacons)
      var mag = Math.pow(Math.random(), 3.2);
      sizes[i] = isMilkyWay ? (1.1 + mag * 3.4) : (1.3 + mag * 4.2);
      phases[i] = Math.random() * Math.PI * 2.0;
      speeds[i] = 1.1 + Math.random() * 3.4;
    }

    var starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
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
        'attribute float aPhase;',
        'attribute float aSpeed;',
        'uniform float uTime;',
        'uniform float uPixelRatio;',
        'varying vec3 vColor;',
        'varying float vTwinkle;',
        'void main() {',
        '  vColor = aColor;',
        '  vTwinkle = 0.62 + 0.38 * sin(uTime * aSpeed + aPhase);',
        '  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);',
        '  float dist = max(-mvPosition.z, 1.0);',
        '  gl_PointSize = clamp(aSize * uPixelRatio * (34.0 / dist), 1.2, 10.0);',
        '  gl_Position = projectionMatrix * mvPosition;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'precision highp float;',
        'varying vec3 vColor;',
        'varying float vTwinkle;',
        'void main() {',
        '  vec2 uv = gl_PointCoord - vec2(0.5);',
        '  float d2 = dot(uv, uv);',
        '  if (d2 > 0.25) discard;',
        '  float core = exp(-d2 * 32.0);',
        '  float halo = exp(-d2 * 9.5) * 0.45;',
        '  float alpha = clamp((core + halo) * vTwinkle, 0.0, 1.0);',
        '  vec3 finalCol = mix(vColor, vec3(1.0), core * 0.45);',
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

    function update(t) {
      starMat.uniforms.uTime.value = t;
      nebulaMat.uniforms.uTime.value = t;
      group.rotation.y = t * 0.0045;
    }

    return {
      group: group,
      stars: starPoints,
      nebula: nebulaShell,
      update: update
    };
  }

  global.NXA_INTRO_SHADERS = {
    createEarthMaterial: createEarthMaterial,
    createCloudMaterial: createCloudMaterial,
    createAtmosphereLayers: createAtmosphereLayers,
    createStarfieldAndNebula: createStarfieldAndNebula
  };
})(window);
