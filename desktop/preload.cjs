// Gives the game (src/desktop.ts) the only things it needs from the computer: read and write its
// save file, and put the window in full screen or back. Nothing else of Node or Electron is reachable from the page.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('tallerDesktop', {
  platform: process.platform,
  readSave: () => ipcRenderer.sendSync('save:read'),
  writeSave: (json) => ipcRenderer.sendSync('save:write', String(json)),
  isFullScreen: () => ipcRenderer.sendSync('win:isFullScreen'),
  setFullScreen: (on) => ipcRenderer.send('win:setFullScreen', !!on),
});
