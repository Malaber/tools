// Versioned, self-contained invitations. Names are low-entropy secrets,
// so this is spoiler protection, not authentication.
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const context = encoder.encode('malaber/wichteln/v1');
export const MAX_NAMES = 50;
export const MAX_NAME_LENGTH = 100;
export const normalizeName = name => name.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();

export function parseNames(input) {
  const names = input.split(/\r?\n/u).map(s => s.trim()).filter(Boolean);
  if (names.length < 2 || names.length > MAX_NAMES) throw new Error('Bitte gib 2 bis 50 Namen ein.');
  if (names.some(name => name.length > MAX_NAME_LENGTH)) throw new Error('Ein Name darf höchstens 100 Zeichen haben.');
  if (new Set(names.map(normalizeName)).size !== names.length) throw new Error('Bitte verwende eindeutige Namen, z. B. Anna M. und Anna S.');
  return names;
}

function randomBelow(n) {
  const limit = 2 ** 32 - (2 ** 32 % n);
  const buffer = new Uint32Array(1);
  do { crypto.getRandomValues(buffer); } while (buffer[0] >= limit);
  return buffer[0] % n;
}

// Rejection sampling over uniform Fisher–Yates permutations is uniform over
// all derangements, unlike repeatedly swapping self-matches.
export function drawNames(names) {
  if (names.length < 2 || new Set(names.map(normalizeName)).size !== names.length) throw new Error('Invalid participants');
  let shuffled;
  do {
    shuffled = [...names];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = randomBelow(i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
  } while (shuffled.some((name, i) => name === names[i]));
  return names.map((giver, i) => ({ giver, recipient: shuffled[i] }));
}

function encode(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decode(value) {
  if (!/^[A-Za-z0-9_-]+$/.test(value) || value.length % 4 === 1) throw new Error('Invalid invitation');
  const bytes = Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  if (encode(bytes) !== value) throw new Error('Invalid invitation');
  return bytes;
}

async function deriveKey(name, salt) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(normalizeName(name)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 210000, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function makeInvitation(giver, recipient) {
  if (!normalizeName(giver) || !normalizeName(recipient) || normalizeName(giver) === normalizeName(recipient) || giver.length > MAX_NAME_LENGTH || recipient.length > MAX_NAME_LENGTH) throw new Error('Invalid names');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(giver, salt);
  const payload = encoder.encode(JSON.stringify({ giver, recipient }));
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: context }, key, payload));
  return ['v1', encode(salt), encode(iv), encode(ciphertext)].join('.');
}

export function parseInvitation(token) {
  if (typeof token !== 'string' || token.length > 3000) throw new Error('Invalid invitation');
  const parts = token.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') throw new Error('Invalid invitation');
  const [salt, iv, ciphertext] = parts.slice(1).map(decode);
  if (salt.length !== 16 || iv.length !== 12 || ciphertext.length < 17 || ciphertext.length > 1800) throw new Error('Invalid invitation');
  return { salt, iv, ciphertext };
}

export async function openInvitation(token, name) {
  const { salt, iv, ciphertext } = parseInvitation(token);
  if (!normalizeName(name) || name.length > MAX_NAME_LENGTH) throw new Error('Invalid name');
  const key = await deriveKey(name, salt);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: context }, key, ciphertext);
  const data = JSON.parse(decoder.decode(plain));
  if (!data || typeof data.giver !== 'string' || typeof data.recipient !== 'string' || data.giver.length > MAX_NAME_LENGTH || data.recipient.length > MAX_NAME_LENGTH || normalizeName(data.giver) !== normalizeName(name) || !normalizeName(data.recipient) || normalizeName(data.giver) === normalizeName(data.recipient)) throw new Error('Invalid invitation');
  return data;
}

export const THEMES = ['classic', 'christmas', 'birthday', 'halloween', 'wedding'];
export const DEFAULT_THEME = 'classic';
export function validTheme(theme) {
  return THEMES.includes(theme) ? theme : DEFAULT_THEME;
}

export function addParticipant(names, input) {
  const name = input.trim();
  if (!normalizeName(name)) throw new Error('emptyName');
  if (name.length > MAX_NAME_LENGTH) throw new Error('longName');
  if (names.length >= MAX_NAMES) throw new Error('maxNames');
  if (names.some(existing => normalizeName(existing) === normalizeName(name))) throw new Error('duplicateName');
  return [...names, name];
}

export function invitationUrl(base, token, theme = DEFAULT_THEME, giver = '') {
  const url = new URL(base);
  url.search = '';
  url.hash = 'draw=' + token + '&theme=' + validTheme(theme) + (giver ? '#' + encodeURIComponent(giver) : '');
  return url.href;
}

// The final #name is a human-readable routing label only. Never use it to
// prefill the confirmation field or derive the decryption key.
export function readInvitationHash(hash) {
  if (!hash.startsWith('#draw=')) throw new Error('Invalid invitation');
  const fragment = hash.slice(1).split('#', 1)[0];
  const params = new URLSearchParams(fragment);
  const token = params.get('draw');
  parseInvitation(token);
  return { token, theme: params.has('theme') ? validTheme(params.get('theme')) : 'christmas' };
}

export function formatLinks(links) {
  return links.map(({ giver, url }) => giver + '\n' + url).join('\n\n');
}
