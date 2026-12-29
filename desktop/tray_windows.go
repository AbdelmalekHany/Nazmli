//go:build windows

package main

import (
	"context"
	_ "embed"
	"os"
	"runtime"
	"sync"
	"syscall"
	"unsafe"

	wailsRuntime "github.com/wailsapp/wails/v2/pkg/runtime"
)

//go:embed build/windows/icon.ico
var trayIcon []byte

var trayState = struct {
	sync.Mutex
	ctx      context.Context
	hwnd     uintptr
	iconPath string
	cancel   context.CancelFunc
}{}

type trayNotifyIconData struct {
	Size             uint32
	Hwnd             uintptr
	ID               uint32
	Flags            uint32
	CallbackMessage  uint32
	HIcon            uintptr
	Tip              [128]uint16
	State            uint32
	StateMask        uint32
	Info             [256]uint16
	Union            [4]byte
	InfoTitle        [64]uint16
	InfoFlags        uint32
	GuidItem         [16]byte
	BalloonIcon      uintptr
}

var (
	trayUser32      = syscall.NewLazyDLL("user32.dll")
	trayShell32     = syscall.NewLazyDLL("shell32.dll")
	trayKernel32    = syscall.NewLazyDLL("kernel32.dll")
	trayGetModule   = trayKernel32.NewProc("GetModuleHandleW")
	trayLoadImage   = trayUser32.NewProc("LoadImageW")
	trayRegister    = trayUser32.NewProc("RegisterClassExW")
	trayCreate      = trayUser32.NewProc("CreateWindowExW")
	trayDestroy     = trayUser32.NewProc("DestroyWindow")
	trayPostQuit    = trayUser32.NewProc("PostQuitMessage")
	trayDefProc     = trayUser32.NewProc("DefWindowProcW")
	trayGetMessage  = trayUser32.NewProc("GetMessageW")
	trayDispatch    = trayUser32.NewProc("DispatchMessageW")
	trayCreateMenu  = trayUser32.NewProc("CreatePopupMenu")
	trayAppendMenu  = trayUser32.NewProc("AppendMenuW")
	trayTrackMenu   = trayUser32.NewProc("TrackPopupMenu")
	trayDestroyMenu = trayUser32.NewProc("DestroyMenu")
	trayGetCursor   = trayUser32.NewProc("GetCursorPos")
	trayForeground  = trayUser32.NewProc("SetForegroundWindow")
	trayNotify      = trayShell32.NewProc("Shell_NotifyIconW")
)

const (
	trayWMCreate = 1
	trayWMCommand = 0x0111
	trayWMDestroy = 0x0002
	trayWMUser = 0x0400
	trayWMCallback = trayWMUser + 1
	trayLButtonUp = 0x0202
	trayRButtonUp = 0x0205
	trayNIMAdd = 0x00000000
	trayNIMDelete = 0x00000002
	trayNIFMessage = 0x00000001
	trayNIFIcon = 0x00000002
	trayNIFTip = 0x00000004
	trayMenuOpen = 1001
	trayMenuQuit = 1002
)

type trayPoint struct {
	X int32
	Y int32
}

type trayWndClassEx struct {
	Size       uint32
	Style      uint32
	WndProc    uintptr
	ClsExtra   int32
	WndExtra   int32
	Instance   uintptr
	Icon       uintptr
	Cursor     uintptr
	Background uintptr
	MenuName   uintptr
	ClassName  uintptr
	IconSm     uintptr
}

func utf16Ptr(value string) *uint16 {
	ptr, _ := syscall.UTF16PtrFromString(value)
	return ptr
}

func trayWindowProc(hwnd uintptr, msg uint32, wparam, lparam uintptr) uintptr {
	if msg == trayWMCallback {
		switch lparam {
		case trayLButtonUp:
			trayState.Lock()
			ctx := trayState.ctx
			trayState.Unlock()
			if ctx != nil {
				wailsRuntime.WindowShow(ctx)
			}
		case trayRButtonUp:
			trayShowMenu(hwnd)
		}
		return 0
	}
	if msg == trayWMCommand {
		switch wparam & 0xffff {
		case trayMenuOpen:
			trayState.Lock()
			ctx := trayState.ctx
			trayState.Unlock()
			if ctx != nil {
				wailsRuntime.WindowShow(ctx)
			}
		case trayMenuQuit:
			trayState.Lock()
			ctx := trayState.ctx
			trayState.Unlock()
			if ctx != nil {
				wailsRuntime.Quit(ctx)
			}
		}
		return 0
	}
	if msg == trayWMDestroy {
		trayRemoveIcon(hwnd)
		trayPostQuit.Call(uintptr(0))
		return 0
	}
	ret, _, _ := trayDefProc.Call(hwnd, uintptr(msg), wparam, lparam)
	return ret
}

