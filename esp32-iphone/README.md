# Wi-Fi Scanner for iPhone (the ESP32 hosts the page)

The ESP32 creates its own Wi-Fi network, keeps scanning, and serves the scanner page. Safari on the iPhone just opens it.

## Setup (one time, from a computer)
1. Install the Arduino IDE, then add the **esp32 by Espressif** board package (Boards Manager).
2. Open `wifi_scanner_iphone/wifi_scanner_iphone.ino`. **Change `AP_PASS`** (8+ characters).
3. Pick your board (e.g. "ESP32 Dev Module"), plug it in by USB, and press Upload.

## Use (iPhone)
1. Power the ESP32 from any USB charger or power bank.
2. Settings → Wi-Fi → join **WiFi-Scanner**. iOS says "No Internet Connection". That's expected.
3. Safari → `http://192.168.4.1` (any http:// address also redirects there).
4. Share → **Add to Home Screen**, so it opens full-screen like an app.

Features: live list (refreshes every ~4 s), tap a network for the **signal finder** (big dBm readout, meter, trend and history line, for locating an access point by walking around), 2.4 GHz channel crowding with the quietest of channels 1/6/11, CSV export via the iOS share sheet.

## Editing the page
Edit `web/index.html`, then run `python3 tools/embed.py` to regenerate `page.h` (gzipped, about 6 KB), then re-upload.

## Limits
- While joined to the scanner, the phone has no internet over Wi-Fi (cellular still works).
- 2.4 GHz only on ESP32 / S3 / C3. An **ESP32-C5** also hears 5 GHz.
- Each scan briefly takes the radio off channel, so a refresh can lag about 1 s. The page retries.
- Not an offline PWA: Safari only allows offline support over HTTPS. Add to Home Screen still gives an app icon and full screen.
- Compiled on Arduino-ESP32 core 2.0.9 and 4.0.0 (ESP32, S3, C3, C5) with no warnings. Not yet run on real hardware.
