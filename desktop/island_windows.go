//go:build windows

package main

import (
	"context"
	"errors"
	"fmt"
	"log"
	"math"
	"os"
	"os/exec"
	"sync"
	"sync/atomic"
	"syscall"
	"time"
	"unsafe"
)

var (
	islandUser32                 = syscall.NewLazyDLL("user32.dll")
	islandGdi32                  = syscall.NewLazyDLL("gdi32.dll")
	islandDwmapi                 = syscall.NewLazyDLL("dwmapi.dll")
	islandKernel32               = syscall.NewLazyDLL("kernel32.dll")
	islandProcEnumWindows        = islandUser32.NewProc("EnumWindows")
	islandProcGetWindowRect      = islandUser32.NewProc("GetWindowRect")
	islandProcGetWindowLongPtr   = islandUser32.NewProc("GetWindowLongPtrW")
	islandProcSetWindowLongPtr   = islandUser32.NewProc("SetWindowLongPtrW")
	islandProcSetWindowPos       = islandUser32.NewProc("SetWindowPos")
	islandProcShowWindow         = islandUser32.NewProc("ShowWindow")
	islandProcGetWindowThreadPID = islandUser32.NewProc("GetWindowThreadProcessId")
	islandProcIsWindowVisible    = islandUser32.NewProc("IsWindowVisible")
	islandProcIsWindow           = islandUser32.NewProc("IsWindow")
	islandProcIsIconic           = islandUser32.NewProc("IsIconic")
	islandProcGetForeground      = islandUser32.NewProc("GetForegroundWindow")
	islandProcGetClassNameW      = islandUser32.NewProc("GetClassNameW")
	islandProcMonitorFromWindow  = islandUser32.NewProc("MonitorFromWindow")
	islandProcMonitorFromRect    = islandUser32.NewProc("MonitorFromRect")
	islandProcGetMonitorInfo     = islandUser32.NewProc("GetMonitorInfoW")
	islandProcGetDPIForWindow    = islandUser32.NewProc("GetDpiForWindow")
	islandProcGetCursorPos       = islandUser32.NewProc("GetCursorPos")
	islandProcGetAsyncKeyState   = islandUser32.NewProc("GetAsyncKeyState")
	islandProcCreateRectRgn      = islandGdi32.NewProc("CreateRectRgn")
	islandProcCreateRoundRectRgn = islandGdi32.NewProc("CreateRoundRectRgn")
	islandProcDeleteObject       = islandGdi32.NewProc("DeleteObject")
	islandProcSetWindowRgn       = islandUser32.NewProc("SetWindowRgn")
	islandProcSetWinCompAttr     = islandUser32.NewProc("SetWindowCompositionAttribute")
	islandProcDwmSetWindowAttr   = islandDwmapi.NewProc("DwmSetWindowAttribute")
	islandProcOpenProcess        = islandKernel32.NewProc("OpenProcess")
	islandProcWaitForSingleObj   = islandKernel32.NewProc("WaitForSingleObject")
	islandProcCloseHandle        = islandKernel32.NewProc("CloseHandle")
)

var islandWindowState struct {
	regionMu sync.Mutex
	hwnd     uintptr
	width    int32
	height   int32
	dpi      uintptr
	expanded bool
	dockTop  bool
	monitor  uintptr
	backdrop uintptr
	moved    bool
}

var islandDragging atomic.Bool

// Reusable EnumWindows callback state to avoid exhausting Go's fixed Windows callback table.
var (
	islandEnumMu       sync.Mutex
	islandEnumOnce     sync.Once
	islandEnumCallback uintptr
	islandEnumTarget   uint32
	islandEnumFound    uintptr
)

const (
	islandWindowTitle = "Nazmli Desktop Island"

	islandWSExTopMost    = 0x00000008
	islandWSExToolWindow = 0x00000080
	islandWSExNoActivate = 0x08000000
	islandWSExAppWindow  = 0x00040000
	islandWSThickFrame   = 0x00040000
	islandWSCaption      = 0x00C00000
	islandGWLExStyle     = ^uintptr(19)
	islandGWLStyle       = ^uintptr(15)
	islandHWNDTopMost    = ^uintptr(0)

	islandSWHide          = 0
	islandSWShowNoAct     = 8
	islandSWPNoSize       = 0x0001
	islandSWPNoMove       = 0x0002
	islandSWPNoZOrder     = 0x0004
	islandSWPNoActivate   = 0x0010
	islandSWPFrameChanged = 0x0020
	islandSWPShowWindow   = 0x0040
	islandVKLeftButton    = 0x01

	islandDWMANCRenderingPolicy   = 2
	islandDWMNCRPDisabled         = 1
	islandDWMWAWindowCornerPref   = 33
	islandDWMWCPDoNotRound        = 1
	islandDWMWASystemBackdropType = 38
	islandDWMSBTNone              = 1

	islandMonitorDefaultToNull    = 0
	islandMonitorDefaultToPrimary = 1
	islandMonitorDefaultToNearest = 2
	islandPositionMarginDIP       = 6

	islandProcessSynchronize = 0x00100000
	islandWaitTimeout        = 0x00000102

	islandRestartWindow     = 60 * time.Second
	islandMaxRestartsPerWin = 5
	islandRestartDelay      = 1500 * time.Millisecond
)

