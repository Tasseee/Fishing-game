'use strict';

const DEFAULTS = {
  enabled: true, mode: 'snow', theme: 'midnight',
  density: 42, speed: 38, flakeSize: 48, glow: 34, reflection: 46, wind: 22,
  showGlow: true, showReflections: true, reducedMotion: false, startWithWindows: false
};

let settings = { ...DEFAULTS };
let toastTimer = null;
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
  settings = await window.cozy.updateSettings(values);
  paint();
  if (message) toast(message);
}

function navigate(page) {
  $$('.page').forEach(section => section.classList.toggle('active', section.id === 'page-' + page));
  $$('.nav').forEach(button => button.classList.toggle('active', button.dataset.page === page));
  const labels = { home: 'Übersicht', weather: 'Wetter', look: 'Aussehen', system: 'System' };
  $('#crumb').textContent = labels[page] || labels.home;
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    settings = { ...DEFAULTS, ...(await window.cozy.getSettings()) };
    paint();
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
