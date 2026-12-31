package main

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sort"
	"sync"
	"time"

	wailsRuntime "github.com/wailsapp/wails/v2/pkg/runtime"
)

// PrayerSchedule mirrors src/types/nazmli.ts PrayerSchedule.
type PrayerSchedule struct {
	Fajr       string `json:"fajr"`
	Sunrise    string `json:"sunrise"`
	Dhuhr      string `json:"dhuhr"`
	Asr        string `json:"asr"`
	Maghrib    string `json:"maghrib"`
	Isha       string `json:"isha"`
	NextPrayer struct {
		Key         string `json:"key"`
		Label       string `json:"label"`
		LabelAr     string `json:"labelAr"`
		Time        string `json:"time"`
		MinutesTill int    `json:"minutesUntil"`
	} `json:"nextPrayer"`
}

// ScheduledTask mirrors the task subset sent by syncScheduleWithHost.
type ScheduledTask struct {
	ID          string `json:"id"`
	Title       string `json:"title"`
	DueDate     string `json:"dueDate"`
	StartTime   string `json:"startTime,omitempty"`
	DurationMin int    `json:"durationMin,omitempty"`
	Priority    string `json:"priority,omitempty"`
	Completed   bool   `json:"completed"`
	Failed      bool   `json:"failed,omitempty"`
}

type SyncedAyahItem struct {
	Ref         string `json:"ref"`
	RefAr       string `json:"refAr"`
	Arabic      string `json:"arabic"`
	Translation string `json:"translation"`
}

type SyncedAzkarItem struct {
	Ref         string `json:"ref"`
	RefAr       string `json:"refAr"`
	Arabic      string `json:"arabic"`
	Translation string `json:"translation"`
	Category    string `json:"category"`
}

type SyncedDuaaItem struct {
	Ref         string `json:"ref"`
	RefAr       string `json:"refAr"`
	Arabic      string `json:"arabic"`
	Translation string `json:"translation"`
	Category    string `json:"category"`
}

type SyncedQuickNote struct {
	ID        string `json:"id"`
	Text      string `json:"text"`
	CreatedAt string `json:"createdAt"`
	UpdatedAt string `json:"updatedAt,omitempty"`
	Pinned    bool   `json:"pinned"`
}

type PopupActionItem struct {
	ID      string `json:"id"`
	Label   string `json:"label"`
	Variant string `json:"variant,omitempty"`
}

// DesktopPopupPayload mirrors DesktopNotificationPayload in src/utils/desktopBridge.ts.
type DesktopPopupPayload struct {
	ID          string            `json:"id"`
	EventID     string            `json:"eventId"`
	Title       string            `json:"title"`
	Body        string            `json:"body"`
	Subtitle    string            `json:"subtitle,omitempty"`
	Kind        string            `json:"kind"`
	Timestamp   string            `json:"timestamp"`
	DurationMs  int               `json:"durationMs"`
	Priority    int               `json:"priority"`
	Actions     []PopupActionItem `json:"actions,omitempty"`
	Language           string            `json:"language,omitempty"`
	Theme              string            `json:"theme,omitempty"`
	AccentColor        string            `json:"accentColor,omitempty"`
	BgColor            string            `json:"bgColor,omitempty"`
	SecondaryColorMode string            `json:"secondaryColorMode,omitempty"`
	SecondaryColor     string            `json:"secondaryColor,omitempty"`
}

// DesktopFocusTimerPayload mirrors src/utils/desktopBridge.ts DesktopFocusTimerPayload.
type DesktopFocusTimerPayload struct {
	Running         bool   `json:"running"`
	Active          bool   `json:"active"`
	Mode            string `json:"mode"`
	EndTimeMs       *int64 `json:"endTimeMs"`
	RemainingSecs   int    `json:"remainingSeconds"`
	DurationMin     int    `json:"durationMin"`
	TaskTitle       string `json:"taskTitle"`
	AutoStartBreaks bool   `json:"autoStartBreaks"`
	ShortBreakMin   int    `json:"shortBreakMin"`
	Language        string `json:"language"`
}

// DesktopSchedulePayload mirrors src/utils/desktopBridge.ts DesktopSchedulePayload.
type DesktopSchedulePayload struct {
	Enabled                bool   `json:"enabled"`
	IslandEnabled          bool   `json:"desktopIslandEnabled"`
	IslandDockTop          bool   `json:"desktopIslandDockTop,omitempty"`
	IslandCollapsedContent string `json:"desktopIslandCollapsedContent"`
	IslamicMode            bool   `json:"islamicMode"`
	Language               string `json:"language"`
	Theme                  string `json:"theme"`
	AccentColor            string `json:"accentColor"`
	BgColor                string `json:"bgColor"`
	SecondaryColorMode     string `json:"secondaryColorMode,omitempty"`
	SecondaryColor         string `json:"secondaryColor,omitempty"`
	QuietHours             struct {
		Enabled bool   `json:"enabled"`
		Start   string `json:"start"`
		End     string `json:"end"`
	} `json:"quietHours"`
	PrayerReminderMin *int              `json:"prayerReminderMin"`
	PrayerSound       string            `json:"prayerSound"`
	AyahEvery         string            `json:"ayahEvery"`
	AyahIntervalMin   *int              `json:"ayahIntervalMin"`
	AyahDisplayMode   string            `json:"ayahDisplayMode"`
	AyahOrder         string            `json:"ayahOrder"`
	NextAyahAtMs      *int64            `json:"nextAyahAtMs"`
	AyahItems         []SyncedAyahItem  `json:"ayahItems"`
	AzkarEvery        string            `json:"azkarEvery"`
	AzkarIntervalMin  *int              `json:"azkarIntervalMin"`
	AzkarDisplayMode  string            `json:"azkarDisplayMode"`
	AzkarOrder        string            `json:"azkarOrder"`
	NextAzkarAtMs     *int64            `json:"nextAzkarAtMs"`
	AzkarItems        []SyncedAzkarItem `json:"azkarItems"`
	AzkarAfterPrayers bool              `json:"azkarAfterPrayers"`
	DuaaEvery         string            `json:"duaaEvery,omitempty"`
	DuaaIntervalMin   *int              `json:"duaaIntervalMin,omitempty"`
	DuaaDisplayMode   string            `json:"duaaDisplayMode,omitempty"`
	DuaaOrder         string            `json:"duaaOrder,omitempty"`
	NextDuaaAtMs      *int64            `json:"nextDuaaAtMs,omitempty"`
	DuaaItems         []SyncedDuaaItem  `json:"duaaItems,omitempty"`
	EveningReview     struct {
		Enabled bool   `json:"enabled"`
		Time    string `json:"time"`
	} `json:"eveningReview"`
	TaskStartReminder struct {
		Enabled bool `json:"enabled"`
		LeadMin int  `json:"leadMin"`
	} `json:"taskStartReminder"`
	Prayers          PrayerSchedule  `json:"prayers"`
	PrayedToday      []string        `json:"prayedToday,omitempty"`
	TodayFocusMin    int             `json:"todayFocusMin,omitempty"`
	DailyFocusTarget int             `json:"dailyFocusTarget,omitempty"`
	HabitsDone       int             `json:"habitsDone,omitempty"`
	HabitsTotal      int             `json:"habitsTotal,omitempty"`
	ShortBreakMin    int               `json:"shortBreakMin,omitempty"`
	LongBreakMin     int               `json:"longBreakMin,omitempty"`
	Tasks            []ScheduledTask   `json:"tasks"`
	Notes            []SyncedQuickNote `json:"notes,omitempty"`
	UpdatedAt        string            `json:"updatedAt"`
}

