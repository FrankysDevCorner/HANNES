/** Explicit entry gate. The decorative showcase never starts the editor. */
export function initializeWelcome(startEditor, doc = document) {
  const byId = id => doc.getElementById(id);
  const startup = byId('tf-startup');
  const enter = byId('tf-startup-enter');
  const progress = byId('tf-startup-progress');
  const status = byId('tf-startup-status');
  const error = byId('tf-startup-error');
  const retry = byId('tf-startup-retry');
  const loading = byId('tf-startup-loading');
  const background = [...doc.querySelectorAll('body > header, body > main')];
  let starting = false;
  const win = doc.defaultView;
  const track = byId('tf-showcase-track');
  const pages = [...track.querySelectorAll('.tf-welcome-gallery')];
  const reduced = win.matchMedia?.('(prefers-reduced-motion: reduce)');
  let page = 0, direction = 1, timer = null;
  const stopSlide = () => { if (timer !== null) win.clearTimeout(timer); timer = null; };
  function showPage(index) {
    page = index;
    track.setAttribute('data-page', String(page));
    pages.forEach((el, i) => el.setAttribute('aria-hidden', String(!reduced?.matches && i !== page)));
  }
  const schedule = () => {
    stopSlide();
    if (!starting && !doc.hidden && !reduced?.matches && pages.length > 1)
      timer = win.setTimeout(() => {
        // Reverse at either end: each transition covers exactly one page.
        if (page === pages.length - 1) direction = -1;
        else if (page === 0) direction = 1;
        showPage(page + direction);
        schedule();
      }, 18000);
  };
  const motionPreference = () => { showPage(page); schedule(); };
  showPage(0);
  reduced?.addEventListener('change', motionPreference);
  const visibility = () => { startup.classList.toggle('tf-tab-hidden', doc.hidden); schedule(); };
  doc.addEventListener('visibilitychange', visibility);
  visibility();
  retry.addEventListener('click', () => doc.defaultView.location.reload());
  function step(value, message) {
    progress.value = value;
    status.textContent = message;
  }
  enter.addEventListener('click', async () => {
    if (starting) return;
    starting = true;
    enter.disabled = true;
    stopSlide();
    reduced?.removeEventListener('change', motionPreference);
    startup.classList.add('tf-motion-paused');
    loading.hidden = false;
    step(0, 'Starting HANNES');
    status.focus();
    try {
      await startEditor(step);
      step(4, 'Editor ready');
      startup.hidden = true;
      doc.removeEventListener('visibilitychange', visibility);
      background.forEach(el => { el.inert = false; });
      // Move focus out of the now-hidden welcome screen without changing the graph.
      const main = doc.querySelector('body > main');
      main.setAttribute('tabindex', '-1');
      main.focus({preventScroll:true});
    } catch (cause) {
      console.error('HANNES initialization failed:', cause);
      status.textContent = 'Startup failed';
      error.textContent = cause?.message || String(cause);
      error.hidden = false;
      retry.hidden = false;
      retry.focus();
    }
  });
  enter.disabled = false;
}
