//go:build windows

package main

import (
	"log"
	"os"
	"os/exec"
	"sync"
	"syscall"
	"unsafe"
)

var (
	user32                 = syscall.NewLazyDLL("user32.dll")
	popupDwmapi            = syscall.NewLazyDLL("dwmapi.dll")
	procSystemParameters   = user32.NewProc("SystemParametersInfoW")
	procFindWindowW        = user32.NewProc("FindWindowW")
	procGetWindowRect      = user32.NewProc("GetWindowRect")
	procGetWindowLongPtr   = user32.NewProc("GetWindowLongPtrW")
	procSetWindowLongPtr   = user32.NewProc("SetWindowLongPtrW")
	procSetWindowPos       = user32.NewProc("SetWindowPos")
	procShowWindow         = user32.NewProc("ShowWindow")
	popupProcDwmSetAttr    = popupDwmapi.NewProc("DwmSetWindowAttribute")
)

var popupWindowStyleState struct {
	mu   sync.Mutex
	hwnd uintptr
}

const (
	spiGetWorkArea  = 0x0030
	wsExTopMost     = 0x00000008
	wsExToolWindow  = 0x00000080
	wsExAppWindow   = 0x00040000
	wsExNoActivate  = 0x08000000
	hwndTopMost     = ^uintptr(0) // -1
	swpNoActivate   = 0x0010
	swpFrameChanged = 0x0020
	swpShowWindow   = 0x0040
	swHide          = 0
	swShowNA        = 8

	gwlExStyle = ^uintptr(19)

	popupDwmNCRenderingPolicy     = 2
	popupDwmNCRPDisabled          = 1
	popupDwmWindowCornerPref      = 33
	popupDwmCornerDoNotRound      = 1
	popupDwmSystemBackdropType    = 38
	popupDwmSystemBackdropNone    = 1

	popupMargin = 16
)

type winRect struct {
	Left, Top, Right, Bottom int32
}

// popupWindowHost manages a single borderless, always-on-top, non-activating
// helper window (`--popup`) anchored in the bottom-right corner above the taskbar,
// mimicking Telegram Desktop notifications without touching Windows Action Center.
type popupWindowHost struct {
	mu      sync.Mutex
	cmd     *exec.Cmd
	started bool
}

func newPopupWindowHost() *popupWindowHost {
	return &popupWindowHost{}
}

func (h *popupWindowHost) Show(ipcAddr string, ipcToken string, _ *DesktopPopupPayload, _ int) {
	h.mu.Lock()
	defer h.mu.Unlock()

	if !h.started || (h.cmd != nil && h.cmd.ProcessState != nil && h.cmd.ProcessState.Exited()) {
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
		)
		if err := cmd.Start(); err != nil {
			log.Printf("[nazmli] popup helper start error: %v", err)
			return
		}
		h.cmd = cmd
		h.started = true
	}

}

func (h *popupWindowHost) Hide() {
	hwnd := findPopupHWND("Nazmli Notification")
	if hwnd != 0 {
		_, _, _ = procShowWindow.Call(hwnd, swHide)
	}
}

func (h *popupWindowHost) Close() {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.cmd != nil && h.cmd.Process != nil {
		_ = h.cmd.Process.Kill()
	}
	h.started = false
}

func findPopupHWND(title string) uintptr {
	ptr, err := syscall.UTF16PtrFromString(title)
	if err != nil {
		return 0
	}
	hwnd, _, _ := procFindWindowW.Call(0, uintptr(unsafe.Pointer(ptr)))
	return hwnd
}

func stripPopupDwmChrome(hwnd uintptr) {
	popupWindowStyleState.mu.Lock()
	if popupWindowStyleState.hwnd == hwnd {
		popupWindowStyleState.mu.Unlock()
		return
	}
	popupWindowStyleState.hwnd = hwnd
	popupWindowStyleState.mu.Unlock()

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
}

// applyPopupWindowPlacement marks the popup window WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE
// and anchors it in the bottom-right work area after its content has rendered.
func applyPopupWindowPlacement(title string) {
	hwnd := findPopupHWND(title)
	if hwnd == 0 {
		return
	}
	exStyle, _, _ := procGetWindowLongPtr.Call(hwnd, gwlExStyle)
	exStyle = (exStyle &^ wsExAppWindow) | wsExTopMost | wsExToolWindow | wsExNoActivate
	_, _, _ = procSetWindowLongPtr.Call(hwnd, gwlExStyle, exStyle)
	stripPopupDwmChrome(hwnd)

	var workArea winRect
	ret, _, _ := procSystemParameters.Call(spiGetWorkArea, 0, uintptr(unsafe.Pointer(&workArea)), 0)
	if ret == 0 {
		return
	}
	var windowRect winRect
	ret, _, _ = procGetWindowRect.Call(hwnd, uintptr(unsafe.Pointer(&windowRect)))
	if ret == 0 {
		return
	}
	width := windowRect.Right - windowRect.Left
	height := windowRect.Bottom - windowRect.Top
	if width <= 0 || height <= 0 {
		return
	}
	x := workArea.Right - width - popupMargin
	y := workArea.Bottom - height - popupMargin
	_, _, _ = procSetWindowPos.Call(
		hwnd,
		hwndTopMost,
		uintptr(x),
		uintptr(y),
		uintptr(width),
		uintptr(height),
		swpNoActivate|swpFrameChanged|swpShowWindow,
	)
	_, _, _ = procShowWindow.Call(hwnd, swShowNA)
}