type islandWindowHost struct {
	mu           sync.Mutex
	cmd          *exec.Cmd
	addr         string
	token        string
	parentPID    uint32
	closing      bool
	restartTimes []time.Time
}

type islandRect struct {
	Left, Top, Right, Bottom int32
}

type islandPoint struct {
	X, Y int32
}

type islandMonitorInfo struct {
	Size    uint32
	Monitor islandRect
	Work    islandRect
	Flags   uint32
}

func newIslandWindowHost() *islandWindowHost {
	return &islandWindowHost{}
}

func (h *islandWindowHost) Start(addr, token string, parentPID uint32) {
	h.mu.Lock()
	h.addr = addr
	h.token = token
	h.parentPID = parentPID
	h.closing = false
	if h.cmd != nil || addr == "" || token == "" {
		h.mu.Unlock()
		return
	}
	err := h.spawnLocked(addr, token, parentPID)
	h.mu.Unlock()
	if err != nil {
		log.Printf("[nazmli] island helper start error: %v", err)
	}
}

func (h *islandWindowHost) spawnLocked(addr, token string, parentPID uint32) error {
	exe, err := os.Executable()
	if err != nil {
		return fmt.Errorf("exe lookup failed: %w", err)
	}
	cmd := exec.Command(exe, "--island")
	cmd.Env = append(
		os.Environ(),
		"NAZMLI_ISLAND_ADDR="+addr,
		"NAZMLI_ISLAND_TOKEN="+token,
		fmt.Sprintf("NAZMLI_MAIN_PID=%d", parentPID),
	)
	if err := cmd.Start(); err != nil {
		return err
	}
	h.cmd = cmd

	go func() {
		err := cmd.Wait()
		h.mu.Lock()
		if h.cmd != cmd {
			h.mu.Unlock()
			return
		}
		h.cmd = nil
		shouldRestart := !h.closing && h.addr != "" && h.token != ""
		if err != nil && !errors.Is(err, os.ErrProcessDone) {
			log.Printf("[nazmli] island helper stopped: %v", err)
		}
		if !shouldRestart {
			h.mu.Unlock()
			return
		}
		now := time.Now()
		cutoff := now.Add(-islandRestartWindow)
		recent := h.restartTimes[:0]
		for _, ts := range h.restartTimes {
			if ts.After(cutoff) {
				recent = append(recent, ts)
			}
		}
		if len(recent) >= islandMaxRestartsPerWin {
			h.restartTimes = recent
			h.mu.Unlock()
			log.Printf("[nazmli] island helper exceeded restart limit; waiting for next schedule sync")
			return
		}
		h.restartTimes = append(recent, now)
		nextAddr := h.addr
		nextToken := h.token
		nextParent := h.parentPID
		h.mu.Unlock()

		time.Sleep(islandRestartDelay)

		h.mu.Lock()
		if !h.closing && h.cmd == nil && h.addr != "" && h.token != "" {
			if startErr := h.spawnLocked(nextAddr, nextToken, nextParent); startErr != nil {
				log.Printf("[nazmli] island helper restart failed: %v", startErr)
			}
		}
		h.mu.Unlock()
	}()
	return nil
}

func (h *islandWindowHost) Running() bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.cmd != nil
}

func (h *islandWindowHost) Close() {
	h.mu.Lock()
	h.closing = true
	cmd := h.cmd
	h.cmd = nil
	h.mu.Unlock()
	if cmd != nil && cmd.Process != nil {
		if err := cmd.Process.Kill(); err != nil && !errors.Is(err, os.ErrProcessDone) {
			log.Printf("[nazmli] failed to stop Desktop Island helper: %v", err)
		}
	}
}

func isParentProcessAlive(pid uint32) bool {
	if pid == 0 {
		return true
	}
	handle, _, err := islandProcOpenProcess.Call(islandProcessSynchronize, 0, uintptr(pid))
	if handle == 0 {
		return errors.Is(err, syscall.ERROR_ACCESS_DENIED)
	}
	defer islandProcCloseHandle.Call(handle)
	result, _, _ := islandProcWaitForSingleObj.Call(handle, 0)
	return result == islandWaitTimeout
}