func trayShowMenu(hwnd uintptr) {
	menu, _, _ := trayCreateMenu.Call()
	if menu == 0 {
		return
	}
	openPtr := utf16Ptr("Open Nazmli")
	quitPtr := utf16Ptr("Quit Nazmli")
	trayAppendMenu.Call(menu, uintptr(0x00000000), trayMenuOpen, uintptr(unsafe.Pointer(openPtr)))
	trayAppendMenu.Call(menu, uintptr(0x00000800), uintptr(0), uintptr(0))
	trayAppendMenu.Call(menu, uintptr(0x00000000), trayMenuQuit, uintptr(unsafe.Pointer(quitPtr)))
	trayForeground.Call(hwnd)
	point := trayPoint{}
	trayGetCursor.Call(uintptr(unsafe.Pointer(&point)))
	trayTrackMenu.Call(menu, uintptr(0x0100), uintptr(uint32(point.X)), uintptr(uint32(point.Y)), 0, hwnd, 0)
	trayDestroyMenu.Call(menu)
}

func trayAddIcon(hwnd uintptr) {
	file, err := os.CreateTemp("", "nazmli-tray-*.ico")
	if err != nil {
		return
	}
	trayState.Lock()
	trayState.iconPath = file.Name()
	trayState.Unlock()
	if _, err = file.Write(trayIcon); err != nil {
		_ = file.Close()
		return
	}
	_ = file.Close()

	pathPtr, _ := syscall.UTF16PtrFromString(file.Name())
	icon, _, _ := trayLoadImage.Call(0, uintptr(unsafe.Pointer(pathPtr)), 1, 0, 0, 0x10|0x40)
	if icon == 0 {
		return
	}

	data := trayNotifyIconData{
		Size:             uint32(unsafe.Sizeof(trayNotifyIconData{})),
		Hwnd:             hwnd,
		ID:               100,
		Flags:            trayNIFMessage | trayNIFIcon | trayNIFTip,
		CallbackMessage:  trayWMCallback,
		HIcon:            icon,
		StateMask:        0,
		InfoFlags:        0,
	}
	tip, _ := syscall.UTF16FromString("Nazmli")
	copy(data.Tip[:], tip)
	trayNotify.Call(trayNIMAdd, uintptr(unsafe.Pointer(&data)))
}

func trayRemoveIcon(hwnd uintptr) {
	data := trayNotifyIconData{
		Size: uint32(unsafe.Sizeof(trayNotifyIconData{})),
		Hwnd: hwnd,
		ID:   100,
	}
	trayNotify.Call(trayNIMDelete, uintptr(unsafe.Pointer(&data)))
	trayState.Lock()
	path := trayState.iconPath
	trayState.iconPath = ""
	trayState.Unlock()
	if path != "" {
		_ = os.Remove(path)
	}
}

func startSystemTray(ctx context.Context) {
	trayState.Lock()
	if trayState.ctx != nil {
		trayState.Unlock()
		return
	}
	trayCtx, cancel := context.WithCancel(ctx)
	trayState.ctx = trayCtx
	trayState.cancel = cancel
	trayState.Unlock()

	go func() {
		runtime.LockOSThread()
		defer runtime.UnlockOSThread()

		instance, _, _ := trayGetModule.Call(0)
		className := utf16Ptr("NazmliTrayWindow")
		windowName := utf16Ptr("")
		callback := windowsCallback(trayWindowProc)
		class := trayWndClassEx{
			Size:      uint32(unsafe.Sizeof(trayWndClassEx{})),
			WndProc:   callback,
			Instance:  instance,
			ClassName: uintptr(unsafe.Pointer(className)),
		}
		trayRegister.Call(uintptr(unsafe.Pointer(&class)))
		hwnd, _, _ := trayCreate.Call(
			0,
			uintptr(unsafe.Pointer(className)),
			uintptr(unsafe.Pointer(windowName)),
			0,
			0, 0, 0, 0,
			0, 0, instance, 0,
		)
		if hwnd == 0 {
			return
		}
		trayState.Lock()
		trayState.hwnd = hwnd
		trayState.Unlock()
		trayAddIcon(hwnd)

		message := struct {
			Hwnd uintptr
			Message uint32
			WParam uintptr
			LParam uintptr
			Time uint32
			X int32
			Y int32
		}{}
		for {
			result, _, _ := trayGetMessage.Call(uintptr(unsafe.Pointer(&message)), 0, 0, 0)
			if result == 0 {
				break
			}
			trayDispatch.Call(uintptr(unsafe.Pointer(&message)))
		}
	}()
}

func windowsCallback(proc func(uintptr, uint32, uintptr, uintptr) uintptr) uintptr {
	return syscall.NewCallback(proc)
}

func stopSystemTray() {
	trayState.Lock()
	hwnd := trayState.hwnd
	cancel := trayState.cancel
	trayState.ctx = nil
	trayState.cancel = nil
	trayState.Unlock()
	if cancel != nil {
		cancel()
	}
	if hwnd != 0 {
		trayDestroy.Call(hwnd)
	}
}
