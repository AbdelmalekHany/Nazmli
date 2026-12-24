//go:build !windows

package main

type popupWindowHost struct{}

func newPopupWindowHost() *popupWindowHost {
	return &popupWindowHost{}
}

func (h *popupWindowHost) Show(_ string, _ string, _ *DesktopPopupPayload, _ int) {}
func (h *popupWindowHost) Hide()                                                    {}
func (h *popupWindowHost) Close()                                                   {}
func applyPopupWindowPlacement(_ string)                                            {}
