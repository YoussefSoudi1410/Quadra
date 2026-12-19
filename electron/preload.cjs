const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('quadraDesktop', {
  isDesktop: true,
  platform: process.platform,
});
