const { app, BrowserWindow, session, protocol, ipcMain } = require('electron');
const path = require('path');
const axios = require('axios'); // 🧠 For ML classifier API
const { spawn } = require('child_process');

// 🧩 Register 'tor://' scheme (optional)
protocol.registerSchemesAsPrivileged([
  { scheme: 'tor', privileges: { standard: true, secure: true } },
]);

let backendProcess;
let torProcess;

async function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webviewTag: true,
      preload: path.join(__dirname, 'preload.js'), // ✅ if using preload
    },
    icon: path.join(__dirname, 'assets/icon.ico'), // Desktop icon
  });

  // --- Normal Session ---
  const normalSession = session.fromPartition('persist:default');

  // --- Tor Session ---
  const torSession = session.fromPartition('persist:tor');
  await torSession.setProxy({ proxyRules: 'socks5://127.0.0.1:9050' });

  // Intercept .onion URLs and route via Tor
  torSession.webRequest.onBeforeRequest((details, callback) => {
    const { url } = details;
    if (url.includes('.onion')) {
      console.log('🧅 Routing through Tor proxy:', url);
    }
    callback({ cancel: false });
  });

  // Log normal URLs
  normalSession.webRequest.onBeforeRequest((details, callback) => {
    const { url } = details;
    if (!url.includes('.onion')) {
      console.log('🌐 Normal site:', url);
    }
    callback({ cancel: false });
  });

  // ✅ Load React frontend
  win.loadFile(path.join(__dirname, '../Crypture/build/index.html'));

  // win.webContents.openDevTools();
}

// --- START Tor and Flask backend automatically ---
app.whenReady().then(() => {
  // Start Tor in detached mode
  torProcess = spawn(path.join(__dirname, '../tor/tor.exe'), [], {
    detached: true,
    stdio: 'ignore'
  });
  torProcess.unref();

  // Start Flask backend
  backendProcess = spawn('python', [path.join(__dirname, '../NLP/app.py')], {
    cwd: path.join(__dirname, '../NLP')
  });

  createWindow();
});

// --- Clean up on app quit ---
app.on('will-quit', () => {
  if (backendProcess) backendProcess.kill();
  if (torProcess) torProcess.kill();
});

// --- Quit on all windows closed ---
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// --- ML classifier IPC ---
ipcMain.on('reclassify-onion-url', async (event, url) => {
  if (!url || !url.includes('.onion')) return;

  try {
    const response = await axios.post('http://127.0.0.1:5000/predict', { url });
    const result = response.data;
    event.sender.send('ml-result-updated', result);
  } catch (err) {
    console.error('❌ Classification failed:', err.message);
    event.sender.send('ml-result-updated', {
      safe: false,
      confidence: 0,
      flaggedKeywords: [],
      final_decision: 'ERROR',
    });
  }
});
