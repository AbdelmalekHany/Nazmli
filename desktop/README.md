# Nazmli Desktop Wrapper (Go + Wails v2)

This folder wraps the built React + Vite frontend (`../dist`) into a native Windows desktop executable using **Wails v2 / WebView2**, matching every method invoked by `src/utils/desktopBridge.ts`:

## Custom Floating Notification Popup Queue (No Windows Action Center Toasts)

Nazmli **does not use** Windows system notifications (`beeep` has been removed). Instead:

- `app.go` owns the **single authoritative timestamp-accurate scheduler** (`time.Timer` targeting the exact next millisecond, with a 5-minute sleep/wake catch-up window and persistent `fired_events.json` deduplication in `%APPDATA%\Nazmli\`).
- Every notification (prayer, pre-prayer, post-prayer Azkar, periodic Ayah/Azkar with real text, task-start reminder, Focus/Break end synced via `SyncFocusTimer`, and evening review) enters a **single-slot priority FIFO queue** — never stacking and never duplicating.
- `popup_windows.go` spawns a lightweight borderless helper window (`--popup`, loading `/?popup=1`) anchored in the bottom-right work area above the taskbar using `WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE` so it floats outside the app above other windows **without stealing keyboard focus**.
- Communication between the main process and the `--popup` window uses a token-authenticated `127.0.0.1:0` loopback IPC server.
- Native desktop alerts use this separate popup window; the in-app popup queue is reserved for browser previews. Hovering an alert does not pause its countdown.

## Windows Desktop Island

The **Desktop Island** is off by default for new profiles and can be enabled from its Home card or **Preferences → Window & System Tray**. The Home card also exposes the Windows sign-in launch toggle; launch-on-startup is enabled by default in production (development builds suppress registry changes). The main Wails process remains the authority for timer, prayer, task, and notification state; when enabled, it starts a separate `--island` helper and relays snapshots and user actions over the same authenticated loopback IPC used by notifications. Hovering the island expands it; leaving collapses it after a brief delay to avoid resize flicker. It has Focus, Prayers, Tasks, and Alerts tabs. Starting/pausing focus and completing tasks call the existing React context actions; alerts use the existing notification queue. The close button disables the island and can be reversed from Preferences or Home.

The island is a transparent, frameless, non-activating tool window, centered at the top of the monitor containing the main Nazmli window. Its native window keeps a fixed size; hover only changes its rounded native hit-test region while the UI expands with transform/opacity transitions, avoiding WebView resizing or repositioning during hover. Native DWM backdrop rendering is explicitly disabled because it paints the full helper-window bounds; the island uses its theme-aware translucent CSS material instead. The window clears `WS_EX_APPWINDOW` and uses `WS_EX_TOOLWINDOW` to stay out of the taskbar and Alt+Tab. The minimized pill content can be customized in Preferences → Window & System Tray. The region follows DPI and window-size changes. The island closes when disabled or when the parent app exits. Its native position is updated only when its location or visibility changes. It hides when the foreground window covers the island's monitor. This is a best-effort fullscreen-window check; exclusive-fullscreen games and multi-monitor game behavior have not been independently verified and are not guaranteed.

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

## Fast Development (Isolated from Production)

From the repository root, run:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\desktop\dev.ps1
```

The launcher runs `wails dev` from `desktop/`, skips Wails' redundant frontend build and module sync, and uses the Vite watcher (`npm run dev`) with HMR. Wails auto-detects the Vite URL, so it can choose another free port when a same-project dev server is already running. Restart Wails only for Go or native-window changes; stop it with `Ctrl+C`.

Development uses separate WebView2 profiles under `%APPDATA%\Nazmli-Dev\WebView2\` and stores notification deduplication data under `%APPDATA%\Nazmli-Dev\`. It does not use production browser storage, and auto-start changes are suppressed so testing cannot alter the installed app's Run registry entry. Production launch and build settings are unchanged.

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

From the repository root, run one command to build the app and create its installer:

```powershell
.\make-setup.ps1
```

The script requires Node.js, Go, the Wails CLI, and [Inno Setup 6](https://jrsoftware.org/isinfo.php). It creates `desktop/build/installer/Nazmli-Setup-1.0.5.exe`. The installer installs per-user under `%LOCALAPPDATA%\Programs\Nazmli`, creates a Start Menu shortcut, and optionally creates a desktop shortcut. The final installer screen offers to launch Nazmli, but the option is unchecked by default. Rebuilds keep the same App ID and update this installation instead of creating a second copy. The target Windows computer must have the Microsoft Edge WebView2 Runtime, which is required by Wails.


