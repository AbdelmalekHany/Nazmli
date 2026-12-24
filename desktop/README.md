# Nazmli Desktop Wrapper (Go + Wails v2)

This folder wraps the built React + Vite frontend (`../dist`) into a native Windows desktop executable using **Wails v2 / WebView2**, matching every method invoked by `src/utils/desktopBridge.ts`:

## Custom Floating Notification Popup Queue (No Windows Action Center Toasts)

Nazmli **does not use** Windows system notifications (`beeep` has been removed). Instead:

- `app.go` owns the **single authoritative timestamp-accurate scheduler** (`time.Timer` targeting the exact next millisecond, with a 5-minute sleep/wake catch-up window and persistent `fired_events.json` deduplication in `%APPDATA%\Nazmli\`).
- Every notification (prayer, pre-prayer, post-prayer Azkar, periodic Ayah/Azkar with real text, task-start reminder, Focus/Break end synced via `SyncFocusTimer`, and evening review) enters a **single-slot priority FIFO queue** — never stacking and never duplicating.
- `popup_windows.go` spawns a lightweight borderless helper window (`--popup`, loading `/?popup=1`) anchored in the bottom-right work area above the taskbar using `WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE` so it floats outside the app above other windows **without stealing keyboard focus**.
- Communication between the main process and the `--popup` window uses a token-authenticated `127.0.0.1:0` loopback IPC server.
- Native desktop alerts use this separate popup window; the in-app popup queue is reserved for browser previews. Hovering an alert does not pause its countdown.

## Bound Methods

- `EnqueuePopup(payloadJSON)` / `Notify(title, body, kind)` — enqueue into the custom floating popup queue
- `SyncSchedule(payloadJSON)` — syncs prayers, tasks, quiet hours, theme/accent, language, and Ayah/Azkar content + exact next timestamps
- `SyncFocusTimer(payloadJSON)` — syncs wall-clock Focus/Break completion timestamp (`endTimeMs`) so hidden windows never drift or miss alerts
- `PopupDismissed(id)`, `PopupAction(id, actionId)`, `PopupSetPaused(id, paused)`, `ClearNotificationQueue()`, `GetActivePopup()`
- `SetBadgeCount(count)`, `MinimizeToTray()`, `ToggleMaximize()`, `CloseToTray()`, `Quit()`, `SetAutoStart(enabled)`

## Prerequisites

1. Go 1.22+
2. Node.js 18+
3. Wails CLI:
   ```bash
   go install github.com/wailsapp/wails/v2/cmd/wails@latest
   ```
4. Microsoft Edge WebView2 Runtime (pre-installed on Windows 10/11).

## Build Production Binary

From the project root, build the web app, copy its output into the Go embed directory, and generate the Nazmli Windows icon resources (Go embed cannot reference a parent directory):

```bash
npm run desktop:build
```

Then from `desktop/`:

```bash
wails build -s
```

The `-s` flag skips Wails' frontend build because `desktop:build` already built and copied the assets. The compiled desktop binary will be emitted to `desktop/build/bin/nazmli-desktop.exe`.

## Build the Windows Setup Installer

After building the executable, install [Inno Setup 6](https://jrsoftware.org/isinfo.php) on Windows and compile the installer from this directory:

```powershell
& "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe" .\Nazmli.iss
```

The installer will be created at `desktop/build/installer/Nazmli-Setup-1.0.2.exe`. It installs per-user under `%LOCALAPPDATA%\Programs\Nazmli`, creates a Start Menu shortcut, and optionally creates a desktop shortcut. Rebuilds keep the same App ID and update this installation instead of creating a second copy. The target Windows computer must have the Microsoft Edge WebView2 Runtime, which is required by Wails.

> **Note:** For full background restore from the Windows notification area (system tray), pair `HideWindowOnClose: true` with a tray icon library (such as `fyne.io/systray` or `energye/systray`) wired to `wailsRuntime.WindowShow(a.ctx)` and `a.Quit()`.
