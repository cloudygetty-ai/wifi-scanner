// Wi-Fi Scanner for iPhone: the ESP32 makes its own Wi-Fi network and serves the scanner page.
// 1. Flash this sketch (Arduino IDE, board "ESP32 Dev Module" or yours). Builds on core 2.x and 3.x.
// 2. On the iPhone: Settings > Wi-Fi > join "WiFi-Scanner" (password below).
// 3. In Safari open http://192.168.4.1, then Share > Add to Home Screen.
//
// It scans in the background while it hosts the network. Each scan takes the radio off the
// network's channel for about 1.5 s, so a page request can lag briefly; the page retries.

#include <WiFi.h>
#include <WebServer.h>
#include <DNSServer.h>
#include "page.h"

// ---------- config ----------
static const char*    AP_SSID     = "WiFi-Scanner";
static const char*    AP_PASS     = "scanner123";   // WPA2 needs 8+ characters. Change this.
static const uint8_t  AP_CHANNEL  = 1;
static const uint32_t SCAN_GAP_MS = 2000;            // pause between scans
static const uint16_t MAX_APS     = 60;              // caps JSON size and RAM

static const IPAddress AP_IP(192, 168, 4, 1);
WebServer server(80);
DNSServer dns;

// ---------- scan state (written by loop(), read by HTTP handlers; all on the same task) ----------
static String   scanJson = "{\"v\":1,\"seq\":0,\"t\":0,\"aps\":[]}";
static uint32_t scanSeq = 0, lastScanDoneMs = 0;
static bool     scanning = false;

static void appendJsonString(String& out, const String& s) {
  out += '"';
  for (size_t i = 0; i < s.length(); i++) {
    char c = s[i];
    if (c == '"' || c == '\\') { out += '\\'; out += c; }
    else if ((uint8_t)c < 0x20) { char b[7]; snprintf(b, sizeof b, "\\u%04x", c); out += b; }
    else out += c;
  }
  out += '"';
}

static String buildJson(int n) {
  String out;
  out.reserve(64 + n * 90);
  out += "{\"v\":1,\"seq\":"; out += scanSeq;
  out += ",\"t\":"; out += millis();
  out += ",\"aps\":[";
  int count = n < MAX_APS ? n : MAX_APS;  // results come sorted strongest first
  for (int i = 0; i < count; i++) {
    if (i) out += ',';
    out += "{\"s\":"; appendJsonString(out, WiFi.SSID(i));
    out += ",\"b\":\""; out += WiFi.BSSIDstr(i);
    out += "\",\"r\":"; out += WiFi.RSSI(i);
    out += ",\"c\":"; out += WiFi.channel(i);
    out += ",\"e\":"; out += (int)WiFi.encryptionType(i);
    out += '}';
  }
  out += "]}";
  return out;
}

// Non-blocking scan state machine, so the web server keeps answering while the radio scans.
static void serviceScanner() {
  if (!scanning) {
    if (millis() - lastScanDoneMs < SCAN_GAP_MS) return;
    WiFi.scanNetworks(/*async=*/true, /*show_hidden=*/true);
    scanning = true;
    return;
  }
  int n = WiFi.scanComplete();
  if (n == WIFI_SCAN_RUNNING) return;
  if (n >= 0) {
    scanSeq++;
    scanJson = buildJson(n);
  }  // n == WIFI_SCAN_FAILED: keep the previous results and try again
  WiFi.scanDelete();
  scanning = false;
  lastScanDoneMs = millis();
}

// ---------- HTTP ----------
static void sendPage() {
  server.sendHeader("Content-Encoding", "gzip");
  server.sendHeader("Cache-Control", "no-cache");
  server.send_P(200, "text/html; charset=utf-8", (const char*)PAGE_GZ, PAGE_GZ_LEN);
}

static void sendScan() {
  server.sendHeader("Cache-Control", "no-store");
  server.send(200, "application/json", scanJson);
}

// iOS checks captive.apple.com/hotspot-detect.html after joining. Answering "Success" means no
// captive-portal pop-up (which would close and drop the network when dismissed), so the phone stays joined.
static void sendAppleSuccess() {
  server.send(200, "text/html", "<HTML><HEAD><TITLE>Success</TITLE></HEAD><BODY>Success</BODY></HTML>");
}

static void redirectHome() {
  server.sendHeader("Location", "http://192.168.4.1/");
  server.send(302, "text/plain", "");
}

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_AP_STA);  // AP serves the phone; STA side does the scanning (never joins anything)
  WiFi.softAPConfig(AP_IP, AP_IP, IPAddress(255, 255, 255, 0));
  if (!WiFi.softAP(AP_SSID, AP_PASS, AP_CHANNEL)) {
    Serial.println("softAP failed: is the password at least 8 characters?");
  }
  dns.start(53, "*", AP_IP);  // every name resolves to the ESP32

  server.on("/", HTTP_GET, sendPage);
  server.on("/scan.json", HTTP_GET, sendScan);
  server.on("/hotspot-detect.html", HTTP_GET, sendAppleSuccess);
  server.on("/library/test/success.html", HTTP_GET, sendAppleSuccess);
  server.on("/generate_204", HTTP_GET, [] { server.send(204); });  // Android equivalent
  server.onNotFound(redirectHome);
  server.begin();

  Serial.printf("Join \"%s\" and open http://%s\n", AP_SSID, AP_IP.toString().c_str());
}

void loop() {
  dns.processNextRequest();
  server.handleClient();
  serviceScanner();
  delay(2);  // yield to the Wi-Fi stack
}
