//go:build !windows

package main

import "context"

type islandWindowHost struct{}

func newIslandWindowHost() *islandWindowHost {
	return &islandWindowHost{}
}

func (h *islandWindowHost) Start(_ string, _ string, _ uint32) {}
func (h *islandWindowHost) Running() bool                      { return false }
func (h *islandWindowHost) Close()                             {}

func startIslandWindowWatcher(_ context.Context, _ uint32) {}
func startIslandRegionWatcher(_ context.Context)           {}
func applyIslandWindowPlacement(_ uint32)                  {}
func setIslandWindowExpanded(_ bool) error                 { return nil }
func setIslandWindowDockTop(_ bool) error                  { return nil }
func startIslandNativeDrag()                               {}
func markIslandWindowMoved()                               {}
func isParentProcessAlive(_ uint32) bool                   { return true }
