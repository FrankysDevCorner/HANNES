import { updatesEnabled } from './update-check.js';

// A single pending release, with either mascot or editor presentation.
export function initializeUpdateNotification() {
  const fallback = document.createElement('section');
  fallback.className = 'hannes-update-notification';
  fallback.hidden = true;
  fallback.setAttribute('aria-label','HANNES update available');
  const message = document.createElement('p'); message.setAttribute('role','status');
  const later = document.createElement('button'); later.type = 'button'; later.textContent = 'Later';
  const view = document.createElement('a'); view.textContent = 'View Release'; view.target = '_blank'; view.rel = 'noopener noreferrer';
  fallback.append(message,later,view); document.body.append(fallback);
  let pending = null;
  const sync = () => {
    const character = document.querySelector('#hannes-mascot .hannes-character');
    const mascotVisible = character && !character.hidden && character.getClientRects().length > 0;
    fallback.hidden = !pending || !updatesEnabled() || Boolean(mascotVisible);
  };
  const dismiss = () => { pending = null; sync(); document.dispatchEvent(new Event('hannes:update-dismissed')); };
  later.addEventListener('click',dismiss); view.addEventListener('click',dismiss);
  document.addEventListener('hannes:update-dismissed', () => { pending = null; sync(); });
  document.addEventListener('hannes:update-available', event => {
    pending = event.detail; message.textContent = `HANNES ${pending.version} is available.`; view.href = pending.url; sync();
  });
  document.addEventListener('hannes:update-preference-changed',sync);
  document.addEventListener('hannes:mascot-presentation-changed',sync);
}
