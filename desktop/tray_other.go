//go:build !windows

package main

import "context"

func startSystemTray(context.Context) {}
func stopSystemTray()                 {}
