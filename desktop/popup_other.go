//go:build !windows

package main

type popupWindowHost struct{}

func newPopupWindowHost() *popupWindowHost {
	return &popupWindowHost{}
}

func (h *popupWindowHost) Warm(_ string, _ string, _ uint32)                                {}
func (h *popupWindowHost) Running() bool                                                    { return false }
func (h *popupWindowHost) Show(_ string, _ string, _ uint32, _ *DesktopPopupPayload, _ int) {}
func (h *popupWindowHost) Hide()                                                            {}
func (h *popupWindowHost) Close()                                                           {}
func applyPopupWindowPlacement(_ string, _ int) bool                                        { return false }
func hidePopupWindow(_ string)                                                              {}
