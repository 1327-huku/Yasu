'use strict';
/* ============================================================
   サウンド: 外部ファイルなし。Web Audio でやさしい音楽・環境音・効果音を生成
   ============================================================ */
const Sound = {};
(function () {
  let ctx = null, master, musicG, sfxG, ambG, verb, noiseBuf;
  const vol = { master: 0.8, music: 0.55, sfx: 0.8, amb: 0.7 };
  let wind, windF, rain, rainF, windG, rainG, lastChord = -1, nextNote = 0, nextBird = 2, cricketOsc, cricketG, cricketVol, nextCricket = 0, pad = [], padG = null, chordIdx = 0, nextChord = 0, muted = false;
  const NOTE = { C4: 261.63, D4: 293.66, E4: 329.63, G4: 392.0, A4: 440.0, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.0, F4: 349.23, F5: 698.46 };
  const CHORDS = [[130.81, 164.81, 196.0], [110.0, 164.81, 220.0], [87.31, 130.81, 174.61], [98.0, 146.83, 196.0]];
  const SCALES = [['C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5', 'E5', 'G5'], ['A4', 'C5', 'E4', 'G4', 'D5', 'E5', 'C4'], ['F4', 'A4', 'C5', 'E4', 'G4', 'D5', 'F5'], ['G4', 'B4', 'D5', 'E4', 'A4', 'G5', 'D4']];

  Sound.start = function () {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ctx.createGain(); master.gain.value = vol.master; master.connect(ctx.destination);
    musicG = ctx.createGain(); musicG.gain.value = vol.music * 0.5; musicG.connect(master);
    sfxG = ctx.createGain(); sfxG.gain.value = vol.sfx * 0.7; sfxG.connect(master);
    ambG = ctx.createGain(); ambG.gain.value = vol.amb; ambG.connect(master);
    // リバーブ用インパルス
    const len = ctx.sampleRate * 2.8, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    verb = ctx.createConvolver(); verb.buffer = ir; const vg = ctx.createGain(); vg.gain.value = 0.55; verb.connect(vg); vg.connect(master);
    // ノイズ
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const mkNoise = (type, f, q) => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || 0.7; const g = ctx.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(ambG); s.start(); return { s, fl, g }; };
    const w = mkNoise('bandpass', 500, 0.6); wind = w.s; windF = w.fl; windG = w.g;
    const r = mkNoise('highpass', 1400, 0.4); rain = r.s; rainF = r.fl; rainG = r.g;
    // 夜の虫
    cricketOsc = ctx.createOscillator(); cricketOsc.type = 'sine'; cricketOsc.frequency.value = 3100;
    const am = ctx.createOscillator(); am.frequency.value = 22; const amg = ctx.createGain(); amg.gain.value = 0.5; am.connect(amg);
    cricketG = ctx.createGain(); cricketG.gain.value = 0; const base = ctx.createGain(); base.gain.value = 0.5; cricketOsc.connect(base);
    const clp = ctx.createBiquadFilter(); clp.type = 'lowpass'; clp.frequency.value = 1800; clp.Q.value = 0.5;
    cricketVol = ctx.createGain(); cricketVol.gain.value = 0;
    base.connect(clp); clp.connect(cricketVol); cricketVol.connect(cricketG); cricketG.connect(ambG);
    cricketOsc.start(); am.start();
    padG = ctx.createGain(); padG.gain.value = 0.35; padG.connect(musicG); padG.connect(verb);
    // BGM: bgm.mp3 を優先し、見つからなければ元のファイル名を試す
    const srcs = ['bgm.mp3', 'うどんスープ.mp3', 'うどんスープ.mp3'.normalize('NFD')];
    let si = 0;
    const bgm = new Audio(srcs[0]); bgm.loop = true; bgm.preload = 'auto';
    const bg = ctx.createGain(); bg.gain.value = 1.4;
    ctx.createMediaElementSource(bgm).connect(bg); bg.connect(musicG);
    bgm.addEventListener('playing', () => { padG.disconnect(); });
    bgm.addEventListener('error', () => {
      if (++si < srcs.length) { bgm.src = srcs[si]; bgm.play().catch(() => {}); }
      else if (Game.toast) Game.toast('BGMが見つかりません。GitHubにbgm.mp3を置いてください', 'warn');
    });
    bgm.play().catch(() => {});
    nextNote = ctx.currentTime + 1.5; nextChord = ctx.currentTime + 0.1;
    if (muted) master.gain.value = 0;
  };
  Sound.setVol = function (k, v) {
    vol[k] = v; if (!ctx) return;
    if (k === 'master') master.gain.value = muted ? 0 : v;
    if (k === 'music') musicG.gain.value = v * 0.5;
    if (k === 'sfx') sfxG.gain.value = v * 0.7;
    if (k === 'amb') ambG.gain.value = v;
  };
  Sound.getVol = () => Object.assign({}, vol);
  Sound.mute = function (m) { muted = m; if (ctx) master.gain.value = m ? 0 : vol.master; };
  Sound.isMuted = () => muted;

  function tone(f, t0, dur, type, v, opt) {
    opt = opt || {};
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0);
    if (opt.f1) o.frequency.exponentialRampToValueAtTime(opt.f1, t0 + dur);
    const a = opt.attack || 0.006;
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    let dest = opt.dest || sfxG;
    if (opt.lp) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = opt.lp; g.connect(lp); lp.connect(dest); if (opt.rev) lp.connect(verb); }
    else { g.connect(dest); if (opt.rev) g.connect(verb); }
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function noise(t0, dur, type, f0, f1, v, dest) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f0, t0); if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t0 + dur); fl.Q.value = 1.1;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(fl); fl.connect(g); g.connect(dest || sfxG); s.start(t0, Math.random() * 2); s.stop(t0 + dur + 0.05);
  }

  Sound.sfx = function (name) {
    if (!ctx || muted) return; const t = ctx.currentTime;
    switch (name) {
      case 'ui': tone(880, t, 0.09, 'sine', 0.18); tone(1320, t + 0.03, 0.08, 'sine', 0.1); break;
      case 'tab': tone(660, t, 0.07, 'triangle', 0.14); break;
      case 'till': tone(110, t, 0.18, 'sine', 0.5, { f1: 55 }); noise(t, 0.18, 'lowpass', 900, 300, 0.35); break;
      case 'plant': tone(300, t, 0.14, 'sine', 0.3, { f1: 640 }); noise(t, 0.1, 'bandpass', 1200, 600, 0.12); break;
      case 'water': noise(t, 0.55, 'bandpass', 900, 2800, 0.2); tone(1400, t + 0.1, 0.25, 'sine', 0.03, { f1: 900 }); break;
      case 'harvest': tone(NOTE.E5, t, 0.5, 'triangle', 0.22, { rev: true }); tone(NOTE.A5, t + 0.07, 0.6, 'triangle', 0.2, { rev: true }); noise(t, 0.12, 'highpass', 3000, 0, 0.08); break;
      case 'harvestQ': tone(NOTE.G5, t, 0.5, 'triangle', 0.2, { rev: true }); tone(NOTE.C5 * 2, t + 0.08, 0.7, 'triangle', 0.2, { rev: true }); tone(NOTE.E5 * 2, t + 0.16, 0.8, 'sine', 0.14, { rev: true }); break;
      case 'coin': tone(1568, t, 0.28, 'sine', 0.2, { rev: true }); tone(2093, t + 0.07, 0.5, 'sine', 0.18, { rev: true }); break;
      case 'sell': for (let i = 0; i < 3; i++) { tone(1568 * (1 + i * 0.12), t + i * 0.06, 0.3, 'sine', 0.15, { rev: true }); } break;
      case 'place': tone(220, t, 0.12, 'triangle', 0.35, { f1: 150 }); tone(NOTE.G4, t + 0.05, 0.4, 'sine', 0.12, { rev: true }); break;
      case 'clear': noise(t, 0.2, 'lowpass', 700, 250, 0.25); break;
      case 'pet': tone(520, t, 0.16, 'sine', 0.2, { f1: 780 }); tone(660, t + 0.1, 0.2, 'sine', 0.12, { f1: 900 }); break;
      case 'cluck': tone(700, t, 0.06, 'square', 0.04, { f1: 500, lp: 1800 }); tone(620, t + 0.1, 0.06, 'square', 0.035, { f1: 450, lp: 1800 }); break;
      case 'moo': tone(140, t, 0.8, 'sawtooth', 0.07, { f1: 110, lp: 600, attack: 0.15 }); break;
      case 'baa': tone(330, t, 0.5, 'sawtooth', 0.05, { f1: 270, lp: 1100, attack: 0.05 }); break;
      case 'error': tone(180, t, 0.18, 'triangle', 0.22, { f1: 140 }); break;
      case 'newday': [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C5 * 2].forEach((f, i) => tone(f, t + i * 0.18, 1.2, 'sine', 0.15, { rev: true })); break;
      case 'level': [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C5 * 2, NOTE.E5 * 2].forEach((f, i) => tone(f, t + i * 0.1, 0.9, 'triangle', 0.18, { rev: true })); break;
      case 'ach': tone(NOTE.G5, t, 0.9, 'sine', 0.18, { rev: true }); tone(NOTE.D5 * 2, t + 0.12, 1.1, 'sine', 0.16, { rev: true }); break;
      case 'boom': noise(t, 0.9, 'lowpass', 500, 90, 0.5); tone(70, t, 0.6, 'sine', 0.5, { f1: 35 }); noise(t + 0.15, 1.4, 'highpass', 4000, 0, 0.06); break;
      case 'photo': noise(t, 0.08, 'highpass', 2000, 0, 0.2); tone(1200, t, 0.05, 'square', 0.05); break;
      case 'order': [NOTE.E5, NOTE.G5, NOTE.E5 * 2].forEach((f, i) => tone(f, t + i * 0.09, 0.6, 'triangle', 0.17, { rev: true })); break;
      case 'cast': noise(t, 0.35, 'bandpass', 600, 2400, 0.14); break;
      case 'splash': noise(t, 0.4, 'bandpass', 1400, 500, 0.22); tone(520, t, 0.18, 'sine', 0.1, { f1: 220 }); break;
      case 'nibble': tone(440, t, 0.06, 'sine', 0.1, { f1: 380 }); break;
      case 'bite': noise(t, 0.25, 'bandpass', 1800, 700, 0.2); tone(NOTE.A5, t, 0.2, 'triangle', 0.22, { f1: NOTE.E5 }); tone(NOTE.E5 * 2, t + 0.1, 0.3, 'triangle', 0.18); break;
      case 'reel': tone(900, t, 0.03, 'square', 0.03, { lp: 2000 }); break;
      case 'catch': [NOTE.C5, NOTE.G5, NOTE.C5 * 2].forEach((f, i) => tone(f, t + i * 0.1, 0.7, 'triangle', 0.18, { rev: true })); noise(t, 0.3, 'bandpass', 1500, 600, 0.12); break;
      case 'forage': tone(NOTE.E5, t, 0.2, 'sine', 0.2, { f1: NOTE.A5 }); tone(NOTE.B4 * 2, t + 0.08, 0.5, 'triangle', 0.14, { rev: true }); break;
      case 'dexnew': [NOTE.E5, NOTE.G5, NOTE.B4 * 2, NOTE.E5 * 2].forEach((f, i) => tone(f, t + i * 0.09, 0.8, 'sine', 0.16, { rev: true })); break;
    }
  };

  /* 環境音と音楽の更新 (毎フレーム呼ぶ) */
  Sound.update = function (dt, env) {
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime, k = Math.min(1, dt * 1.5);
    const wv = 0.025 + 0.06 * env.wind + 0.03 * env.cloud;
    windG.gain.value += (wv - windG.gain.value) * k; windF.frequency.value = 350 + env.wind * 260 + Math.sin(t * 0.25) * 90;
    rainG.gain.value += (env.rain * 0.16 - rainG.gain.value) * k;
    // 虫の音: 音量は小さめ、夜だけ、「ジリ…ジリ」と数回ずつ途切れ途切れに鳴く
    cricketVol.gain.value += ((env.night > 0.6 && env.season !== 3 && env.rain < 0.3 ? 0.0035 * (env.season === 1 ? 1.2 : 0.8) : 0) - cricketVol.gain.value) * k;
    if (t > nextCricket && cricketVol.gain.value > 0.001) {
      nextCricket = t + 4 + Math.random() * 7;
      const n = 2 + Math.floor(Math.random() * 3), st = t + Math.random() * 0.5;
      for (let i = 0; i < n; i++) {
        const s = st + i * 0.3;
        cricketG.gain.setValueAtTime(0.0001, s); cricketG.gain.linearRampToValueAtTime(1, s + 0.06);
        cricketG.gain.linearRampToValueAtTime(0.0001, s + 0.2);
      }
    }
    // 小鳥 (低め・小さめ・3種類の鳴き方)
    if (t > nextBird) {
      nextBird = t + 6 + Math.random() * 10;
      if (env.day > 0.6 && env.rain < 0.3 && env.season !== 3) {
        const kind = Math.floor(Math.random() * 3), f = 1300 + Math.random() * 600, v = 0.008 * (1 - env.cloud * 0.5);
        const song = [[[0, 1, .18, 1.25], [.25, 1.2, .22, .85]], [[0, 1.1, .09, 1.1], [.13, 1.15, .09, 1.05], [.26, 1.2, .12, .9]], [[0, .8, .5, 1.06], [.75, 1.3, .14, .8], [.92, 1.2, .2, .85]]][kind];
        for (const [d, m, len, bend] of song) tone(f * m, t + d, len, 'sine', v, { f1: f * m * bend, attack: 0.04, lp: 2600, dest: ambG, rev: true });
      }
    }
    // コード進行 (パッド)
    if (t > nextChord) {
      nextChord = t + 9.5; chordIdx = (chordIdx + 1) % 4;
      const old = pad; pad = [];
      for (const o of old) { o.g.gain.cancelScheduledValues(t); o.g.gain.setValueAtTime(o.g.gain.value, t); o.g.gain.linearRampToValueAtTime(0.0001, t + 3.5); o.o.stop(t + 3.6); }
      const day = 0.55 + 0.45 * env.day;
      for (const f of CHORDS[chordIdx]) for (const m of [1, 2]) {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * m * (1 + (Math.random() - 0.5) * 0.004);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime((m === 1 ? 0.11 : 0.04) * day, t + 3.5); o.connect(g); g.connect(padG); o.start(t); pad.push({ o, g });
      }
    }
    // メロディ
    if (t > nextNote) {
      const sparse = env.season === 3 ? 1.6 : env.night > 0.5 ? 1.3 : 1;
      nextNote = t + (0.7 + Math.random() * 1.6) * sparse;
      if (Math.random() < 0.82) {
        const sc = SCALES[chordIdx], n = NOTE[sc[Math.floor(Math.random() * sc.length)]];
        const v = (0.16 + Math.random() * 0.1) * (0.6 + 0.4 * env.day);
        tone(n, t, 2.2, 'triangle', v, { dest: musicG, rev: true, lp: 2400, attack: 0.012 });
        if (Math.random() < 0.25) tone(n * 2, t + 0.01, 1.6, 'sine', v * 0.25, { dest: musicG, rev: true });
      }
    }
  };
})();