type popupEnvelope struct {
	Active       *DesktopPopupPayload `json:"active"`
	WaitingCount int                  `json:"waitingCount"`
}

type DesktopIslandSnapshot struct {
	Language           string                    `json:"language"`
	Theme              string                    `json:"theme"`
	IslamicMode        bool                      `json:"islamicMode"`
	DockTop            bool                      `json:"dockTop,omitempty"`
	CollapsedContent   string                    `json:"collapsedContent"`
	AccentColor        string                    `json:"accentColor"`
	BgColor            string                    `json:"bgColor,omitempty"`
	SecondaryColorMode string                    `json:"secondaryColorMode,omitempty"`
	SecondaryColor     string                    `json:"secondaryColor,omitempty"`
	UpdatedAt          string                    `json:"updatedAt"`
	Timer              *DesktopFocusTimerPayload `json:"timer"`
	Prayers            *PrayerSchedule           `json:"prayers"`
	PrayedToday        []string                  `json:"prayedToday,omitempty"`
	TodayFocusMin      int                       `json:"todayFocusMin,omitempty"`
	DailyFocusTarget   int                       `json:"dailyFocusTarget,omitempty"`
	HabitsDone         int                       `json:"habitsDone,omitempty"`
	HabitsTotal        int                       `json:"habitsTotal,omitempty"`
	ShortBreakMin      int                       `json:"shortBreakMin,omitempty"`
	LongBreakMin       int                       `json:"longBreakMin,omitempty"`
	Tasks              []ScheduledTask           `json:"tasks"`
	Notes              []SyncedQuickNote         `json:"notes,omitempty"`
	Notification       *DesktopPopupPayload      `json:"notification"`
	WaitingCount       int                       `json:"waitingCount"`
}

type DesktopIslandAction struct {
	Type     string `json:"type"`
	TaskID   string `json:"taskId,omitempty"`
	Title    string `json:"title,omitempty"`
	Text     string `json:"text,omitempty"`
	Prayer   string `json:"prayer,omitempty"`
	Mode     string `json:"mode,omitempty"`
	Content  string `json:"content,omitempty"`
	Minutes  int    `json:"minutes,omitempty"`
	ID       string `json:"id,omitempty"`
	ActionID string `json:"actionId,omitempty"`
}

const (
	catchupWindow = 5 * time.Minute
	popupGapDelay = 160 * time.Millisecond
	firedTTL      = 36 * time.Hour
)

// App binds directly to window.go.main.App in src/utils/desktopBridge.ts.
// It owns the single authoritative scheduler and FIFO floating-popup queue so
// no Windows Action Center notifications and no duplicate alerts are ever sent.
type App struct {
	ctx context.Context
	mu  sync.Mutex

	schedule    *DesktopSchedulePayload
	focusTimer  *DesktopFocusTimerPayload
	firedEvents map[string]int64 // eventId -> unix ms fired
	firedPath   string

	ayahIndex              int
	azkarIndex             int
	duaaIndex              int
	nextAyahAt             time.Time
	nextAzkarAt            time.Time
	nextDuaaAt             time.Time
	syncedAyahIntervalMin  int
	syncedAzkarIntervalMin int
	syncedDuaaIntervalMin  int
	syncedNextAyahMs       int64
	syncedNextAzkarMs      int64
	syncedNextDuaaMs       int64

	// Single-slot priority FIFO popup queue
	activePopup     *DesktopPopupPayload
	popupQueue      []DesktopPopupPayload
	popupTimer      *time.Timer
	advanceTimer    *time.Timer
	popupGen        uint64
	popupShownAcked bool

	// Exact next-event wakeup channel for the scheduler goroutine
	wakeCh chan struct{}
	stopCh chan struct{}

	// Authenticated 127.0.0.1 loopback IPC for the standalone --popup window
	ipcServer     *http.Server
	ipcAddr       string
	ipcToken      string
	popupHost     *popupWindowHost
	islandHost    *islandWindowHost
	islandEnabled bool
}

func NewApp() *App {
	tokenBytes := make([]byte, 24)
	_, _ = rand.Read(tokenBytes)

	cfgDir, err := os.UserConfigDir()
	firedPath := ""
	if err == nil {
		dataDir := "Nazmli"
		if desktopDevMode() {
			dataDir = "Nazmli-Dev"
		}
		dir := filepath.Join(cfgDir, dataDir)
		_ = os.MkdirAll(dir, 0o700)
		firedPath = filepath.Join(dir, "fired_events.json")
	}

	app := &App{
		firedEvents: make(map[string]int64),
		firedPath:   firedPath,
		wakeCh:      make(chan struct{}, 1),
		stopCh:      make(chan struct{}),
		ipcToken:    hex.EncodeToString(tokenBytes),
	}
	app.loadFiredEvents()
	app.popupHost = newPopupWindowHost()
	app.islandHost = newIslandWindowHost()
	return app
}

func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
	startSystemTray(ctx)
	a.startLoopbackIPC()
	if a.popupHost != nil && a.ipcAddr != "" && a.ipcToken != "" {
		a.popupHost.Warm(a.ipcAddr, a.ipcToken, uint32(os.Getpid()))
	}
	go a.runScheduler()
}

func (a *App) shutdown(_ context.Context) {
	stopSystemTray()
	close(a.stopCh)
	if a.popupTimer != nil {
		a.popupTimer.Stop()
	}
	if a.advanceTimer != nil {
		a.advanceTimer.Stop()
	}
	if a.popupHost != nil {
		a.popupHost.Close()
	}
	if a.islandHost != nil {
		a.islandHost.Close()
	}
	if a.ipcServer != nil {
		_ = a.ipcServer.Close()
	}
}

func (a *App) loadFiredEvents() {
	if a.firedPath == "" {
		return
	}
	raw, err := os.ReadFile(a.firedPath)
	if err != nil {
		return
	}
	var loaded map[string]int64
	if err := json.Unmarshal(raw, &loaded); err != nil {
		return
	}
	cutoff := time.Now().Add(-firedTTL).UnixMilli()
	for k, ts := range loaded {
		if ts >= cutoff {
			a.firedEvents[k] = ts
		}
	}
}

func (a *App) saveFiredEventsLocked(nowMs int64) {
	if a.firedPath == "" {
		return
	}
	cutoff := nowMs - firedTTL.Milliseconds()
	for k, ts := range a.firedEvents {
		if ts < cutoff {
			delete(a.firedEvents, k)
		}
	}
	data, err := json.Marshal(a.firedEvents)
	if err != nil {
		return
	}
	_ = os.WriteFile(a.firedPath, data, 0o600)
}

