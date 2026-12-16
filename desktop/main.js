// Desktop app: opens the radar page (index.html, the same one the phone uses) in its own window,
// and keeps itself up to date from the GitHub Releases of this repository.
const { app, BrowserWindow, Menu, dialog, nativeTheme, shell } = require("electron");
const path = require("path");
const { autoUpdater } = require("electron-updater");

const CHECK_EVERY_MS = 6 * 60 * 60 * 1000; // look for a new version every 6 hours
const PAGE = path.join(__dirname, "..", "index.html");
let win = null;

// One copy at a time: opening the shortcut again brings the open window to the front.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.whenReady().then(() => {
    createWindow();
    setupUpdates();
  });
  app.on("window-all-closed", () => app.quit());
}

function openOutside(url) {
  if (/^https:\/\//.test(url)) shell.openExternal(url);
}

function createWindow() {
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({
    width: 1000,
    height: 900,
    minWidth: 380,
    minHeight: 600,
    title: "מכ״ם הגשם שלנו",
    icon: path.join(__dirname, "..", "icons", "icon-512.png"),
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#0d1a25" : "#eaf2f7",
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  // The page reads ?app=<version> to know it runs as the desktop program.
  win.loadFile(PAGE, { query: { app: app.getVersion() } });
  // Links to other sites (data sources, the weather service) open in the normal browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    openOutside(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (url.startsWith("file://")) return;
    event.preventDefault();
    openOutside(url);
  });
}

function setupUpdates() {
  if (!app.isPackaged) return; // only the installed program updates itself
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on("update-downloaded", async (info) => {
    const { response } = await dialog.showMessageBox(win, {
      type: "info",
      buttons: ["להפעיל מחדש עכשיו", "אחר כך"],
      defaultId: 0,
      cancelId: 1,
      title: "גרסה חדשה",
      message: "יש גרסה חדשה של מכ״ם הגשם (" + info.version + ").",
      detail: "היא תותקן לבד כשסוגרים את התוכנה. אפשר גם להפעיל מחדש עכשיו."
    });
    if (response === 0) autoUpdater.quitAndInstall();
  });
  // No internet or no new version yet: nothing to tell; the next check tries again.
  autoUpdater.on("error", () => {});
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  check();
  setInterval(check, CHECK_EVERY_MS);
}
