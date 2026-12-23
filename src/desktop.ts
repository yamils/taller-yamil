/**
 * The desktop version (Steam, Windows and Linux): desktop/main.cjs runs the same web build inside
 * Electron and lends the page a tiny bridge (desktop/preload.cjs) to one save file on disk.
 *
 * Why a file: the game keeps its progress in localStorage, which lives in Electron's own database,
 * a place Steam Cloud should not sync. So the game also writes everything it keeps to one JSON file
 * in a folder Steam Cloud syncs ("Auto-Cloud"), and when it starts it reads that file back if it is
 * newer than what this computer has (the family played on another computer, or reinstalled).
 *
 * This module is imported first by main.ts: the restore must happen before anything reads storage.
 * In the browser and in the Android app there is no bridge and nothing here does anything.
 */
type Bridge = {
  platform: string;
  readSave(): string | null;
  writeSave(json: string): boolean;
  isFullScreen?(): boolean;
  setFullScreen?(on: boolean): void;
};

const bridge = (): Bridge | null => {
  try { return (window as any).tallerDesktop ?? null; } catch { return null; }
};

/** running inside the desktop (Steam) version */
export const isDesktop = (): boolean => !!bridge();

/** when this computer's storage last matched the save file */
const STAMP = 'taller.desktop.savedAt';

type SaveFile = { v: 1; savedAt: number; items: Record<string, string> };

function snapshot(): Record<string, string> {
  const items: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k !== STAMP) items[k] = localStorage.getItem(k) ?? '';
  }
  return items;
}

/** reads the save file into this computer's storage if the file is newer; true if it did */
export function restoreDesktopSave(): boolean {
  const b = bridge();
  if (!b) return false;
  try {
    const raw = b.readSave();
    if (!raw) return false;
    const f = JSON.parse(raw) as SaveFile;
    if (f?.v !== 1 || typeof f.savedAt !== 'number' || !f.items || typeof f.items !== 'object') return false;
    if (f.savedAt <= Number(localStorage.getItem(STAMP) ?? 0)) return false;
    localStorage.clear();
    for (const [k, v] of Object.entries(f.items)) if (typeof v === 'string') localStorage.setItem(k, v);
    localStorage.setItem(STAMP, String(f.savedAt));
    lastWritten = JSON.stringify(f.items);
    return true;
  } catch { return false; }
}

let lastWritten = '';

/** writes everything the game keeps to the save file (only if something changed) */
export function writeDesktopSave(): void {
  const b = bridge();
  if (!b) return;
  try {
    const items = snapshot();
    const json = JSON.stringify(items);
    if (json === lastWritten) return;
    const savedAt = Date.now();
    const file: SaveFile = { v: 1, savedAt, items };
    if (b.writeSave(JSON.stringify(file))) {
      lastWritten = json;
      localStorage.setItem(STAMP, String(savedAt));
    }
  } catch { /* the disk said no: the game keeps working, localStorage still has everything */ }
}

let pending = 0;
/** after each save of the game (storage.saveHooks.after): written a moment later, once */
export function desktopAfterSave(): void {
  clearTimeout(pending);
  pending = window.setTimeout(writeDesktopSave, 800);
}

/** full screen in the desktop version is the window's (F11 / Alt+Enter, or the ⚙️ menu) */
export const desktopFullScreen = {
  available: () => !!bridge()?.setFullScreen,
  isOn: () => !!bridge()?.isFullScreen?.(),
  toggle: () => { const b = bridge(); b?.setFullScreen?.(!b.isFullScreen?.()); },
};

if (bridge()) {
  restoreDesktopSave();
  // settings and other small things are saved without going through storage.save(): a periodic
  // check catches them, and closing the window always writes
  window.setInterval(writeDesktopSave, 30000);
  window.addEventListener('pagehide', writeDesktopSave);
  window.addEventListener('beforeunload', writeDesktopSave);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') writeDesktopSave(); });
}
