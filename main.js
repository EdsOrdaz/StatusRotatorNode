const { app, BrowserWindow, Menu, Tray, dialog } = require('electron');
const path = require('path');

let mainWindow;
let tray = null;
let isQuitting = false; 

const gotTheLock = app.requestSingleInstanceLock();


if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', (event, commandLine, workingDirectory) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 450,
    height: 650,
    frame: false,
    resizable: false,
    icon: path.join(__dirname, 'icon.png'), 
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });

  mainWindow.setMenu(null);
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i')) {
      event.preventDefault(); 
    }
  });

  mainWindow.loadFile('index.html');

  mainWindow.on('minimize', (event) => {
    event.preventDefault();
    mainWindow.hide();
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
    return false;
  });
}

function createTray() {
  const iconPath = path.join(__dirname, 'icon.png');
  tray = new Tray(iconPath);
  
  const contextMenu = Menu.buildFromTemplate([
    { 
      label: 'Abrir Status Rotator', 
      click: () => { mainWindow.show(); } 
    },
    { 
      label: 'Cerrar', 
      click: () => {
        isQuitting = true;
        app.quit();
      } 
    }
  ]);

  tray.setToolTip('Status Rotator PWZ');
  tray.setContextMenu(contextMenu);

  tray.on('double-click', () => {
    mainWindow.show();
  });
}


async function verificarKillSwitch() {
  try {
    const url = 'https://github.com/EdsOrdaz/ByPassTPMFiles/releases/download/v1.0/statusRotatorV1.0.0';
    
    const response = await fetch(url);

    if (!response.ok) {
      dialog.showErrorBox('Acceso Denegado', 'Esta versión de Status Rotator ha sido deshabilitada remotamente.');
      app.quit();
      return false;
    }

    const texto = await response.text();

    if (texto.trim().toLowerCase() !== 'true') {
      dialog.showErrorBox('Acceso Denegado', 'El acceso a la app ha sido revocado.');
      app.quit();
      return false;
    }

    return true; 

  } catch (error) {
    dialog.showErrorBox('Error de Red', 'No se pudo verificar la licencia de la app con el servidor.');
    app.quit();
    return false;
  }
}

app.whenReady().then(async () => {
  const puedeIniciar = await verificarKillSwitch();
  
  if (puedeIniciar) {
    createWindow();
    createTray();
  }
});

const { ipcMain } = require('electron');
ipcMain.on('minimize-window', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.on('open-instructions', () => {
  const instWindow = new BrowserWindow({
    width: 600,
    height: 700,
    frame: false, 
    resizable: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });

  instWindow.loadFile('instrucciones.html');
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
}