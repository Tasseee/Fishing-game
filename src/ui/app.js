'use strict';

const DEFAULTS = {
  enabled: true, mode: 'snow', theme: 'midnight',
  density: 42, speed: 38, flakeSize: 48, glow: 34, reflection: 46, wind: 22,
  showGlow: true, showReflections: true, reducedMotion: false, startWithWindows: false,
  windowFog: true, aurora: true, stars: true, autoDayNight: false,
  dynamicSky: true, seasonalEffects: true, season: 'auto', parallax: 65,
  performanceMode: false, showFps: true,
  fireflies: true, shootingStars: true, driftingClouds: true
};

let settings = { ...DEFAULTS };
let toastTimer = null;
let selectedDisplay = 'all';
let savedPresets = {};
let previewFrame = 0;
const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));

function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1650);
}

function active() {
  return settings.enabled && settings.mode !== 'off';
}

function updateStatus() {
  $('#statusDot').style.background = active() ? '#a6d2bd' : '#697c8d';
  $('#statusText').textContent = active() ? 'Overlay aktiv' : 'Overlay pausiert';
  $('#quickToggle').classList.toggle('off', !active());
  $('#quickToggle').innerHTML = active() ? 'Overlay aktiv <span>●</span>' : 'Overlay pausiert <span>○</span>';
}

function updatePreview() {
  const modes = {
    snow: ['Soft Snow', 'SOFT SNOW', 'Leise Flocken & kühles Mondlicht'],
    rain: ['Window Rain', 'WINDOW RAIN', 'Ruhige Regentropfen & sanfte Schimmer'],
    mix: ['Snow + Rain', 'WINTER MIX', 'Eine stille Mischung aus Schnee und Regen'],
    glow: ['Ambient Glow', 'AMBIENT GLOW', 'Schwebendes Licht ohne Wetterpartikel'],
    off: ['Paused', 'PAUSED', 'Dein Desktop bleibt ganz ruhig']
  };
  const themes = {
    midnight: 'Midnight Blue', candle: 'Warm Candle',
    frost: 'Frosted Silver', lavender: 'Misty Lavender'
  };
  const [title, shortName, description] = modes[settings.mode] || modes.snow;
  $('#previewTitle').textContent = title;
  $('#previewMode').textContent = shortName;
  $('#previewDesc').textContent = description;
  $('#themeLabel').textContent = themes[settings.theme] || themes.midnight;
  $('#densityLabel').textContent = settings.density + '%';
  $('#scene').dataset.theme = settings.theme;
  $('#scene').dataset.mode = settings.mode;
  updateStatus();
  document.body.classList.toggle('reduced-motion', Boolean(settings.reducedMotion));
}

function paint() {
  $$('[data-key]').forEach(input => {
    const key = input.dataset.key;
    if (input.type === 'checkbox') input.checked = Boolean(settings[key]);
    else {
      input.value = settings[key];
      const output = document.getElementById(key + 'Out');
      if (output) output.textContent = settings[key] + '%';
    }
  });
  $$('[data-mode]').forEach(button => button.classList.toggle('selected', button.dataset.mode === settings.mode));
  $$('[data-theme]').forEach(button => button.classList.toggle('selected', button.dataset.theme === settings.theme));
  const seasonSelect = $('#seasonSelect');
  if (seasonSelect) seasonSelect.value = settings.season || 'auto';
  updatePreview();
  animatePreview();
}

async function patch(values, message) {
  const payload = selectedDisplay === 'all' ? values : { _displayId: selectedDisplay, _profile: values };
  settings = await window.cozy.updateSettings(payload);
  paint();
  if (message) toast(message);
}

