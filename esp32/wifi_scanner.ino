// ESP32 scan probe for the Wi-Fi Scanner PWA (Arduino core 3.x).
// Emits one JSON line per scan over USB serial at 115200 baud; the PWA reads it through Web Serial.
// Classic ESP32/S3/C3 boards see 2.4 GHz only. An ESP32-C5 adds 5 GHz.
#include <WiFi.h>

static void printJsonString(const String& s) {
  Serial.print('"');
  for (size_t i = 0; i < s.length(); i++) {
    char c = s[i];
    if (c == '"' || c == '\\') { Serial.print('\\'); Serial.print(c); }
    else if ((uint8_t)c < 0x20) Serial.printf("\\u%04x", c);
    else Serial.print(c);
  }
  Serial.print('"');
}

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  WiFi.disconnect();  // scanning only, never associates
}

void loop() {
  int n = WiFi.scanNetworks(false, true);  // blocking, include hidden networks
  Serial.printf("{\"v\":1,\"t\":%lu,\"aps\":[", millis());
  for (int i = 0; i < n; i++) {
    if (i) Serial.print(',');
    Serial.print("{\"s\":"); printJsonString(WiFi.SSID(i));
    Serial.printf(",\"b\":\"%s\",\"r\":%d,\"c\":%d,\"e\":%d}",
                  WiFi.BSSIDstr(i).c_str(), WiFi.RSSI(i), WiFi.channel(i), (int)WiFi.encryptionType(i));
  }
  Serial.println("]}");
  WiFi.scanDelete();
  delay(3000);
}
