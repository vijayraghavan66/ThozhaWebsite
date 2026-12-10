const menu = document.querySelector('#menu');
const nav = document.querySelector('#nav');
const expanded = () => menu.getAttribute('aria-expanded') === 'true';

// The film reproduces the initial missed event binding with ?revision=draft.
if (new URLSearchParams(location.search).get('revision') !== 'draft') {
  menu.addEventListener('click', () => {
    menu.setAttribute('aria-expanded', String(!expanded()));
  });
}
nav.addEventListener('click', () => menu.setAttribute('aria-expanded', 'false'));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && expanded()) {
    menu.setAttribute('aria-expanded', 'false');
    menu.focus();
  }
});

// Test bridge runs only in the film’s offscreen, sandboxed mobile fixtures.
if (window.parent !== window && new URLSearchParams(location.search).has('check')) {
  addEventListener('message', event => {
    if (event.source !== parent || event.data?.type !== 'verify-menu') return;
    menu.setAttribute('aria-expanded', 'false');
    menu.click();
    const passes = expanded() && getComputedStyle(nav).display !== 'none';
    const link = nav.querySelector('a');
    const linksResolve = Boolean(document.querySelector(link.hash));
    if (passes) link.click();
    parent.postMessage({type:'menu-result', viewport:innerWidth, opens:passes,
      linksResolve, closes:passes && !expanded()}, '*');
  });
}
