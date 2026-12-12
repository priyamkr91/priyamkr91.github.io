(() => {
  'use strict';

  const ready = (callback) => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', callback, { once: true });
    } else {
      callback();
    }
  };

  ready(() => {
    document.documentElement.classList.add('js');
    const menuButton = document.getElementById('menu-toggle');
    const navigation = document.getElementById('primary-nav');
    const toast = document.getElementById('toast');
    let toastTimer;

    const announce = (message) => {
      if (!toast) return;
      window.clearTimeout(toastTimer);
      toast.textContent = message;
      toast.classList.add('is-visible');
      toastTimer = window.setTimeout(() => {
        toast.classList.remove('is-visible');
        toast.textContent = '';
      }, 4000);
    };

    const setMenu = (expanded, restoreFocus = false) => {
      if (!menuButton || !navigation) return;
      menuButton.setAttribute('aria-expanded', String(expanded));
      menuButton.setAttribute('aria-label', expanded ? 'Close navigation' : 'Open navigation');
      document.body.classList.toggle('menu-open', expanded);
      if (restoreFocus) menuButton.focus({ preventScroll: true });
    };

    if (menuButton && navigation) {
      menuButton.addEventListener('click', () => {
        setMenu(menuButton.getAttribute('aria-expanded') !== 'true');
      });

      navigation.addEventListener('click', (event) => {
        if (event.target instanceof Element && event.target.closest('a')) {
          setMenu(false);
        }
      });

      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
          setMenu(false, navigation.contains(document.activeElement));
        }
      });

      window.addEventListener('resize', () => {
        if (menuButton.getAttribute('aria-expanded') === 'true' && menuButton.offsetParent === null) {
          setMenu(false);
        }
      }, { passive: true });
    }

    const signalTabs = Array.from(document.querySelectorAll('[data-signal-tab]'));
    const signalPanels = Array.from(document.querySelectorAll('[data-signal-panel]'));

    if (signalTabs.length && signalPanels.length) {
      const signalRoot = document.documentElement;
      const signalDelay = 5000;
      let signalTimer = null;
      let signalAnimations = [];
      let transitionVersion = 0;
      const canRotateSignal = () => !document.hidden && signalRoot.dataset.motion !== 'paused';
      const selectedSignal = () => signalTabs.find((tab) => tab.getAttribute('aria-selected') === 'true') || signalTabs[0];
      const panelFor = (tab) => signalPanels.find((panel) => panel.dataset.signalPanel === tab.dataset.signalTab);
      const setPanelAccess = (panel, selected) => {
        panel.inert = !selected;
        if (selected) panel.removeAttribute('aria-hidden');
        else panel.setAttribute('aria-hidden', 'true');
      };
      // Cancel stale transitions and keep exactly the current panel in the layout.
      const settleSignal = () => {
        transitionVersion += 1;
        const active = panelFor(selectedSignal());
        signalPanels.forEach((panel) => {
          panel.hidden = panel !== active;
          setPanelAccess(panel, panel === active);
        });
        const previousAnimations = signalAnimations;
        signalAnimations = [];
        previousAnimations.forEach((animation) => animation.cancel());
      };
      const selectSignal = (tab, moveFocus = false, animate = true) => {
        const oldTab = selectedSignal();
        const oldPanel = panelFor(oldTab);
        const newPanel = panelFor(tab);
        if (!newPanel) return;
        settleSignal();
        signalTabs.forEach((candidate) => {
          const selected = candidate === tab;
          candidate.setAttribute('aria-selected', String(selected));
          candidate.tabIndex = selected ? 0 : -1;
          candidate.classList.toggle('is-active', selected);
        });
        if (moveFocus || (oldPanel !== newPanel && oldPanel && oldPanel.contains(document.activeElement))) {
          tab.focus({ preventScroll: true });
        }
        signalPanels.forEach((panel) => {
          panel.hidden = panel !== newPanel;
          setPanelAccess(panel, panel === newPanel);
        });
        if (!animate || !canRotateSignal() || !oldPanel || oldPanel === newPanel ||
            typeof newPanel.animate !== 'function' || typeof oldPanel.animate !== 'function') return;

        // Both panels share one grid cell. The outgoing panel is visible only
        // during the transition and is excluded from keyboard and screen-reader access.
        const version = transitionVersion;
        oldPanel.hidden = false;
        try {
          signalAnimations.push(oldPanel.animate([
            { opacity: 1, transform: 'translate3d(0, 0, 0)' },
            { opacity: 0, transform: 'translate3d(-24px, -7px, 0)' }
          ], { duration: 240, easing: 'cubic-bezier(.4, 0, .65, 1)', fill: 'both' }));
          signalAnimations.push(newPanel.animate([
            { opacity: 0, transform: 'translate3d(28px, 10px, 0)' },
            { opacity: 1, transform: 'translate3d(0, 0, 0)' }
          ], { delay: 100, duration: 420, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'both' }));
          Promise.all(signalAnimations.map((animation) => animation.finished)).then(() => {
            if (version === transitionVersion) settleSignal();
          }).catch(() => {
            if (version === transitionVersion) settleSignal();
          });
        } catch (_) {
          settleSignal();
        }
      };
      const stopSignalRotation = () => {
        if (signalTimer !== null) window.clearTimeout(signalTimer);
        signalTimer = null;
      };
      const restartSignalRotation = () => {
        stopSignalRotation();
        if (signalTabs.length < 2 || !canRotateSignal()) return;
        signalTimer = window.setTimeout(() => {
          signalTimer = null;
          if (!canRotateSignal()) return;
          // Do not hide content while a keyboard user is focused inside a panel.
          if (!signalPanels.some((panel) => panel.contains(document.activeElement)) &&
              !signalTabs.some((tab) => tab === document.activeElement && tab.matches(':focus-visible'))) {
            const current = signalTabs.indexOf(selectedSignal());
            selectSignal(signalTabs[(current + 1) % signalTabs.length]);
          }
          restartSignalRotation();
        }, signalDelay);
      };
      const onSignalEnvironmentChange = () => {
        if (!canRotateSignal()) settleSignal();
        restartSignalRotation();
      };
      signalTabs.forEach((tab, index) => {
        tab.addEventListener('click', () => {
          selectSignal(tab);
          restartSignalRotation();
        });
        tab.addEventListener('keydown', (event) => {
          let nextIndex;
          if (event.key === 'ArrowRight') nextIndex = (index + 1) % signalTabs.length;
          else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + signalTabs.length) % signalTabs.length;
          else if (event.key === 'Home') nextIndex = 0;
          else if (event.key === 'End') nextIndex = signalTabs.length - 1;
          else return;
          event.preventDefault();
          selectSignal(signalTabs[nextIndex], true);
          restartSignalRotation();
        });
      });
      selectSignal(selectedSignal(), false, false);
      document.addEventListener('visibilitychange', onSignalEnvironmentChange);
      new MutationObserver(onSignalEnvironmentChange).observe(signalRoot, {
        attributes: true, attributeFilter: ['data-motion']
      });
      restartSignalRotation();
    }

    const filterButtons = Array.from(document.querySelectorAll('[data-filter]'));
    const caseCards = Array.from(document.querySelectorAll('.case-card[data-category]'));
    const workCount = document.getElementById('work-count');

    const filterWork = (filter) => {
      let visible = 0;
      caseCards.forEach((card) => {
        const categories = (card.dataset.category || '').split(/\s+/);
        const matches = filter === 'all' || categories.includes(filter);
        card.hidden = !matches;
        if (matches) visible += 1;
      });
      filterButtons.forEach((button) => {
        const selected = button.dataset.filter === filter;
        button.setAttribute('aria-pressed', String(selected));
        button.classList.toggle('is-active', selected);
      });
      if (workCount) {
        workCount.textContent = `${visible} ${visible === 1 ? 'practice area' : 'practice areas'}`;
      }
    };

    if (filterButtons.length && caseCards.length) {
      filterButtons.forEach((button) => {
        button.addEventListener('click', () => filterWork(button.dataset.filter || 'all'));
      });
      const initialFilter = filterButtons.find((button) => button.getAttribute('aria-pressed') === 'true');
      filterWork(initialFilter ? initialFilter.dataset.filter : 'all');
    }

    const dialog = document.getElementById('case-dialog');
    const dialogBody = dialog ? dialog.querySelector('.dialog-body') : null;
    let dialogOpener = null;

    if (dialog && dialogBody && typeof dialog.showModal === 'function') {
      document.addEventListener('click', (event) => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (!(event.target instanceof Element)) return;
        const link = event.target.closest('a[data-case]');
        if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
        const template = document.getElementById(`case-template-${link.dataset.case}`);
        if (!(template instanceof HTMLTemplateElement)) return;

        dialogBody.replaceChildren(template.content.cloneNode(true));
        const heading = dialogBody.querySelector('h2');
        if (heading) {
          heading.id = 'dialog-title';
          dialog.setAttribute('aria-labelledby', heading.id);
        } else {
          dialog.removeAttribute('aria-labelledby');
          dialog.setAttribute('aria-label', 'Expertise details');
        }

        try {
          dialogOpener = link;
          dialog.showModal();
          dialogBody.scrollTop = 0;
          dialog.scrollTop = 0;
          document.body.classList.add('dialog-open');
          event.preventDefault();
        } catch (_) {
          dialogOpener = null;
          // The ordinary link remains available if the dialog cannot open.
        }
      });

      dialog.querySelectorAll('[data-dialog-close]').forEach((button) => {
        button.addEventListener('click', () => dialog.close());
      });

      dialog.addEventListener('click', (event) => {
        if (event.target !== dialog) return;
        const bounds = dialog.getBoundingClientRect();
        const outside = event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom;
        if (outside) dialog.close();
      });

      dialog.addEventListener('close', () => {
        document.body.classList.remove('dialog-open');
        if (dialogOpener && dialogOpener.isConnected) {
          dialogOpener.focus({ preventScroll: true });
        }
        dialogOpener = null;
      });
    }

    document.querySelectorAll('[data-print]').forEach((button) => {
      button.addEventListener('click', () => window.print());
    });

    const fallbackCopy = (value, sourceButton) => {
      const field = document.createElement('textarea');
      field.value = value;
      field.readOnly = true;
      field.tabIndex = -1;
      field.setAttribute('aria-hidden', 'true');
      Object.assign(field.style, {
        position: 'fixed',
        left: '-9999px',
        top: '0',
        opacity: '0',
        pointerEvents: 'none'
      });
      const focused = document.activeElement;
      (sourceButton.closest('dialog[open]') || document.body).append(field);
      let copied = false;
      try {
        field.select();
        field.setSelectionRange(0, value.length);
        copied = typeof document.execCommand === 'function' && document.execCommand('copy');
      } catch (_) {
        copied = false;
      } finally {
        field.remove();
        if (focused && typeof focused.focus === 'function') focused.focus({ preventScroll: true });
      }
      return copied;
    };

    document.querySelectorAll('[data-copy-email]').forEach((button) => {
      let copying = false;
      let resetTimer;
      const originalChildren = Array.from(button.childNodes, (node) => node.cloneNode(true));
      const originalLabel = button.getAttribute('aria-label');

      button.addEventListener('click', async () => {
        const email = (button.getAttribute('data-copy-email') || '').trim();
        if (!email || copying) return;
        copying = true;
        button.setAttribute('aria-busy', 'true');
        let copied = false;
        try {
          if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            await navigator.clipboard.writeText(email);
            copied = true;
          }
        } catch (_) {
          copied = false;
        }
        if (!copied) copied = fallbackCopy(email, button);

        const label = copied ? 'Email copied' : 'Copy unavailable';
        button.textContent = label;
        button.setAttribute('aria-label', label);
        button.removeAttribute('aria-busy');
        copying = false;
        announce(copied ? 'Email address copied to your clipboard.' : 'Please select and copy the displayed email address.');
        window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => {
          button.replaceChildren(...originalChildren.map((node) => node.cloneNode(true)));
          if (originalLabel === null) button.removeAttribute('aria-label');
          else button.setAttribute('aria-label', originalLabel);
        }, 2600);
      });
    });

    if (navigation && 'IntersectionObserver' in window) {
      const sectionLinks = Array.from(navigation.querySelectorAll('a[href^="#"]'));
      const sections = new Map();
      sectionLinks.forEach((link) => {
        try {
          const id = decodeURIComponent(link.getAttribute('href').slice(1));
          const section = id ? document.getElementById(id) : null;
          if (section) sections.set(section, link);
        } catch (_) {
          // Invalid fragment links keep their ordinary browser behavior.
        }
      });

      if (sections.size) {
        const visibleSections = new Set();
        const observer = new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) visibleSections.add(entry.target);
            else visibleSections.delete(entry.target);
          });
          const active = Array.from(visibleSections).sort((a, b) =>
            Math.abs(a.getBoundingClientRect().top) - Math.abs(b.getBoundingClientRect().top)
          )[0];
          if (!active) return;
          sections.forEach((link, section) => {
            const selected = section === active;
            link.classList.toggle('is-current', selected);
            if (selected) link.setAttribute('aria-current', 'location');
            else link.removeAttribute('aria-current');
          });
        }, { rootMargin: '-10% 0px -55% 0px', threshold: 0 });
        sections.forEach((_, section) => observer.observe(section));
      }
    }
  });
})();
