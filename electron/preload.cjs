const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("leonidaWindow", {
  minimize: () => ipcRenderer.send("win:minimize"),
  toggleMaximize: () => ipcRenderer.send("win:maximize"),
  close: () => ipcRenderer.send("win:close"),
});
