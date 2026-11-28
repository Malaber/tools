import assert from 'node:assert/strict';
import { test } from 'node:test';
import { wifiPayload, encodeQR, drawQR, toSVG } from '../qr-code/qr.js';

test('Wi-Fi payload escapes reserved characters and preserves whitespace', () => {
  assert.equal(wifiPayload({ ssid: ' A;B:C,D"E\\F ', password: ' p;:\\," ', hidden: true }),
    'WIFI:T:WPA;S: A\\;B\\:C\\,D\\"E\\\\F ;P: p\\;\\:\\\\\\,\\" ;H:true;;');
});
test('open and legacy networks, and invalid credentials', () => {
  assert.equal(wifiPayload({ ssid: 'Guest', security: 'nopass', password: 'ignored' }), 'WIFI:T:nopass;S:Guest;;');
  assert.equal(wifiPayload({ ssid: 'Legacy', security: 'WEP', password: '12345' }), 'WIFI:T:WEP;S:Legacy;P:12345;;');
  assert.throws(() => wifiPayload({ ssid: '', password: 'secret' }), /network name/);
  assert.throws(() => wifiPayload({ ssid: 'Home' }), /password/);
  assert.throws(() => wifiPayload({ ssid: 'Home', security: 'invalid' }), /security/);
});
test('encoder makes a QR matrix with finder patterns and handles UTF-8', () => {
  const qr = encodeQR('Hello');
  assert.equal(qr.getModuleCount(), 21);
  assert.equal(qr.isDark(0, 0), true);
  assert.equal(qr.isDark(1, 1), false);
  assert.equal(qr.isDark(3, 3), true);
  assert.notEqual(toSVG(encodeQR('café 🐈')), toSVG(encodeQR('cafe 🐈')));
  assert.ok(encodeQR('x'.repeat(300)).getModuleCount() > 21);
  assert.throws(() => encodeQR(''), /Enter/);
  assert.throws(() => encodeQR('é'.repeat(1200)), /too long/);
});
test('SVG and PNG rendering preserve a four-module white quiet zone', () => {
  const qr = encodeQR('Hello');
  const svg = toSVG(qr);
  assert.match(svg, /viewBox="0 0 29 29"/);
  assert.match(svg, /<rect width="100%" height="100%" fill="#fff"\/>/);
  assert.match(svg, /M4 4h1v1h-1z/);
  const calls = [];
  const ctx = { fillRect(...args) { calls.push([this.fillStyle, ...args]); } };
  const canvas = { getContext: () => ctx };
  drawQR(canvas, qr);
  assert.equal(canvas.width, canvas.height);
  assert.ok(canvas.width >= 1024);
  const scale = canvas.width / 29;
  assert.ok(Number.isInteger(scale));
  assert.deepEqual(calls[0], ['#fff', 0, 0, canvas.width, canvas.height]);
  assert.deepEqual(calls[1], ['#000', 4 * scale, 4 * scale, scale, scale]);
  assert.ok(calls.slice(1).every(([, x, y, w, h]) => x >= 4 * scale && y >= 4 * scale && x + w <= canvas.width - 4 * scale && y + h <= canvas.height - 4 * scale));
});
