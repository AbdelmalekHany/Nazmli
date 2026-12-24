//go:build windows

package main

import (
	"fmt"
	"os/exec"
)

func showDesktopNotification(payload *DesktopPopupPayload) error {
	command := encodePowerShellCommand(buildWindowsToastScript(payload))
	cmd := exec.Command(
		"powershell.exe",
		"-NoProfile",
		"-NonInteractive",
		"-WindowStyle",
		"Hidden",
		"-EncodedCommand",
		command,
	)
	if output, err := cmd.CombinedOutput(); err != nil {
		return fmt.Errorf("show Windows toast: %w: %s", err, output)
	}
	return nil
}
