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
	"syscall"
	"time"
	"unsafe"
)

var (
	islandUser32                 = syscall.NewLazyDLL("user32.dll")
	islandGdi32                  = syscall.NewLazyDLL("gdi32.dll")
	islandDwmapi                 = syscall.NewLazyDLL("dwmapi.dll")
	islandProcEnumWindows        = islandUser32.NewProc("EnumWindows")
	islandProcGetWindowRect      = islandUser32.NewProc("GetWindowRect")
	islandProcGetWindowLongPtr   = islandUser32.NewProc("GetWindowLongPtrW")
	islandProcSetWindowLongPtr   = islandUser32.NewProc("SetWindowLongPtrW")
	islandProcSetWindowPos       = islandUser32.NewProc("SetWindowPos")
	islandProcShowWindow         = islandUser32.NewProc("ShowWindow")
	islandProcGetWindowThreadPID = islandUser32.NewProc("GetWindowThreadProcessId")
	islandProcIsWindowVisible    = islandUser32.NewProc("IsWindowVisible")
	islandProcIsIconic           = islandUser32.NewProc("IsIconic")
	islandProcGetForeground      = islandUser32.NewProc("GetForegroundWindow")
	islandProcMonitorFromWindow  = islandUser32.NewProc("MonitorFromWindow")
	islandProcGetMonitorInfo     = islandUser32.NewProc("GetMonitorInfoW")
	islandProcGetDPIForWindow    = islandUser32.NewProc("GetDpiForWindow")
	islandProcCreateRoundRectRgn = islandGdi32.NewProc("CreateRoundRectRgn")
	islandProcDeleteObject       = islandGdi32.NewProc("DeleteObject")
	islandProcSetWindowRgn       = islandUser32.NewProc("SetWindowRgn")
	islandProcSetWinCompAttr     = islandUser32.NewProc("SetWindowCompositionAttribute")
	islandProcDwmSetWindowAttr   = islandDwmapi.NewProc("DwmSetWindowAttribute")
)

var islandWindowState struct {
	regionMu sync.Mutex
	hwnd     uintptr
	width    int32
	height   int32
	dpi      uintptr
	expanded bool
	monitor  uintptr
	backdrop uintptr
	moved    bool
}

const (
	islandWindowTitle = "Nazmli Desktop Island"

	islandWSExTopMost    = 0x00000008
	islandWSExToolWindow = 0x00000080
	islandWSExNoActivate = 0x08000000
	islandWSExAppWindow  = 0x00040000
	islandWSThickFrame   = 0x00040000
	islandGWLExStyle     = ^uintptr(19)
	islandGWLStyle       = ^uintptr(15)
	islandHWNDTopMost    = ^uintptr(0)

	islandSWHide          = 0
	islandSWShowNoAct     = 8
	islandSWPNoActivate   = 0x0010
	islandSWPFrameChanged = 0x0020
	islandSWPShowWindow   = 0x0040

	islandDWMANCRenderingPolicy  = 2
	islandDWMNCRPDisabled        = 1
	islandDWMWAWindowCornerPref  = 33
	islandDWMWCPDoNotRound       = 1
	islandDWMWASystemBackdropType = 38
	islandDWMSBTNone              = 1

	islandMonitorDefaultToPrimary = 1
	islandMonitorDefaultToNearest = 2
	islandPositionMarginDIP       = 6
)

type islandWindowHost struct {
	mu  sync.Mutex
	cmd *exec.Cmd
}

type islandRect struct {
	Left, Top, Right, Bottom int32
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
	if h.cmd != nil {
		h.mu.Unlock()
		return
	}
	exe, err := os.Executable()
	if err != nil {
		h.mu.Unlock()
		log.Printf("[nazmli] island helper exe error: %v", err)
		return
	}
	cmd := exec.Command(exe, "--island")
	cmd.Env = append(
		os.Environ(),
		"NAZMLI_ISLAND_ADDR="+addr,
		"NAZMLI_ISLAND_TOKEN="+token,
		fmt.Sprintf("NAZMLI_MAIN_PID=%d", parentPID),
	)
	if err := cmd.Start(); err != nil {
		h.mu.Unlock()
		log.Printf("[nazmli] island helper start error: %v", err)
		return
	}
	h.cmd = cmd
	h.mu.Unlock()

	go func() {
		err := cmd.Wait()
		h.mu.Lock()
		if h.cmd == cmd {
			h.cmd = nil
			if err != nil && !errors.Is(err, os.ErrProcessDone) {
				log.Printf("[nazmli] island helper stopped: %v", err)
			}
		}
		h.mu.Unlock()
	}()
}

func (h *islandWindowHost) Running() bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.cmd != nil
}

func (h *islandWindowHost) Close() {
	h.mu.Lock()
	cmd := h.cmd
	h.cmd = nil
	h.mu.Unlock()
	if cmd != nil && cmd.Process != nil {
		if err := cmd.Process.Kill(); err != nil && !errors.Is(err, os.ErrProcessDone) {
			log.Printf("[nazmli] failed to stop Desktop Island helper: %v", err)
		}
	}
}