func startIslandWindowWatcher(ctx context.Context, parentPID uint32) {
	go func() {
		ticker := time.NewTicker(500 * time.Millisecond)
		defer ticker.Stop()

		parentHWND := uintptr(0)
		hidden := false
		lastForeground := uintptr(0)
		for {
			if parentHWND != 0 {
				valid, _, _ := islandProcIsWindow.Call(parentHWND)
				if valid == 0 {
					parentHWND = 0
				}
			}
			if parentHWND == 0 && parentPID != 0 {
				parentHWND = findWindowForPID(parentPID)
			}

			hwnd := findIslandWindow()
			if hwnd != 0 && !islandDragging.Load() {
				foreground, _, _ := islandProcGetForeground.Call()
				foregroundChanged := foreground != lastForeground
				lastForeground = foreground

				monitor := islandTargetMonitor(hwnd, parentHWND, parentPID)
				if islandFullscreenWindow(hwnd, monitor, parentPID) {
					if !hidden {
						_, _, _ = islandProcShowWindow.Call(hwnd, islandSWHide)
						hidden = true
					}
				} else {
					if islandWindowWasMoved() {
						ensureIslandMovedWindowVisible(hwnd, hidden, foregroundChanged)
					} else {
						applyIslandWindowPlacementForParent(parentHWND, parentPID, hidden || foregroundChanged)
					}
					hidden = false
				}
			}

			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
			}
		}
	}()
}

func ensureIslandStylesAndBackdrop(hwnd uintptr) (styleChanged bool, resizeStyleChanged bool) {
	exStyle, _, _ := islandProcGetWindowLongPtr.Call(hwnd, islandGWLExStyle)
	requiredStyle := uintptr(islandWSExTopMost | islandWSExToolWindow | islandWSExNoActivate)
	desiredStyle := (exStyle | requiredStyle) &^ uintptr(islandWSExAppWindow)
	styleChanged = exStyle != desiredStyle
	if styleChanged {
		_, _, _ = islandProcSetWindowLongPtr.Call(hwnd, islandGWLExStyle, desiredStyle)
	}
	windowStyle, _, _ := islandProcGetWindowLongPtr.Call(hwnd, islandGWLStyle)
	resizeStyleChanged = windowStyle&islandWSThickFrame != 0
	if resizeStyleChanged {
		_, _, _ = islandProcSetWindowLongPtr.Call(hwnd, islandGWLStyle, windowStyle&^islandWSThickFrame)
	}
	ensureIslandWindowBackdrop(hwnd)
	return styleChanged, resizeStyleChanged
}

func ensureIslandMovedWindowVisible(hwnd uintptr, wasHidden bool, forceTopMost bool) {
	styleChanged, resizeStyleChanged := ensureIslandStylesAndBackdrop(hwnd)

	var windowRect islandRect
	ret, _, _ := islandProcGetWindowRect.Call(hwnd, uintptr(unsafe.Pointer(&windowRect)))
	positionChanged := false
	x := windowRect.Left
	y := windowRect.Top
	width := windowRect.Right - windowRect.Left
	height := windowRect.Bottom - windowRect.Top

	if ret != 0 && width > 0 && height > 0 {
		if islandWindowDockTop() {
			monitor, _, _ := islandProcMonitorFromWindow.Call(hwnd, islandMonitorDefaultToNearest)
			if monitor != 0 {
				info := islandMonitorInfo{Size: uint32(unsafe.Sizeof(islandMonitorInfo{}))}
				infoRet, _, _ := islandProcGetMonitorInfo.Call(monitor, uintptr(unsafe.Pointer(&info)))
				if infoRet != 0 {
					clampedX := clampHorizontalIntoMonitor(x, width, info.Monitor)
					targetY := info.Monitor.Top
					if clampedX != x || targetY != y {
						x = clampedX
						y = targetY
						positionChanged = true
					}
				}
			}
		} else {
			onScreen, _, _ := islandProcMonitorFromRect.Call(
				uintptr(unsafe.Pointer(&windowRect)),
				islandMonitorDefaultToNull,
			)
			if onScreen == 0 {
				monitor, _, _ := islandProcMonitorFromRect.Call(
					uintptr(unsafe.Pointer(&windowRect)),
					islandMonitorDefaultToNearest,
				)
				if monitor != 0 {
					info := islandMonitorInfo{Size: uint32(unsafe.Sizeof(islandMonitorInfo{}))}
					infoRet, _, _ := islandProcGetMonitorInfo.Call(monitor, uintptr(unsafe.Pointer(&info)))
					if infoRet != 0 {
						clampedX, clampedY := clampRectIntoWorkArea(x, y, width, height, info.Work)
						if clampedX != x || clampedY != y {
							x = clampedX
							y = clampedY
							positionChanged = true
						}
					}
				}
			}
		}
	}

	visible, _, _ := islandProcIsWindowVisible.Call(hwnd)
	needsShow := wasHidden || visible == 0
	if needsShow || positionChanged || styleChanged || resizeStyleChanged || forceTopMost {
		flags := uintptr(islandSWPNoActivate)
		if !positionChanged {
			flags |= islandSWPNoMove | islandSWPNoSize
		}
		if styleChanged || resizeStyleChanged {
			flags |= islandSWPFrameChanged
		}
		if needsShow {
			flags |= islandSWPShowWindow
		}
		_, _, _ = islandProcSetWindowPos.Call(
			hwnd,
			islandHWNDTopMost,
			uintptr(x),
			uintptr(y),
			uintptr(width),
			uintptr(height),
			flags,
		)
	}
	if needsShow {
		_, _, _ = islandProcShowWindow.Call(hwnd, islandSWShowNoAct)
	}
}

