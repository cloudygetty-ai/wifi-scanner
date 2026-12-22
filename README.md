# Wi-Fi Scanner (PWA + ESP32 probe)

> **On iPhone?** Use [`esp32-iphone/`](esp32-iphone/README.md). Safari has no Web Serial, so there the ESP32 hosts the page itself.

Browsers have no API for scanning Wi-Fi, so this PWA reads scans from an ESP32 over **Web Serial**.

```
pwa/    installable PWA (offline shell, CSV export, channel-crowding view)
esp32/  wifi_scanner.ino, which prints one JSON scan per line at 115200 baud
```

## Screenshots
| iPhone page (ESP32-hosted) | Desktop PWA (`?demo`) |
|---|---|
| <img src="docs/iphone-preview.png" width="260"> | <img src="docs/pwa-demo.png" width="420"> |

Both screenshots use made-up data.

## Run
1. Flash `esp32/wifi_scanner.ino` (Arduino IDE, board "ESP32 Dev Module" or your board).
2. Serve `pwa/` over HTTPS or localhost: `npx serve pwa` or `python3 -m http.server -d pwa`.
3. Open it in desktop Chrome/Edge, press **Connect scanner** and pick the ESP32's port. Install from the address bar.
4. `?demo` previews the UI with made-up, clearly labelled data.

Tests: `node pwa/parse.test.mjs`

## Limits
- Web Serial works in desktop Chromium only. Not in Safari or Firefox, and not on iOS.
- Classic ESP32/S3/C3 see 2.4 GHz only. Use an ESP32-C5 for 5 GHz.
- Serial protocol `v:1`: `{"v":1,"t":ms,"aps":[{"s":ssid,"b":bssid,"r":dBm,"c":ch,"e":authEnum}]}`.
