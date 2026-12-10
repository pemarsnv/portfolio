const pageSound = new Audio(new URL('assets/audio/page-turn.mp3', document.currentScript.src));
pageSound.preload = 'auto';
pageSound.volume = 0.22;
const motionAllowed = matchMedia('(prefers-reduced-motion: no-preference)');

function playPageTurn() {
  pageSound.currentTime = 0;
  pageSound.play().catch(() => {});
}

const arrivingFromHome = location.hash === '#slide-from-home';
const sectionArrival = {
  '#section-from-left': 'from-left',
  '#section-from-right': 'from-right',
}[location.hash];

if (arrivingFromHome || sectionArrival || location.hash === '#page-turn') {
  if (sectionArrival && motionAllowed.matches) {
    const section = document.querySelector('main.resume');
    if (section) {
      section.dataset.sectionEntrance = sectionArrival;
    }
  }

  const root = document.documentElement;
  if (arrivingFromHome && motionAllowed.matches) {
    document.body.addEventListener('animationstart', (event) => {
      if (event.target === document.body && event.animationName === 'resume-slide-in') {
        playPageTurn();
      }
    });
    root.classList.add('file-slide-in');
  } else {
    playPageTurn();
  }
  const cleanUrl = new URL(location.href);
  cleanUrl.hash = '';
  history.replaceState(null, '', cleanUrl.href);
}

let pendingNavigation;

function getSectionEntrance(link) {
  const section = link.closest('main.resume');
  if (!section) {
    return;
  }

  const tabs = [...section.querySelectorAll('.resume-tabs a[data-page-turn]')];
  const current = tabs.findIndex((tab) => tab.getAttribute('aria-current') === 'page');
  const next = tabs.findIndex((tab) => tab.href === link.href);
  if (current >= 0 && next >= 0 && current !== next) {
    return next > current ? 'from-right' : 'from-left';
  }
}

function prepareTakeoff() {
  const rabbit = document.querySelector('.welcome-sticker');
  if (!rabbit) {
    return Promise.resolve();
  }

  rabbit.style.setProperty('--windup-start', getComputedStyle(rabbit).translate);
  document.documentElement.classList.add('home-takeoff');
  const windup = rabbit.getAnimations().find((animation) => animation.animationName === 'usagi-windup');
  return windup?.finished.catch(() => {}) ?? Promise.resolve();
}

document.addEventListener('click', (event) => {
  if (event.target.closest('.french-option')) {
    window.alert('la version française arrive!/french version coming soon!');
  }
});

document.addEventListener('click', (event) => {
  const arrow = event.target.closest('button[data-notebook-step]');
  if (!arrow) {
    return;
  }

  const book = arrow.closest('.resume-book');
  const spreads = [...book.querySelectorAll('.notebook-bookmarks input[type="radio"]')];
  const currentIndex = spreads.findIndex((spread) => spread.checked);
  const nextIndex = currentIndex + Number(arrow.dataset.notebookStep);
  const nextSpread = spreads[nextIndex];
  if (!nextSpread) {
    return;
  }

  nextSpread.click();
  playPageTurn();
  book.querySelector('[data-notebook-status]').textContent =
    `Spread ${nextIndex + 1} of ${spreads.length}`;

  if (nextIndex === 0 || nextIndex === spreads.length - 1) {
    book.querySelector(`[data-notebook-step="${-Number(arrow.dataset.notebookStep)}"]`).focus({ preventScroll: true });
  }

  const cover = book.querySelector('.notebook-cover');
  if (cover.getBoundingClientRect().top < 0) {
    cover.scrollIntoView({ block: 'start' });
  }
});

document.addEventListener('click', async (event) => {
  const link = event.target.closest('a[data-page-turn]');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey ||
      event.ctrlKey || event.shiftKey || event.altKey) {
    return;
  }

  if (link.classList.contains('start-link') && document.documentElement.classList.contains('home-takeoff')) {
    event.preventDefault();
    return;
  }

  if (link.getAttribute('aria-current') === 'page') {
    event.preventDefault();
    pendingNavigation?.abort();
    return;
  }

  const slideFromHome = link.classList.contains('start-link') && motionAllowed.matches;
  const sectionEntrance = motionAllowed.matches ? getSectionEntrance(link) : undefined;
  const destination = new URL(link.href);
  destination.hash = slideFromHome ? 'slide-from-home' : 'page-turn';
  if (sectionEntrance) {
    destination.hash = 'section-' + sectionEntrance;
  }
  const takeoff = slideFromHome ? prepareTakeoff() : null;

  if (location.protocol === 'file:' && link.protocol === 'file:') {
    event.preventDefault();
    pendingNavigation?.abort();
    const navigation = new AbortController();
    pendingNavigation = navigation;
    await takeoff?.then(() => {
      if (!navigation.signal.aborted) {
        document.documentElement.classList.add('file-slide-out');
        const flight = document.body.getAnimations().find((animation) => animation.animationName === 'home-slide-out');
        return flight?.finished.catch(() => {});
      }
    });

    if (!navigation.signal.aborted) {
      location.assign(destination.href);
    }
    return;
  }

  if (link.origin !== location.origin) {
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

    const showSection = () => {
      if (navigation.signal.aborted) {
        return;
      }

      history.pushState(null, '', response.url);
      if (sectionEntrance) {
        main.dataset.sectionEntrance = sectionEntrance;
      }
      document.querySelector('main').replaceWith(main);
      document.body.className = nextPage.body.className;
      document.title = nextPage.title;
      window.scrollTo(0, 0);
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    };

    await takeoff;
    if (navigation.signal.aborted) {
      return;
    }

    if (slideFromHome && typeof document.startViewTransition === 'function') {
      const root = document.documentElement;
      root.classList.add('home-to-resume');
      try {
        const transition = document.startViewTransition(showSection);
        await transition.ready.catch(() => {});
        if (!navigation.signal.aborted) {
          playPageTurn();
        }
        await transition.finished;
      } finally {
        root.classList.remove('home-to-resume', 'home-takeoff');
      }
    } else {
      showSection();
      playPageTurn();
      document.documentElement.classList.remove('home-takeoff');
    }
  } catch {
    document.documentElement.classList.remove('home-takeoff');
    if (!navigation.signal.aborted) {
      location.assign(destination.href);
    }
  }
});

window.addEventListener('popstate', () => {
  pendingNavigation?.abort();
  location.reload();
});
