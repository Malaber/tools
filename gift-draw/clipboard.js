// Keep clipboard writes inside the original click activation. In particular,
// WebKit can reject an async clipboard write once user activation is lost.
export function selectCopyText(field) {
  field.focus({ preventScroll: true });
  field.select();
  field.setSelectionRange(0, field.value.length);
}

function copySelection(text, doc) {
  if (typeof doc.execCommand !== 'function') return false;
  const previous = doc.activeElement;
  const field = doc.createElement('textarea');
  field.className = 'w-copy-buffer';
  field.readOnly = true;
  field.tabIndex = -1;
  field.value = text;
  doc.body.append(field);
  try {
    selectCopyText(field);
    return doc.execCommand('copy') === true;
  } catch {
    return false;
  } finally {
    field.remove();
    previous?.focus?.({ preventScroll: true });
  }
}

// Try the synchronous selection-based path while still in the trusted
// click handler, then the modern Clipboard API (without an intervening await).
// Never report success if neither method confirms it.
export async function copyText(text, doc = document, nav = navigator) {
  if (copySelection(text, doc)) return true;
  try {
    if (typeof nav.clipboard?.writeText !== 'function') return false;
    await nav.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