func clampHorizontalIntoMonitor(x, width int32, mon islandRect) int32 {
	if x+width > mon.Right {
		x = mon.Right - width
	}
	if x < mon.Left {
		x = mon.Left
	}
	return x
}

func clampRectIntoWorkArea(x, y, width, height int32, work islandRect) (int32, int32) {
	if x+width > work.Right {
		x = work.Right - width
	}
	if x < work.Left {
		x = work.Left
	}
	if y+height > work.Bottom {
		y = work.Bottom - height
	}
	if y < work.Top {
		y = work.Top
	}
	return x, y
}

func applyIslandWindowPlacement(parentPID uint32) {
	parentHWND := findWindowForPID(parentPID)
	applyIslandWindowPlacementForParent(parentHWND, parentPID, true)
}

func applyIslandWindowPlacementForParent(parentHWND uintptr, parentPID uint32, forceTopMost bool) {
	hwnd := findIslandWindow()
	if hwnd == 0 {
		return
	}

	styleChanged, resizeStyleChanged := ensureIslandStylesAndBackdrop(hwnd)

	monitor := islandTargetMonitor(hwnd, parentHWND, parentPID)
	if monitor == 0 {
		return
	}
	if islandFullscreenWindow(hwnd, monitor, parentPID) {
		_, _, _ = islandProcShowWindow.Call(hwnd, islandSWHide)
		return
	}
	info := islandMonitorInfo{Size: uint32(unsafe.Sizeof(islandMonitorInfo{}))}
	ret, _, _ := islandProcGetMonitorInfo.Call(monitor, uintptr(unsafe.Pointer(&info)))
	if ret == 0 {
		return
	}

	var windowRect islandRect
	ret, _, _ = islandProcGetWindowRect.Call(hwnd, uintptr(unsafe.Pointer(&windowRect)))
	if ret == 0 {
		return
	}
	width := windowRect.Right - windowRect.Left
	height := windowRect.Bottom - windowRect.Top
	if width <= 0 || height <= 0 {
		return
	}

	dpi, _, _ := islandProcGetDPIForWindow.Call(hwnd)
	if dpi == 0 {
		dpi = 96
	}
	x := info.Monitor.Left + (info.Monitor.Right-info.Monitor.Left-width)/2
	y := info.Monitor.Top
	if !islandWindowDockTop() {
		margin := int32(islandPositionMarginDIP) * int32(dpi) / 96
		y = info.Monitor.Top + margin
	}

	visible, _, _ := islandProcIsWindowVisible.Call(hwnd)
	positionChanged := windowRect.Left != x || windowRect.Top != y
	if positionChanged || visible == 0 || styleChanged || resizeStyleChanged || forceTopMost {
		flags := uintptr(islandSWPNoActivate)
		if !positionChanged {
			flags |= islandSWPNoMove | islandSWPNoSize
		}
		if styleChanged || resizeStyleChanged {
			flags |= islandSWPFrameChanged
		}
		if visible == 0 {
			flags |= islandSWPShowWindow
		}
		_, _, _ = islandProcSetWindowPos.Call(
			hwnd,
			islandHWNDTopMost,
			uintptr(x),
			uintptr(y),
			uintptr(width),
			uintptr(height),
			flags,
		)
	}
	if visible == 0 {
		_, _, _ = islandProcShowWindow.Call(hwnd, islandSWShowNoAct)
	}
}

func roundIslandDIP(dip int32, dpi uintptr) int32 {
	if dpi == 0 {
		dpi = 96
	}
	return int32(math.Round(float64(dip) * float64(dpi) / 96.0))
}

type islandAccentPolicy struct {
	AccentState   uint32
	AccentFlags   uint32
	GradientColor uint32
	AnimationID   uint32
}

type islandWindowCompAttrData struct {
	Attrib uint32
	Data   uintptr
	Size   uintptr
}

