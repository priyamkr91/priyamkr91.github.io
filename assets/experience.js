(() => {
  'use strict';

  const onReady = (callback) => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', callback, { once: true });
    } else {
      callback();
    }
  };

  onReady(() => {
    const root = document.documentElement;
    const themeKey = 'pk-portfolio-theme';
    const motionKey = 'pk-portfolio-motion';
    const themeButtons = Array.from(document.querySelectorAll('[data-theme-toggle]'));
    const motionButtons = Array.from(document.querySelectorAll('[data-motion-toggle]'));
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

    const readPreference = (key) => {
      try { return window.localStorage.getItem(key); } catch (_) { return null; }
    };
    const savePreference = (key, value) => {
      try { window.localStorage.setItem(key, value); } catch (_) { /* The controls still work without storage. */ }
    };
    const listenToMedia = (query, callback) => {
      if (typeof query.addEventListener === 'function') query.addEventListener('change', callback);
      else if (typeof query.addListener === 'function') query.addListener(callback);
    };
    const setMeta = (name, content) => {
      let tag = document.querySelector(`meta[name="${name}"]`);
      if (!tag) {
        tag = document.createElement('meta');
        tag.name = name;
        document.head.append(tag);
      }
      tag.content = content;
    };

    const applyTheme = (value) => {
      const theme = value === 'light' ? 'light' : 'dark';
      root.dataset.theme = theme;
      const destination = theme === 'dark' ? 'light' : 'dark';
      themeButtons.forEach((button) => {
        const label = button.querySelector('[data-theme-label]');
        if (label) label.textContent = destination === 'light' ? 'Light' : 'Dark';
        button.setAttribute('aria-label', `Switch to ${destination} theme`);
        button.title = `Switch to ${destination} theme`;
      });
      setMeta('theme-color', theme === 'dark' ? '#0b1213' : '#fafcf9');
      setMeta('color-scheme', theme);
    };

    const savedTheme = readPreference(themeKey);
    applyTheme(savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : root.dataset.theme);
    themeButtons.forEach((button) => {
      button.addEventListener('click', () => {
        const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        savePreference(themeKey, next);
      });
    });

    const validMotionPreference = (value) => value === 'paused' || value === 'running' ? value : null;
    let explicitMotion = validMotionPreference(readPreference(motionKey));
    let motionAllowed = !reducedMotion.matches && explicitMotion !== 'paused';
    const canAnimate = () => motionAllowed && !document.hidden;
    const dialogIsOpen = () => document.body.classList.contains('dialog-open') || Boolean(document.querySelector('dialog[open]'));

    // Scroll feedback is event-driven and remains useful with animation paused.
    const progressBars = Array.from(document.querySelectorAll('[data-reading-progress]'));
    let progressFrame = 0;
    const updateProgress = () => {
      progressFrame = 0;
      const maximum = Math.max(0, root.scrollHeight - window.innerHeight);
      const position = Math.max(0, window.scrollY || root.scrollTop || 0);
      const amount = maximum > 0 ? Math.min(1, position / maximum) : 0;
      progressBars.forEach((bar) => {
        bar.style.transform = `scaleX(${amount})`;
        if (bar.getAttribute('role') === 'progressbar') {
          bar.setAttribute('aria-valuenow', String(Math.round(amount * 100)));
        }
      });
    };
    const scheduleProgress = () => {
      if (progressBars.length && !progressFrame) progressFrame = window.requestAnimationFrame(updateProgress);
    };
    if (progressBars.length) {
      window.addEventListener('scroll', scheduleProgress, { passive: true });
      window.addEventListener('resize', scheduleProgress, { passive: true });
      window.addEventListener('load', scheduleProgress, { once: true });
      if ('ResizeObserver' in window) new ResizeObserver(scheduleProgress).observe(document.body);
      scheduleProgress();
    }

    const cursor = document.querySelector('.qa-cursor');
    const cursorLabel = cursor ? cursor.querySelector('[data-cursor-label]') : null;
    let cursorFrame = 0;
    let cursorVisible = false;
    let currentX = 0;
    let currentY = 0;
    let targetX = 0;
    let targetY = 0;
    const cursorAllowed = () => Boolean(cursor) && canAnimate() && finePointer.matches && !dialogIsOpen();
    const hideCursor = () => {
      if (cursorFrame) window.cancelAnimationFrame(cursorFrame);
      cursorFrame = 0;
      cursorVisible = false;
      if (cursor) cursor.classList.remove('is-visible', 'is-action', 'is-pressed');
    };
    const positionCursor = () => {
      if (cursor) cursor.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`;
    };
    const followPointer = () => {
      cursorFrame = 0;
      if (!cursorAllowed() || !cursorVisible) {
        hideCursor();
        return;
      }
      const differenceX = targetX - currentX;
      const differenceY = targetY - currentY;
      if (Math.abs(differenceX) + Math.abs(differenceY) < 0.15) {
        currentX = targetX;
        currentY = targetY;
        positionCursor();
        return;
      }
      currentX += differenceX * 0.3;
      currentY += differenceY * 0.3;
      positionCursor();
      cursorFrame = window.requestAnimationFrame(followPointer);
    };

    if (cursor) {
      document.addEventListener('pointermove', (event) => {
        if (event.pointerType === 'touch' || !cursorAllowed()) {
          hideCursor();
          return;
        }
        targetX = event.clientX;
        targetY = event.clientY;
        if (!cursorVisible) {
          currentX = targetX;
          currentY = targetY;
          positionCursor();
          cursorVisible = true;
          cursor.classList.add('is-visible');
        }
        const target = event.target instanceof Element ? event.target : null;
        let label = 'INSPECT';
        let action = false;
        if (target && target.closest('[data-theme-toggle]')) {
          label = 'THEME';
          action = true;
        } else if (target && target.closest('a[data-case]')) {
          label = 'EXPLORE';
          action = true;
        } else if (target && target.closest('button, a, summary, [role="button"], input, select, textarea')) {
          label = 'ACTIVATE';
          action = true;
        } else if (target && target.closest('.case-card')) {
          label = 'INSPECT';
        }
        if (cursorLabel && cursorLabel.textContent !== label) cursorLabel.textContent = label;
        cursor.classList.toggle('is-action', action);
        if (!cursorFrame) cursorFrame = window.requestAnimationFrame(followPointer);
      }, { passive: true });
      document.addEventListener('pointerdown', (event) => {
        if (event.pointerType !== 'touch' && cursorVisible && cursorAllowed()) cursor.classList.add('is-pressed');
      }, { passive: true });
      document.addEventListener('pointerup', () => cursor.classList.remove('is-pressed'), { passive: true });
      document.addEventListener('pointercancel', hideCursor, { passive: true });
      document.documentElement.addEventListener('pointerleave', hideCursor, { passive: true });
      window.addEventListener('blur', hideCursor);
      document.addEventListener('mouseout', (event) => {
        if (!event.relatedTarget) hideCursor();
      }, { passive: true });
      if ('MutationObserver' in window) {
        const dialogObserver = new MutationObserver(() => {
          if (dialogIsOpen()) hideCursor();
        });
        dialogObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
        document.querySelectorAll('dialog').forEach((element) => {
          dialogObserver.observe(element, { attributes: true, attributeFilter: ['open'] });
        });
      }
    }

    const interactiveSurfaces = Array.from(document.querySelectorAll('.case-card, .signal-board, .expertise-grid article'));
    const resetSurface = (surface) => {
      surface.style.removeProperty('--pointer-x');
      surface.style.removeProperty('--pointer-y');
      surface.style.setProperty('--tilt-x', '0deg');
      surface.style.setProperty('--tilt-y', '0deg');
      surface.classList.remove('is-scanning');
    };
    const resetSurfaces = () => interactiveSurfaces.forEach(resetSurface);
    const surfaceAllowed = (event) => event.pointerType !== 'touch' && canAnimate() && finePointer.matches && !dialogIsOpen();
    interactiveSurfaces.forEach((surface) => {
      surface.addEventListener('pointerenter', (event) => {
        if (surfaceAllowed(event) && surface.classList.contains('signal-board')) surface.classList.add('is-scanning');
      }, { passive: true });
      surface.addEventListener('pointermove', (event) => {
        if (!surfaceAllowed(event)) {
          resetSurface(surface);
          return;
        }
        const bounds = surface.getBoundingClientRect();
        const x = Math.max(0, Math.min(bounds.width, event.clientX - bounds.left));
        const y = Math.max(0, Math.min(bounds.height, event.clientY - bounds.top));
        const tiltX = bounds.height ? -((y / bounds.height) - 0.5) * 2.4 : 0;
        const tiltY = bounds.width ? ((x / bounds.width) - 0.5) * 2.4 : 0;
        surface.style.setProperty('--pointer-x', `${x.toFixed(1)}px`);
        surface.style.setProperty('--pointer-y', `${y.toFixed(1)}px`);
        surface.style.setProperty('--tilt-x', `${Math.max(-1.2, Math.min(1.2, tiltX)).toFixed(2)}deg`);
        surface.style.setProperty('--tilt-y', `${Math.max(-1.2, Math.min(1.2, tiltY)).toFixed(2)}deg`);
        if (surface.classList.contains('signal-board')) surface.classList.add('is-scanning');
      }, { passive: true });
      surface.addEventListener('pointerleave', () => resetSurface(surface), { passive: true });
    });

    const revealItems = Array.from(document.querySelectorAll('[data-reveal]'));
    let revealObserver = null;
    const revealEverything = () => {
      if (revealObserver) revealObserver.disconnect();
      revealItems.forEach((element) => element.classList.add('is-revealed'));
    };
    const prepareReveals = () => {
      if (!canAnimate() || !('IntersectionObserver' in window)) {
        revealEverything();
        return;
      }
      try {
        if (!revealObserver) {
          revealObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
              if (!entry.isIntersecting) return;
              entry.target.classList.add('is-revealed');
              revealObserver.unobserve(entry.target);
            });
          }, { rootMargin: '0px 0px -24px 0px', threshold: 0.08 });
        }
        revealItems.forEach((element) => {
          if (element.classList.contains('is-revealed')) return;
          if (element.getBoundingClientRect().top < window.innerHeight) {
            element.classList.add('is-revealed');
          } else {
            element.classList.add('reveal-ready');
            revealObserver.observe(element);
          }
        });
      } catch (_) {
        revealEverything();
      }
    };

    const focusWords = Array.from(document.querySelectorAll('[data-focus-word]'));
    const wordOptions = ['functionality', 'data integrity', 'live workflows', 'reliability'];
    let wordIndex = focusWords.length ? Math.max(0, wordOptions.indexOf(focusWords[0].textContent.trim())) : 0;
    let wordInterval = 0;
    let wordSwapTimer = 0;
    let wordInView = focusWords.some((word) => {
      const bounds = word.getBoundingClientRect();
      return bounds.bottom > 0 && bounds.top < window.innerHeight;
    });
    const stopWords = () => {
      if (wordInterval) window.clearInterval(wordInterval);
      if (wordSwapTimer) window.clearTimeout(wordSwapTimer);
      wordInterval = 0;
      wordSwapTimer = 0;
      focusWords.forEach((word) => word.classList.remove('is-changing'));
    };
    const startWords = () => {
      if (!focusWords.length || wordInterval || !canAnimate() || !wordInView) return;
      wordInterval = window.setInterval(() => {
        if (!canAnimate() || !wordInView) {
          stopWords();
          return;
        }
        focusWords.forEach((word) => word.classList.add('is-changing'));
        wordSwapTimer = window.setTimeout(() => {
          wordSwapTimer = 0;
          if (!canAnimate() || !wordInView) {
            stopWords();
            return;
          }
          wordIndex = (wordIndex + 1) % wordOptions.length;
          focusWords.forEach((word) => {
            word.textContent = wordOptions[wordIndex];
            word.classList.remove('is-changing');
          });
        }, 180);
      }, 3500);
    };
    if (focusWords.length && 'IntersectionObserver' in window) {
      const visibleWords = new Set();
      const wordObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) visibleWords.add(entry.target);
          else visibleWords.delete(entry.target);
        });
        wordInView = visibleWords.size > 0;
        if (wordInView) startWords();
        else stopWords();
      });
      focusWords.forEach((word) => wordObserver.observe(word));
    }

    const applyMotion = () => {
      motionAllowed = !reducedMotion.matches && explicitMotion !== 'paused';
      root.dataset.motion = motionAllowed ? 'running' : 'paused';
      root.classList.toggle('motion-paused', !motionAllowed);
      motionButtons.forEach((button) => {
        const label = button.querySelector('[data-motion-label]');
        const action = motionAllowed ? 'Pause motion' : 'Resume motion';
        if (label) label.textContent = action;
        button.setAttribute('aria-pressed', String(!motionAllowed));
        button.disabled = reducedMotion.matches;
        const description = reducedMotion.matches ? 'Motion is reduced by your device preference' : action;
        button.setAttribute('aria-label', description);
        button.title = description;
      });
      if (!canAnimate()) {
        hideCursor();
        resetSurfaces();
        stopWords();
        revealEverything();
      } else {
        prepareReveals();
        startWords();
      }
    };
    motionButtons.forEach((button) => {
      button.addEventListener('click', () => {
        if (reducedMotion.matches) return;
        explicitMotion = motionAllowed ? 'paused' : 'running';
        savePreference(motionKey, explicitMotion);
        applyMotion();
      });
    });
    listenToMedia(reducedMotion, applyMotion);
    listenToMedia(finePointer, () => {
      if (!finePointer.matches) {
        hideCursor();
        resetSurfaces();
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        hideCursor();
        resetSurfaces();
        stopWords();
      } else {
        if (canAnimate()) startWords();
        scheduleProgress();
      }
    });
    window.addEventListener('storage', (event) => {
      if (event.key === themeKey || event.key === null) applyTheme(readPreference(themeKey));
      if (event.key === motionKey || event.key === null) {
        explicitMotion = validMotionPreference(readPreference(motionKey));
        applyMotion();
      }
    });
    applyMotion();
  });
})();
