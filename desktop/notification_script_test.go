package main

import (
	"encoding/base64"
	"encoding/binary"
	"strings"
	"testing"
	"unicode/utf16"
)

func TestBuildWindowsToastScriptEscapesContent(t *testing.T) {
	script := buildWindowsToastScript(&DesktopPopupPayload{
		Title: "Prayer <Fajr> & 'Focus'",
		Body:  "Line one\nLine two",
	})

	for _, want := range []string{
		"<text>Prayer &lt;Fajr&gt; &amp; &#39;Focus&#39;</text>",
		"<text>Line one</text><text>Line two</text>",
		"CreateToastNotifier('" + windowsToastAppID + "')",
	} {
		if !strings.Contains(script, want) {
			t.Errorf("toast script missing %q", want)
		}
	}
}

func TestBuildWindowsToastScriptUsesSubtitleForEmptyBody(t *testing.T) {
	script := buildWindowsToastScript(&DesktopPopupPayload{
		Title:    "Reminder",
		Subtitle: "Open Nazmli for details",
	})

	if !strings.Contains(script, "<text>Open Nazmli for details</text>") {
		t.Fatal("toast script did not use subtitle when body is empty")
	}
}

func TestEncodePowerShellCommandUsesUTF16LE(t *testing.T) {
	const script = "$x = 'مرحبا'"
	raw, err := base64.StdEncoding.DecodeString(encodePowerShellCommand(script))
	if err != nil {
		t.Fatal(err)
	}
	got := make([]uint16, len(raw)/2)
	for i := range got {
		got[i] = binary.LittleEndian.Uint16(raw[i*2:])
	}
	if decoded := string(utf16.Decode(got)); decoded != script {
		t.Fatalf("decoded command = %q, want %q", decoded, script)
	}
}