func ensureIslandWindowBackdrop(hwnd uintptr) {
	islandWindowState.regionMu.Lock()
	if islandWindowState.backdrop == hwnd {
		islandWindowState.regionMu.Unlock()
		return
	}
	islandWindowState.backdrop = hwnd
	islandWindowState.regionMu.Unlock()

	// Disable any legacy Windows 10/11 BlurBehind accent policy so transparent pixels
	// remain 100% alpha=0 without frosted haloing near region bounds.
	if islandProcSetWinCompAttr.Find() == nil {
		accent := islandAccentPolicy{AccentState: 0}
		data := islandWindowCompAttrData{
			Attrib: 19, // WCA_ACCENT_POLICY
			Data:   uintptr(unsafe.Pointer(&accent)),
			Size:   unsafe.Sizeof(accent),
		}
		_, _, _ = islandProcSetWinCompAttr.Call(hwnd, uintptr(unsafe.Pointer(&data)))
	}

	// Strip Windows DWM non-client shadow, OS window rounding, and system backdrop so
	// transparent WebView2 DirectComposition renders the CSS glass card cleanly.
	ncPolicy := uint32(islandDWMNCRPDisabled)
	_, _, _ = islandProcDwmSetWindowAttr.Call(
		hwnd,
		uintptr(islandDWMANCRenderingPolicy),
		uintptr(unsafe.Pointer(&ncPolicy)),
		unsafe.Sizeof(ncPolicy),
	)
	cornerPref := uint32(islandDWMWCPDoNotRound)
	_, _, _ = islandProcDwmSetWindowAttr.Call(
		hwnd,
		uintptr(islandDWMWAWindowCornerPref),
		uintptr(unsafe.Pointer(&cornerPref)),
		unsafe.Sizeof(cornerPref),
	)
	backdropType := uint32(islandDWMSBTNone)
	result, _, _ := islandProcDwmSetWindowAttr.Call(
		hwnd,
		uintptr(islandDWMWASystemBackdropType),
		uintptr(unsafe.Pointer(&backdropType)),
		unsafe.Sizeof(backdropType),
	)
	if result == 0 {
		return
	}
	if uint32(result) == 0x80070057 {
		return
	}
	log.Printf("[nazmli] failed to configure Desktop Island DWM attributes (HRESULT 0x%08X)", uint32(result))
}

func startIslandRegionWatcher(ctx context.Context) {
	updateRegion := func() {
		hwnd := findIslandWindow()
		if hwnd == 0 {
			return
		}
		var windowRect islandRect
		ret, _, _ := islandProcGetWindowRect.Call(hwnd, uintptr(unsafe.Pointer(&windowRect)))
		if ret == 0 {
			return
		}
		width := windowRect.Right - windowRect.Left
		height := windowRect.Bottom - windowRect.Top
		if width <= 0 || height <= 0 {
			return
		}
		dpi, _, _ := islandProcGetDPIForWindow.Call(hwnd)
		if dpi == 0 {
			dpi = 96
		}
		ensureIslandWindowRegion(hwnd, width, height, dpi)
	}

	updateRegion()
	go func() {
		ticker := time.NewTicker(500 * time.Millisecond)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				updateRegion()
			}
		}
	}()
}

func setIslandWindowExpanded(expanded bool) error {
	hwnd := findIslandWindow()
	if hwnd == 0 {
		return fmt.Errorf("Desktop Island window is unavailable")
	}

	var windowRect islandRect
	ret, _, _ := islandProcGetWindowRect.Call(hwnd, uintptr(unsafe.Pointer(&windowRect)))
	if ret == 0 {
		return fmt.Errorf("failed to read Desktop Island window bounds")
	}
	width := windowRect.Right - windowRect.Left
	height := windowRect.Bottom - windowRect.Top
	if width <= 0 || height <= 0 {
		return fmt.Errorf("Desktop Island window has invalid bounds")
	}
	dpi, _, _ := islandProcGetDPIForWindow.Call(hwnd)
	if dpi == 0 {
		dpi = 96
	}
	return updateIslandWindowRegion(hwnd, width, height, dpi, &expanded, nil)
}

