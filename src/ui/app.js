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
  if (settings.dynamicSky) {
    const clock = new Date();
    const hour = clock.getHours() + clock.getMinutes() / 60;
    const skies = hour < 5 || hour >= 21 ? ['#26365b','#7772a5'] :
      hour < 8 ? ['#74749f','#e7a59b'] :
      hour < 17 ? ['#6c9fbe','#b2d0dc'] :
      ['#6e6096','#e59a7d'];
    const seasonTint = { spring: 'rgba(242,176,208,.035)', summer: 'rgba(255,218,153,.04)', autumn: 'rgba(227,151,91,.05)', winter: 'rgba(158,194,238,.055)' };
    const gradient = ctx.createLinearGradient(0,0,0,h*.78);
    gradient.addColorStop(0, skies[0]); gradient.addColorStop(1, skies[1]);
    ctx.globalAlpha=.22;ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h*.78);
    ctx.globalAlpha=1;ctx.fillStyle=seasonTint[settings.season] || seasonTint.winter;ctx.fillRect(0,0,w,h*.78);
  }
  if (settings.aurora) { const g=ctx.createRadialGradient(w*.62+Math.sin(now*.0003)*w*.12,h*.2,0,w*.62,h*.2,w*.5);g.addColorStop(0,'rgba(85,210,177,.17)');g.addColorStop(1,'rgba(85,210,177,0)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h*.7); }
  if(settings.driftingClouds){ctx.fillStyle='rgba(190,216,232,.04)';for(let i=0;i<3;i++){const x=((i*190+now*.004)%(w+180))-80;const y=35+i*30;ctx.beginPath();ctx.ellipse(x,y,82,13,0,0,Math.PI*2);ctx.ellipse(x-34,y+3,39,9,0,0,Math.PI*2);ctx.ellipse(x+34,y+3,44,10,0,0,Math.PI*2);ctx.fill();}}
  const count=Math.min(settings.performanceMode?24:42,Math.round((settings.density||42)*.38));
  for(let i=0;i<count;i++){const depth=((i%7)+1)/8;const x=(i*71+Math.sin(now*.0002+i)*13+Math.sin(now*.00013+i)*(depth-.5)*(settings.parallax||65)*.24)%w;const y=(i*43+now*(settings.speed||38)*.0004+Math.cos(now*.00011+i)*(depth-.5)*(settings.parallax||65)*.09)%h;ctx.globalAlpha=(.2+(i%5)*.12)*(.6+depth*.45);ctx.fillStyle='#d9ecf8';if(settings.mode==='rain'){ctx.fillRect(x,y,1,7);}else{ctx.beginPath();ctx.arc(x,y,1+(i%3)*.6,0,Math.PI*2);ctx.fill();}}
  if (settings.seasonalEffects) {
    const season = settings.season === 'auto' ? ['winter','winter','spring','spring','spring','summer','summer','summer','autumn','autumn','autumn','winter'][new Date().getMonth()] : settings.season;
    for (let i=0;i<10;i++) {
      const x=(i*87+Math.sin(now*.00016+i)*18+Math.sin(now*.00012+i)*(i/10-.5)*(settings.parallax||65)*.22)%w;
      const y=(i*39+now*(settings.reducedMotion ? .000025 : .000075))%h;
      ctx.save();ctx.translate(x,y);ctx.rotate(now*.00015+i);
      ctx.globalAlpha=.25+(i%4)*.11;
      ctx.fillStyle=season==='spring'?'#f4b7ce':season==='autumn'?'#e4a05f':season==='summer'?'#f5df9e':'#c6e4f7';
      if(season==='summer'){ctx.beginPath();ctx.arc(0,0,1.3,0,Math.PI*2);ctx.fill();}
      else {ctx.beginPath();ctx.ellipse(0,0,1.7,3.8,0,0,Math.PI*2);ctx.fill();}
      ctx.restore();
    }
  }
  if(settings.fireflies){for(let i=0;i<7;i++){const x=(i*93+Math.sin(now*.00022+i)*17)%w;const y=(i*49+Math.cos(now*.00019+i)*11)%h;ctx.globalAlpha=.22+.2*Math.sin(now*.001+i);ctx.fillStyle='#d9efb8';ctx.beginPath();ctx.arc(x,y,2,0,Math.PI*2);ctx.fill();}}
  if(settings.shootingStars&&!settings.reducedMotion&&Math.floor(now/9000)%3===0){const x=w-((now%9000)/9000)*w*.55;const y=18+((now%9000)/9000)*h*.22;const g=ctx.createLinearGradient(x,y,x+42,y-20);g.addColorStop(0,'rgba(230,245,255,.55)');g.addColorStop(1,'rgba(230,245,255,0)');ctx.strokeStyle=g;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+42,y-20);ctx.stroke();}
  ctx.globalAlpha=1; if(!settings.reducedMotion&&!document.hidden) requestAnimationFrame(animatePreview);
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
