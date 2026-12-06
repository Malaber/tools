import { parseNames, drawNames, makeInvitation, parseInvitation, openInvitation, invitationUrl } from './core.js';

const $ = id => document.getElementById(id);
let links = [];
let token = '';
const status = (id, message, error = false) => {
  $(id).textContent = message;
  $(id).classList.toggle('w-error', error);
};
function fatal(message) {
  $('fatal').hidden = false;
  status('fatal', message, true);
}
function init() {
  $('organizer').hidden = true;
  $('invite').hidden = true;
  $('fatal').hidden = true;
  resetReveal();
  if (!globalThis.crypto?.subtle) {
    fatal('Dieser Browser unterstützt die benötigte Verschlüsselung nicht. Öffne das Tool über HTTPS in einem aktuellen Browser.');
    return;
  }
  if (location.hash.startsWith('#draw=')) {
    token = location.hash.slice(6);
    $('intro-copy').textContent = 'Deine geheime Wichtel-Einladung.';
    try { parseInvitation(token); } catch {
      fatal('Dieser Einladungslink ist ungültig oder unvollständig. Bitte den Organisator um einen neuen Link.');
      return;
    }
    $('invite').hidden = false;
  } else {
    token = '';
    $('intro-copy').textContent = 'Ein bisschen Weihnachtszauber, ganz ohne Zettelchaos.';
    $('organizer').hidden = false;
  }
}
function resetReveal() {
  $('result').hidden = true;
  $('recipient').textContent = '';
  $('gift').classList.remove('opening', 'opened');
  $('confirm').hidden = false;
  $('identity').value = '';
  status('invite-status', '');
}
function button(label, fn) {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = label;
  el.addEventListener('click', fn);
  return el;
}
function renderLinks() {
  const list = $('link-list');
  list.replaceChildren();
  links.forEach(({ giver, url }, i) => {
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
    actions.append(button('Kopieren', async () => {
      try {
        await navigator.clipboard.writeText(url);
        status('share-status', 'Link für ' + giver + ' kopiert.');
      } catch {
        input.focus();
        input.select();
        status('share-status', 'Bitte den markierten Link manuell kopieren.');
      }
    }));
    if (typeof navigator.share === 'function') {
      actions.append(button('Teilen', async () => {
        try {
          await navigator.share({ title: 'Deine Wichtel-Einladung', text: 'Dein geheimes Wichtel-Los! Öffne den Link und gib deinen Namen ein: ' + giver, url });
          status('share-status', 'Teilen für ' + giver + ' abgeschlossen.');
        } catch (error) {
          if (error.name !== 'AbortError') status('share-status', 'Teilen nicht möglich. Kopiere stattdessen den Link.', true);
        }
      }));
    }
    row.append(label, input, actions);
    list.append(row);
  });
  $('links').hidden = links.length === 0;
  $('empty').hidden = links.length > 0;
}
$('create-form').addEventListener('submit', async event => {
  event.preventDefault();
  let names;
  try { names = parseNames($('names').value); } catch (error) {
    status('create-status', error.message, true);
    return;
  }
  if (links.length && !window.confirm('Eine neue Auslosung erstellen? Bereits verschickte Links bleiben gültig und passen dann nicht mehr zur neuen Runde.')) return;
  $('generate').disabled = true;
  $('names').disabled = true;
  const next = [];
  try {
    for (const { giver, recipient } of drawNames(names)) {
      status('create-status', 'Verschlüssele Einladung ' + (next.length + 1) + ' von ' + names.length + ' …');
      const encrypted = await makeInvitation(giver, recipient);
      next.push({ giver, url: invitationUrl(location.href, encrypted) });
    }
    links = next;
    renderLinks();
    status('share-status', '');
    status('create-status', links.length + ' geheime Einladungen erstellt.');
    $('link-list').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  } catch {
    status('create-status', 'Die Verschlüsselung ist fehlgeschlagen. Bitte versuche es erneut.', true);
  } finally {
    $('generate').disabled = false;
    $('names').disabled = false;
  }
});
$('save-links').addEventListener('click', () => {
  const text = links.map(({ giver, url }) => giver + '\n' + url).join('\n\n');
  const href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = href;
  a.download = 'wichtel-links.txt';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
});
let revision = 0;
$('confirm-form').addEventListener('submit', async event => {
  event.preventDefault();
  const current = ++revision;
  $('unlock').disabled = true;
  $('identity').disabled = true;
  status('invite-status', 'Dein Los wird geprüft …');
  try {
    const { recipient } = await openInvitation(token, $('identity').value);
    if (current !== revision) return;
    $('confirm').hidden = true;
    $('identity').value = '';
    $('gift').classList.add('opening');
    status('invite-status', 'Das Geschenk wird ausgepackt …');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) await new Promise(resolve => setTimeout(resolve, 1450));
    if (current !== revision) return;
    $('gift').classList.remove('opening');
    $('gift').classList.add('opened');
    $('recipient').textContent = recipient;
    $('result').hidden = false;
    status('invite-status', '');
    $('recipient').focus();
  } catch {
    if (current === revision) status('invite-status', 'Das Los konnte nicht geöffnet werden. Prüfe deinen Namen (wie bei der Auslosung angegeben) oder bitte um einen neuen Link.', true);
  } finally {
    if (current === revision) {
      $('unlock').disabled = false;
      $('identity').disabled = false;
    }
  }
});
$('hide-result').addEventListener('click', () => {
  resetReveal();
  $('identity').focus();
});
window.addEventListener('hashchange', () => {
  ++revision;
  $('unlock').disabled = false;
  $('identity').disabled = false;
  init();
});
window.addEventListener('pagehide', () => {
  ++revision;
  $('unlock').disabled = false;
  $('identity').disabled = false;
  resetReveal();
});
init();
// The shared skip link must not overwrite the invitation's URL fragment.
document.querySelector('.site-skip')?.addEventListener('click', event => {
  if (!location.hash.startsWith('#draw=')) return;
  event.preventDefault();
  const main = $('main');
  main.tabIndex = -1;
  main.focus();
  main.scrollIntoView();
});