func setIslandWindowDockTop(dockTop bool) error {
	hwnd := findIslandWindow()
	if hwnd == 0 {
		islandWindowState.regionMu.Lock()
		islandWindowState.dockTop = dockTop
		islandWindowState.regionMu.Unlock()
		return nil
	}

	var windowRect islandRect
	ret, _, _ := islandProcGetWindowRect.Call(hwnd, uintptr(unsafe.Pointer(&windowRect)))
	if ret != 0 {
		width := windowRect.Right - windowRect.Left
		height := windowRect.Bottom - windowRect.Top
		if width > 0 && height > 0 {
			dpi, _, _ := islandProcGetDPIForWindow.Call(hwnd)
			if dpi == 0 {
				dpi = 96
			}
			_ = updateIslandWindowRegion(hwnd, width, height, dpi, nil, &dockTop)

			// Immediately align Y flush to the monitor top edge (or restore floating margin).
			monitor, _, _ := islandProcMonitorFromWindow.Call(hwnd, islandMonitorDefaultToNearest)
			if monitor != 0 {
				info := islandMonitorInfo{Size: uint32(unsafe.Sizeof(islandMonitorInfo{}))}
				if infoRet, _, _ := islandProcGetMonitorInfo.Call(monitor, uintptr(unsafe.Pointer(&info))); infoRet != 0 {
					targetX := windowRect.Left
					targetY := info.Monitor.Top
					if dockTop {
						targetX = clampHorizontalIntoMonitor(targetX, width, info.Monitor)
					} else {
						margin := int32(islandPositionMarginDIP) * int32(dpi) / 96
						if windowRect.Top < info.Monitor.Top+margin || !islandWindowWasMoved() {
							targetY = info.Monitor.Top + margin
						} else {
							targetY = windowRect.Top
						}
					}
					if targetX != windowRect.Left || targetY != windowRect.Top {
						_, _, _ = islandProcSetWindowPos.Call(
							hwnd,
							islandHWNDTopMost,
							uintptr(targetX),
							uintptr(targetY),
							0,
							0,
							islandSWPNoSize|islandSWPNoActivate,
						)
					}
				}
			}
			return nil
		}
	}

	islandWindowState.regionMu.Lock()
	islandWindowState.dockTop = dockTop
	islandWindowState.regionMu.Unlock()
	return nil
}

func islandWindowDockTop() bool {
	islandWindowState.regionMu.Lock()
	defer islandWindowState.regionMu.Unlock()
	return islandWindowState.dockTop
}

// startIslandNativeDrag tracks the OS cursor directly on Win32 (~125Hz) so dragging
// feels completely native and jitter-free without JS->Go IPC round-trips per frame.
func startIslandNativeDrag() {
	if !islandDragging.CompareAndSwap(false, true) {
		return
	}
	hwnd := findIslandWindow()
	if hwnd == 0 {
		islandDragging.Store(false)
		return
	}
	var startCursor islandPoint
	var startRect islandRect
	ret1, _, _ := islandProcGetCursorPos.Call(uintptr(unsafe.Pointer(&startCursor)))
	ret2, _, _ := islandProcGetWindowRect.Call(hwnd, uintptr(unsafe.Pointer(&startRect)))
	if ret1 == 0 || ret2 == 0 {
		islandDragging.Store(false)
		return
	}
	markIslandWindowMoved()
	width := startRect.Right - startRect.Left
	height := startRect.Bottom - startRect.Top

	go func() {
		defer islandDragging.Store(false)
		lastX := startRect.Left
		lastY := startRect.Top
		ticker := time.NewTicker(8 * time.Millisecond)
		defer ticker.Stop()

		for range ticker.C {
			state, _, _ := islandProcGetAsyncKeyState.Call(islandVKLeftButton)
			if state&0x8000 == 0 {
				return
			}
			var cur islandPoint
			if r, _, _ := islandProcGetCursorPos.Call(uintptr(unsafe.Pointer(&cur))); r == 0 {
				return
			}
			newX := startRect.Left + (cur.X - startCursor.X)
			newY := startRect.Top + (cur.Y - startCursor.Y)

			probe := islandRect{Left: newX, Top: newY, Right: newX + width, Bottom: newY + height}
			monitor, _, _ := islandProcMonitorFromRect.Call(
				uintptr(unsafe.Pointer(&probe)),
				islandMonitorDefaultToNearest,
			)
			if monitor != 0 {
				info := islandMonitorInfo{Size: uint32(unsafe.Sizeof(islandMonitorInfo{}))}
				if r, _, _ := islandProcGetMonitorInfo.Call(monitor, uintptr(unsafe.Pointer(&info))); r != 0 {
					if islandWindowDockTop() {
						// Slide strictly along the top bezel flush to y = monitor.Top.
						newX = clampHorizontalIntoMonitor(newX, width, info.Monitor)
						newY = info.Monitor.Top
					} else {
						newX, newY = clampRectIntoWorkArea(newX, newY, width, height, info.Work)
					}
				}
			}

			if newX != lastX || newY != lastY {
				lastX = newX
				lastY = newY
				_, _, _ = islandProcSetWindowPos.Call(
					hwnd,
					0,
					uintptr(newX),
					uintptr(newY),
					0,
					0,
					islandSWPNoSize|islandSWPNoZOrder|islandSWPNoActivate,
				)
			}
		}
	}()
}

func findIslandWindow() uintptr {
	title, err := syscall.UTF16PtrFromString(islandWindowTitle)
	if err != nil {
		return 0
	}
	hwnd, _, _ := islandUser32.NewProc("FindWindowW").Call(0, uintptr(unsafe.Pointer(title)))
	return hwnd
}