func startIslandWindowWatcher(ctx context.Context, parentPID uint32) {
	go func() {
		ticker := time.NewTicker(500 * time.Millisecond)
		defer ticker.Stop()

		parentHWND := uintptr(0)
		hidden := false
		for {
			if parentHWND == 0 && parentPID != 0 {
				parentHWND = findWindowForPID(parentPID)
			}
			hwnd := findIslandWindow()
			if hwnd != 0 {
				monitor := islandTargetMonitor(hwnd, parentHWND, parentPID)
				if islandFullscreenWindow(hwnd, monitor) {
					if !hidden {
						_, _, _ = islandProcShowWindow.Call(hwnd, islandSWHide)
						hidden = true
					}
				} else {
					if islandWindowWasMoved() {
						if hidden {
							_, _, _ = islandProcShowWindow.Call(hwnd, islandSWShowNoAct)
						}
					} else {
						applyIslandWindowPlacementForParent(parentHWND, parentPID)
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

func applyIslandWindowPlacement(parentPID uint32) {
	parentHWND := findWindowForPID(parentPID)
	applyIslandWindowPlacementForParent(parentHWND, parentPID)
}

func applyIslandWindowPlacementForParent(parentHWND uintptr, parentPID uint32) {
	hwnd := findIslandWindow()
	if hwnd == 0 {
		return
	}

	exStyle, _, _ := islandProcGetWindowLongPtr.Call(hwnd, islandGWLExStyle)
	requiredStyle := uintptr(islandWSExTopMost | islandWSExToolWindow | islandWSExNoActivate)
	desiredStyle := (exStyle | requiredStyle) &^ uintptr(islandWSExAppWindow)
	styleChanged := exStyle != desiredStyle
	if styleChanged {
		_, _, _ = islandProcSetWindowLongPtr.Call(hwnd, islandGWLExStyle, desiredStyle)
	}
	windowStyle, _, _ := islandProcGetWindowLongPtr.Call(hwnd, islandGWLStyle)
	resizeStyleChanged := windowStyle&islandWSThickFrame != 0
	if resizeStyleChanged {
		_, _, _ = islandProcSetWindowLongPtr.Call(hwnd, islandGWLStyle, windowStyle&^islandWSThickFrame)
	}
	ensureIslandWindowBackdrop(hwnd)

	monitor := islandTargetMonitor(hwnd, parentHWND, parentPID)
	if monitor == 0 {
		return
	}
	if islandFullscreenWindow(hwnd, monitor) {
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
	margin := int32(islandPositionMarginDIP) * int32(dpi) / 96
	x := info.Monitor.Left + (info.Monitor.Right-info.Monitor.Left-width)/2
	y := info.Monitor.Top + margin

	visible, _, _ := islandProcIsWindowVisible.Call(hwnd)
	positionChanged := windowRect.Left != x || windowRect.Top != y
	if positionChanged || visible == 0 || styleChanged {
		flags := uintptr(islandSWPNoActivate)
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
	return updateIslandWindowRegion(hwnd, width, height, dpi, &expanded)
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
	if err := updateIslandWindowRegion(hwnd, width, height, dpi, nil); err != nil {
		log.Printf("[nazmli] %v", err)
	}
}

func updateIslandWindowRegion(hwnd uintptr, width, height int32, dpi uintptr, expanded *bool) error {
	islandWindowState.regionMu.Lock()
	defer islandWindowState.regionMu.Unlock()
	isExpanded := islandWindowState.expanded
	if expanded != nil {
		isExpanded = *expanded
	}
	if islandWindowState.hwnd == hwnd &&
		islandWindowState.width == width &&
		islandWindowState.height == height &&
		islandWindowState.dpi == dpi &&
		islandWindowState.expanded == isExpanded {
		return nil
	}

	if isExpanded {
		// Clear the GDI region while expanded so DirectComposition composites
		// all 20px rounded corners and soft shadows without 1-bit edge clipping.
		_, _, _ = islandProcSetWindowRgn.Call(hwnd, 0, 1)
	} else {
		pillWidth := roundIslandDIP(168, dpi)
		pillHeight := roundIslandDIP(52, dpi)
		// Keep generous transparent clearance outside the pill's shadow and glow
		// so zero visible or semi-transparent pixels ever touch the 1-bit GDI boundary.
		padX := roundIslandDIP(24, dpi)
		padTop := roundIslandDIP(16, dpi)
		padBottom := roundIslandDIP(26, dpi)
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
	return nil
}

func findWindowForPID(pid uint32) uintptr {
	var found uintptr
	callback := syscall.NewCallback(func(hwnd uintptr, _ uintptr) uintptr {
		var windowPID uint32
		islandProcGetWindowThreadPID.Call(hwnd, uintptr(unsafe.Pointer(&windowPID)))
		if windowPID == pid {
			visible, _, _ := islandProcIsWindowVisible.Call(hwnd)
			if visible != 0 {
				found = hwnd
				return 0
			}
		}
		return 1
	})
	_, _, _ = islandProcEnumWindows.Call(callback, 0)
	return found
}

func islandFullscreenWindow(islandHWND, monitor uintptr) bool {
	foreground, _, _ := islandProcGetForeground.Call()
	if foreground == 0 || foreground == islandHWND {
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