function animatePreview() {
  const canvas = $('#previewCanvas');
  if (!canvas) return;
  if (previewFrame) cancelAnimationFrame(previewFrame);
  previewFrame = 0;

  const ctx = canvas.getContext('2d');
  const render = () => {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, rect.width), h = Math.max(1, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, settings.performanceMode ? 1 : 1.35);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const now = performance.now();
    const hour = new Date().getHours() + new Date().getMinutes() / 60;
    const skies = hour < 5 || hour >= 21 ? ['#26365b', '#7772a5'] :
      hour < 8 ? ['#74749f', '#e7a59b'] :
      hour < 17 ? ['#6c9fbe', '#b2d0dc'] : ['#6e6096', '#e59a7d'];

    if (settings.dynamicSky) {
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.82);
      sky.addColorStop(0, skies[0]);
      sky.addColorStop(1, skies[1]);
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h * 0.82);
      ctx.globalAlpha = 1;
    }

    if (settings.driftingClouds) {
      const cloudCount = settings.performanceMode ? 2 : 4;
      for (let i = 0; i < cloudCount; i += 1) {
        const scale = 0.62 + (i % 3) * 0.17;
        const x = ((i * 178 + now * (0.008 + i * 0.0015)) % (w + 250)) - 120;
        const y = 30 + i * 25 + Math.sin(now * 0.00012 + i) * 4;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.globalAlpha = 0.22 + (i % 3) * 0.035;
        const body = ctx.createLinearGradient(0, -30, 0, 24);
        body.addColorStop(0, 'rgba(246,250,255,.26)');
        body.addColorStop(0.55, 'rgba(183,211,231,.16)');
        body.addColorStop(1, 'rgba(91,124,153,.08)');
        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.moveTo(-78, 12);
        ctx.bezierCurveTo(-95, -2, -78, -21, -54, -19);
        ctx.bezierCurveTo(-45, -46, -10, -48, 4, -26);
        ctx.bezierCurveTo(22, -49, 56, -38, 63, -13);
        ctx.bezierCurveTo(87, -19, 105, 2, 84, 18);
        ctx.bezierCurveTo(52, 27, -54, 27, -78, 12);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha *= 0.55;
        ctx.strokeStyle = 'rgba(246,251,255,.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-66, -4);
        ctx.bezierCurveTo(-60, -31, -30, -35, -13, -22);
        ctx.bezierCurveTo(7, -44, 43, -34, 50, -12);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (settings.aurora) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let band = 0; band < 3; band += 1) {
        const x = w * (0.48 + Math.sin(now * 0.00014 + band) * 0.12);
        const y = h * (0.16 + band * 0.075);
        const glow = ctx.createRadialGradient(x, y, 0, x, y, w * 0.44);
        glow.addColorStop(0, band === 0 ? 'rgba(85,226,183,.2)' : band === 1 ? 'rgba(108,158,236,.16)' : 'rgba(185,143,232,.13)');
        glow.addColorStop(1, 'rgba(90,180,210,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h * 0.72);
      }
      ctx.restore();
    }

    if (settings.stars) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const starCount = settings.performanceMode ? 12 : 22;
      for (let i = 0; i < starCount; i += 1) {
        const x = (i * 79 + 23) % w;
        const y = (i * 37 + 13) % (h * 0.68);
        const twinkle = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(now * 0.001 + i * 1.8));
        ctx.globalAlpha = twinkle * 0.7;
        ctx.fillStyle = '#e5f4ff';
        ctx.beginPath();
        ctx.arc(x, y, 0.7 + (i % 3) * 0.35, 0, Math.PI * 2);
        ctx.fill();
        if (i % 7 === 0 && twinkle > 0.7) {
          ctx.strokeStyle = 'rgba(225,243,255,.56)';
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.moveTo(x - 4, y); ctx.lineTo(x + 4, y);
          ctx.moveTo(x, y - 4); ctx.lineTo(x, y + 4);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    const count = Math.min(settings.performanceMode ? 24 : 42, Math.round((settings.density || 42) * 0.38));
    for (let i = 0; i < count; i += 1) {
      const depth = ((i % 7) + 1) / 8;
      const x = (i * 71 + Math.sin(now * 0.0002 + i) * 13 + Math.sin(now * 0.00013 + i) * (depth - 0.5) * (settings.parallax || 65) * 0.24) % w;
      const y = (i * 43 + now * (settings.speed || 38) * 0.0004 + Math.cos(now * 0.00011 + i) * (depth - 0.5) * (settings.parallax || 65) * 0.09) % h;
      ctx.globalAlpha = (0.2 + (i % 5) * 0.12) * (0.6 + depth * 0.45);
      ctx.fillStyle = '#d9ecf8';
      if (settings.mode === 'rain') {
        const streak = ctx.createLinearGradient(x, y, x - 1.5, y + 10);
        streak.addColorStop(0, 'rgba(225,244,255,0)');
        streak.addColorStop(0.45, 'rgba(225,244,255,.75)');
        streak.addColorStop(1, 'rgba(225,244,255,0)');
        ctx.strokeStyle = streak;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 1.5, y + 10); ctx.stroke();
      } else {
        const r = 0.8 + (i % 3) * 0.65;
        const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
        halo.addColorStop(0, 'rgba(221,241,255,.32)');
        halo.addColorStop(1, 'rgba(221,241,255,0)');
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(x, y, r * 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e5f4ff';
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
    }

    if (settings.seasonalEffects) {
      const season = settings.season === 'auto' ? ['winter','winter','spring','spring','spring','summer','summer','summer','autumn','autumn','autumn','winter'][new Date().getMonth()] : settings.season;
      for (let i = 0; i < 9; i += 1) {
        const x = (i * 91 + Math.sin(now * 0.00016 + i) * 18 + Math.sin(now * 0.00012 + i) * (i / 9 - 0.5) * (settings.parallax || 65) * 0.22) % w;
        const y = (i * 39 + now * (settings.reducedMotion ? 0.025 : 0.075)) % h;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(now * 0.00015 + i);
        ctx.globalAlpha = 0.25 + (i % 4) * 0.11;
        ctx.fillStyle = season === 'spring' ? '#f4b7ce' : season === 'autumn' ? '#e4a05f' : season === 'summer' ? '#f5df9e' : '#c6e4f7';
        if (season === 'summer') {
          const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 6);
          glow.addColorStop(0, 'rgba(255,235,174,.85)');
          glow.addColorStop(1, 'rgba(255,215,145,0)');
          ctx.fillStyle = glow;
          ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.beginPath();
          ctx.ellipse(0, 0, 1.8, 4, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    if (settings.fireflies) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 6; i += 1) {
        const x = (i * 93 + Math.sin(now * 0.00022 + i) * 17) % w;
        const y = (i * 49 + Math.cos(now * 0.00019 + i) * 11) % h;
        const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(now * 0.001 + i));
        const halo = ctx.createRadialGradient(x, y, 0, x, y, 12);
        halo.addColorStop(0, 'rgba(216,246,177,' + (pulse * 0.28) + ')');
        halo.addColorStop(1, 'rgba(216,246,177,0)');
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.45 + pulse * 0.45;
        ctx.fillStyle = '#f2ffd7';
        ctx.beginPath(); ctx.arc(x, y, 1.3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    if (settings.shootingStars && !settings.reducedMotion && Math.floor(now / 9000) % 3 === 0) {
      const x = w - ((now % 9000) / 9000) * w * 0.55;
      const y = 18 + ((now % 9000) / 9000) * h * 0.22;
      const glow = ctx.createLinearGradient(x, y, x + 48, y - 23);
      glow.addColorStop(0, 'rgba(240,249,255,.64)');
      glow.addColorStop(1, 'rgba(195,225,255,0)');
      ctx.strokeStyle = glow;
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 48, y - 23); ctx.stroke();
      ctx.lineWidth = 0.9;
      ctx.strokeStyle = 'rgba(255,255,255,.8)';
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
    if (!settings.reducedMotion && !document.hidden) previewFrame = requestAnimationFrame(render);
    else previewFrame = 0;
  };
  render();
}

function navigate(page) {
  $$('.page').forEach(section => section.classList.toggle('active', section.id === 'page-' + page));
  $$('.nav').forEach(button => button.classList.toggle('active', button.dataset.page === page));
  const labels = { home: 'Übersicht', weather: 'Wetter', look: 'Aussehen', system: 'System', features: 'Atmosphäre Plus' };
  $('#crumb').textContent = labels[page] || labels.home;
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    settings = { ...DEFAULTS, ...(await window.cozy.getSettings()) };
    paint();
    const [displays, presets] = await Promise.all([window.cozy.getDisplays(), window.cozy.getPresets()]);
    savedPresets = presets || {};
    const monitor = $('#monitorSelect');
    displays.forEach((d, i) => { const o = document.createElement('option'); o.value = d.id; o.textContent = d.label; monitor.appendChild(o); });
    Object.keys(savedPresets).forEach(name => { const o = document.createElement('option'); o.value = name; o.textContent = name; $('#presetSelect').appendChild(o); });
  } catch (error) {
    console.error(error);
    toast('Einstellungen konnten nicht geladen werden');
  }

  $$('.nav').forEach(button => button.addEventListener('click', () => navigate(button.dataset.page)));

  $$('[data-mode]').forEach(button => button.addEventListener('click', () => {
    patch({ mode: button.dataset.mode }, 'Wettermodus geändert');
  }));

  $$('[data-theme]').forEach(button => button.addEventListener('click', () => {
    patch({ theme: button.dataset.theme }, 'Farbwelt geändert');
  }));

  $$('input[data-key]').forEach(input => {
    const eventName = input.type === 'range' ? 'input' : 'change';
    input.addEventListener(eventName, () => {
      const key = input.dataset.key;
      const value = input.type === 'checkbox' ? input.checked : Number(input.value);
      settings[key] = value;
      const output = document.getElementById(key + 'Out');
      if (output) output.textContent = value + '%';
      updatePreview();
      animatePreview();
      patch({ [key]: value }).catch(error => {
        console.error(error);
        toast('Einstellung konnte nicht gespeichert werden');
      });
    });
  });

  $('#seasonSelect').addEventListener('change', () => {
    const value = $('#seasonSelect').value;
    settings.season = value;
    updatePreview();
    patch({ season: value }, 'Jahreszeit geändert').catch(error => { console.error(error); toast('Jahreszeit konnte nicht gespeichert werden'); });
  });
  const seasonalLooks = {
    spring: { season:'spring', theme:'lavender', mode:'mix', density:34, speed:28, glow:46, aurora:false, stars:false, fireflies:true, dynamicSky:true, seasonalEffects:true },
    summer: { season:'summer', theme:'candle', mode:'glow', density:18, speed:22, glow:58, aurora:false, stars:false, fireflies:true, dynamicSky:true, seasonalEffects:true },
    autumn: { season:'autumn', theme:'candle', mode:'mix', density:32, speed:26, glow:48, aurora:false, stars:false, fireflies:false, dynamicSky:true, seasonalEffects:true },
    winter: { season:'winter', theme:'frost', mode:'snow', density:48, speed:36, glow:38, aurora:true, stars:true, fireflies:false, dynamicSky:true, seasonalEffects:true }
  };
  $('[data-season-preset]').forEach(button => button.addEventListener('click', () => {
    const preset = seasonalLooks[button.dataset.seasonPreset];
    if (preset) patch(preset, button.dataset.seasonPreset + '-Look aktiviert');
  }));

  $('#monitorSelect').addEventListener('change', async () => { selectedDisplay = $('#monitorSelect').value; const all = await window.cozy.getSettings(); settings = { ...DEFAULTS, ...all, ...(selectedDisplay === 'all' ? {} : (all.displayProfiles?.[selectedDisplay] || {})) }; paint(); });
  $('#savePreset').addEventListener('click', async () => { const name = $('#presetName').value.trim(); if (!name) return toast('Bitte einen Preset-Namen eingeben'); savedPresets = await window.cozy.savePreset(name, settings); if (!$('#presetSelect').querySelector('option[value="'+CSS.escape(name)+'"]')) { const o=document.createElement('option');o.value=name;o.textContent=name;$('#presetSelect').appendChild(o); } $('#presetSelect').value=name; toast('Preset gespeichert'); });
  $('#loadPreset').addEventListener('click', async () => { const name=$('#presetSelect').value; if (!name || !savedPresets[name]) return toast('Bitte ein Preset auswählen'); await patch(savedPresets[name], 'Preset geladen'); });
  $('#quickToggle').addEventListener('click', async () => {
    settings.enabled = await window.cozy.toggleOverlay();
    paint();
    toast(settings.enabled ? 'Overlay eingeschaltet' : 'Overlay pausiert');
  });

  $('#minimize').addEventListener('click', () => window.cozy.minimize());
  $('#hide').addEventListener('click', () => window.cozy.hideSettings());

  window.cozy.onSettingsChanged(next => {
    if (next && typeof next === 'object') {
      settings = { ...DEFAULTS, ...next, ...(selectedDisplay === 'all' ? {} : (next.displayProfiles?.[selectedDisplay] || {})) };
      paint();
    }
  });
});
