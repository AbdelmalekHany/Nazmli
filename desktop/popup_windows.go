//go:build windows

package main

import (
	"fmt"
	"log"
	"math"
	"os"
	"os/exec"
	"sync"
	"syscall"
	"unsafe"
)

var (
	user32                       = syscall.NewLazyDLL("user32.dll")
	popupDwmapi                  = syscall.NewLazyDLL("dwmapi.dll")
	procFindWindowW              = user32.NewProc("FindWindowW")
	procGetWindowRect            = user32.NewProc("GetWindowRect")
	procGetWindowLongPtr         = user32.NewProc("GetWindowLongPtrW")
	procSetWindowLongPtr         = user32.NewProc("SetWindowLongPtrW")
	procSetWindowPos             = user32.NewProc("SetWindowPos")
	procShowWindow               = user32.NewProc("ShowWindow")
	procIsIconicPopup            = user32.NewProc("IsIconic")
	procMonitorFromWindowPopup   = user32.NewProc("MonitorFromWindow")
	procMonitorFromPointPopup    = user32.NewProc("MonitorFromPoint")
	procGetMonitorInfoPopup      = user32.NewProc("GetMonitorInfoW")
	procGetDpiForWindowPopup     = user32.NewProc("GetDpiForWindow")
	procGetCursorPosPopup        = user32.NewProc("GetCursorPos")
	procSetWinCompAttrPopup      = user32.NewProc("SetWindowCompositionAttribute")
	popupProcDwmSetAttr          = popupDwmapi.NewProc("DwmSetWindowAttribute")
)

var popupWindowStyleState struct {
	mu   sync.Mutex
	hwnd uintptr
}

const (
	wsExTopMost     = 0x00000008
	wsExToolWindow  = 0x00000080
	wsExAppWindow   = 0x00040000
	wsExNoActivate  = 0x08000000
	wsThickFrame    = 0x00040000
	hwndTopMost     = ^uintptr(0) // -1
	swpNoActivate   = 0x0010
	swpFrameChanged = 0x0020
	swpShowWindow   = 0x0040
	swHide          = 0
	swShowNA        = 8

	gwlExStyle = ^uintptr(19)
	gwlStyle   = ^uintptr(15)

	popupDwmNCRenderingPolicy  = 2
	popupDwmNCRPDisabled       = 1
	popupDwmWindowCornerPref   = 33
	popupDwmCornerDoNotRound   = 1
	popupDwmSystemBackdropType = 38
	popupDwmSystemBackdropNone = 1

	popupMonitorDefaultToPrimary = 1
	popupMonitorDefaultToNearest = 2

	popupWidthDIP     = 396
	popupMinHeightDIP = 80
	popupMaxHeightDIP = 480
	popupMarginDIP    = 16
)

type popupRect struct {
	Left, Top, Right, Bottom int32
}

type popupPoint struct {
	X, Y int32
}

type popupMonitorInfo struct {
	Size    uint32
	Monitor popupRect
	Work    popupRect
	Flags   uint32
}

type popupAccentPolicy struct {
	AccentState   uint32
	AccentFlags   uint32
	GradientColor uint32
	AnimationID   uint32
}

type popupWindowCompAttrData struct {
	Attrib uint32
	Data   uintptr
	Size   uintptr
}

// popupWindowHost manages a single borderless, always-on-top, non-activating
// helper window (`--popup`) anchored in the bottom-right work area above the taskbar,
// mimicking Telegram Desktop notifications without touching Windows Action Center.
type popupWindowHost struct {
	mu      sync.Mutex
	cmd     *exec.Cmd
	started bool
}

func newPopupWindowHost() *popupWindowHost {
	return &popupWindowHost{}
}

func (h *popupWindowHost) Running() bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.started && h.cmd != nil
}

