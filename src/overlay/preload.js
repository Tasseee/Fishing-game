'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cozyOverlay', Object.freeze({
  onSettings: callback => {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, value) => callback(value);
    ipcRenderer.on('overlay:settings', listener);
    return () => ipcRenderer.removeListener('overlay:settings', listener);
  }
}));
