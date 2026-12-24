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
	user32               = syscall.NewLazyDLL("user32.dll")
	procSystemParameters = user32.NewProc("SystemParametersInfoW")
	procFindWindowW      = user32.NewProc("FindWindowW")
	procGetWindowLongPtr = user32.NewProc("GetWindowLongPtrW")
	procSetWindowLongPtr = user32.NewProc("SetWindowLongPtrW")
	procSetWindowPos     = user32.NewProc("SetWindowPos")
	procShowWindow       = user32.NewProc("ShowWindow")
)

const (
	spiGetWorkArea = 0x0030
	gwlExStyle     = -20
	wsExTopMost    = 0x00000008
	wsExToolWindow = 0x00000080
	wsExNoActivate = 0x08000000
	hwndTopMost    = ^uintptr(0) // -1
	swpNoActivate  = 0x0010
	swpShowWindow  = 0x0040
	swHide         = 0
	swShowNA       = 8

	popupWidth  = 396
	popupHeight = 232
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

	applyPopupWindowPlacement("Nazmli Notification")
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

// applyPopupWindowPlacement marks the popup window WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE
// and anchors it cleanly in the bottom-right work area (respecting taskbar position).
func applyPopupWindowPlacement(title string) {
	hwnd := findPopupHWND(title)
	if hwnd == 0 {
		return
	}
	exStyle, _, _ := procGetWindowLongPtr.Call(hwnd, uintptr(int32(gwlExStyle)))
	exStyle |= wsExTopMost | wsExToolWindow | wsExNoActivate
	_, _, _ = procSetWindowLongPtr.Call(hwnd, uintptr(int32(gwlExStyle)), exStyle)

	var rect winRect
	ret, _, _ := procSystemParameters.Call(spiGetWorkArea, 0, uintptr(unsafe.Pointer(&rect)), 0)
	if ret != 0 {
		x := rect.Right - popupWidth - popupMargin
		y := rect.Bottom - popupHeight - popupMargin
		_, _, _ = procSetWindowPos.Call(
			hwnd,
			hwndTopMost,
			uintptr(x),
			uintptr(y),
			uintptr(popupWidth),
			uintptr(popupHeight),
			swpNoActivate|swpShowWindow,
		)
	}
	_, _, _ = procShowWindow.Call(hwnd, swShowNA)
}