// Warm pre-launches the hidden `--popup` WebView2 helper process so the very first
// notification renders immediately without cold-start latency.
func (h *popupWindowHost) Warm(ipcAddr string, ipcToken string, parentPID uint32) {
	if ipcAddr == "" || ipcToken == "" {
		return
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	h.ensureStartedLocked(ipcAddr, ipcToken, parentPID)
}

func (h *popupWindowHost) Show(ipcAddr string, ipcToken string, parentPID uint32, _ *DesktopPopupPayload, _ int) {
	if ipcAddr == "" || ipcToken == "" {
		log.Printf("[nazmli] popup helper skipped: IPC not ready")
		return
	}

	h.mu.Lock()
	h.ensureStartedLocked(ipcAddr, ipcToken, parentPID)
	h.mu.Unlock()
}

func (h *popupWindowHost) ensureStartedLocked(ipcAddr string, ipcToken string, parentPID uint32) {
	if h.started && h.cmd != nil {
		return
	}
	exe, err := os.Executable()
	if err != nil {
		log.Printf("[nazmli] popup helper exe error: %v", err)
		return
	}
	cmd := exec.Command(exe, "--popup")
	cmd.Env = append(
		os.Environ(),
		"NAZMLI_POPUP_ADDR="+ipcAddr,
		"NAZMLI_POPUP_TOKEN="+ipcToken,
		fmt.Sprintf("NAZMLI_MAIN_PID=%d", parentPID),
	)
	if err := cmd.Start(); err != nil {
		log.Printf("[nazmli] popup helper start error: %v", err)
		return
	}
	h.cmd = cmd
	h.started = true
	popupWindowStyleState.mu.Lock()
	popupWindowStyleState.hwnd = 0
	popupWindowStyleState.mu.Unlock()

	go func(c *exec.Cmd) {
		_ = c.Wait()
		h.mu.Lock()
		if h.cmd == c {
			h.cmd = nil
			h.started = false
		}
		h.mu.Unlock()
		popupWindowStyleState.mu.Lock()
		popupWindowStyleState.hwnd = 0
		popupWindowStyleState.mu.Unlock()
	}(cmd)
}

func (h *popupWindowHost) Hide() {
	hidePopupWindow("Nazmli Notification")
}

func (h *popupWindowHost) Close() {
	h.mu.Lock()
	cmd := h.cmd
	h.cmd = nil
	h.started = false
	h.mu.Unlock()
	if cmd != nil && cmd.Process != nil {
		_ = cmd.Process.Kill()
	}
}

func findPopupHWND(title string) uintptr {
	ptr, err := syscall.UTF16PtrFromString(title)
	if err != nil {
		return 0
	}
	hwnd, _, _ := procFindWindowW.Call(0, uintptr(unsafe.Pointer(ptr)))
	return hwnd
}

func hidePopupWindow(title string) {
	hwnd := findPopupHWND(title)
	if hwnd != 0 {
		_, _, _ = procShowWindow.Call(hwnd, swHide)
	}
}

func roundPopupDIP(dip int32, dpi uintptr) int32 {
	if dpi == 0 {
		dpi = 96
	}
	return int32(math.Round(float64(dip) * float64(dpi) / 96.0))
}

func stripPopupDwmChrome(hwnd uintptr) bool {
	popupWindowStyleState.mu.Lock()
	if popupWindowStyleState.hwnd == hwnd {
		popupWindowStyleState.mu.Unlock()
		return false
	}
	popupWindowStyleState.hwnd = hwnd
	popupWindowStyleState.mu.Unlock()

	// Disable any legacy Windows 10/11 BlurBehind accent policy so transparent pixels
	// remain fully transparent with zero white edge haloing.
	if procSetWinCompAttrPopup.Find() == nil {
		accent := popupAccentPolicy{AccentState: 0}
		data := popupWindowCompAttrData{
			Attrib: 19, // WCA_ACCENT_POLICY
			Data:   uintptr(unsafe.Pointer(&accent)),
			Size:   unsafe.Sizeof(accent),
		}
		_, _, _ = procSetWinCompAttrPopup.Call(hwnd, uintptr(unsafe.Pointer(&data)))
	}

	// Disable Windows DWM non-client drop shadow, OS corner rounding, and system backdrop
	// so the frameless transparent WebView2 popup renders only the card itself.
	ncPolicy := uint32(popupDwmNCRPDisabled)
	_, _, _ = popupProcDwmSetAttr.Call(
		hwnd,
		uintptr(popupDwmNCRenderingPolicy),
		uintptr(unsafe.Pointer(&ncPolicy)),
		unsafe.Sizeof(ncPolicy),
	)
	cornerPref := uint32(popupDwmCornerDoNotRound)
	_, _, _ = popupProcDwmSetAttr.Call(
		hwnd,
		uintptr(popupDwmWindowCornerPref),
		uintptr(unsafe.Pointer(&cornerPref)),
		unsafe.Sizeof(cornerPref),
	)
	backdropType := uint32(popupDwmSystemBackdropNone)
	_, _, _ = popupProcDwmSetAttr.Call(
		hwnd,
		uintptr(popupDwmSystemBackdropType),
		uintptr(unsafe.Pointer(&backdropType)),
		unsafe.Sizeof(backdropType),
	)
	return true
}

func resolvePopupWorkArea(hwnd uintptr) (popupRect, bool) {
	var monitor uintptr
	// Prefer the monitor holding the main Nazmli window (when visible & not minimized).
	if mainPIDStr := os.Getenv("NAZMLI_MAIN_PID"); mainPIDStr != "" {
		var pid uint32
		if _, err := fmt.Sscanf(mainPIDStr, "%d", &pid); err == nil && pid != 0 {
			if mainHWND := findWindowForPID(pid); mainHWND != 0 {
				iconic, _, _ := procIsIconicPopup.Call(mainHWND)
				if iconic == 0 {
					monitor, _, _ = procMonitorFromWindowPopup.Call(mainHWND, popupMonitorDefaultToNearest)
				}
			}
		}
	}
	// Fall back to the monitor where the user's cursor currently is.
	if monitor == 0 {
		var pt popupPoint
		if r, _, _ := procGetCursorPosPopup.Call(uintptr(unsafe.Pointer(&pt))); r != 0 {
			// On 64-bit Windows MonitorFromPoint takes POINT by value packed into one register.
			packed := uintptr(uint32(pt.X)) | (uintptr(uint32(pt.Y)) << 32)
			monitor, _, _ = procMonitorFromPointPopup.Call(packed, popupMonitorDefaultToNearest)
		}
	}
	if monitor == 0 {
		monitor, _, _ = procMonitorFromWindowPopup.Call(hwnd, popupMonitorDefaultToPrimary)
	}
	if monitor == 0 {
		return popupRect{}, false
	}
	info := popupMonitorInfo{Size: uint32(unsafe.Sizeof(popupMonitorInfo{}))}
	if r, _, _ := procGetMonitorInfoPopup.Call(monitor, uintptr(unsafe.Pointer(&info))); r == 0 {
		return popupRect{}, false
	}
	return info.Work, true
}

// applyPopupWindowPlacement enforces topmost/tool/no-activate styles, strips DWM chrome,
// scales size & margin for the monitor DPI, and anchors the popup inside the active work area.
func applyPopupWindowPlacement(title string, desiredHeightDIP int) bool {
	hwnd := findPopupHWND(title)
	if hwnd == 0 {
		return false
	}

	exStyle, _, _ := procGetWindowLongPtr.Call(hwnd, gwlExStyle)
	desiredExStyle := (exStyle &^ wsExAppWindow) | wsExTopMost | wsExToolWindow | wsExNoActivate
	styleChanged := exStyle != desiredExStyle
	if styleChanged {
		_, _, _ = procSetWindowLongPtr.Call(hwnd, gwlExStyle, desiredExStyle)
	}

	style, _, _ := procGetWindowLongPtr.Call(hwnd, gwlStyle)
	if style&wsThickFrame != 0 {
		_, _, _ = procSetWindowLongPtr.Call(hwnd, gwlStyle, style&^wsThickFrame)
		styleChanged = true
	}

	if stripPopupDwmChrome(hwnd) {
		styleChanged = true
	}

	workArea, ok := resolvePopupWorkArea(hwnd)
	if !ok {
		return false
	}

	dpi, _, _ := procGetDpiForWindowPopup.Call(hwnd)
	if dpi == 0 {
		dpi = 96
	}

	var windowRect popupRect
	ret, _, _ := procGetWindowRect.Call(hwnd, uintptr(unsafe.Pointer(&windowRect)))
	width := roundPopupDIP(popupWidthDIP, dpi)
	height := int32(0)
	if desiredHeightDIP > 0 {
		clampedDIP := int32(desiredHeightDIP)
		if clampedDIP < popupMinHeightDIP {
			clampedDIP = popupMinHeightDIP
		}
		if clampedDIP > popupMaxHeightDIP {
			clampedDIP = popupMaxHeightDIP
		}
		height = roundPopupDIP(clampedDIP, dpi)
	} else if ret != 0 {
		height = windowRect.Bottom - windowRect.Top
	}
	if height <= 0 {
		height = roundPopupDIP(132, dpi)
	}

	margin := roundPopupDIP(popupMarginDIP, dpi)
	x := workArea.Right - width - margin
	y := workArea.Bottom - height - margin
	if x < workArea.Left {
		x = workArea.Left
	}
	if y < workArea.Top {
		y = workArea.Top
	}

	flags := uintptr(swpNoActivate | swpShowWindow)
	if styleChanged {
		flags |= swpFrameChanged
	}
	_, _, _ = procSetWindowPos.Call(
		hwnd,
		hwndTopMost,
		uintptr(x),
		uintptr(y),
		uintptr(width),
		uintptr(height),
		flags,
	)
	_, _, _ = procShowWindow.Call(hwnd, swShowNA)
	return true
}
