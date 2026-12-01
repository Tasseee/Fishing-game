'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cozy', Object.freeze({
  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: patch => ipcRenderer.invoke('settings:update', patch),
  toggleOverlay: () => ipcRenderer.invoke('overlay:toggle'),
  getDisplays: () => ipcRenderer.invoke('displays:list'),
  getPresets: () => ipcRenderer.invoke('presets:get'),
  savePreset: (name, preset) => ipcRenderer.invoke('presets:save', name, preset),
  minimize: () => ipcRenderer.invoke('window:minimize'),
  hideSettings: () => ipcRenderer.invoke('window:hide'),
  onSettingsChanged: callback => {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, value) => callback(value);
    ipcRenderer.on('settings:changed', listener);
    return () => ipcRenderer.removeListener('settings:changed', listener);
  }
}));
