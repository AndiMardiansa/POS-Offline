const { app, BrowserWindow } = require('electron');
const express = require('express');
const path = require('path');
const http = require('http');

let server;

function startServer() {
  return new Promise((resolve, reject) => {
    try {
      const expressApp = express();
      const distPath = path.join(__dirname, '../dist');
      expressApp.use(express.static(distPath));
      
      // Fallback for single page apps (React Router/Expo Router)
      expressApp.get('*', (req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });

      server = http.createServer(expressApp);
      server.listen(0, '127.0.0.1', () => {
        const port = server.address().port;
        console.log(`Local server started on http://127.0.0.1:${port}`);
        resolve(port);
      });

      server.on('error', (e) => {
        reject(e);
      });
    } catch (e) {
      reject(e);
    }
  });
}

async function createWindow() {
  try {
    const port = await startServer();
    
    const win = new BrowserWindow({
      width: 1200,
      height: 800,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true
      },
      icon: path.join(__dirname, '../assets/images/icon.png'), // Opsional: pastikan file ini ada
      autoHideMenuBar: true
    });

    win.loadURL(`http://127.0.0.1:${port}`);
    
    // Buka DevTools jika ingin melihat console (hapus comment di bawah)
    // win.webContents.openDevTools();
  } catch (err) {
    console.error("Gagal memulai server lokal", err);
  }
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (server) {
    server.close();
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
