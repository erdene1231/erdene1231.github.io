import {uiIcon} from './ui-icons.js?v=1';

let serial = 0;

// Native popovers stay above a modal library without escaping its focus scope.
// Each menu is a sibling of the document link, never part of its activation area.
export function createRowMenu({label, actions, disabled = false}) {
  const row = document.createElement('span');
  row.className = 'studio-row-menu';
  const trigger = document.createElement('button');
  trigger.className = 'studio-row-trigger';
  trigger.type = 'button';
  trigger.title = label;
  trigger.setAttribute('aria-label', label);
  trigger.setAttribute('aria-haspopup', 'menu');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.append(uiIcon('ellipsis', 20));

  const popup = document.createElement('div');
  popup.className = 'studio-row-actions';
  popup.id = 'studio-row-actions-' + ++serial;
  popup.popover = 'auto';
  popup.setAttribute('role', 'menu');
  popup.setAttribute('aria-label', label);
  trigger.setAttribute('aria-controls', popup.id);
  trigger.popoverTargetElement = popup;
  row.append(trigger, popup);
  const items = [];
  const close = () => {
    popup.hidePopover();
    trigger.focus({preventScroll: true});
  };
  for (const action of actions) {
    const link = action.href && !action.disabled;
    const item = document.createElement(link ? 'a' : 'button');
    if (link) {
      item.href = action.href;
      if (action.target) item.target = action.target;
      if (item.target === '_blank') item.rel = 'noopener noreferrer';
    } else {
      item.type = 'button';
      item.disabled = Boolean(action.disabled);
    }
    item.setAttribute('role', 'menuitem');
    item.tabIndex = -1;
    item.append(uiIcon(action.icon), action.label);
    if (!action.disabled) {
      items.push(item);
      item.addEventListener('click', event => {
        close();
        action.onSelect?.(event);
      });
    }
    popup.append(item);
  }
  trigger.disabled = disabled || !items.length;
  let last = false;
  function position() {
    if (!popup.matches(':popover-open')) return;
    const rect = trigger.getBoundingClientRect();
    const above = rect.top - 12;
    const below = innerHeight - rect.bottom - 12;
    const up = popup.scrollHeight > below && above > below;
    popup.style.maxHeight = Math.max(44, up ? above : below) + 'px';
    popup.style.top = (up ? rect.top - popup.offsetHeight - 4 : rect.bottom + 4) + 'px';
    popup.style.left = Math.max(8, Math.min(innerWidth - popup.offsetWidth - 8, rect.right - popup.offsetWidth)) + 'px';
  }
  trigger.addEventListener('keydown', event => {
    if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    last = event.key === 'ArrowUp';
    popup.showPopover({source: trigger});
  });
  popup.addEventListener('beforetoggle', event => {
    trigger.setAttribute('aria-expanded', String(event.newState === 'open'));
  });
  popup.addEventListener('toggle', () => {
    if (!popup.matches(':popover-open')) return;
    position();
    items.at(last ? -1 : 0).focus({preventScroll: true});
    last = false;
    const listeners = new AbortController();
    const signal = listeners.signal;
    window.addEventListener('resize', position, {signal});
    window.addEventListener('scroll', event => {
      if (!popup.contains(event.target)) position();
    }, {capture: true, signal});
    popup.addEventListener('beforetoggle', () => listeners.abort(), {once: true});
  });
  popup.addEventListener('keydown', event => {
    const index = items.indexOf(document.activeElement);
    const next = {
      ArrowUp: (index + items.length - 1) % items.length,
      ArrowDown: (index + 1) % items.length,
      Home: 0, End: items.length - 1
    };
    if (event.key === 'Tab' || event.key === 'Escape') {
      if (event.key === 'Escape') event.preventDefault();
      event.stopPropagation();
      close();
    } else if (Object.hasOwn(next, event.key)) {
      event.preventDefault();
      event.stopPropagation();
      items[next[event.key]].focus();
    }
  });
  return row;
}
