// Unexpected browser errors only; existing startup and node-level recovery stays local.
export function installErrorHandling({ target, report, logger = console, now = Date.now, cooldown = 10000 }) {
  let lastNotice = -Infinity;
  function capture(kind, detail) {
    // Keep technical details in the local developer console, never in the UI.
    logger.error(`HANNES: ${kind}`, detail);
    const time = now();
    if (time - lastNotice < cooldown) return;
    lastNotice = time;
    report();
  }
  const onError = event => {
    // Resource load events are not JavaScript exceptions.
    if (typeof event.message !== 'string') return;
    capture('Unexpected error', event.error ?? {
      message: event.message, filename: event.filename, line: event.lineno, column: event.colno,
    });
  };
  const onRejection = event => capture('Unhandled promise rejection', event.reason);
  target.addEventListener('error', onError);
  target.addEventListener('unhandledrejection', onRejection);
  return () => {
    target.removeEventListener('error', onError);
    target.removeEventListener('unhandledrejection', onRejection);
  };
}

export function initializeErrorHandling(win = window, doc = document) {
  const notice = doc.createElement('section');
  notice.className = 'hannes-error-notice';
  notice.hidden = true;
  notice.setAttribute('aria-label', 'HANNES error notification');
  const message = doc.createElement('p');
  message.setAttribute('role', 'status');
  const dismiss = doc.createElement('button');
  dismiss.type = 'button';
  dismiss.textContent = 'Dismiss';
  dismiss.addEventListener('click', () => { notice.hidden = true; message.textContent = ''; });
  notice.append(message, dismiss);
  doc.body.append(notice);
  const uninstall = installErrorHandling({ target: win, report: () => {
    notice.hidden = false;
    message.textContent = 'An unexpected error occurred. Check the browser console for details. Save your work if possible.';
  } });
  return () => { uninstall(); notice.remove(); };
}
