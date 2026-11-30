const pageSound = new Audio('assets/audio/page-turn.mp3');
pageSound.preload = 'auto';
pageSound.volume = 0.15;

let pendingNavigation;

document.addEventListener('click', async (event) => {
  const link = event.target.closest('a[data-page-turn]');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey ||
      event.ctrlKey || event.shiftKey || event.altKey) {
    return;
  }

  if (link.getAttribute('aria-current') === 'page') {
    event.preventDefault();
    pendingNavigation?.abort();
    return;
  }

  pageSound.currentTime = 0;
  pageSound.play().catch(() => {});

  if (link.origin !== location.origin || location.protocol === 'file:') {
    return;
  }

  event.preventDefault();
  pendingNavigation?.abort();
  const navigation = new AbortController();
  pendingNavigation = navigation;

  try {
    const response = await fetch(link.href, { signal: navigation.signal });
    if (!response.ok) {
      throw new Error('Could not load the next page');
    }
    const nextPage = new DOMParser().parseFromString(await response.text(), 'text/html');
    const main = nextPage.querySelector('main.resume');
    const heading = main?.querySelector('h1');
    if (!main || !heading) {
      throw new Error('The requested section is unavailable');
    }
    if (navigation.signal.aborted) {
      return;
    }

    history.pushState(null, '', response.url);
    document.querySelector('main').replaceWith(main);
    document.body.className = nextPage.body.className;
    document.title = nextPage.title;
    window.scrollTo(0, 0);
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  } catch {
    if (!navigation.signal.aborted) {
      location.assign(link.href);
    }
  }
});

window.addEventListener('popstate', () => {
  pendingNavigation?.abort();
  location.reload();
});
