/* ==========================================================================
   NEXA DIGITAL — 3D IMAX CINEMA INTRO DIRECTOR (V7)
   6.8s 4-Act Orbital Sunrise & Stratospheric Descent Choreography,
   Interactive Mouse Parallax, Live Telemetry Readout &
   Procedural Web Audio Cinema Soundscape (Sub-Bass Riser + Lock Chord)
   Exposes: window.NXA_INTRO_DIRECTOR
   ========================================================================== */
(function (global) {
  'use strict';

  var DURATION_MS = 6800;

  // Ankara Prestige Corridor coordinates (39.92°N, 32.85°E)
  var ANKARA_LAT = 39.92;
  var ANKARA_LNG = 32.85;
  var DEG2RAD = Math.PI / 180;
  var TARGET_ROT_Y = -Math.PI / 2 - ANKARA_LNG * DEG2RAD;
  var TARGET_ROT_X = ANKARA_LAT * DEG2RAD * 0.72;

  /* ── Math & Easing Helpers ────────────────────────────────────────────── */
  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(t) {
    var x = clamp(t, 0, 1);
    return x * x * (3 - 2 * x);
  }

  function smootherstep(t) {
    var x = clamp(t, 0, 1);
    return x * x * x * (x * (x * 6 - 15) + 10);
  }

  /**
   * Piecewise smooth interpolation across ordered keyframes:
   * keyframes = [{ p: 0.0, v: ... }, { p: 0.24, v: ... }, ...]
   */
  function sampleKeyframes(keyframes, progress, easeFn) {
    var p = clamp(progress, 0, 1);
    var ease = easeFn || smoothstep;
    if (p <= keyframes[0].p) return keyframes[0].v;
    var last = keyframes.length - 1;
    if (p >= keyframes[last].p) return keyframes[last].v;
    for (var i = 0; i < last; i++) {
      var k0 = keyframes[i];
      var k1 = keyframes[i + 1];
      if (p >= k0.p && p <= k1.p) {
        var span = k1.p - k0.p;
        var localT = span > 0 ? (p - k0.p) / span : 1;
        return lerp(k0.v, k1.v, ease(localT));
      }
    }
    return keyframes[last].v;
  }

  /* ── Choreography Keyframe Tracks (4 IMAX Acts across 0.00 -> 1.00) ──── */
  // Act 1: 0.00 -> 0.24 (Orbital Sunrise Reveal)
  // Act 2: 0.24 -> 0.56 (Global Capital Convergence)
  // Act 3: 0.56 -> 0.82 (Ankara Prestige Corridor Lock)
  // Act 4: 0.82 -> 1.00 (Stratospheric Cloud-Break Dive)
  var CAM_Z_TRACK = [
    { p: 0.00, v: 3.75 },
    { p: 0.24, v: 3.12 },
    { p: 0.56, v: 2.42 },
    { p: 0.82, v: 1.94 },
    { p: 1.00, v: 1.78 },
  ];

  var CAM_X_TRACK = [
    { p: 0.00, v: -0.28 },
    { p: 0.24, v: -0.06 },
    { p: 0.56, v: 0.07 },
    { p: 0.82, v: 0.00 },
    { p: 1.00, v: 0.00 },
  ];

  var CAM_Y_TRACK = [
    { p: 0.00, v: 0.36 },
    { p: 0.24, v: 0.29 },
    { p: 0.56, v: 0.20 },
    { p: 0.82, v: 0.10 },
    { p: 1.00, v: 0.05 },
  ];

  var CAM_ROLL_TRACK = [
    { p: 0.00, v: -0.055 },
    { p: 0.24, v: -0.015 },
    { p: 0.56, v: 0.025 },
    { p: 0.82, v: 0.000 },
    { p: 1.00, v: 0.000 },
  ];

  var FOV_TRACK = [
    { p: 0.00, v: 43.0 },
    { p: 0.24, v: 40.0 },
    { p: 0.56, v: 36.5 },
    { p: 0.82, v: 33.0 },
    { p: 1.00, v: 30.5 },
  ];

  var ZOOM_DETAIL_TRACK = [
    { p: 0.00, v: 0.00 },
    { p: 0.24, v: 0.00 },
    { p: 0.56, v: 0.45 },
    { p: 0.82, v: 1.00 },
    { p: 1.00, v: 1.00 },
  ];

  var BLOOM_STRENGTH_TRACK = [
    { p: 0.00, v: 0.58 },
    { p: 0.24, v: 0.48 },
    { p: 0.56, v: 0.44 },
    { p: 0.82, v: 0.52 },
    { p: 1.00, v: 0.88 },
  ];

  var ALT_TRACK = [
    { p: 0.00, v: 38400 },
    { p: 0.24, v: 19600 },
    { p: 0.56, v: 4600 },
    { p: 0.82, v: 380 },
    { p: 1.00, v: 12 },
  ];

  var LAT_TRACK = [
    { p: 0.00, v: 24.80 },
    { p: 0.24, v: 43.20 },
    { p: 0.56, v: 41.20 },
    { p: 0.82, v: ANKARA_LAT },
    { p: 1.00, v: ANKARA_LAT },
  ];

  var LNG_TRACK = [
    { p: 0.00, v: -38.50 },
    { p: 0.24, v: 1.80 },
    { p: 0.56, v: 23.60 },
    { p: 0.82, v: ANKARA_LNG },
    { p: 1.00, v: ANKARA_LNG },
  ];

  var PHASES = [
    '01 \u00B7 Y\u00D6R\u00DCNGE DO\u011EU\u015EU \u2014 K\u00DCRESEL COLDWELL BANKER A\u011EI',
    '02 \u00B7 K\u00DCRESEL SERMAYE AKI\u015EI ANKARA\'YA Y\u00D6NEL\u0130YOR',
    '03 \u00B7 ANKARA PREST\u0130J KOR\u0130DORU K\u0130L\u0130TLEND\u0130 \u00B7 39.92\u00B0N 32.85\u00B0E',
    '04 \u00B7 ANKARA GAYR\u0130MENKUL M\u00DCHEND\u0130SL\u0130\u011E\u0130NE G\u0130R\u0130\u015E',
  ];

  /* ── 1. Multi-Act IMAX Camera & Globe Choreography ────────────────────── */
  function computeChoreography(progress) {
    var p = clamp(typeof progress === 'number' && !isNaN(progress) ? progress : 0, 0, 1);

    var camZ = sampleKeyframes(CAM_Z_TRACK, p, smootherstep);
    var camX = sampleKeyframes(CAM_X_TRACK, p, smootherstep);
    var camY = sampleKeyframes(CAM_Y_TRACK, p, smootherstep);
    var camRoll = sampleKeyframes(CAM_ROLL_TRACK, p, smootherstep);
    var fov = sampleKeyframes(FOV_TRACK, p, smoothstep);
    var zoomDetail = sampleKeyframes(ZOOM_DETAIL_TRACK, p, smootherstep);
    var bloomStrength = sampleKeyframes(BLOOM_STRENGTH_TRACK, p, smootherstep);

    // Emil Kowalski exponential-blend orbital sweep (215 deg / 3.75 rad):
    // Brisk full-hemisphere spin through glowing night & sunrise terminator,
    // decelerating silk-smoothly onto Ankara (39.92N, 32.85E) by p = 0.82.
    var rotT = clamp(p / 0.82, 0, 1);
    var expEase = rotT >= 1 ? 1 : (1 - Math.pow(2, -7.2 * rotT)) / (1 - Math.pow(2, -7.2));
    var rotEase = lerp(1 - Math.pow(1 - rotT, 3.6), expEase, 0.55);
    var postDrift = p > 0.82 ? smootherstep((p - 0.82) / 0.18) * 0.016 : 0;
    var rotY = TARGET_ROT_Y - (1 - rotEase) * 3.75 + postDrift;
    var rotX = lerp(-0.18, TARGET_ROT_X, smootherstep(rotT));

    // Telemetry altitude & coordinates
    var altitudeKm = Math.max(12, Math.round(sampleKeyframes(ALT_TRACK, p, smoothstep)));
    var lat = Number(sampleKeyframes(LAT_TRACK, p, smootherstep).toFixed(2));
    var lng = Number(sampleKeyframes(LNG_TRACK, p, smootherstep).toFixed(2));

    // Act selection & phase label
    var stage = 1;
    var phaseText = PHASES[0];
    if (p >= 0.82) {
      stage = 4;
      phaseText = PHASES[3];
    } else if (p >= 0.56) {
      stage = 3;
      phaseText = PHASES[2];
    } else if (p >= 0.24) {
      stage = 2;
      phaseText = PHASES[1];
    }

    var ankaraLocked = p >= 0.56;
    var finaleZoom = p > 0.82 ? smootherstep((p - 0.82) / 0.18) : 0;

    return {
      camZ: camZ,
      camY: camY,
      camX: camX,
      camRoll: camRoll,
      fov: fov,
      rotY: rotY,
      rotX: rotX,
      altitudeKm: altitudeKm,
      lat: lat,
      lng: lng,
      phaseText: phaseText,
      ankaraLocked: ankaraLocked,
      finaleZoom: finaleZoom,
      zoomDetail: zoomDetail,
      bloomStrength: bloomStrength,
      stage: stage,
    };
  }

  /* ── Telemetry Formatting Helpers ─────────────────────────────────────── */
  function formatAltitude(altitudeKm) {
    var km = Math.max(0, Math.round(altitudeKm || 0));
    return km.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' KM';
  }

  function formatCoords(lat, lng) {
    var latDir = lat >= 0 ? 'N' : 'S';
    var lngDir = lng >= 0 ? 'E' : 'W';
    return (
      Math.abs(lat).toFixed(2) + '\u00B0' + latDir +
      ' \u00B7 ' +
      Math.abs(lng).toFixed(2) + '\u00B0' + lngDir
    );
  }

  /* ── Interactive Damped Mouse Parallax Helper ─────────────────────────── */
  function createParallaxController(options) {
    var opts = options || {};
    var strengthX = typeof opts.strengthX === 'number' ? opts.strengthX : 0.14;
    var strengthY = typeof opts.strengthY === 'number' ? opts.strengthY : 0.09;
    var damping = typeof opts.damping === 'number' ? opts.damping : 0.08;

    var targetX = 0;
    var targetY = 0;
    var currentX = 0;
    var currentY = 0;

    function onMouseMove(e) {
      var w = global.innerWidth || 1;
      var h = global.innerHeight || 1;
      targetX = (e.clientX / w - 0.5) * 2 * strengthX;
      targetY = (e.clientY / h - 0.5) * 2 * strengthY;
    }

    function onTouchMove(e) {
      if (!e.touches || !e.touches.length) return;
      var touch = e.touches[0];
      var w = global.innerWidth || 1;
      var h = global.innerHeight || 1;
      targetX = (touch.clientX / w - 0.5) * 2 * strengthX * 0.7;
      targetY = (touch.clientY / h - 0.5) * 2 * strengthY * 0.7;
    }

    if (global.addEventListener) {
      global.addEventListener('mousemove', onMouseMove, { passive: true });
      global.addEventListener('touchmove', onTouchMove, { passive: true });
    }

    return {
      update: function () {
        currentX += (targetX - currentX) * damping;
        currentY += (targetY - currentY) * damping;
        return { x: currentX, y: currentY };
      },
      destroy: function () {
        if (global.removeEventListener) {
          global.removeEventListener('mousemove', onMouseMove);
          global.removeEventListener('touchmove', onTouchMove);
        }
      },
    };
  }

  /* ── 2. Procedural Web Audio IMAX Cinema Soundscape ───────────────────── */
  function createSoundscape() {
    var AudioCtx = global.AudioContext || global.webkitAudioContext || null;
    var ctx = null;
    var masterGain = null;
    var padFilterRef = null;
    var nodes = [];
    var isPlaying = false;
    var isClosed = false;
    var lockChimePlayed = false;
    var riserPlayed = false;

    function buildGraph() {
      if (!AudioCtx || isClosed) return false;
      try {
        ctx = new AudioCtx();
        var now = ctx.currentTime;

        masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.0001, now);
        masterGain.connect(ctx.destination);

        // Warm Interstellar-inspired deep-space sub-bass pad
        // Detuned sine/triangle oscillators at 55Hz (A1) + 82.4Hz (E2) + 110Hz (A2)
        var padFilter = ctx.createBiquadFilter();
        padFilter.type = 'lowpass';
        padFilter.frequency.setValueAtTime(220, now);
        padFilter.Q.setValueAtTime(1.8, now);
        padFilterRef = padFilter;

        var padGain = ctx.createGain();
        padGain.gain.setValueAtTime(0.56, now);
        padFilter.connect(padGain);
        padGain.connect(masterGain);

        // Slow LFO sweeping the sub-bass lowpass filter cutoff
        var filterLfo = ctx.createOscillator();
        var filterLfoGain = ctx.createGain();
        filterLfo.type = 'sine';
        filterLfo.frequency.setValueAtTime(0.11, now);
        filterLfoGain.gain.setValueAtTime(115, now);
        filterLfo.connect(filterLfoGain);
        filterLfoGain.connect(padFilter.frequency);
        filterLfo.start(now);
        nodes.push(filterLfo, filterLfoGain, padFilter, padGain);

        var bassVoices = [
          { type: 'sine', freq: 55.0, detune: -4, gain: 0.44 },
          { type: 'triangle', freq: 55.0, detune: 5, gain: 0.22 },
          { type: 'sine', freq: 82.41, detune: -6, gain: 0.26 },
          { type: 'triangle', freq: 82.41, detune: 6, gain: 0.14 },
          { type: 'sine', freq: 110.0, detune: 3, gain: 0.18 },
        ];

        for (var i = 0; i < bassVoices.length; i++) {
          var v = bassVoices[i];
          var osc = ctx.createOscillator();
          var g = ctx.createGain();
          osc.type = v.type;
          osc.frequency.setValueAtTime(v.freq, now);
          osc.detune.setValueAtTime(v.detune, now);
          g.gain.setValueAtTime(v.gain, now);
          osc.connect(g);
          g.connect(padFilter);
          osc.start(now);
          nodes.push(osc, g);
        }

        // Airy high-altitude harmonic shimmer chord (A4 = 440Hz, E5 = 659.25Hz)
        var shimmerFilter = ctx.createBiquadFilter();
        shimmerFilter.type = 'bandpass';
        shimmerFilter.frequency.setValueAtTime(580, now);
        shimmerFilter.Q.setValueAtTime(0.9, now);

        var shimmerGain = ctx.createGain();
        shimmerGain.gain.setValueAtTime(0.16, now);
        shimmerFilter.connect(shimmerGain);
        shimmerGain.connect(masterGain);

        // Gentle breathing LFO on shimmer gain
        var shimmerLfo = ctx.createOscillator();
        var shimmerLfoGain = ctx.createGain();
        shimmerLfo.type = 'sine';
        shimmerLfo.frequency.setValueAtTime(0.18, now);
        shimmerLfoGain.gain.setValueAtTime(0.055, now);
        shimmerLfo.connect(shimmerLfoGain);
        shimmerLfoGain.connect(shimmerGain.gain);
        shimmerLfo.start(now);
        nodes.push(shimmerLfo, shimmerLfoGain, shimmerFilter, shimmerGain);

        var shimmerVoices = [
          { freq: 440.0, detune: -5, gain: 0.34 },
          { freq: 440.0, detune: 5, gain: 0.28 },
          { freq: 659.25, detune: -4, gain: 0.26 },
          { freq: 659.25, detune: 4, gain: 0.22 },
        ];

        for (var j = 0; j < shimmerVoices.length; j++) {
          var sv = shimmerVoices[j];
          var sOsc = ctx.createOscillator();
          var sGain = ctx.createGain();
          sOsc.type = 'sine';
          sOsc.frequency.setValueAtTime(sv.freq, now);
          sOsc.detune.setValueAtTime(sv.detune, now);
          sGain.gain.setValueAtTime(sv.gain, now);
          sOsc.connect(sGain);
          sGain.connect(shimmerFilter);
          sOsc.start(now);
          nodes.push(sOsc, sGain);
        }

        return true;
      } catch (_) {
        ctx = null;
        masterGain = null;
        padFilterRef = null;
        return false;
      }
    }

    function toggle() {
      if (isClosed || !AudioCtx) return false;
      try {
        if (!ctx) {
          if (!buildGraph()) return false;
        }

        var now = ctx.currentTime;
        if (!isPlaying) {
          if (ctx.state === 'suspended' && ctx.resume) {
            ctx.resume().catch(function () {});
          }
          masterGain.gain.cancelScheduledValues(now);
          masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
          masterGain.gain.linearRampToValueAtTime(0.24, now + 0.45);
          isPlaying = true;
        } else {
          masterGain.gain.cancelScheduledValues(now);
          masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
          masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.25);
          isPlaying = false;
        }
      } catch (_) {
        isPlaying = false;
      }
      return isPlaying;
    }

    // Deep cinematic sub-bass riser sweeping across Act 3 -> Act 4 stratospheric dive
    function playSubBassRiser() {
      if (isClosed || !isPlaying || !ctx || !masterGain || riserPlayed) return;
      riserPlayed = true;
      try {
        if (ctx.state === 'suspended' && ctx.resume) {
          ctx.resume().catch(function () {});
        }
        var now = ctx.currentTime;
        var dur = 2.45;

        var riserFilter = ctx.createBiquadFilter();
        riserFilter.type = 'lowpass';
        riserFilter.frequency.setValueAtTime(88, now);
        riserFilter.frequency.exponentialRampToValueAtTime(420, now + dur * 0.86);
        riserFilter.frequency.exponentialRampToValueAtTime(140, now + dur);
        riserFilter.Q.setValueAtTime(3.2, now);

        var riserEnv = ctx.createGain();
        riserEnv.gain.setValueAtTime(0.0001, now);
        riserEnv.gain.linearRampToValueAtTime(0.26, now + dur * 0.45);
        riserEnv.gain.linearRampToValueAtTime(0.42, now + dur * 0.84);
        riserEnv.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        riserFilter.connect(riserEnv);
        riserEnv.connect(masterGain);

        var subOsc1 = ctx.createOscillator();
        var subOsc2 = ctx.createOscillator();
        var subGain2 = ctx.createGain();

        // Deep D1 -> A1 sub pitch glide + harmonic sawtooth octave swell
        subOsc1.type = 'sine';
        subOsc1.frequency.setValueAtTime(36.71, now);
        subOsc1.frequency.exponentialRampToValueAtTime(55.0, now + dur * 0.88);

        subOsc2.type = 'sawtooth';
        subOsc2.frequency.setValueAtTime(73.42, now);
        subOsc2.frequency.exponentialRampToValueAtTime(110.0, now + dur * 0.88);
        subOsc2.detune.setValueAtTime(-7, now);
        subGain2.gain.setValueAtTime(0.24, now);

        subOsc1.connect(riserFilter);
        subOsc2.connect(subGain2);
        subGain2.connect(riserFilter);

        subOsc1.start(now);
        subOsc2.start(now);
        subOsc1.stop(now + dur + 0.06);
        subOsc2.stop(now + dur + 0.06);
        nodes.push(subOsc1, subOsc2, subGain2, riserFilter, riserEnv);
      } catch (_) {}
    }

    function playLockChime() {
      if (isClosed || !isPlaying || !ctx || !masterGain || lockChimePlayed) return;
      lockChimePlayed = true;
      try {
        if (ctx.state === 'suspended' && ctx.resume) {
          ctx.resume().catch(function () {});
        }
        var now = ctx.currentTime;

        // Crisp harmonic Ankara lock chord (Aadd9 crystalline arpeggiated confirmation)
        var chordNotes = [
          { start: now,        freq: 440.00,  overtone: 880.00,  peak: 0.14, decay: 1.05 }, // A4 warm root
          { start: now + 0.04, freq: 880.00,  overtone: 1318.51, peak: 0.19, decay: 0.88 }, // A5 + E6
          { start: now + 0.10, freq: 1318.51, overtone: 1975.53, peak: 0.22, decay: 0.78 }, // E6 + B6
          { start: now + 0.17, freq: 1760.00, overtone: 2637.02, peak: 0.24, decay: 0.92 }, // A6 + E7 shimmer
        ];

        for (var i = 0; i < chordNotes.length; i++) {
          var n = chordNotes[i];
          var osc1 = ctx.createOscillator();
          var osc2 = ctx.createOscillator();
          var env = ctx.createGain();
          var overtoneGain = ctx.createGain();

          osc1.type = 'sine';
          osc1.frequency.setValueAtTime(n.freq, n.start);

          osc2.type = 'triangle';
          osc2.frequency.setValueAtTime(n.overtone, n.start);
          overtoneGain.gain.setValueAtTime(0.26, n.start);

          env.gain.setValueAtTime(0.0001, n.start);
          env.gain.linearRampToValueAtTime(n.peak, n.start + 0.016);
          env.gain.exponentialRampToValueAtTime(0.0001, n.start + n.decay);

          osc1.connect(env);
          osc2.connect(overtoneGain);
          overtoneGain.connect(env);
          env.connect(masterGain);

          osc1.start(n.start);
          osc2.start(n.start);
          osc1.stop(n.start + n.decay + 0.05);
          osc2.stop(n.start + n.decay + 0.05);
        }

        // Launch the Act 3 -> Act 4 sub-bass riser right after lock confirmation
        playSubBassRiser();
      } catch (_) {}
    }

    function updateProgress(progress) {
      if (isClosed || !isPlaying || !ctx) return;
      var p = clamp(typeof progress === 'number' && !isNaN(progress) ? progress : 0, 0, 1);
      try {
        if (padFilterRef && padFilterRef.frequency) {
          var targetCutoff = 210 + smoothstep(p) * 190;
          padFilterRef.frequency.setTargetAtTime(targetCutoff, ctx.currentTime, 0.18);
        }
        if (p >= 0.56 && !riserPlayed) {
          playSubBassRiser();
        }
      } catch (_) {}
    }

    function fadeOutAndStop() {
      if (isClosed) return;
      isClosed = true;
      isPlaying = false;
      if (!ctx) return;

      var localCtx = ctx;
      var localMaster = masterGain;
      var localNodes = nodes.slice();
      ctx = null;
      masterGain = null;
      padFilterRef = null;
      nodes = [];

      try {
        var now = localCtx.currentTime;
        if (localMaster && localMaster.gain && typeof localMaster.gain.linearRampToValueAtTime === 'function') {
          localMaster.gain.cancelScheduledValues(now);
          localMaster.gain.setValueAtTime(Math.max(0.0001, localMaster.gain.value), now);
          localMaster.gain.linearRampToValueAtTime(0.0001, now + 0.6);
        }
      } catch (_) {}

      setTimeout(function () {
        for (var j = 0; j < localNodes.length; j++) {
          var node = localNodes[j];
          try {
            if (node && typeof node.stop === 'function') node.stop();
          } catch (_) {}
          try {
            if (node && typeof node.disconnect === 'function') node.disconnect();
          } catch (_) {}
        }
        try {
          if (localMaster && typeof localMaster.disconnect === 'function') localMaster.disconnect();
        } catch (_) {}
        try {
          if (localCtx && localCtx.state !== 'closed' && typeof localCtx.close === 'function') {
            localCtx.close().catch(function () {});
          }
        } catch (_) {}
      }, 650);
    }

    return {
      toggle: toggle,
      playLockChime: playLockChime,
      playSubBassRiser: playSubBassRiser,
      updateProgress: updateProgress,
      fadeOutAndStop: fadeOutAndStop,
      isPlaying: function () {
        return isPlaying;
      },
    };
  }

  /* ── 3. Cinema Overlay Markup Builder ─────────────────────────────────── */
  function buildOverlayHTML() {
    return (
      '<div class="nxa-cinema-bar-top" aria-hidden="true"></div>' +
      '<div class="nxa-cinema-bar-bottom" aria-hidden="true"></div>' +
      '<div class="nxa-cinema-grain" aria-hidden="true"></div>' +
      '<span class="nxa-cinema-bracket nxa-cinema-bracket--tl" aria-hidden="true"></span>' +
      '<span class="nxa-cinema-bracket nxa-cinema-bracket--tr" aria-hidden="true"></span>' +
      '<span class="nxa-cinema-bracket nxa-cinema-bracket--bl" aria-hidden="true"></span>' +
      '<span class="nxa-cinema-bracket nxa-cinema-bracket--br" aria-hidden="true"></span>' +
      '<div class="nxa-globe-canvas" id="nxaGlobeWebGLHost"></div>' +
      '<div class="nxa-ankara-tag" id="nxaAnkaraTag" style="opacity:0;transform:translate(14px,-50%);">' +
        '<span class="nxa-ankara-dot" aria-hidden="true"></span>' +
        '<span>ANKARA \u00B7 CB VIP</span>' +
      '</div>' +
      '<div class="nxa-globe-topbrand">' +
        '<span class="pulse-dot" aria-hidden="true"></span>' +
        '<span>COLDWELL BANKER VIP \u00B7 ANKARA</span>' +
      '</div>' +
      '<div class="nxa-telemetry-strip" aria-label="Orbital Telemetry">' +
        '<span class="nxa-telemetry-badge" aria-label="HDR IMAX">HDR \u00B7 IMAX</span>' +
        '<span class="nxa-telemetry-sep" aria-hidden="true"></span>' +
        '<span class="nxa-telemetry-item">' +
          '<span class="nxa-telemetry-label">ALT</span>' +
          '<span class="nxa-telemetry-val" id="nxaGlobeAlt">38,400 KM</span>' +
        '</span>' +
        '<span class="nxa-telemetry-sep" aria-hidden="true"></span>' +
        '<span class="nxa-telemetry-item">' +
          '<span class="nxa-telemetry-val" id="nxaGlobeCoords">24.80\u00B0N \u00B7 38.50\u00B0W</span>' +
        '</span>' +
        '<span class="nxa-telemetry-sep nxa-telemetry-sep--signal" aria-hidden="true"></span>' +
        '<span class="nxa-telemetry-item nxa-telemetry-signal-wrap">' +
          '<span class="nxa-telemetry-dot" aria-hidden="true"></span>' +
          '<span class="nxa-telemetry-signal">SIGNAL 99.8%</span>' +
        '</span>' +
      '</div>' +
      '<div class="nxa-globe-hud">' +
        '<div class="nxa-globe-eyebrow"><span class="dot" aria-hidden="true"></span> GLOBAL A\u011EDAN ANKARA PREST\u0130J KOR\u0130DORUNA</div>' +
        '<h2 class="nxa-globe-title">Ankara Gayrimenkul M\u00FChendisli\u011Fi</h2>' +
        '<p class="nxa-globe-sub">Yi\u011Fit Narin \u00B7 Coldwell Banker CB VIP Ekosistemi</p>' +
        '<div class="nxa-cinema-divider" aria-hidden="true"></div>' +
        '<div class="nxa-globe-progress-wrap">' +
          '<div class="nxa-globe-phase" id="nxaGlobePhase">' + PHASES[0] + '</div>' +
          '<div class="nxa-globe-bar-track"><div class="nxa-globe-bar-fill" id="nxaGlobeBar"></div></div>' +
        '</div>' +
      '</div>' +
      '<div class="nxa-cinema-controls">' +
        '<button type="button" class="nxa-cinema-audio-btn" id="nxaGlobeAudioBtn" aria-pressed="false">' +
          '<span class="nxa-audio-icon" aria-hidden="true">\uD83D\uDD07</span>' +
          '<span class="nxa-eq-bars" aria-hidden="true">' +
            '<span class="nxa-eq-bar"></span>' +
            '<span class="nxa-eq-bar"></span>' +
            '<span class="nxa-eq-bar"></span>' +
          '</span>' +
          '<span class="nxa-audio-label">Ses</span>' +
        '</button>' +
        '<button type="button" class="nxa-globe-skip" id="nxaGlobeSkipBtn">Ge\u00E7 \u2192</button>' +
      '</div>'
    );
  }

  global.NXA_INTRO_DIRECTOR = {
    DURATION_MS: DURATION_MS,
    createSoundscape: createSoundscape,
    computeChoreography: computeChoreography,
    buildOverlayHTML: buildOverlayHTML,
    formatAltitude: formatAltitude,
    formatCoords: formatCoords,
    createParallaxController: createParallaxController,
  };
})(window);