func islandTargetMonitor(islandHWND, parentHWND uintptr, parentPID uint32) uintptr {
	if islandWindowWasMoved() {
		monitor, _, _ := islandProcMonitorFromWindow.Call(islandHWND, islandMonitorDefaultToNearest)
		return monitor
	}
	if parentHWND != 0 {
		islandWindowState.regionMu.Lock()
		previousMonitor := islandWindowState.monitor
		islandWindowState.regionMu.Unlock()
		iconic, _, _ := islandProcIsIconic.Call(parentHWND)
		if iconic != 0 && previousMonitor != 0 {
			return previousMonitor
		}
		monitor, _, _ := islandProcMonitorFromWindow.Call(parentHWND, islandMonitorDefaultToNearest)
		if monitor != 0 {
			islandWindowState.regionMu.Lock()
			islandWindowState.monitor = monitor
			islandWindowState.regionMu.Unlock()
			return monitor
		}
	}
	monitor, _, _ := islandProcMonitorFromWindow.Call(islandHWND, islandMonitorDefaultToPrimary)
	return monitor
}

func markIslandWindowMoved() {
	islandWindowState.regionMu.Lock()
	islandWindowState.moved = true
	islandWindowState.regionMu.Unlock()
}

func islandWindowWasMoved() bool {
	islandWindowState.regionMu.Lock()
	defer islandWindowState.regionMu.Unlock()
	return islandWindowState.moved
}

func ensureIslandWindowRegion(hwnd uintptr, width, height int32, dpi uintptr) {
	if err := updateIslandWindowRegion(hwnd, width, height, dpi, nil, nil); err != nil {
		log.Printf("[nazmli] %v", err)
	}
}

func updateIslandWindowRegion(hwnd uintptr, width, height int32, dpi uintptr, expanded *bool, dockTop *bool) error {
	islandWindowState.regionMu.Lock()
	defer islandWindowState.regionMu.Unlock()
	isExpanded := islandWindowState.expanded
	if expanded != nil {
		isExpanded = *expanded
	}
	isDockTop := islandWindowState.dockTop
	if dockTop != nil {
		isDockTop = *dockTop
	}
	if islandWindowState.hwnd == hwnd &&
		islandWindowState.width == width &&
		islandWindowState.height == height &&
		islandWindowState.dpi == dpi &&
		islandWindowState.expanded == isExpanded &&
		islandWindowState.dockTop == isDockTop {
		return nil
	}

	if isExpanded {
		// Clear the GDI region while expanded without forcing a synchronous blank GDI
		// repaint so DirectComposition composites the expanded frame cleanly.
		_, _, _ = islandProcSetWindowRgn.Call(hwnd, 0, 0)
	} else if isDockTop {
		// Collapsed notch mode: flat top edge flush at y=0 with room on both sides
		// for concave top ears and soft bottom shadow (clicks outside pass through).
		pillWidth := roundIslandDIP(224, dpi)
		pillHeight := roundIslandDIP(52, dpi)
		earPadX := roundIslandDIP(36, dpi)
		padBottom := roundIslandDIP(30, dpi)

		regionW := pillWidth + earPadX*2
		left := (width - regionW) / 2
		if left < 0 {
			left = 0
		}
		right := left + regionW
		if right > width {
			right = width
		}
		bottom := pillHeight + padBottom
		if bottom > height {
			bottom = height
		}
		region, _, _ := islandProcCreateRectRgn.Call(
			uintptr(left),
			0,
			uintptr(right),
			uintptr(bottom),
		)
		if region == 0 {
			return fmt.Errorf("failed to create Desktop Island notch region")
		}
		result, _, _ := islandProcSetWindowRgn.Call(hwnd, region, 1)
		if result == 0 {
			_, _, _ = islandProcDeleteObject.Call(region)
			return fmt.Errorf("failed to set Desktop Island notch region")
		}
	} else {
		pillWidth := roundIslandDIP(224, dpi)
		pillHeight := roundIslandDIP(52, dpi)
		// Keep generous transparent clearance outside the pill's shadow and glow
		// so zero visible or semi-transparent pixels ever touch the 1-bit GDI boundary.
		padX := roundIslandDIP(28, dpi)
		padTop := roundIslandDIP(16, dpi)
		padBottom := roundIslandDIP(30, dpi)
		viewportTop := roundIslandDIP(16, dpi)

		regionW := pillWidth + padX*2
		regionH := pillHeight + padTop + padBottom
		left := (width - regionW) / 2
		if left < 0 {
			left = 0
		}
		top := viewportTop - padTop
		if top < 0 {
			top = 0
		}
		right := left + regionW
		if right > width {
			right = width
		}
		bottom := top + regionH
		if bottom > height {
			bottom = height
		}
		ellipse := bottom - top
		region, _, _ := islandProcCreateRoundRectRgn.Call(
			uintptr(left),
			uintptr(top),
			uintptr(right),
			uintptr(bottom),
			uintptr(ellipse),
			uintptr(ellipse),
		)
		if region == 0 {
			return fmt.Errorf("failed to create Desktop Island window region")
		}
		result, _, _ := islandProcSetWindowRgn.Call(hwnd, region, 1)
		if result == 0 {
			_, _, _ = islandProcDeleteObject.Call(region)
			return fmt.Errorf("failed to set Desktop Island window region")
		}
	}
	islandWindowState.hwnd = hwnd
	islandWindowState.width = width
	islandWindowState.height = height
	islandWindowState.dpi = dpi
	islandWindowState.expanded = isExpanded
	islandWindowState.dockTop = isDockTop
	return nil
}

