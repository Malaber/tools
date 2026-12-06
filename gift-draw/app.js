import { addParticipant, drawNames, makeInvitation, openInvitation, invitationUrl, readInvitationHash, formatLinks, validTheme } from './core.js';
import { resolveLanguage, translate } from './translations.js';
import { copyText, selectCopyText } from './clipboard.js';

const $ = id => document.getElementById(id);
let language = resolveLanguage(navigator.languages?.length ? navigator.languages : [navigator.language || 'en']);
let names = [], links = [], token = '', busy = false, revision = 0;
const t = (key, values) => translate(language, key, values);
const messages = new Map();
const themeArt = {
  classic: ['✦　✧　✦','✦ ✧ ✦ ✧ ✦ ✧ ✦'],
  christmas: ['❄　🎄　❄','❄ ✨ ❄ ⭐ ❄ ✨ ❄'],
  birthday: ['🎈　🎂　🎈','🎊 ✨ 🎉 ✨ 🎊'],
  halloween: ['🦇　🎃　🦇','✦ 🕸 🎃 🕸 ✦'],
  wedding: ['♡　💐　♡','♡ ✨ ♡ ✨ ♡']
};
function status(id, key, values = {}, error = false) {
  messages.set(id, {key, values, error});
  $(id).textContent = key ? t(key, values) : '';
  $(id).classList.toggle('w-error', error);
}
function setTheme(theme) {
  const selected = validTheme(theme);
  $('main').dataset.theme = selected;
  [$('stars').textContent, $('sparkles').textContent] = themeArt[selected];
}
function selectedTheme() {
  return document.querySelector('input[name="theme"]:checked').value;
}
function translatePage() {
  document.documentElement.lang = language;
  document.title = t('title') + ' – Malaber Tools';
  $('language').value = language;
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of document.querySelectorAll('[data-placeholder]')) el.placeholder = t(el.dataset.placeholder);
  $('intro-copy').textContent = t(token ? 'invitationIntro' : 'intro');
  for (const [id, message] of messages) status(id, message.key, message.values, message.error);
  renderNames();
  renderLinks();
}
function resetReveal() {
  $('result').hidden = true;
  $('recipient').textContent = '';
  $('gift').classList.remove('opening','opened');
  $('confirm').hidden = false;
  $('identity').value = '';
  status('invite-status', '');
}
function init() {
  $('organizer').hidden = true;
  $('invite').hidden = true;
  $('fatal').hidden = true;
  resetReveal();
  token = '';
  if (!globalThis.crypto?.subtle) {
    $('fatal').hidden = false;
    status('fatal','noCrypto',{},true);
    return;
  }
  if (location.hash.startsWith('#draw=')) {
    try {
      const invitation = readInvitationHash(location.hash);
      token = invitation.token;
      setTheme(invitation.theme);
    } catch {
      $('fatal').hidden = false;
      status('fatal','invalidLink',{},true);
      return;
    }
    $('invite').hidden = false;
  } else {
    setTheme(selectedTheme());
    $('organizer').hidden = false;
  }
  $('intro-copy').textContent = t(token ? 'invitationIntro' : 'intro');
}
function button(label, fn) {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = label;
  el.addEventListener('click', fn);
  return el;
}
function renderNames() {
  const list = $('chips');
  list.replaceChildren();
  names.forEach((name, i) => {
    const row = document.createElement('li');
    const text = document.createElement('span');
    text.textContent = name;
    const remove = button('×', () => {
      if (busy) return;
      names = names.filter((_, index) => index !== i);
      status('name-status','');
      renderNames();
      (list.children[Math.min(i, names.length - 1)]?.querySelector('button') ?? $('names')).focus();
    });
    remove.setAttribute('aria-label', t('remove',{name}));
    remove.disabled = busy;
    row.append(text,remove);
    list.append(row);
  });
  $('count').textContent = t('count',{n:names.length});
}
function addName() {
  try {
    names = addParticipant(names, $('names').value);
    $('names').value = '';
    status('name-status','');
    renderNames();
    $('names').focus();
    return true;
  } catch (error) {
    status('name-status',error.message,{},true);
    $('names').focus();
    return false;
  }
}
$('add-form').addEventListener('submit', event => { event.preventDefault(); if (!busy) addName(); });
$('theme-picker').addEventListener('change', () => setTheme(selectedTheme()));
$('language').addEventListener('change', () => {
  language = $('language').value;
  translatePage();
});
function renderLinks() {
  const list = $('link-list');
  list.replaceChildren();
  links.forEach(({giver,url}, i) => {
    const row = document.createElement('li');
    const label = document.createElement('label');
    label.htmlFor = 'link-' + i;
    label.textContent = giver;
    const input = document.createElement('input');
    input.type = 'text';
    input.id = label.htmlFor;
    input.readOnly = true;
    input.value = url;
    input.addEventListener('focus', () => input.select());
    const actions = document.createElement('div');
    actions.className = 'w-actions';
    const feedback = document.createElement('p');
    feedback.className = 'w-copy-feedback';
    feedback.setAttribute('role', 'status');
    const copy = button(t('copy'), async () => {
      if (await copyText(url)) {
        feedback.textContent = t('copied', {name:giver});
      } else {
        selectCopyText(input);
        feedback.textContent = t('manualCopy');
      }
    });
    actions.append(copy);
    if (typeof navigator.share === 'function') {
      actions.append(button(t('share'), async () => {
        try {
          await navigator.share({ title:t('shareTitle'), text:t('shareText',{name:giver}), url });
          status('share-status','shared',{name:giver});
        } catch (error) {
          if (error.name !== 'AbortError') status('share-status','shareError',{},true);
        }
      }));
    }
    row.append(label,input,actions,feedback);
    list.append(row);
  });
  $('links').hidden = links.length === 0;
  $('empty').hidden = links.length > 0;
}
function setBusy(value) {
  busy = value;
  for (const id of ['generate','names','add','theme-picker']) $(id).disabled = value;
  renderNames();
}
$('generate').addEventListener('click', async () => {
  if (busy) return;
  if ($('names').value.trim() && !addName()) return;
  if (names.length < 2) { status('create-status','minNames',{},true); $('names').focus(); return; }
  if (links.length && !window.confirm(t('redraw'))) return;
  const theme = selectedTheme();
  setBusy(true);
  const next = [];
  try {
    for (const {giver,recipient} of drawNames(names)) {
      status('create-status','encrypting',{i:next.length+1,n:names.length});
      const encrypted = await makeInvitation(giver,recipient);
      next.push({giver,url:invitationUrl(location.href,encrypted,theme,giver)});
    }
    links = next;
    $('all-links').hidden = true;
    $('all-label').hidden = true;
    $('all-links').value = '';
    renderLinks();
    status('share-status','');
    status('create-status','created',{n:links.length});
    $('copy-all').scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  } catch { status('create-status','encryptError',{},true); }
  finally { setBusy(false); }
});
$('copy-all').addEventListener('click', async () => {
  const text = formatLinks(links);
  if (await copyText(text)) {
    $('all-label').hidden = true;
    $('all-links').hidden = true;
    $('all-links').value = '';
    status('share-status','allCopied',{n:links.length});
  } else {
    $('all-label').hidden = false;
    $('all-links').hidden = false;
    $('all-links').value = text;
    selectCopyText($('all-links'));
    status('share-status','allManual');
  }
});
$('save-links').addEventListener('click', () => {
  const href = URL.createObjectURL(new Blob([formatLinks(links)],{type:'text/plain;charset=utf-8'}));
  const a = document.createElement('a');
  a.href = href;
  a.download = 'gift-draw-links.txt';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href),1000);
});
$('confirm-form').addEventListener('submit', async event => {
  event.preventDefault();
  const current = ++revision;
  $('unlock').disabled = true;
  $('identity').disabled = true;
  status('invite-status','checking');
  try {
    const {recipient} = await openInvitation(token,$('identity').value);
    if (current !== revision) return;
    $('confirm').hidden = true;
    $('identity').value = '';
    $('gift').classList.add('opening');
    status('invite-status','opening');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) await new Promise(resolve => setTimeout(resolve,1450));
    if (current !== revision) return;
    $('gift').classList.remove('opening');
    $('gift').classList.add('opened');
    $('recipient').textContent = recipient;
    $('result').hidden = false;
    status('invite-status','');
    $('recipient').focus();
  } catch {
    if (current === revision) status('invite-status','wrongName',{},true);
  } finally {
    if (current === revision) { $('unlock').disabled = false; $('identity').disabled = false; }
  }
});
$('hide-result').addEventListener('click', () => { resetReveal(); $('identity').focus(); });
window.addEventListener('hashchange', () => { ++revision; $('unlock').disabled = false; $('identity').disabled = false; init(); });
window.addEventListener('pagehide', () => { ++revision; $('unlock').disabled = false; $('identity').disabled = false; resetReveal(); });
document.querySelector('.site-skip')?.addEventListener('click', event => {
  if (!location.hash.startsWith('#draw=')) return;
  event.preventDefault();
  $('main').tabIndex = -1;
  $('main').focus();
  $('main').scrollIntoView();
});
translatePage();
init();
