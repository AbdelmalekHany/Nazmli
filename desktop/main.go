package main

import (
	"bytes"
	"context"
	"embed"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"time"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
	wailsRuntime "github.com/wailsapp/wails/v2/pkg/runtime"
)

//go:embed all:dist
var assets embed.FS

// PopupBridge serves the lightweight standalone `--popup` Wails window over
// authenticated 127.0.0.1 loopback IPC connected to the main Nazmli process.
type PopupBridge struct {
	ctx   context.Context
	addr  string
	token string
	hc    *http.Client
}

func NewPopupBridge() *PopupBridge {
	return &PopupBridge{
		addr:  os.Getenv("NAZMLI_POPUP_ADDR"),
		token: os.Getenv("NAZMLI_POPUP_TOKEN"),
		hc:    &http.Client{Timeout: 2 * time.Second},
	}
}

func (p *PopupBridge) startup(ctx context.Context) {
	p.ctx = ctx
	go p.pollState()
}

func (p *PopupBridge) GetActivePopup() string {
	if p.addr == "" {
		return `{"active":null,"waitingCount":0}`
	}
	req, err := http.NewRequest(http.MethodGet, fmt.Sprintf("http://%s/popup/state", p.addr), nil)
	if err != nil {
		return `{"active":null,"waitingCount":0}`
	}
	req.Header.Set("X-Nazmli-Token", p.token)
	resp, err := p.hc.Do(req)
	if err != nil {
		return `{"active":null,"waitingCount":0}`
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(resp.Body)
	return string(body)
}

func (p *PopupBridge) postIPC(path string, payload any) {
	if p.addr == "" {
		return
	}
	raw, _ := json.Marshal(payload)
	req, err := http.NewRequest(http.MethodPost, fmt.Sprintf("http://%s%s", p.addr, path), bytes.NewReader(raw))
	if err != nil {
		return
	}
	req.Header.Set("X-Nazmli-Token", p.token)
	req.Header.Set("Content-Type", "application/json")
	resp, err := p.hc.Do(req)
	if err == nil {
		_ = resp.Body.Close()
	}
}

func (p *PopupBridge) PopupDismissed(id string) {
	p.postIPC("/popup/dismiss", map[string]string{"id": id})
}

func (p *PopupBridge) PopupAction(id string, actionID string) {
	p.postIPC("/popup/action", map[string]string{"id": id, "actionId": actionID})
}

func (p *PopupBridge) ClearNotificationQueue() {
	p.postIPC("/popup/clear", map[string]any{})
}

func (p *PopupBridge) ResizePopup(height int) {
	if p.ctx == nil {
		return
	}
	if height < 80 {
		height = 80
	}
	if height > 480 {
		height = 480
	}
	wailsRuntime.WindowSetSize(p.ctx, 396, height)
	time.AfterFunc(100*time.Millisecond, func() {
		applyPopupWindowPlacement("Nazmli Notification")
	})
}

func (p *PopupBridge) pollState() {
	ticker := time.NewTicker(120 * time.Millisecond)
	defer ticker.Stop()
	last := ""
	for range ticker.C {
		cur := p.GetActivePopup()
		if cur == last {
			continue
		}
		last = cur
		if p.ctx != nil {
			wailsRuntime.EventsEmit(p.ctx, "nazmli:popup:state", cur)
		}
	}
}

func desktopDevMode() bool {
	return os.Getenv("NAZMLI_DESKTOP_DEV") == "1"
}

func webviewUserDataPath(profile string) string {
	if !desktopDevMode() {
		return ""
	}
	configDir, err := os.UserConfigDir()
	if err != nil {
		log.Fatalf("failed to locate development WebView2 data directory: %v", err)
	}
	path := filepath.Join(configDir, "Nazmli-Dev", "WebView2", profile)
	if err := os.MkdirAll(path, 0o700); err != nil {
		log.Fatalf("failed to create development WebView2 data directory: %v", err)
	}
	return path
}

func main() {
	// Independent borderless Desktop Island window backed by the main app's IPC.
	for _, arg := range os.Args[1:] {
		if arg == "--island" {
			bridge := NewDesktopIslandBridge()
			err := wails.Run(&options.App{
				Title:       "Nazmli Desktop Island",
				Width:       444,
				Height:      332,
				MinWidth:    444,
				MinHeight:   332,
				MaxWidth:    444,
				MaxHeight:   332,
				Frameless:   true,
				AlwaysOnTop: true,
				StartHidden: true,
				AssetServer: &assetserver.Options{
					Assets: assets,
					Middleware: func(next http.Handler) http.Handler {
						return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
							if r.URL.Path == "/" && r.URL.RawQuery == "" {
								http.Redirect(w, r, "/?island=1", http.StatusTemporaryRedirect)
								return
							}
							next.ServeHTTP(w, r)
						})
					},
				},
				BackgroundColour: &options.RGBA{R: 0, G: 0, B: 0, A: 0},
				OnStartup:        bridge.startup,
				Bind: []interface{}{
					bridge,
				},
				Windows: &windows.Options{
					WebviewIsTransparent:              true,
					WindowIsTranslucent:               true,
					BackdropType:                      windows.None,
					DisableWindowIcon:                 true,
					DisableFramelessWindowDecorations: true,
					WebviewUserDataPath:               webviewUserDataPath("island"),
				},
			})
			if err != nil {
				log.Fatalf("failed to start Nazmli Desktop Island: %v", err)
			}
			return
		}
	}

	// Secondary lightweight always-on-top Telegram-style popup window process
	for _, arg := range os.Args[1:] {
		if arg == "--popup" {
			bridge := NewPopupBridge()
			err := wails.Run(&options.App{
				Title:       "Nazmli Notification",
				Width:       396,
				Height:      132,
				MinWidth:    396,
				MinHeight:   80,
				MaxWidth:    396,
				MaxHeight:   480,
				Frameless:   true,
				AlwaysOnTop: true,
				StartHidden: true,
				AssetServer: &assetserver.Options{
					Assets: assets,
					Middleware: func(next http.Handler) http.Handler {
						return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
							if r.URL.Path == "/" && r.URL.RawQuery == "" {
								http.Redirect(w, r, "/?popup=1", http.StatusTemporaryRedirect)
								return
							}
							next.ServeHTTP(w, r)
						})
					},
				},
				BackgroundColour: &options.RGBA{R: 0, G: 0, B: 0, A: 0},
				OnStartup:        bridge.startup,
				Bind: []interface{}{
					bridge,
				},
				Windows: &windows.Options{
					WebviewIsTransparent:              true,
					WindowIsTranslucent:               true,
					BackdropType:                      windows.None,
					DisableWindowIcon:                 true,
					DisableFramelessWindowDecorations: true,
					WebviewUserDataPath:               webviewUserDataPath("popup"),
				},
			})
			if err != nil {
				log.Fatalf("failed to start Nazmli popup window: %v", err)
			}
			return
		}
	}

	app := NewApp()

	err := wails.Run(&options.App{
		Title:             "Nazmli",
		Width:             1320,
		Height:            840,
		MinWidth:          960,
		MinHeight:         640,
		Frameless:         true,
		HideWindowOnClose: true,
		AssetServer: &assetserver.Options{
			Assets: assets,
		},
		BackgroundColour: &options.RGBA{R: 11, G: 21, B: 19, A: 1},
		OnStartup:        app.startup,
		OnShutdown:       app.shutdown,
		Bind: []interface{}{
			app,
		},
		Windows: &windows.Options{
			WebviewIsTransparent: false,
			WindowIsTranslucent:  false,
			DisableWindowIcon:    false,
			WebviewUserDataPath:  webviewUserDataPath("main"),
		},
	})
	if err != nil {
		log.Fatalf("failed to start Nazmli desktop: %v", err)
	}
}