func findWindowForPID(pid uint32) uintptr {
	if pid == 0 {
		return 0
	}
	islandEnumOnce.Do(func() {
		islandEnumCallback = syscall.NewCallback(func(hwnd uintptr, _ uintptr) uintptr {
			var windowPID uint32
			islandProcGetWindowThreadPID.Call(hwnd, uintptr(unsafe.Pointer(&windowPID)))
			if windowPID == islandEnumTarget {
				visible, _, _ := islandProcIsWindowVisible.Call(hwnd)
				if visible != 0 {
					islandEnumFound = hwnd
					return 0
				}
			}
			return 1
		})
	})

	islandEnumMu.Lock()
	defer islandEnumMu.Unlock()
	islandEnumTarget = pid
	islandEnumFound = 0
	_, _, _ = islandProcEnumWindows.Call(islandEnumCallback, 0)
	return islandEnumFound
}

func islandWindowClassName(hwnd uintptr) string {
	var buf [128]uint16
	n, _, _ := islandProcGetClassNameW.Call(hwnd, uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	if n == 0 {
		return ""
	}
	return syscall.UTF16ToString(buf[:n])
}

func isIslandIgnoredShellClass(className string) bool {
	switch className {
	case "Progman",
		"WorkerW",
		"Shell_TrayWnd",
		"Shell_SecondaryTrayWnd",
		"DV2ControlHost",
		"Windows.UI.Core.CoreWindow",
		"ForegroundStaging",
		"MultitaskingViewFrame",
		"XamlExplorerHostIslandWindow",
		"Shell_Dim":
		return true
	default:
		return false
	}
}

func islandFullscreenWindow(islandHWND, monitor uintptr, parentPID uint32) bool {
	foreground, _, _ := islandProcGetForeground.Call()
	if foreground == 0 || foreground == islandHWND {
		return false
	}
	visible, _, _ := islandProcIsWindowVisible.Call(foreground)
	if visible == 0 {
		return false
	}
	iconic, _, _ := islandProcIsIconic.Call(foreground)
	if iconic != 0 {
		return false
	}

	// Never hide the island when Nazmli itself is focused.
	var foregroundPID uint32
	islandProcGetWindowThreadPID.Call(foreground, uintptr(unsafe.Pointer(&foregroundPID)))
	if parentPID != 0 && foregroundPID == parentPID {
		return false
	}

	// Never hide on desktop (Win+D / clicking wallpaper), taskbar, Start Menu, Search, or Alt+Tab.
	if isIslandIgnoredShellClass(islandWindowClassName(foreground)) {
		return false
	}

	// Ignore normal titled/maximized windows (e.g., when taskbar is set to auto-hide)
	// and tool overlays that happen to span the monitor.
	exStyle, _, _ := islandProcGetWindowLongPtr.Call(foreground, islandGWLExStyle)
	if exStyle&islandWSExToolWindow != 0 {
		return false
	}
	style, _, _ := islandProcGetWindowLongPtr.Call(foreground, islandGWLStyle)
	if style&islandWSCaption == islandWSCaption {
		return false
	}

	foregroundMonitor, _, _ := islandProcMonitorFromWindow.Call(foreground, islandMonitorDefaultToNearest)
	if foregroundMonitor != monitor {
		return false
	}

	info := islandMonitorInfo{Size: uint32(unsafe.Sizeof(islandMonitorInfo{}))}
	ret, _, _ := islandProcGetMonitorInfo.Call(monitor, uintptr(unsafe.Pointer(&info)))
	if ret == 0 {
		return false
	}
	var foregroundRect islandRect
	ret, _, _ = islandProcGetWindowRect.Call(foreground, uintptr(unsafe.Pointer(&foregroundRect)))
	if ret == 0 {
		return false
	}
	const tolerance = 2
	return foregroundRect.Left <= info.Monitor.Left+tolerance &&
		foregroundRect.Top <= info.Monitor.Top+tolerance &&
		foregroundRect.Right >= info.Monitor.Right-tolerance &&
		foregroundRect.Bottom >= info.Monitor.Bottom-tolerance
}
