/** Explicit entry gate. The decorative showcase never starts the editor. */
export function initializeWelcome(startEditor, doc = document) {
  const byId = id => doc.getElementById(id);
  const startup = byId('hannes-startup');
  const enter = byId('hannes-startup-enter');
  const progress = byId('hannes-startup-progress');
  const status = byId('hannes-startup-status');
  const error = byId('hannes-startup-error');
  const retry = byId('hannes-startup-retry');
  const loading = byId('hannes-startup-loading');
  const background = [...doc.querySelectorAll('body > header, body > main')];
  let starting = false;
  const win = doc.defaultView;
  const track = byId('hannes-showcase-track');
  const pages = [...track.querySelectorAll('.hannes-welcome-gallery')];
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
  const visibility = () => { startup.classList.toggle('hannes-tab-hidden', doc.hidden); schedule(); };
  doc.addEventListener('visibilitychange', visibility);
  visibility();
  retry.addEventListener('click', () => doc.defaultView.location.reload());
  // Yield across a paint boundary before beginning the next startup phase.
  const paint = () => new Promise(resolve => {
    if (doc.hidden) { win.setTimeout(resolve, 0); return; }
    let timer;
    const finish = () => { win.clearTimeout(timer); resolve(); };
    timer = win.setTimeout(finish, 100);
    win.requestAnimationFrame(() => win.requestAnimationFrame(finish));
  });
  async function step(value, message) {
    progress.value = value;
    status.textContent = message;
    await paint();
  }
  enter.addEventListener('click', async () => {
    if (starting) return;
    starting = true;
    enter.disabled = true;
    stopSlide();
    reduced?.removeEventListener('change', motionPreference);
    startup.classList.add('hannes-motion-paused');
    loading.hidden = false;
    status.focus();
    try {
      await step(0, 'Starting HANNES');
      await startEditor(step);
      await step(4, 'Editor ready');
      startup.hidden = true;
      doc.removeEventListener('visibilitychange', visibility);
      background.forEach(el => { el.inert = false; });
      // Move focus out of the now-hidden welcome screen without changing the graph.
      const main = doc.querySelector('body > main');
      main.setAttribute('tabindex', '-1');
      main.focus({preventScroll:true});
    } catch (cause) {
      console.error('HANNES initialization failed:', cause);
      loading.hidden = true;
      status.textContent = 'Startup failed';
      error.textContent = cause?.message || String(cause);
      error.hidden = false;
      retry.hidden = false;
      retry.focus();
    }
  });
  enter.disabled = false;
}
