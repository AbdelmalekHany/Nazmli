//go:build !windows

package main

import "fmt"

func showDesktopNotification(_ *DesktopPopupPayload) error {
	return fmt.Errorf("native desktop notifications are not supported on this platform")
}
