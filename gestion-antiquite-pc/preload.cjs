const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld(
  'desktopPc',
  Object.freeze({
    isDesktopPc: true,
    appName: 'gestion antiquite PC',
    platform: process.platform,
    selectBackupFolder: () => ipcRenderer.invoke('select-backup-folder'),
    saveBackupToFolder: (folderPath, filename, base64Data) =>
      ipcRenderer.invoke('save-backup-to-folder', { folderPath, filename, base64Data }),
  })
);
