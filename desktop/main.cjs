// El Taller de Yamil — desktop version (Steam: Windows and Linux / Steam Deck).
//
// The game is the same web build as the Android app (../dist, copied to ./app when packaging). It is
// served from a private app:// scheme (never from the internet), so the game keeps working offline
// and its saved data (localStorage) always lives under the same origin.
//
// Saving for Steam Cloud: the game also writes its whole save to one small JSON file (see
// src/desktop.ts), in a folder Steam Cloud syncs on its own ("Auto-Cloud", no Steamworks code):
//   Windows: %APPDATA%\TallerDeYamil\save\taller-save.json
//   Linux:   $XDG_DATA_HOME (or ~/.local/share)/TallerDeYamil/save/taller-save.json
// docs/PUBLICAR_STEAM.md lists the Auto-Cloud roots to configure.
const { app, BrowserWindow, Menu, ipcMain, net, protocol, shell, screen } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const DEV = process.argv.includes('--dev');
const APP_DIR = path.join(__dirname, 'app');

// Under Steam's Linux runtime the Chromium sandbox helper cannot start (Steam's depots drop its
// setuid bit). The game only ever shows its own bundled files and never navigates elsewhere.
if (process.platform === 'linux' && (process.env.SteamAppId || process.env.STEAM_COMPAT_DATA_PATH || process.env.SteamGameId)) {
  app.commandLine.appendSwitch('no-sandbox');
}
// the board is a canvas animated every frame: keep it smooth when the window loses focus
app.commandLine.appendSwitch('disable-renderer-backgrounding');

/** where the save file lives (a folder Steam Cloud can sync) */
function saveDir() {
  if (process.platform === 'win32') return path.join(app.getPath('appData'), 'TallerDeYamil', 'save');
  const data = process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share');
  return path.join(data, 'TallerDeYamil', 'save');
}
const SAVE_FILE = () => path.join(saveDir(), 'taller-save.json');
const WINDOW_FILE = () => path.join(app.getPath('userData'), 'window.json');

ipcMain.on('save:read', (e) => {
  try { e.returnValue = fs.readFileSync(SAVE_FILE(), 'utf8'); } catch { e.returnValue = null; }
});
ipcMain.on('save:write', (e, json) => {
  // written to a temporary file and then renamed: a crash or power cut never leaves half a save
  try {
    fs.mkdirSync(saveDir(), { recursive: true });
    const tmp = `${SAVE_FILE()}.tmp`;
    fs.writeFileSync(tmp, String(json), 'utf8');
    fs.renameSync(tmp, SAVE_FILE());
    e.returnValue = true;
  } catch { e.returnValue = false; }
});

ipcMain.on('win:isFullScreen', (e) => { e.returnValue = !!BrowserWindow.fromWebContents(e.sender)?.isFullScreen(); });
ipcMain.on('win:setFullScreen', (e, on) => { BrowserWindow.fromWebContents(e.sender)?.setFullScreen(!!on); });

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

/** window state between sessions: full screen by default (Steam Deck, TVs), or the last window */
function readWindowState() {
  try { return JSON.parse(fs.readFileSync(WINDOW_FILE(), 'utf8')); } catch { return { fullscreen: true }; }
}
function writeWindowState(win) {
  try {
    const st = { fullscreen: win.isFullScreen(), maximized: win.isMaximized(), bounds: win.getNormalBounds() };
    fs.writeFileSync(WINDOW_FILE(), JSON.stringify(st));
  } catch { /* not important */ }
}

function createWindow() {
  const st = readWindowState();
  const area = screen.getPrimaryDisplay().workAreaSize;
  const b = st.bounds && st.bounds.width >= 640 && st.bounds.height >= 400 ? st.bounds : { width: Math.min(1280, area.width), height: Math.min(800, area.height) };
  const win = new BrowserWindow({
    ...b,
    minWidth: 800,
    minHeight: 500,
    fullscreen: !!st.fullscreen,
    backgroundColor: '#fff3dc',
    title: 'El Taller de Yamil',
    icon: path.join(__dirname, 'build', 'icon.png'),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: DEV,
      spellcheck: false,
    },
  });
  if (st.maximized && !st.fullscreen) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.on('close', () => writeWindowState(win));

  // F11 and Alt+Enter switch between full screen and a window (Esc stays with the game)
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) { e.preventDefault(); win.setFullScreen(!win.isFullScreen()); }
    if (DEV && input.key === 'F12') win.webContents.toggleDevTools();
  });

  // links (privacy policy, the teachers' page, mail): in the person's own browser, never inside the game
  const external = (url) => { if (/^(https?:|mailto:)/i.test(url)) void shell.openExternal(url); };
  win.webContents.setWindowOpenHandler(({ url }) => { external(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); external(url); } });
  win.webContents.session.setPermissionRequestHandler((_wc, permission, cb) => cb(permission === 'clipboard-sanitized-write' || permission === 'fullscreen'));

  void win.loadURL('app://game/index.html');
  return win;
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const w = BrowserWindow.getAllWindows()[0];
    if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
  });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    // app://game/<file> → the bundled game files (nothing outside APP_DIR can be read)
    protocol.handle('app', (req) => {
      const { pathname } = new URL(req.url);
      const file = path.normalize(path.join(APP_DIR, decodeURIComponent(pathname)));
      if (!file.startsWith(APP_DIR + path.sep)) return new Response('not found', { status: 404 });
      return net.fetch(pathToFileURL(file).toString());
    });
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
}
