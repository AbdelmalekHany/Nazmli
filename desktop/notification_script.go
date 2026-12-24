package main

import (
	"encoding/base64"
	"encoding/binary"
	"html"
	"strings"
	"unicode/utf16"
)

const windowsToastAppID = "AbdelmalekHany.Nazmli"

func buildWindowsToastScript(payload *DesktopPopupPayload) string {
	var body strings.Builder
	if payload.Body != "" {
		for _, line := range strings.Split(payload.Body, "\n") {
			body.WriteString("<text>")
			body.WriteString(html.EscapeString(line))
			body.WriteString("</text>")
		}
	}
	if body.Len() == 0 && payload.Subtitle != "" {
		body.WriteString("<text>")
		body.WriteString(html.EscapeString(payload.Subtitle))
		body.WriteString("</text>")
	}

	xml := "<toast><visual><binding template=\"ToastGeneric\"><text>" +
		html.EscapeString(payload.Title) +
		"</text>" + body.String() +
		"</binding></visual></toast>"

	return "$ErrorActionPreference = 'Stop'\n" +
		"[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null\n" +
		"[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null\n" +
		"[Windows.UI.Notifications.ToastNotification, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null\n" +
		"$xml = New-Object Windows.Data.Xml.Dom.XmlDocument\n" +
		"$xml.LoadXml('" + xml + "')\n" +
		"$toast = New-Object Windows.UI.Notifications.ToastNotification $xml\n" +
		"[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('" + windowsToastAppID + "').Show($toast)\n"
}

func encodePowerShellCommand(script string) string {
	units := utf16.Encode([]rune(script))
	encoded := make([]byte, len(units)*2)
	for i, unit := range units {
		binary.LittleEndian.PutUint16(encoded[i*2:], unit)
	}
	return base64.StdEncoding.EncodeToString(encoded)
}
