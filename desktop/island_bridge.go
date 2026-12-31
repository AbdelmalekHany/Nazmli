package main

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"strconv"
	"sync"
	"time"

	wailsRuntime "github.com/wailsapp/wails/v2/pkg/runtime"
)

type DesktopIslandBridge struct {
	mu        sync.Mutex
	ctx       context.Context
	addr      string
	token     string
	parentPID uint32
	failures  int
	closing   bool
	hc        *http.Client
}

const islandIPCFailureLimit = 12

func NewDesktopIslandBridge() *DesktopIslandBridge {
	parentPID, _ := strconv.ParseUint(os.Getenv("NAZMLI_MAIN_PID"), 10, 32)
	return &DesktopIslandBridge{
		addr:      os.Getenv("NAZMLI_ISLAND_ADDR"),
		token:     os.Getenv("NAZMLI_ISLAND_TOKEN"),
		parentPID: uint32(parentPID),
		hc:        &http.Client{Timeout: 2 * time.Second},
	}
}

func (b *DesktopIslandBridge) startup(ctx context.Context) {
	b.ctx = ctx
	startIslandRegionWatcher(ctx)
	startIslandWindowWatcher(ctx, b.parentPID)
	for _, delay := range []time.Duration{200 * time.Millisecond, 700 * time.Millisecond, 1500 * time.Millisecond} {
		go func(delay time.Duration) {
			timer := time.NewTimer(delay)
			defer timer.Stop()
			select {
			case <-ctx.Done():
				return
			case <-timer.C:
				applyIslandWindowPlacement(b.parentPID)
			}
		}(delay)
	}
}

func (b *DesktopIslandBridge) GetState() (string, error) {
	resp, err := b.do(http.MethodGet, "/island/state", nil)
	if err != nil {
		return "", b.recordStateFailure(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 2048))
		return "", b.recordStateFailure(
			fmt.Errorf("island state request failed (%d): %s", resp.StatusCode, string(body)),
		)
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return "", b.recordStateFailure(fmt.Errorf("failed to read island state: %w", err))
	}
	b.mu.Lock()
	b.failures = 0
	b.mu.Unlock()
	return string(body), nil
}

func (b *DesktopIslandBridge) recordStateFailure(err error) error {
	parentGone := b.parentPID != 0 && !isParentProcessAlive(b.parentPID)
	b.mu.Lock()
	b.failures++
	shouldQuit := !b.closing && (parentGone || (b.parentPID == 0 && b.failures >= islandIPCFailureLimit))
	if shouldQuit {
		b.closing = true
	}
	ctx := b.ctx
	b.mu.Unlock()
	if shouldQuit && ctx != nil {
		log.Printf("[nazmli] main process unavailable; closing orphaned Desktop Island helper: %v", err)
		go wailsRuntime.Quit(ctx)
	}
	return err
}

func (b *DesktopIslandBridge) IslandAction(payloadJSON string) error {
	resp, err := b.do(http.MethodPost, "/island/action", bytes.NewBufferString(payloadJSON))
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusNoContent {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 2048))
		return fmt.Errorf("island action failed (%d): %s", resp.StatusCode, string(body))
	}
	return nil
}

func (b *DesktopIslandBridge) SetIslandExpanded(expanded bool) error {
	if b.ctx == nil {
		return fmt.Errorf("island window is not ready")
	}
	return setIslandWindowExpanded(expanded)
}

func (b *DesktopIslandBridge) SetIslandDockTop(dockTop bool) error {
	if b.ctx == nil {
		return fmt.Errorf("island window is not ready")
	}
	return setIslandWindowDockTop(dockTop)
}

func (b *DesktopIslandBridge) StartIslandDrag() error {
	if b.ctx == nil {
		return fmt.Errorf("island window is not ready")
	}
	startIslandNativeDrag()
	return nil
}

func (b *DesktopIslandBridge) MarkIslandMoved() error {
	if b.ctx == nil {
		return fmt.Errorf("island window is not ready")
	}
	markIslandWindowMoved()
	return nil
}

func (b *DesktopIslandBridge) do(method, path string, body io.Reader) (*http.Response, error) {
	if b.addr == "" || b.token == "" {
		return nil, fmt.Errorf("island IPC is not configured")
	}
	ctx := b.ctx
	if ctx == nil {
		ctx = context.Background()
	}
	req, err := http.NewRequestWithContext(ctx, method, fmt.Sprintf("http://%s%s", b.addr, path), body)
	if err != nil {
		return nil, fmt.Errorf("failed to create island IPC request: %w", err)
	}
	req.Header.Set("X-Nazmli-Token", b.token)
	if method == http.MethodPost {
		req.Header.Set("Content-Type", "application/json")
	}
	resp, err := b.hc.Do(req)
	if err != nil {
		return nil, fmt.Errorf("island IPC request failed: %w", err)
	}
	return resp, nil
}
