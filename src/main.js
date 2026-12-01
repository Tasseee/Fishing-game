'use strict';

const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, screen } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const APP_ID = 'app.cozyweather.desktop';
const DEFAULTS = Object.freeze({
  enabled: true,
  mode: 'snow',
  theme: 'midnight',
  density: 42,
  speed: 38,
  flakeSize: 48,
  glow: 34,
  reflection: 46,
  wind: 22,
  showGlow: true,
  showReflections: true,
  reducedMotion: false,
  startWithWindows: false,
  windowFog: true, aurora: true, stars: true, autoDayNight: false,
  dynamicSky: true, seasonalEffects: true, season: 'auto', parallax: 65,
  performanceMode: false, showFps: true, displayProfiles: {}
});

const BOOLEAN_KEYS = new Set(['enabled', 'showGlow', 'showReflections', 'reducedMotion', 'startWithWindows', 'windowFog', 'aurora', 'stars', 'autoDayNight', 'dynamicSky', 'seasonalEffects', 'performanceMode', 'showFps', 'fireflies', 'shootingStars', 'driftingClouds']);
const NUMBER_KEYS = new Set(['density', 'speed', 'flakeSize', 'glow', 'reflection', 'wind', 'parallax']);
const MODES = new Set(['snow', 'rain', 'mix', 'glow', 'off']);
const THEMES = new Set(['midnight', 'candle', 'frost', 'lavender']);
const SEASONS = new Set(['auto', 'spring', 'summer', 'autumn', 'winter']);

let settings = { ...DEFAULTS };
let settingsWindow = null;
let tray = null;
let quitting = false;
let overlayWindows = new Map();

app.setAppUserModelId(APP_ID);
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();

function settingsFile() {
  return path.join(app.getPath('userData'), 'settings.json');
}

function sanitize(input) {
  const clean = { ...DEFAULTS };
  if (!input || typeof input !== 'object') return clean;

  for (const [key, value] of Object.entries(input)) {
    if (BOOLEAN_KEYS.has(key)) clean[key] = Boolean(value);
    else if (NUMBER_KEYS.has(key)) {
      const number = Number(value);
      if (Number.isFinite(number)) clean[key] = Math.max(0, Math.min(100, Math.round(number)));
    } else if (key === 'mode' && MODES.has(value)) clean.mode = value;
    else if (key === 'theme' && THEMES.has(value)) clean.theme = value;
    else if (key === 'season' && SEASONS.has(value)) clean.season = value;
  }
  if (input.displayProfiles && typeof input.displayProfiles === 'object') {
    clean.displayProfiles = Object.fromEntries(Object.entries(input.displayProfiles).slice(0, 12).map(([id, profile]) => [String(id), sanitize({ ...DEFAULTS, ...profile, displayProfiles: {} })]));
  }
  return clean;
}

function loadSettings() {
  try {
    settings = sanitize(JSON.parse(fs.readFileSync(settingsFile(), 'utf8')));
  } catch {
    settings = { ...DEFAULTS };
  }
}

function persistSettings() {
  try {
    fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
    fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2), 'utf8');
  } catch (error) {
    console.error('Could not save Cozy Weather settings:', error);
  }
}

function overlayVisible() {
  return settings.enabled && settings.mode !== 'off';
}

function sendSettings() {
  for (const [id, win] of overlayWindows.entries()) {
    if (win.isDestroyed()) continue;
    const effective = { ...settings, ...(settings.displayProfiles?.[id] || {}) };
    if (effective.enabled && effective.mode !== 'off') win.showInactive();
    else win.hide();
    if (win.webContents && !win.webContents.isDestroyed()) {
      win.webContents.send('overlay:settings', { ...effective, displayId: id });
    }
  }
  if (settingsWindow && !settingsWindow.isDestroyed() && !settingsWindow.webContents.isDestroyed()) {
    settingsWindow.webContents.send('settings:changed', settings);
  }
}

