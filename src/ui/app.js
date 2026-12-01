'use strict';

const DEFAULTS = {
  enabled: true, mode: 'snow', theme: 'midnight',
  density: 42, speed: 38, flakeSize: 48, glow: 34, reflection: 46, wind: 22,
  showGlow: true, showReflections: true, reducedMotion: false, startWithWindows: false,
  windowFog: true, aurora: true, stars: true, autoDayNight: false, performanceMode: false, showFps: true
};

let settings = { ...DEFAULTS };
let toastTimer = null;
let selectedDisplay = 'all';
let savedPresets = {};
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
  updatePreview();
}

async function patch(values, message) {
  const payload = selectedDisplay === 'all' ? values : { _displayId: selectedDisplay, _profile: values };
  settings = await window.cozy.updateSettings(payload);
  paint();
  if (message) toast(message);
}

function animatePreview() {
  const canvas = $('#previewCanvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'); const rect = canvas.getBoundingClientRect();
  const w = Math.max(1, rect.width), h = Math.max(1, rect.height); const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  if (canvas.width !== Math.round(w*dpr) || canvas.height !== Math.round(h*dpr)) { canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr); }
  ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,w,h);
  const now=performance.now();
  if (settings.aurora) { const g=ctx.createRadialGradient(w*.62+Math.sin(now*.0003)*w*.12,h*.2,0,w*.62,h*.2,w*.5);g.addColorStop(0,'rgba(85,210,177,.17)');g.addColorStop(1,'rgba(85,210,177,0)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h*.7); }
  const count=Math.min(48,Math.round((settings.density||42)*.42));
  for(let i=0;i<count;i++){const x=(i*71+Math.sin(now*.0002+i)*13)%w;const y=(i*43+now*(settings.speed||38)*.0004)%h;ctx.globalAlpha=.25+(i%5)*.12;ctx.fillStyle='#d9ecf8';if(settings.mode==='rain'){ctx.fillRect(x,y,1,7);}else{ctx.beginPath();ctx.arc(x,y,1+(i%3)*.6,0,Math.PI*2);ctx.fill();}}
  ctx.globalAlpha=1; requestAnimationFrame(animatePreview);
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
    animatePreview();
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
      window.cozy.updateSettings({ [key]: value }).then(next => {
        settings = { ...settings, ...next };
      }).catch(error => {
        console.error(error);
        toast('Einstellung konnte nicht gespeichert werden');
      });
    });
  });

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
      settings = { ...DEFAULTS, ...next };
      paint();
    }
  });
});
