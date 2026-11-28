import qrcode from './vendor/qrcode.mjs';

// The upstream encoder defaults to single-byte characters. Encode UTF-8 instead.
qrcode.stringToBytes = text => Array.from(new TextEncoder().encode(text));

export function wifiPayload({ ssid, security = 'WPA', password = '', hidden = false }) {
  if (!ssid) throw new Error('Enter a network name.');
  if (!['WPA', 'WEP', 'nopass'].includes(security)) throw new Error('Select a supported security type.');
  if (security !== 'nopass' && !password) throw new Error('Enter the network password.');
  const escape = text => text.replace(/[\\;,:"]/g, char => '\\' + char);
  return 'WIFI:T:' + security + ';S:' + escape(ssid) + ';' +
    (security === 'nopass' ? '' : 'P:' + escape(password) + ';') +
    (hidden ? 'H:true;' : '') + ';';
}

export function encodeQR(text) {
  if (!text) throw new Error('Enter text or a URL.');
  // Version 40, byte mode, error correction M.
  if (new TextEncoder().encode(text).length > 2331) throw new Error('This content is too long for a single QR code.');
  const qr = qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  return qr;
}

export const quietZone = 4;

export function toSVG(qr) {
  const count = qr.getModuleCount();
  const size = count + 2 * quietZone;
  let path = '';
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) path += 'M' + (col + quietZone) + ' ' + (row + quietZone) + 'h1v1h-1z';
    }
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size +
    '" viewBox="0 0 ' + size + ' ' + size + '" shape-rendering="crispEdges">' +
    '<rect width="100%" height="100%" fill="#fff"/><path fill="#000" d="' + path + '"/></svg>';
}

export function drawQR(canvas, qr) {
  const count = qr.getModuleCount();
  const size = count + 2 * quietZone;
  const scale = Math.ceil(1024 / size);
  canvas.width = canvas.height = size * scale;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000';
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) ctx.fillRect((col + quietZone) * scale, (row + quietZone) * scale, scale, scale);
    }
  }
}