function createOverlay(display) {
  const id = String(display.id);
  const win = new BrowserWindow({
    x: display.bounds.x,
    y: display.bounds.y,
    width: display.bounds.width,
    height: display.bounds.height,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    closable: false,
    focusable: false,
    skipTaskbar: true,
    show: false,
    alwaysOnTop: true,
    webPreferences: {
      preload: path.join(__dirname, 'overlay', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile(path.join(__dirname, 'overlay', 'index.html'));
  win.webContents.once('did-finish-load', () => {
    if (win.isDestroyed()) return;
    const effective = { ...settings, ...(settings.displayProfiles?.[id] || {}) };
    win.webContents.send('overlay:settings', { ...effective, displayId: id });
    if (effective.enabled && effective.mode !== 'off') win.showInactive();
  });
  win.on('closed', () => overlayWindows.delete(id));
  overlayWindows.set(id, win);
  return win;
}

function syncDisplays() {
  const displays = screen.getAllDisplays();
  const liveIds = new Set(displays.map(display => String(display.id)));

  for (const [id, win] of overlayWindows.entries()) {
    if (!liveIds.has(id)) {
      if (!win.isDestroyed()) win.destroy();
      overlayWindows.delete(id);
    }
  }

  for (const display of displays) {
    const id = String(display.id);
    const existing = overlayWindows.get(id);
    if (!existing || existing.isDestroyed()) {
      createOverlay(display);
    } else {
      existing.setBounds({
        x: display.bounds.x,
        y: display.bounds.y,
        width: display.bounds.width,
        height: display.bounds.height
      });
    }
  }
  sendSettings();
}

function showSettings() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    if (settingsWindow.isMinimized()) settingsWindow.restore();
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }

  settingsWindow = new BrowserWindow({
    width: 1060,
    height: 770,
    minWidth: 850,
    minHeight: 650,
    show: false,
    frame: false,
    title: 'Cozy Weather',
    backgroundColor: '#0b1118',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  settingsWindow.loadFile(path.join(__dirname, 'ui', 'index.html'));
  settingsWindow.once('ready-to-show', () => {
    if (!settingsWindow || settingsWindow.isDestroyed()) return;
    settingsWindow.show();
    settingsWindow.webContents.send('settings:changed', settings);
  });
  settingsWindow.on('close', event => {
    if (!quitting) {
      event.preventDefault();
      settingsWindow.hide();
    }
  });
  settingsWindow.on('closed', () => { settingsWindow = null; });
}

function createTray() {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect x="3" y="3" width="58" height="58" rx="17" fill="#192d3c" stroke="#7199b5" stroke-width="2"/><g stroke="#dcecf7" stroke-width="3" stroke-linecap="round"><path d="M32 13v38M15.5 22.5l33 19M15.5 41.5l33-19"/></g><circle cx="32" cy="32" r="4" fill="#9cc5e1"/></svg>';
  const icon = nativeImage.createFromDataURL('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  tray = new Tray(icon);
  tray.setToolTip('Cozy Weather');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Einstellungen öffnen', click: showSettings },
    {
      label: 'Overlay ein-/ausschalten',
      click: () => {
        settings.enabled = !settings.enabled;
        persistSettings();
        sendSettings();
      }
    },
    { type: 'separator' },
    { label: 'Cozy Weather beenden', click: () => { quitting = true; app.quit(); } }
  ]));
  tray.on('double-click', showSettings);
}

ipcMain.handle('settings:get', () => settings);

ipcMain.handle('settings:update', (_event, patch) => {
  const incoming = patch && typeof patch === 'object' ? { ...patch } : {};
  const displayId = incoming._displayId;
  delete incoming._displayId;
  if (displayId && incoming._profile && typeof incoming._profile === 'object') {
    const profilePatch = { ...incoming._profile }; delete incoming._profile;
    settings.displayProfiles = { ...(settings.displayProfiles || {}), [String(displayId)]: sanitize({ ...settings, ...(settings.displayProfiles?.[String(displayId)] || {}), ...profilePatch, displayProfiles: {} }) };
  } else {
    delete incoming._profile;
    settings = sanitize({ ...settings, ...incoming });
  }
  if (process.platform === 'win32') {
    app.setLoginItemSettings({ openAtLogin: settings.startWithWindows });
  }
  persistSettings();
  sendSettings();
  return displayId ? { ...settings, ...(settings.displayProfiles?.[String(displayId)] || {}) } : settings;
});

ipcMain.handle('displays:list', () => screen.getAllDisplays().map((display, index) => ({ id: String(display.id), label: 'Monitor ' + (index + 1) + ' · ' + display.bounds.width + '×' + display.bounds.height })));
ipcMain.handle('presets:get', () => {
  try { return JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'presets.json'), 'utf8')); } catch { return {}; }
});
ipcMain.handle('presets:save', (_event, name, preset) => {
  const file = path.join(app.getPath('userData'), 'presets.json');
  let presets = {}; try { presets = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  const safeName = String(name || '').trim().slice(0, 32);
  if (!safeName) return presets;
  const clean = sanitize(preset);
  delete clean.displayProfiles;
  presets[safeName] = clean;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(presets, null, 2), 'utf8');
  return presets;
});
ipcMain.handle('overlay:toggle', () => {
  settings.enabled = !settings.enabled;
  persistSettings();
  sendSettings();
  return settings.enabled;
});

ipcMain.handle('window:minimize', () => {
  if (settingsWindow && !settingsWindow.isDestroyed()) settingsWindow.minimize();
});

ipcMain.handle('window:hide', () => {
  if (settingsWindow && !settingsWindow.isDestroyed()) settingsWindow.hide();
});

app.whenReady().then(() => {
  if (!gotLock) return;
  loadSettings();
  if (process.platform === 'win32') {
    app.setLoginItemSettings({ openAtLogin: settings.startWithWindows });
  }
  syncDisplays();
  createTray();
  showSettings();

  screen.on('display-added', syncDisplays);
  screen.on('display-removed', syncDisplays);
  screen.on('display-metrics-changed', syncDisplays);
});

app.on('second-instance', () => showSettings());
app.on('activate', () => showSettings());
app.on('before-quit', () => {
  quitting = true;
  for (const win of overlayWindows.values()) {
    if (!win.isDestroyed()) win.destroy();
  }
  overlayWindows.clear();
});
app.on('window-all-closed', () => {
  // The tray keeps the app running until the user chooses Quit.
});
