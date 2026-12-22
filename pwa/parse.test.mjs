import assert from "node:assert/strict";
import { parseLine, lineSplitter, strength, bandFor } from "./parse.js";

const f = parseLine('{"v":1,"t":42,"aps":[{"s":"A","b":"AA:BB:CC:DD:EE:01","r":-70,"c":6,"e":3},{"s":"Q\\"x","b":"aa:bb:cc:dd:ee:02","r":-40,"c":36,"e":0}]}');
assert.equal(f.aps.length, 2);
assert.equal(f.aps[0].ssid, 'Q"x');                     // sorted strongest first, escapes decoded
assert.equal(f.aps[0].band, "5"); assert.equal(f.aps[1].security, "WPA2");
assert.equal(f.aps[1].bssid, "aa:bb:cc:dd:ee:01");
assert.equal(parseLine("ets Jun  8 2016 boot"), null);
assert.equal(parseLine("{broken"), null);
assert.equal(parseLine('{"v":2,"aps":[]}'), null);
assert.equal(parseLine('{"v":1,"aps":[{"s":"x","r":-1}]}').aps.length, 0);  // missing bssid dropped
const split = lineSplitter();
assert.deepEqual(split('{"a":1}\r\n{"b"'), ['{"a":1}']);
assert.deepEqual(split(':2}\n'), ['{"b":2}']);
assert.equal(strength(-45), 4); assert.equal(strength(-95), 0);
assert.equal(bandFor(200), "?");
console.log("parse tests: ok");
