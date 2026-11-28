import { wifiPayload, encodeQR, drawQR, toSVG } from './qr.js';

const byId = id => document.getElementById(id);
const form = byId('qr-form');
const content = byId('content');
const ssid = byId('ssid');
const security = byId('security');
const password = byId('password');
const showPassword = byId('show-password');
const hiddenNetwork = byId('hidden-network');
const canvas = byId('preview');
const placeholder = byId('placeholder');
const status = byId('status');
const pngButton = byId('download-png');
const svgButton = byId('download-svg');
let current = null;

function invalidate() {
  current = null;
  canvas.hidden = true;
  canvas.width = canvas.height = 1;
  placeholder.hidden = false;
  pngButton.disabled = svgButton.disabled = true;
  status.textContent = '';
}

function syncFields() {
  const wifi = form.elements.mode.value === 'wifi';
  const secured = wifi && security.value !== 'nopass';
  byId('text-fields').hidden = wifi;
  byId('wifi-fields').hidden = !wifi;
  content.disabled = wifi;
  ssid.disabled = security.disabled = hiddenNetwork.disabled = !wifi;
  byId('password-field').hidden = !secured;
  password.disabled = showPassword.disabled = !secured;
  if (!secured) {
    showPassword.checked = false;
    password.type = 'password';
  }
}

form.addEventListener('input', event => {
  if (event.target === showPassword) return;
  syncFields();
  invalidate();
});
form.addEventListener('change', event => {
  if (event.target === showPassword) {
    password.type = showPassword.checked ? 'text' : 'password';
    return;
  }
  syncFields();
  invalidate();
});
form.addEventListener('submit', event => {
  event.preventDefault();
  invalidate();
  try {
    const payload = form.elements.mode.value === 'wifi'
      ? wifiPayload({ ssid: ssid.value, security: security.value, password: password.value, hidden: hiddenNetwork.checked })
      : content.value;
    const qr = encodeQR(payload);
    drawQR(canvas, qr);
    current = qr;
    canvas.hidden = false;
    placeholder.hidden = true;
    pngButton.disabled = svgButton.disabled = false;
    status.textContent = 'Ready to scan or download.';
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : 'Could not generate a QR code. Try shorter content.';
  }
});

function download(blob, extension) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'qr-code.' + extension;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

pngButton.addEventListener('click', () => {
  if (!current) return;
  const qr = current;
  canvas.toBlob(blob => {
    if (current !== qr) return;
    if (blob) download(blob, 'png');
    else status.textContent = 'Could not export PNG. Try SVG instead.';
  }, 'image/png');
});
svgButton.addEventListener('click', () => {
  if (current) download(new Blob([toSVG(current)], { type: 'image/svg+xml' }), 'svg');
});

syncFields();