func (a *App) startLoopbackIPC() {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		log.Printf("[nazmli] popup IPC listen failed: %v", err)
		return
	}
	a.ipcAddr = ln.Addr().String()
	mux := http.NewServeMux()

	authOK := func(r *http.Request) bool {
		tok := r.Header.Get("X-Nazmli-Token")
		return subtle.ConstantTimeCompare([]byte(tok), []byte(a.ipcToken)) == 1
	}

	mux.HandleFunc("/popup/state", func(w http.ResponseWriter, r *http.Request) {
		if !authOK(r) {
			http.Error(w, "unauthorized", http.StatusUnauthorized)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(a.GetActivePopup()))
	})

	mux.HandleFunc("/popup/dismiss", func(w http.ResponseWriter, r *http.Request) {
		if !authOK(r) || r.Method != http.MethodPost {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		var req struct {
			ID string `json:"id"`
		}
		_ = json.NewDecoder(r.Body).Decode(&req)
		a.PopupDismissed(req.ID)
		w.WriteHeader(http.StatusNoContent)
	})

	mux.HandleFunc("/popup/action", func(w http.ResponseWriter, r *http.Request) {
		if !authOK(r) || r.Method != http.MethodPost {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		var req struct {
			ID       string `json:"id"`
			ActionID string `json:"actionId"`
		}
		_ = json.NewDecoder(r.Body).Decode(&req)
		a.PopupAction(req.ID, req.ActionID)
		w.WriteHeader(http.StatusNoContent)
	})

	mux.HandleFunc("/popup/shown", func(w http.ResponseWriter, r *http.Request) {
		if !authOK(r) || r.Method != http.MethodPost {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		var req struct {
			ID string `json:"id"`
		}
		_ = json.NewDecoder(r.Body).Decode(&req)
		a.PopupShown(req.ID)
		w.WriteHeader(http.StatusNoContent)
	})

	mux.HandleFunc("/popup/clear", func(w http.ResponseWriter, r *http.Request) {
		if !authOK(r) || r.Method != http.MethodPost {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		a.ClearNotificationQueue()
		w.WriteHeader(http.StatusNoContent)
	})

	mux.HandleFunc("/island/state", func(w http.ResponseWriter, r *http.Request) {
		if !authOK(r) {
			http.Error(w, "unauthorized", http.StatusUnauthorized)
			return
		}
		if r.Method != http.MethodGet {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		if err := json.NewEncoder(w).Encode(a.islandSnapshot()); err != nil {
			log.Printf("[nazmli] failed to encode island state: %v", err)
		}
	})

	mux.HandleFunc("/island/action", func(w http.ResponseWriter, r *http.Request) {
		if !authOK(r) || r.Method != http.MethodPost {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		var action DesktopIslandAction
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 32768)).Decode(&action); err != nil {
			http.Error(w, "invalid island action", http.StatusBadRequest)
			return
		}
		if err := a.handleIslandAction(action); err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	})

	a.ipcServer = &http.Server{Handler: mux}
	go func() {
		if err := a.ipcServer.Serve(ln); err != nil && err != http.ErrServerClosed {
			log.Printf("[nazmli] popup IPC stopped: %v", err)
		}
	}()
}

func (a *App) islandSnapshot() DesktopIslandSnapshot {
	a.mu.Lock()
	defer a.mu.Unlock()

	snapshot := DesktopIslandSnapshot{
		Tasks:        []ScheduledTask{},
		Notes:        []SyncedQuickNote{},
		WaitingCount: len(a.popupQueue),
	}
	if a.schedule != nil {
		snapshot.Language = a.schedule.Language
		snapshot.Theme = a.schedule.Theme
		snapshot.IslamicMode = a.schedule.IslamicMode
		snapshot.DockTop = a.schedule.IslandDockTop
		snapshot.CollapsedContent = a.schedule.IslandCollapsedContent
		snapshot.AccentColor = a.schedule.AccentColor
		snapshot.BgColor = a.schedule.BgColor
		snapshot.SecondaryColorMode = a.schedule.SecondaryColorMode
		snapshot.SecondaryColor = a.schedule.SecondaryColor
		snapshot.UpdatedAt = a.schedule.UpdatedAt
		snapshot.Prayers = &a.schedule.Prayers
		if len(a.schedule.PrayedToday) > 0 {
			snapshot.PrayedToday = append([]string{}, a.schedule.PrayedToday...)
		}
		snapshot.TodayFocusMin = a.schedule.TodayFocusMin
		snapshot.DailyFocusTarget = a.schedule.DailyFocusTarget
		snapshot.HabitsDone = a.schedule.HabitsDone
		snapshot.HabitsTotal = a.schedule.HabitsTotal
		snapshot.ShortBreakMin = a.schedule.ShortBreakMin
		snapshot.LongBreakMin = a.schedule.LongBreakMin
		snapshot.Tasks = append(snapshot.Tasks, a.schedule.Tasks...)
		if len(a.schedule.Notes) > 0 {
			snapshot.Notes = append(snapshot.Notes, a.schedule.Notes...)
		}
	}
	if a.focusTimer != nil {
		timer := *a.focusTimer
		snapshot.Timer = &timer
	}
	if a.activePopup != nil {
		notification := *a.activePopup
		snapshot.Notification = &notification
	}
	return snapshot
}

func (a *App) handleIslandAction(action DesktopIslandAction) error {
	switch action.Type {
	case "timer-toggle":
		if a.ctx == nil {
			return fmt.Errorf("Nazmli is not ready to control the timer")
		}
		wailsRuntime.EventsEmit(a.ctx, "nazmli:island:action", `{"type":"timer-toggle"}`)
	case "timer-start":
		if a.ctx == nil {
			return fmt.Errorf("Nazmli is not ready to start the timer")
		}
		payload, err := json.Marshal(action)
		if err != nil {
			return fmt.Errorf("failed to encode timer action: %w", err)
		}
		wailsRuntime.EventsEmit(a.ctx, "nazmli:island:action", string(payload))
	case "timer-reset", "timer-extend", "timer-mode":
		if a.ctx == nil {
			return fmt.Errorf("Nazmli is not ready to control the timer")
		}
		payload, err := json.Marshal(action)
		if err != nil {
			return fmt.Errorf("failed to encode timer action: %w", err)
		}
		wailsRuntime.EventsEmit(a.ctx, "nazmli:island:action", string(payload))
	case "task-complete":
		if action.TaskID == "" {
			return fmt.Errorf("task id is required")
		}
		if a.ctx == nil {
			return fmt.Errorf("Nazmli is not ready to update tasks")
		}
		payload, err := json.Marshal(map[string]string{"type": action.Type, "taskId": action.TaskID})
		if err != nil {
			return fmt.Errorf("failed to encode task action: %w", err)
		}
		wailsRuntime.EventsEmit(a.ctx, "nazmli:island:action", string(payload))
	case "task-add":
		if action.Title == "" {
			return fmt.Errorf("task title is required")
		}
		if a.ctx == nil {
			return fmt.Errorf("Nazmli is not ready to add tasks")
		}
		payload, err := json.Marshal(map[string]string{"type": action.Type, "title": action.Title})
		if err != nil {
			return fmt.Errorf("failed to encode task action: %w", err)
		}
		wailsRuntime.EventsEmit(a.ctx, "nazmli:island:action", string(payload))
	case "note-add":
		if strings.TrimSpace(action.Text) == "" {
			return fmt.Errorf("note text is required")
		}
		if a.ctx == nil {
			return fmt.Errorf("Nazmli is not ready to save notes")
		}
		payload, err := json.Marshal(map[string]string{"type": action.Type, "text": action.Text})
		if err != nil {
			return fmt.Errorf("failed to encode note action: %w", err)
		}
		wailsRuntime.EventsEmit(a.ctx, "nazmli:island:action", string(payload))
	case "note-toggle-pin", "note-delete", "note-to-task":
		if action.ID == "" {
			return fmt.Errorf("note id is required")
		}
		if a.ctx == nil {
			return fmt.Errorf("Nazmli is not ready to update notes")
		}
		payload, err := json.Marshal(map[string]string{"type": action.Type, "id": action.ID})
		if err != nil {
			return fmt.Errorf("failed to encode note action: %w", err)
		}
		wailsRuntime.EventsEmit(a.ctx, "nazmli:island:action", string(payload))
	case "prayer-toggle":
		if action.Prayer == "" {
			return fmt.Errorf("prayer key is required")
		}
		if a.ctx == nil {
			return fmt.Errorf("Nazmli is not ready to update prayers")
		}
		payload, err := json.Marshal(map[string]string{"type": action.Type, "prayer": action.Prayer})
		if err != nil {
			return fmt.Errorf("failed to encode prayer action: %w", err)
		}
		wailsRuntime.EventsEmit(a.ctx, "nazmli:island:action", string(payload))
	case "island-mode":
		if action.Content == "" {
			return fmt.Errorf("island content mode is required")
		}
		if a.ctx == nil {
			return fmt.Errorf("Nazmli is not ready to update Desktop Island settings")
		}
		payload, err := json.Marshal(map[string]string{"type": action.Type, "content": action.Content})
		if err != nil {
			return fmt.Errorf("failed to encode island mode action: %w", err)
		}
		wailsRuntime.EventsEmit(a.ctx, "nazmli:island:action", string(payload))
	case "island-hide":
		if a.ctx == nil {
			return fmt.Errorf("Nazmli is not ready to update Desktop Island settings")
		}
		wailsRuntime.EventsEmit(a.ctx, "nazmli:island:action", `{"type":"island-hide"}`)
	case "notification-dismiss":
		if action.ID == "" {
			return fmt.Errorf("notification id is required")
		}
		a.PopupDismissed(action.ID)
	case "notification-action":
		if action.ID == "" || action.ActionID == "" {
			return fmt.Errorf("notification and action ids are required")
		}
		a.PopupAction(action.ID, action.ActionID)
	default:
		return fmt.Errorf("unsupported island action: %q", action.Type)
	}
	return nil
}

func (a *App) wakeScheduler() {
	select {
	case a.wakeCh <- struct{}{}:
	default:
	}
}

// EnqueuePopup accepts a structured notification from the frontend and places it
// into the single-slot FIFO priority queue (never using Windows system toasts).
func (a *App) EnqueuePopup(payloadJSON string) {
	var p DesktopPopupPayload
	if err := json.Unmarshal([]byte(payloadJSON), &p); err != nil {
		log.Printf("[nazmli] invalid popup payload: %v", err)
		return
	}
	a.enqueuePopupInternal(p, false)
}

// Notify is retained for compatibility and routes directly into the custom popup queue.
func (a *App) Notify(title string, body string, kind string) {
	now := time.Now()
	p := DesktopPopupPayload{
		ID:         fmt.Sprintf("popup-%d", now.UnixNano()),
		EventID:    fmt.Sprintf("manual:%d:%s", now.UnixMilli(), title),
		Title:      title,
		Body:       body,
		Kind:       kind,
		Timestamp:  now.Format("15:04"),
		DurationMs: defaultDurationMs(kind),
		Priority:   priorityForKind(kind),
	}
	a.enqueuePopupInternal(p, false)
}

func (a *App) GetActivePopup() string {
	a.mu.Lock()
	env := popupEnvelope{
		Active:       a.activePopup,
		WaitingCount: len(a.popupQueue),
	}
	a.mu.Unlock()
	b, _ := json.Marshal(env)
	return string(b)
}

func (a *App) PopupShown(id string) {
	a.mu.Lock()
	if a.activePopup == nil || a.popupShownAcked || (id != "" && a.activePopup.ID != id) {
		a.mu.Unlock()
		return
	}
	a.popupShownAcked = true
	dur := time.Duration(a.activePopup.DurationMs) * time.Millisecond
	curID := a.activePopup.ID
	if a.popupTimer != nil {
		a.popupTimer.Stop()
	}
	a.popupTimer = time.AfterFunc(dur, func() {
		a.PopupDismissed(curID)
	})
	a.mu.Unlock()
}

func (a *App) PopupDismissed(id string) {
	a.mu.Lock()
	if a.activePopup == nil || (id != "" && a.activePopup.ID != id) {
		a.mu.Unlock()
		return
	}
	a.finishActiveLocked()
	a.mu.Unlock()
}

func (a *App) PopupAction(id string, actionID string) {
	a.mu.Lock()
	var activeCopy *DesktopPopupPayload
	if a.activePopup != nil && (id == "" || a.activePopup.ID == id) {
		cp := *a.activePopup
		activeCopy = &cp
		a.finishActiveLocked()
	}
	a.mu.Unlock()

	if activeCopy != nil && a.ctx != nil {
		evt, _ := json.Marshal(map[string]string{
			"id":       activeCopy.ID,
			"eventId":  activeCopy.EventID,
			"actionId": actionID,
			"kind":     activeCopy.Kind,
		})
		wailsRuntime.EventsEmit(a.ctx, "nazmli:popup:action", string(evt))
		if actionID == "open-review" || actionID == "open-app" {
			wailsRuntime.WindowShow(a.ctx)
		}
	}
}

func (a *App) ClearNotificationQueue() {
	a.mu.Lock()
	a.popupQueue = nil
	if a.activePopup != nil {
		a.finishActiveLocked()
	}
	a.mu.Unlock()
}

func (a *App) enqueuePopupInternal(p DesktopPopupPayload, emitRecorded bool) {
	if p.ID == "" {
		p.ID = fmt.Sprintf("popup-%d", time.Now().UnixNano())
	}
	if p.EventID == "" {
		p.EventID = p.ID
	}
	if p.DurationMs <= 0 {
		p.DurationMs = defaultDurationMs(p.Kind)
	}
	if p.Priority <= 0 {
		p.Priority = priorityForKind(p.Kind)
	}
	if p.Timestamp == "" {
		p.Timestamp = time.Now().Format("15:04")
	}

	a.mu.Lock()
	// Fill theme/language defaults from synced schedule if missing
	if a.schedule != nil {
		if p.Language == "" {
			p.Language = a.schedule.Language
		}
		if p.Theme == "" {
			p.Theme = a.schedule.Theme
		}
		if p.AccentColor == "" {
			p.AccentColor = a.schedule.AccentColor
		}
		if p.BgColor == "" {
			p.BgColor = a.schedule.BgColor
		}
		if p.SecondaryColorMode == "" {
			p.SecondaryColorMode = a.schedule.SecondaryColorMode
		}
		if p.SecondaryColor == "" {
			p.SecondaryColor = a.schedule.SecondaryColor
		}
	}

	// Strictly deduplicate active + queued items by EventID
	if a.activePopup != nil && a.activePopup.EventID == p.EventID {
		a.mu.Unlock()
		return
	}
	for _, q := range a.popupQueue {
		if q.EventID == p.EventID {
			a.mu.Unlock()
			return
		}
	}

	a.popupQueue = append(a.popupQueue, p)
	sort.SliceStable(a.popupQueue, func(i, j int) bool {
		return a.popupQueue[i].Priority > a.popupQueue[j].Priority
	})

	var toShow *DesktopPopupPayload
	var waiting int
	if a.activePopup == nil && a.advanceTimer == nil {
		toShow, waiting = a.activateNextLocked()
	}
	a.mu.Unlock()

	if emitRecorded && a.ctx != nil {
		raw, _ := json.Marshal(p)
		wailsRuntime.EventsEmit(a.ctx, "nazmli:notif:recorded", string(raw))
	}

	if toShow != nil {
		a.presentPopup(toShow, waiting)
	}
}

func (a *App) activateNextLocked() (*DesktopPopupPayload, int) {
	if len(a.popupQueue) == 0 {
		a.activePopup = nil
		a.popupShownAcked = false
		return nil, 0
	}
	next := a.popupQueue[0]
	a.popupQueue = a.popupQueue[1:]
	a.activePopup = &next
	a.popupGen++
	a.popupShownAcked = false

	dur := time.Duration(next.DurationMs) * time.Millisecond
	// Give a cold-starting popup helper extra grace before auto-dismissing; once
	// `/popup/shown` arrives, PopupShown resets the timer to the exact durationMs.
	if a.popupHost != nil && !a.popupHost.Running() {
		dur += 6 * time.Second
	}
	if a.popupTimer != nil {
		a.popupTimer.Stop()
	}
	curID := next.ID
	a.popupTimer = time.AfterFunc(dur, func() {
		a.PopupDismissed(curID)
	})
	cp := next
	return &cp, len(a.popupQueue)
}

func (a *App) finishActiveLocked() {
	if a.popupTimer != nil {
		a.popupTimer.Stop()
		a.popupTimer = nil
	}
	a.activePopup = nil
	a.popupShownAcked = false
	a.popupGen++
	hideGen := a.popupGen

	hasMore := len(a.popupQueue) > 0
	if a.advanceTimer != nil {
		a.advanceTimer.Stop()
		a.advanceTimer = nil
	}

	if !hasMore {
		if a.popupHost != nil {
			go func(gen uint64) {
				a.mu.Lock()
				stillEmpty := a.popupGen == gen && a.activePopup == nil
				a.mu.Unlock()
				if stillEmpty {
					a.popupHost.Hide()
				}
			}(hideGen)
		}
		return
	}

	// Calm breathing gap before sliding in the next queued notification
	a.advanceTimer = time.AfterFunc(popupGapDelay, func() {
		a.mu.Lock()
		a.advanceTimer = nil
		next, waiting := a.activateNextLocked()
		a.mu.Unlock()
		if next != nil {
			a.presentPopup(next, waiting)
		}
	})
}

func (a *App) presentPopup(item *DesktopPopupPayload, waiting int) {
	if a.popupHost != nil && a.ipcAddr != "" && a.ipcToken != "" {
		a.popupHost.Show(a.ipcAddr, a.ipcToken, uint32(os.Getpid()), item, waiting)
	}
}

func (a *App) SetBadgeCount(count int) {
	if a.ctx == nil {
		return
	}
	if count > 0 {
		wailsRuntime.WindowSetTitle(a.ctx, fmt.Sprintf("Nazmli (%d)", count))
	} else {
		wailsRuntime.WindowSetTitle(a.ctx, "Nazmli")
	}
}

func (a *App) MinimizeToTray() {
	if a.ctx != nil {
		wailsRuntime.WindowHide(a.ctx)
	}
}

func (a *App) ToggleMaximize() {
	if a.ctx != nil {
		wailsRuntime.WindowToggleMaximise(a.ctx)
	}
}

func (a *App) CloseToTray() {
	if a.ctx != nil {
		wailsRuntime.WindowHide(a.ctx)
	}
}

func (a *App) Quit() {
	if a.ctx != nil {
		wailsRuntime.Quit(a.ctx)
	}
}

func (a *App) SetAutoStart(enabled bool) {
	if desktopDevMode() {
		log.Printf("[nazmli] auto-start toggle (%v) skipped in development mode", enabled)
		return
	}
	if runtime.GOOS != "windows" {
		log.Printf("[nazmli] auto-start toggle (%v) skipped on %s", enabled, runtime.GOOS)
		return
	}
	exe, err := os.Executable()
	if err != nil {
		return
	}
	exe, _ = filepath.Abs(exe)
	if enabled {
		_ = exec.Command("reg", "add", `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`, "/v", "Nazmli", "/t", "REG_SZ", "/d", fmt.Sprintf(`"%s"`, exe), "/f").Run()
	} else {
		_ = exec.Command("reg", "delete", `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`, "/v", "Nazmli", "/f").Run()
	}
}

// SyncSchedule receives JSON from src/utils/desktopBridge.ts whenever prefs/prayers/tasks change.
func (a *App) SyncSchedule(payloadJSON string) {
	var parsed DesktopSchedulePayload
	if err := json.Unmarshal([]byte(payloadJSON), &parsed); err != nil {
		log.Printf("[nazmli] failed to parse schedule payload: %v", err)
		return
	}
	a.mu.Lock()
	wasIslandEnabled := a.islandEnabled
	a.schedule = &parsed
	a.islandEnabled = parsed.IslandEnabled
	syncCadence := func(
		enabled bool,
		intervalPtr *int,
		nextMsPtr *int64,
		syncedInterval *int,
		syncedMs *int64,
		nextAt *time.Time,
	) {
		intervalMin := 0
		if intervalPtr != nil {
			intervalMin = *intervalPtr
		}
		if !enabled || intervalMin < 5 || nextMsPtr == nil || *nextMsPtr <= 0 {
			*syncedInterval = 0
			*syncedMs = 0
			*nextAt = time.Time{}
			return
		}
		incomingMs := *nextMsPtr
		if intervalMin != *syncedInterval || nextAt.IsZero() {
			*syncedInterval = intervalMin
			*syncedMs = incomingMs
			*nextAt = time.UnixMilli(incomingMs)
			return
		}
		if incomingMs != *syncedMs {
			*syncedMs = incomingMs
			incomingTime := time.UnixMilli(incomingMs)
			if incomingTime.After(*nextAt) {
				*nextAt = incomingTime
			}
		}
	}
	syncCadence(parsed.IslamicMode, parsed.AyahIntervalMin, parsed.NextAyahAtMs, &a.syncedAyahIntervalMin, &a.syncedNextAyahMs, &a.nextAyahAt)
	syncCadence(parsed.IslamicMode, parsed.AzkarIntervalMin, parsed.NextAzkarAtMs, &a.syncedAzkarIntervalMin, &a.syncedNextAzkarMs, &a.nextAzkarAt)
	syncCadence(parsed.IslamicMode, parsed.DuaaIntervalMin, parsed.NextDuaaAtMs, &a.syncedDuaaIntervalMin, &a.syncedNextDuaaMs, &a.nextDuaaAt)
	a.mu.Unlock()
	a.configureIsland(parsed.IslandEnabled, wasIslandEnabled)
	a.wakeScheduler()
}

func (a *App) configureIsland(enabled bool, wasEnabled bool) {
	if enabled {
		if a.islandHost != nil && a.ipcAddr != "" && a.ipcToken != "" {
			a.islandHost.Start(a.ipcAddr, a.ipcToken, uint32(os.Getpid()))
		}
		return
	}
	if !wasEnabled {
		return
	}
	if a.islandHost != nil {
		a.islandHost.Close()
	}
	if a.popupHost == nil {
		return
	}
	a.mu.Lock()
	var active *DesktopPopupPayload
	if a.activePopup != nil {
		copy := *a.activePopup
		active = &copy
	}
	waiting := len(a.popupQueue)
	a.mu.Unlock()
	if active != nil {
		a.popupHost.Show(a.ipcAddr, a.ipcToken, uint32(os.Getpid()), active, waiting)
	}
}

// SyncFocusTimer keeps exact wall-clock completion synced with Go even when the main window is hidden.
func (a *App) SyncFocusTimer(payloadJSON string) {
	var parsed DesktopFocusTimerPayload
	if err := json.Unmarshal([]byte(payloadJSON), &parsed); err != nil {
		log.Printf("[nazmli] failed to parse focus timer payload: %v", err)
		return
	}
	a.mu.Lock()
	a.focusTimer = &parsed
	a.mu.Unlock()
	a.wakeScheduler()
}

func priorityForKind(kind string) int {
	switch kind {
	case "prayer":
		return 5
	case "focus-complete", "break-over", "task":
		return 4
	case "evening-review", "level-up":
		return 3
	case "ayah", "azkar", "duaa":
		return 2
	default:
		return 1
	}
}

func defaultDurationMs(kind string) int {
	switch kind {
	case "prayer", "focus-complete", "break-over", "task":
		return 8000
	case "ayah", "azkar", "duaa":
		return 7500
	case "evening-review":
		return 7000
	default:
		return 4000
	}
}

func parseTodayHHMM(hhmm string, now time.Time) (time.Time, bool) {
	var h, m int
	if _, err := fmt.Sscanf(hhmm, "%d:%d", &h, &m); err != nil {
		return time.Time{}, false
	}
	if h < 0 || h > 23 || m < 0 || m > 59 {
		return time.Time{}, false
	}
	return time.Date(now.Year(), now.Month(), now.Day(), h, m, 0, 0, now.Location()), true
}

func inQuietHours(p *DesktopSchedulePayload, nowMin int) bool {
	if !p.QuietHours.Enabled {
		return false
	}
	var sh, sm, eh, em int
	if _, err := fmt.Sscanf(p.QuietHours.Start, "%d:%d", &sh, &sm); err != nil {
		return false
	}
	if _, err := fmt.Sscanf(p.QuietHours.End, "%d:%d", &eh, &em); err != nil {
		return false
	}
	start := sh*60 + sm
	end := eh*60 + em
	if start <= end {
		return nowMin >= start && nowMin <= end
	}
	return nowMin >= start || nowMin <= end
}

func localizedPrayerLabel(key string, isAr bool) string {
	switch key {
	case "fajr":
		if isAr {
			return "الفجر"
		}
		return "Fajr"
	case "dhuhr":
		if isAr {
			return "الظهر"
		}
		return "Dhuhr"
	case "asr":
		if isAr {
			return "العصر"
		}
		return "Asr"
	case "maghrib":
		if isAr {
			return "المغرب"
		}
		return "Maghrib"
	case "isha":
		if isAr {
			return "العشاء"
		}
		return "Isha"
	default:
		return key
	}
}

func (a *App) runScheduler() {
	timer := time.NewTimer(500 * time.Millisecond)
	defer timer.Stop()

	for {
		select {
		case <-a.stopCh:
			return
		case <-a.wakeCh:
			nextDelay := a.evaluateTimestampEvents(time.Now())
			if !timer.Stop() {
				select {
				case <-timer.C:
				default:
				}
			}
			timer.Reset(nextDelay)
		case now := <-timer.C:
			nextDelay := a.evaluateTimestampEvents(now)
			timer.Reset(nextDelay)
		}
	}
}

// evaluateTimestampEvents fires every due event once (with catch-up up to 5 minutes)
// and returns the exact duration until the next scheduled event.
func (a *App) evaluateTimestampEvents(now time.Time) time.Duration {
	a.mu.Lock()
	sched := a.schedule
	ft := a.focusTimer
	nowMs := now.UnixMilli()
	today := now.Format("2006-01-02")
	soonest := 30 * time.Second
	trackNext := func(target time.Time) {
		if target.After(now) {
			d := target.Sub(now) + 25*time.Millisecond
			if d < soonest {
				soonest = d
			}
		}
	}

	var alerts []DesktopPopupPayload
	dirtyFired := false

	// 1. Exact Focus / Break timer end timestamp (runs even if main window is hidden in tray)
	if ft != nil && ft.Running && ft.EndTimeMs != nil && *ft.EndTimeMs > 0 {
		endAt := time.UnixMilli(*ft.EndTimeMs)
		isAr := ft.Language == "ar"
		evID := fmt.Sprintf("focus-end:%d:%s", *ft.EndTimeMs, ft.Mode)
		if !endAt.After(now) && now.Sub(endAt) <= catchupWindow && a.firedEvents[evID] == 0 {
			a.firedEvents[evID] = nowMs
			dirtyFired = true
			if ft.Mode == "focus" {
				title := "Focus session complete"
				body := fmt.Sprintf("Completed %dm of deep focus.", ft.DurationMin)
				if ft.TaskTitle != "" {
					body = fmt.Sprintf("Completed %dm on \"%s\".", ft.DurationMin, ft.TaskTitle)
				}
				breakLabel := fmt.Sprintf("Start %dm Break", ft.ShortBreakMin)
				if isAr {
					title = "انتهت جلسة التركيز"
					if ft.TaskTitle != "" {
						body = fmt.Sprintf("أتممت %d دقيقة على \"%s\".", ft.DurationMin, ft.TaskTitle)
					} else {
						body = fmt.Sprintf("أتممت %d دقيقة من التركيز العميق.", ft.DurationMin)
					}
					breakLabel = fmt.Sprintf("استراحة %dد", ft.ShortBreakMin)
				}
				alerts = append(alerts, DesktopPopupPayload{
					ID:         fmt.Sprintf("popup-%d-focus", now.UnixNano()),
					EventID:    evID,
					Title:      title,
					Body:       body,
					Kind:       "focus-complete",
					Timestamp:  endAt.Format("15:04"),
					DurationMs: 8000,
					Priority:   4,
					Language:   ft.Language,
					Actions:    []PopupActionItem{{ID: "start-break", Label: breakLabel, Variant: "primary"}},
				})
			} else {
				title := "Break finished"
				body := "Ready to return to your next focus session."
				actLabel := "Start Focus"
				if isAr {
					title = "انتهت الاستراحة"
					body = "جاهز للعودة إلى جلسة التركيز التالية."
					actLabel = "بدء التركيز"
				}
				alerts = append(alerts, DesktopPopupPayload{
					ID:         fmt.Sprintf("popup-%d-break", now.UnixNano()),
					EventID:    evID,
					Title:      title,
					Body:       body,
					Kind:       "break-over",
					Timestamp:  endAt.Format("15:04"),
					DurationMs: 8000,
					Priority:   4,
					Language:   ft.Language,
					Actions:    []PopupActionItem{{ID: "start-focus", Label: actLabel, Variant: "primary"}},
				})
			}
		} else {
			trackNext(endAt)
		}
	}

	if sched == nil || !sched.Enabled {
		if dirtyFired {
			a.saveFiredEventsLocked(nowMs)
		}
		a.mu.Unlock()
		for _, al := range alerts {
			a.enqueuePopupInternal(al, true)
		}
		return soonest
	}

	isAr := sched.Language == "ar"
	nowMin := now.Hour()*60 + now.Minute()
	quiet := inQuietHours(sched, nowMin)

	due := func(evID string, target time.Time) bool {
		if a.firedEvents[evID] != 0 {
			return false
		}
		if !target.After(now) && now.Sub(target) <= catchupWindow {
			a.firedEvents[evID] = nowMs
			dirtyFired = true
			return true
		}
		trackNext(target)
		return false
	}

	// 2. Prayers, pre-prayer, and post-prayer Azkar
	if sched.IslamicMode {
		slots := []struct {
			key  string
			time string
		}{
			{"fajr", sched.Prayers.Fajr},
			{"dhuhr", sched.Prayers.Dhuhr},
			{"asr", sched.Prayers.Asr},
			{"maghrib", sched.Prayers.Maghrib},
			{"isha", sched.Prayers.Isha},
		}
		for _, s := range slots {
			slotTime, ok := parseTodayHHMM(s.time, now)
			if !ok {
				continue
			}
			pName := localizedPrayerLabel(s.key, isAr)
			if sched.PrayerReminderMin != nil && *sched.PrayerReminderMin > 0 {
				lead := *sched.PrayerReminderMin
				target := slotTime.Add(-time.Duration(lead) * time.Minute)
				evID := fmt.Sprintf("%s:prayer:%s:pre:%d", today, s.key, lead)
				if due(evID, target) {
					title := fmt.Sprintf("%s in %d min", pName, lead)
					body := fmt.Sprintf("Scheduled for %s.", s.time)
					if isAr {
						title = fmt.Sprintf("صلاة %s بعد %d دقيقة", pName, lead)
						body = fmt.Sprintf("الموعد المحدد %s.", s.time)
					}
					alerts = append(alerts, DesktopPopupPayload{
						ID:         fmt.Sprintf("popup-%d-%s-pre", now.UnixNano(), s.key),
						EventID:    evID,
						Title:      title,
						Body:       body,
						Kind:       "prayer",
						Timestamp:  target.Format("15:04"),
						DurationMs: 8000,
						Priority:   5,
						Language:   sched.Language,
					})
				}
			}

			atID := fmt.Sprintf("%s:prayer:%s:at", today, s.key)
			if due(atID, slotTime) {
				title := fmt.Sprintf("Time for %s", pName)
				body := fmt.Sprintf("It is %s. Pause for a calm prayer break.", s.time)
				stopLabel := "Stop sound"
				if isAr {
					title = fmt.Sprintf("حان وقت صلاة %s", pName)
					body = fmt.Sprintf("الساعة الآن %s. خذ استراحة هادئة للصلاة.", s.time)
					stopLabel = "إيقاف الصوت"
				}
				durationMs := 8000
				var actions []PopupAction
				if sched.PrayerSound == "makkah-adhan" {
					durationMs = 240000
					actions = []PopupAction{
						{ID: "stop-sound", Label: stopLabel, Variant: "primary"},
					}
				}
				alerts = append(alerts, DesktopPopupPayload{
					ID:         fmt.Sprintf("popup-%d-%s-at", now.UnixNano(), s.key),
					EventID:    atID,
					Title:      title,
					Body:       body,
					Kind:       "prayer",
					Timestamp:  s.time,
					DurationMs: durationMs,
					Priority:   5,
					Actions:    actions,
					Language:   sched.Language,
				})
			}

			if sched.AzkarAfterPrayers && !quiet {
				azTarget := slotTime.Add(10 * time.Minute)
				azID := fmt.Sprintf("%s:azkar-after:%s", today, s.key)
				if due(azID, azTarget) {
					title, body := a.pickAzkarTextLocked(sched)
					alerts = append(alerts, DesktopPopupPayload{
						ID:         fmt.Sprintf("popup-%d-%s-az", now.UnixNano(), s.key),
						EventID:    azID,
						Title:      title,
						Body:       body,
						Kind:       "azkar",
						Timestamp:  azTarget.Format("15:04"),
						DurationMs: 7500,
						Priority:   2,
						Language:   sched.Language,
					})
				}
			}
		}

		// Periodic Ayah cadence (using synced nextAyahAt + real verse content)
		if !quiet && sched.AyahIntervalMin != nil && *sched.AyahIntervalMin >= 5 && !a.nextAyahAt.IsZero() {
			interval := time.Duration(*sched.AyahIntervalMin) * time.Minute
			if !a.nextAyahAt.After(now) {
				target := a.nextAyahAt
				evID := fmt.Sprintf("ayah:%d", target.UnixMilli())
				if a.firedEvents[evID] == 0 {
					a.firedEvents[evID] = nowMs
					dirtyFired = true
					title, body := a.pickAyahTextLocked(sched)
					alerts = append(alerts, DesktopPopupPayload{
						ID:         fmt.Sprintf("popup-%d-ayah", now.UnixNano()),
						EventID:    evID,
						Title:      title,
						Body:       body,
						Kind:       "ayah",
						Timestamp:  now.Format("15:04"),
						DurationMs: 7500,
						Priority:   2,
						Language:   sched.Language,
					})
				}
				for !a.nextAyahAt.After(now) {
					a.nextAyahAt = a.nextAyahAt.Add(interval)
				}
			}
			trackNext(a.nextAyahAt)
		}

		// Periodic Azkar cadence
		if !quiet && sched.AzkarIntervalMin != nil && *sched.AzkarIntervalMin >= 5 && !a.nextAzkarAt.IsZero() {
			interval := time.Duration(*sched.AzkarIntervalMin) * time.Minute
			if !a.nextAzkarAt.After(now) {
				target := a.nextAzkarAt
				evID := fmt.Sprintf("azkar:%d", target.UnixMilli())
				if a.firedEvents[evID] == 0 {
					a.firedEvents[evID] = nowMs
					dirtyFired = true
					title, body := a.pickAzkarTextLocked(sched)
					alerts = append(alerts, DesktopPopupPayload{
						ID:         fmt.Sprintf("popup-%d-azkar", now.UnixNano()),
						EventID:    evID,
						Title:      title,
						Body:       body,
						Kind:       "azkar",
						Timestamp:  now.Format("15:04"),
						DurationMs: 7500,
						Priority:   2,
						Language:   sched.Language,
					})
				}
				for !a.nextAzkarAt.After(now) {
					a.nextAzkarAt = a.nextAzkarAt.Add(interval)
				}
			}
			trackNext(a.nextAzkarAt)
		}

		// Periodic Duaa cadence
		if !quiet && sched.DuaaIntervalMin != nil && *sched.DuaaIntervalMin >= 5 && !a.nextDuaaAt.IsZero() {
			interval := time.Duration(*sched.DuaaIntervalMin) * time.Minute
			if !a.nextDuaaAt.After(now) {
				target := a.nextDuaaAt
				evID := fmt.Sprintf("duaa:%d", target.UnixMilli())
				if a.firedEvents[evID] == 0 {
					a.firedEvents[evID] = nowMs
					dirtyFired = true
					title, body := a.pickDuaaTextLocked(sched)
					alerts = append(alerts, DesktopPopupPayload{
						ID:         fmt.Sprintf("popup-%d-duaa", now.UnixNano()),
						EventID:    evID,
						Title:      title,
						Body:       body,
						Kind:       "duaa",
						Timestamp:  now.Format("15:04"),
						DurationMs: 7500,
						Priority:   2,
						Language:   sched.Language,
					})
				}
				for !a.nextDuaaAt.After(now) {
					a.nextDuaaAt = a.nextDuaaAt.Add(interval)
				}
			}
			trackNext(a.nextDuaaAt)
		}
	}

	// 3. Task start reminders
	if sched.TaskStartReminder.Enabled {
		lead := sched.TaskStartReminder.LeadMin
		for _, t := range sched.Tasks {
			if t.Completed || t.Failed || t.DueDate != today || t.StartTime == "" {
				continue
			}
			startTime, ok := parseTodayHHMM(t.StartTime, now)
			if !ok {
				continue
			}
			target := startTime.Add(-time.Duration(lead) * time.Minute)
			evID := fmt.Sprintf("%s:task:%s:%s:%d", today, t.ID, t.StartTime, lead)
			if due(evID, target) {
				title := "Task starting now"
				if lead > 0 {
					title = fmt.Sprintf("Task starting in %dm", lead)
				}
				actLabel := "Start Focus"
				if isAr {
					if lead > 0 {
						title = fmt.Sprintf("مهمة تبدأ بعد %dد", lead)
					} else {
						title = "المهمة تبدأ الآن"
					}
					actLabel = "بدء التركيز"
				}
				alerts = append(alerts, DesktopPopupPayload{
					ID:         fmt.Sprintf("popup-%d-task-%s", now.UnixNano(), t.ID),
					EventID:    evID,
					Title:      title,
					Body:       t.Title,
					Kind:       "task",
					Timestamp:  t.StartTime,
					DurationMs: 8000,
					Priority:   4,
					Language:   sched.Language,
					Actions:    []PopupActionItem{{ID: "start-focus", Label: actLabel, Variant: "primary"}},
				})
			}
		}
	}

	// 4. Evening review
	if sched.EveningReview.Enabled && !quiet {
		if revTime, ok := parseTodayHHMM(sched.EveningReview.Time, now); ok {
			evID := fmt.Sprintf("%s:evening-review:%s", today, sched.EveningReview.Time)
			if due(evID, revTime) {
				title := "Evening Review"
				body := "Take two minutes to reflect on today and plan tomorrow."
				actLabel := "Open Review"
				if isAr {
					title = "المراجعة المسائية"
					body = "خذ دقيقتين لمراجعة يومك والتخطيط للغد."
					actLabel = "فتح المراجعة"
				}
				alerts = append(alerts, DesktopPopupPayload{
					ID:         fmt.Sprintf("popup-%d-rev", now.UnixNano()),
					EventID:    evID,
					Title:      title,
					Body:       body,
					Kind:       "evening-review",
					Timestamp:  sched.EveningReview.Time,
					DurationMs: 7000,
					Priority:   3,
					Language:   sched.Language,
					Actions:    []PopupActionItem{{ID: "open-review", Label: actLabel, Variant: "primary"}},
				})
			}
		}
	}

	if dirtyFired {
		a.saveFiredEventsLocked(nowMs)
	}
	a.mu.Unlock()

	for _, al := range alerts {
		a.enqueuePopupInternal(al, true)
	}
	if soonest < 250*time.Millisecond {
		return 250 * time.Millisecond
	}
	return soonest
}

func (a *App) pickAyahTextLocked(sched *DesktopSchedulePayload) (string, string) {
	isAr := sched.Language == "ar"
	if len(sched.AyahItems) == 0 {
		if isAr {
			return "تذكير آية اليوم", "افتح نظملي لقراءة آية اليوم."
		}
		return "Daily Verse Reminder", "Pause for a quiet moment of reflection."
	}
	item := sched.AyahItems[a.ayahIndex%len(sched.AyahItems)]
	a.ayahIndex = (a.ayahIndex + 1) % len(sched.AyahItems)
	title := item.Ref
	if isAr && item.RefAr != "" {
		title = item.RefAr
	}
	switch sched.AyahDisplayMode {
	case "arabic":
		return title, item.Arabic
	case "translation":
		return title, item.Translation
	default:
		return title, item.Arabic + "\n" + item.Translation
	}
}

func (a *App) pickAzkarTextLocked(sched *DesktopSchedulePayload) (string, string) {
	isAr := sched.Language == "ar"
	if len(sched.AzkarItems) == 0 {
		if isAr {
			return "تذكير أذكار", "خذ لحظة هادئة لذكر الله."
		}
		return "Remembrance Reminder", "Take a calm moment for remembrance."
	}
	item := sched.AzkarItems[a.azkarIndex%len(sched.AzkarItems)]
	a.azkarIndex = (a.azkarIndex + 1) % len(sched.AzkarItems)
	title := item.Ref
	if isAr && item.RefAr != "" {
		title = item.RefAr
	}
	switch sched.AzkarDisplayMode {
	case "arabic":
		return title, item.Arabic
	case "translation":
		return title, item.Translation
	default:
		return title, item.Arabic + "\n" + item.Translation
	}
}

func (a *App) pickDuaaTextLocked(sched *DesktopSchedulePayload) (string, string) {
	isAr := sched.Language == "ar"
	if len(sched.DuaaItems) == 0 {
		if isAr {
			return "تذكير دعاء", "خذ لحظة هادئة للدعاء."
		}
		return "Supplication Reminder", "Take a calm moment for supplication."
	}
	item := sched.DuaaItems[a.duaaIndex%len(sched.DuaaItems)]
	a.duaaIndex = (a.duaaIndex + 1) % len(sched.DuaaItems)
	title := item.Ref
	if isAr && item.RefAr != "" {
		title = item.RefAr
	}
	switch sched.DuaaDisplayMode {
	case "arabic":
		return title, item.Arabic
	case "translation":
		return title, item.Translation
	default:
		return title, item.Arabic + "\n" + item.Translation
	}
}
