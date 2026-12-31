package main

import "testing"

func TestIslandSnapshotUsesSyncedNazmliState(t *testing.T) {
	prayers := PrayerSchedule{
		Fajr:    "05:12",
		Dhuhr:   "12:08",
		Asr:     "15:31",
		Maghrib: "18:02",
		Isha:    "19:20",
	}
	prayers.NextPrayer.Key = "asr"
	prayers.NextPrayer.Label = "Asr"
	prayers.NextPrayer.LabelAr = "العصر"
	prayers.NextPrayer.Time = "15:31"
	prayers.NextPrayer.MinutesTill = 18

	app := &App{
		schedule: &DesktopSchedulePayload{
			Language:               "ar",
			Theme:                  "light",
			IslandCollapsedContent: "clock",
			AccentColor:            "#4b8c70",
			BgColor:                "#0d121a",
			SecondaryColorMode:     "custom",
			SecondaryColor:         "#d8a45c",
			UpdatedAt:              "2026-12-28T12:00:00Z",
			Prayers:                prayers,
			Tasks: []ScheduledTask{{
				ID:        "task-1",
				Title:     "Read",
				DueDate:   "2026-12-28",
				Completed: false,
			}},
			Notes: []SyncedQuickNote{{
				ID:        "note-1",
				Text:      "Call mentor at 4pm",
				CreatedAt: "2026-12-28T10:00:00Z",
				Pinned:    true,
			}},
		},
		focusTimer: &DesktopFocusTimerPayload{
			Running:       true,
			Active:        true,
			Mode:          "focus",
			EndTimeMs:     new(int64),
			RemainingSecs: 1200,
			DurationMin:   25,
		},
		activePopup: &DesktopPopupPayload{ID: "notification-1", Title: "Prayer reminder"},
		popupQueue:  []DesktopPopupPayload{{ID: "notification-2"}},
	}

	snapshot := app.islandSnapshot()
	if snapshot.Language != "ar" || snapshot.Theme != "light" || snapshot.AccentColor != "#4b8c70" {
		t.Fatalf("snapshot did not preserve preferences: %+v", snapshot)
	}
	if snapshot.BgColor != "#0d121a" || snapshot.SecondaryColorMode != "custom" || snapshot.SecondaryColor != "#d8a45c" {
		t.Fatalf("snapshot did not preserve full theme palette fields: %+v", snapshot)
	}
	if snapshot.CollapsedContent != "clock" {
		t.Fatalf("snapshot did not preserve the minimized pill preference: %q", snapshot.CollapsedContent)
	}
	if snapshot.Prayers == nil || snapshot.Prayers.NextPrayer.Key != "asr" || snapshot.Prayers.NextPrayer.MinutesTill != 18 {
		t.Fatalf("snapshot did not preserve the calculated next prayer: %+v", snapshot.Prayers)
	}
	if snapshot.Timer == nil || !snapshot.Timer.Running || snapshot.Timer.RemainingSecs != 1200 {
		t.Fatalf("snapshot did not preserve the shared timer: %+v", snapshot.Timer)
	}
	if len(snapshot.Tasks) != 1 || snapshot.Tasks[0].ID != "task-1" {
		t.Fatalf("snapshot did not preserve synced tasks: %+v", snapshot.Tasks)
	}
	if len(snapshot.Notes) != 1 || snapshot.Notes[0].ID != "note-1" || !snapshot.Notes[0].Pinned {
		t.Fatalf("snapshot did not preserve synced notes: %+v", snapshot.Notes)
	}
	if snapshot.Notification == nil || snapshot.Notification.ID != "notification-1" || snapshot.WaitingCount != 1 {
		t.Fatalf("snapshot did not preserve notification state: %+v", snapshot)
	}
}

func TestIslandNotificationDismissUsesExistingQueue(t *testing.T) {
	app := &App{activePopup: &DesktopPopupPayload{ID: "notification-1"}}
	if err := app.handleIslandAction(DesktopIslandAction{
		Type: "notification-dismiss",
		ID:   "notification-1",
	}); err != nil {
		t.Fatalf("dismiss action failed: %v", err)
	}
	if app.activePopup != nil {
		t.Fatal("dismiss action did not advance the existing notification queue")
	}
}

func TestIslandActionRejectsUnsupportedType(t *testing.T) {
	if err := (&App{}).handleIslandAction(DesktopIslandAction{Type: "unknown"}); err == nil {
		t.Fatal("unsupported island actions should be rejected")
	}
}

func TestIslandActionsRequireLiveMainApp(t *testing.T) {
	for _, action := range []DesktopIslandAction{
		{Type: "timer-start"},
		{Type: "island-hide"},
	} {
		if err := (&App{}).handleIslandAction(action); err == nil {
			t.Errorf("%q should fail when the main app is unavailable", action.Type)
		}
	}
}
