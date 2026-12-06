// Static dictionaries; no runtime fetch or external translation service.
export const translations = {
  en: {
    title: 'Gift draw', kicker: 'SECRET MISSION / 100% BROWSER', intro: 'A little suspense, a lot less paper. Draw names for any occasion.',
    invitationIntro: 'Your secret gift invitation.', noscript: 'JavaScript is required for the local draw.',
    participants: '1. Who is joining?', nameLabel: 'Add a participant', namePlaceholder: 'e.g. Alex', add: '+ Add', count: '{n} / 50 participants', nameHint: 'Add names one at a time using Enter or Add. Use unique names, for example Alex M. and Alex S.',
    remove: 'Remove {name}', emptyName: 'Enter a name first.', longName: 'A name may contain at most 100 characters.', maxNames: 'At most 50 participants are allowed.', duplicateName: 'That name is already on the list.', minNames: 'Add at least two participants.',
    theme: 'Choose an occasion', classic: 'Classic', christmas: 'Christmas', birthday: 'Birthday', halloween: 'Halloween', wedding: 'Wedding',
    generate: '🎁 Draw names & create links', privacyTitle: 'How secret is this?', privacy: 'The drawn name is encrypted with AES-256-GCM. Your own name is the key input and also appears as a readable label at the end of the link. Anyone with the link can use that label to decrypt the result. Entering a name prevents accidental spoilers; it is not authentication. URL fragments are not sent to the server in normal HTTP requests.',
    linksTitle: '2. Share the secret links', empty: 'After the draw, each participant gets an individual link. The assignments are not shown here.',
    shareHint: 'Send each link only to its intended person. Save the links before leaving or reloading this page.',
    copyAll: 'Copy all links', save: 'Download link list', fileHint: 'The list contains every invitation. Keep it private.', copy: 'Copy', share: 'Share', copied: 'Link for {name} copied.', manualCopy: 'Copy the selected link manually.', allCopied: 'All {n} links copied.', allManual: 'Clipboard unavailable. Copy the selected list manually.', allLabel: 'All invitation links', shared: 'Sharing for {name} completed.', shareError: 'Sharing unavailable. Copy the link instead.', shareTitle: 'Your secret gift invitation', shareText: 'Open your secret draw and enter your name: {name}',
    redraw: 'Create a new draw? Links already sent remain valid but will not match the new draw.', encrypting: 'Encrypting invitation {i} of {n} …', created: '{n} secret invitations created.', encryptError: 'Encryption failed. Please try again.',
    inviteTitle: 'A surprise is waiting for you!', confirm: 'Who are you? Enter your own name as it was entered for the draw.', identity: 'Your name', unlock: '✨ Open your gift', reveal: 'You are giving a gift to …', congratulations: 'Have fun picking a gift! Shhh … your draw is a secret.', hide: 'Hide the result again', stable: 'Opening the link again reveals the same result. Do not share your link.', createOwn: 'Create your own gift draw', footnote: 'No accounts. No database. No trackers. The draw runs locally.',
    noCrypto: 'Encryption is unavailable. Open the tool over HTTPS in a current browser.', invalidLink: 'This invitation is invalid or incomplete. Ask the organizer for a new link.', checking: 'Checking your invitation …', opening: 'Unwrapping the gift …', wrongName: 'Could not open the invitation. Check your name as entered by the organizer or ask for a new link.'
  },
  de: {
    title: 'Geschenke auslosen', kicker: 'GEHEIME MISSION / 100 % BROWSER', intro: 'Ein bisschen Spannung, viel weniger Zettelchaos. Lose Namen für jeden Anlass aus.',
    invitationIntro: 'Deine geheime Geschenk-Einladung.', noscript: 'Für die lokale Auslosung benötigst du JavaScript.',
    participants: '1. Wer macht mit?', nameLabel: 'Teilnehmer hinzufügen', namePlaceholder: 'z. B. Alex', add: '+ Hinzufügen', count: '{n} / 50 Teilnehmende', nameHint: 'Füge Namen einzeln mit Enter oder Hinzufügen hinzu. Verwende eindeutige Namen, z. B. Alex M. und Alex S.',
    remove: '{name} entfernen', emptyName: 'Gib zuerst einen Namen ein.', longName: 'Ein Name darf höchstens 100 Zeichen haben.', maxNames: 'Maximal 50 Teilnehmende sind möglich.', duplicateName: 'Dieser Name ist bereits vorhanden.', minNames: 'Füge mindestens zwei Teilnehmende hinzu.',
    theme: 'Anlass auswählen', classic: 'Klassisch', christmas: 'Weihnachten', birthday: 'Geburtstag', halloween: 'Halloween', wedding: 'Hochzeit',
    generate: '🎁 Auslosen & Links erstellen', privacyTitle: 'Wie geheim ist das?', privacy: 'Der gezogene Name wird mit AES-256-GCM verschlüsselt. Der eigene Name dient zur Schlüsselableitung und steht als lesbare Kennzeichnung am Ende des Links. Wer den Link hat, kann damit das Ergebnis entschlüsseln. Die Namenseingabe schützt vor versehentlichen Spoilern, ist aber keine Authentifizierung. URL-Fragmente werden bei normalen HTTP-Anfragen nicht an den Server übertragen.',
    linksTitle: '2. Geheime Links verschicken', empty: 'Nach der Auslosung bekommt jede Person ihren eigenen Link. Die Zuordnungen werden hier nicht angezeigt.',
    shareHint: 'Teile jeden Link nur mit der zugehörigen Person. Sichere die Links vor dem Schließen oder Neuladen der Seite.',
    copyAll: 'Alle Links kopieren', save: 'Linkliste herunterladen', fileHint: 'Die Liste enthält alle Einladungen. Bewahre sie privat auf.', copy: 'Kopieren', share: 'Teilen', copied: 'Link für {name} kopiert.', manualCopy: 'Bitte den markierten Link manuell kopieren.', allCopied: 'Alle {n} Links kopiert.', allManual: 'Zwischenablage nicht verfügbar. Kopiere die markierte Liste manuell.', allLabel: 'Alle Einladungslinks', shared: 'Teilen für {name} abgeschlossen.', shareError: 'Teilen nicht möglich. Kopiere stattdessen den Link.', shareTitle: 'Deine geheime Geschenk-Einladung', shareText: 'Öffne dein geheimes Los und gib deinen Namen ein: {name}',
    redraw: 'Eine neue Auslosung erstellen? Bereits verschickte Links bleiben gültig, passen dann aber nicht mehr zur neuen Runde.', encrypting: 'Verschlüssele Einladung {i} von {n} …', created: '{n} geheime Einladungen erstellt.', encryptError: 'Die Verschlüsselung ist fehlgeschlagen. Bitte versuche es erneut.',
    inviteTitle: 'Eine Überraschung wartet auf dich!', confirm: 'Wer bist du? Gib deinen eigenen Namen so ein, wie er bei der Auslosung angegeben wurde.', identity: 'Dein Name', unlock: '✨ Das Los öffnen', reveal: 'Du beschenkst …', congratulations: 'Viel Spaß beim Aussuchen! Pssst … dein Los bleibt geheim.', hide: 'Ergebnis wieder verbergen', stable: 'Das Los bleibt bei erneutem Öffnen gleich. Teile den Link nicht mit anderen.', createOwn: 'Eigene Auslosung erstellen', footnote: 'Keine Anmeldung. Keine Datenbank. Keine Tracker. Deine Auslosung läuft lokal.',
    noCrypto: 'Verschlüsselung nicht verfügbar. Öffne das Tool über HTTPS in einem aktuellen Browser.', invalidLink: 'Dieser Einladungslink ist ungültig oder unvollständig. Bitte den Organisator um einen neuen Link.', checking: 'Dein Los wird geprüft …', opening: 'Das Geschenk wird ausgepackt …', wrongName: 'Das Los konnte nicht geöffnet werden. Prüfe deinen Namen (wie bei der Auslosung angegeben) oder bitte um einen neuen Link.'
  }
};
export function resolveLanguage(languages = []) {
  for (const language of languages) {
    const base = language.toLowerCase().split('-')[0];
    if (Object.hasOwn(translations, base)) return base;
  }
  return 'en';
}
export function translate(language, key, values = {}) {
  const template = translations[language]?.[key] ?? translations.en[key];
  if (template === undefined) throw new Error('Missing translation: ' + key);
  return template.replace(/\{(\w+)\}/g, (_, field) => String(values[field] ?? ''));
}
