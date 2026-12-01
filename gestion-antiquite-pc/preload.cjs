const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld(
  'desktopPc',
  Object.freeze({
    isDesktopPc: true,
    appName: 'gestion antiquite PC',
    platform: process.platform,
  })
);
