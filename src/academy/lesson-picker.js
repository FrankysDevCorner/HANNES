import { registerWindow } from '../editor/shared/dialogs/window-stack.js';
/** Compact, keyboard-accessible lesson selection with an in-app scrollbar. */
import { clientToLayout } from '../shared/ui-scale.js';

export function createLessonPicker(root, lessons, selectLesson) {
  const button = root.querySelector('[data-lesson]');
  const container = button.parentElement;
  const text = button.querySelector('span');
  const menu = document.createElement('div');
  menu.className = 'academy-lesson-menu';
  menu.id = 'academy-lesson-menu';
  menu.setAttribute('role', 'listbox');
  menu.setAttribute('aria-label', 'Academy lessons');
  menu.hidden = true;
  button.setAttribute('aria-haspopup', 'listbox');
  button.setAttribute('aria-controls', menu.id);
  button.setAttribute('aria-expanded', 'false');
  container.append(menu);
  const groups = new Map(), options = [];
  let selected = 0;
  for (const [i, lesson] of lessons.entries()) {
    let group = menu;
    if (lesson.section) {
      if (!groups.has(lesson.section)) {
        group = document.createElement('div');
        group.setAttribute('role', 'group');
        group.setAttribute('aria-label', lesson.section);
        const heading = document.createElement('div');
        heading.className = 'academy-lesson-section';
        heading.setAttribute('aria-hidden', 'true');
        heading.textContent = lesson.section;
        group.append(heading);
        menu.append(group);
        groups.set(lesson.section, group);
      } else group = groups.get(lesson.section);
    }
    const option = document.createElement('button');
    option.type = 'button';
    option.className = 'academy-lesson-option';
    option.setAttribute('role', 'option');
    option.tabIndex = -1;
    option.addEventListener('click', () => choose(i));
    options.push(option);
    group.append(option);
  }
  const sizeMenu = () => {
    const bottom = root.getBoundingClientRect().bottom;
    const top = button.getBoundingClientRect().bottom;
    menu.style.maxHeight = `${Math.max(0, Math.min(360, clientToLayout(bottom - top) - 12))}px`;
  };
  function focusOption(i) {
    options[i]?.focus({ preventScroll: true });
    options[i]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  let releaseWindow = null;
  function close(focus = false) {
    if (menu.hidden) return;
    releaseWindow?.(focus);
    releaseWindow = null;
    menu.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    if (focus) button.focus({ preventScroll: true });
  }
  function open() {
    sizeMenu();
    if (menu.hidden) releaseWindow = registerWindow(menu, () => close(true), {blocking:false, launcher:button});
    menu.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    focusOption(selected);
  }
  function choose(i) {
    close(true);
    selectLesson(i);
  }
  button.addEventListener('click', () => menu.hidden ? open() : close(true));
  button.addEventListener('keydown', event => {
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    open();
  });
  menu.addEventListener('keydown', event => {
    const index = options.indexOf(document.activeElement);
    let next;
    if (event.key === 'ArrowDown') next = Math.min(options.length - 1, index + 1);
    else if (event.key === 'ArrowUp') next = Math.max(0, index - 1);
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = options.length - 1;
    else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    } else if (event.key === 'Tab') {
      close(true);
      return; // Normal Tab/Shift+Tab moves on from the picker.
    } else return;
    event.preventDefault();
    event.stopPropagation();
    focusOption(next);
  });
  document.addEventListener('pointerdown', event => {
    if (!container.contains(event.target)) close();
  });
  container.addEventListener('focusout', event => {
    if (event.relatedTarget && !container.contains(event.relatedTarget)) close();
  });
  // Keep the popup within the reader after resize, including viewport changes.
  new ResizeObserver(() => { if (!menu.hidden) sizeMenu(); }).observe(root);
  return {
    button, close,
    update(index, labels) {
      selected = index;
      for (const [i, option] of options.entries()) {
        option.textContent = labels[i];
        option.setAttribute('aria-selected', String(i === selected));
      }
      text.textContent = labels[selected];
      button.setAttribute('aria-label', `Select lesson: ${labels[selected]}`);
    }
  };
}
