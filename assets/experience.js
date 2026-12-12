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

    const readPreference = (key) => {
      try { return window.localStorage.getItem(key); } catch (_) { return null; }
    };
    const savePreference = (key, value) => {
      try { window.localStorage.setItem(key, value); } catch (_) { /* The controls still work without storage. */ }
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
    const resolveMotion = () => explicitMotion !== 'paused';
    let motionAllowed = resolveMotion();
    const canAnimate = () => motionAllowed && !document.hidden;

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

    // Actual pointer events, rather than the primary pointer's media query,
    // also support a mouse connected to a touch-first laptop.
    const isMouseInput = (event) => event.pointerType === 'mouse' || event.pointerType === 'pen' ||
      (!('PointerEvent' in window) && event.type.startsWith('mouse'));
    const controlSelector = 'button, a[href], summary, [role="button"], input[type="button"], input[type="submit"]';
    const pointerLayer = document.createElement('div');
    pointerLayer.className = 'pointer-effects';
    pointerLayer.setAttribute('aria-hidden', 'true');
    pointerLayer.dataset.pointerActive = 'false';
    Object.assign(pointerLayer.style, {
      position: 'fixed', inset: '0', width: '100vw', height: '100vh',
      overflow: 'hidden', pointerEvents: 'none', zIndex: '2147483647'
    });
    document.body.append(pointerLayer);

    let cursor = document.querySelector('.qa-cursor');
    if (!cursor) {
      cursor = document.createElement('div');
      cursor.className = 'qa-cursor';
      cursor.setAttribute('aria-hidden', 'true');
    }
    const addCursorPart = (className, selector) => {
      let part = cursor.querySelector(selector);
      if (!part) {
        part = document.createElement('span');
        part.className = className;
        cursor.append(part);
      }
      return part;
    };
    const cursorCrosshair = addCursorPart('cursor-crosshair', '.cursor-crosshair');
    addCursorPart('cursor-core cursor-dot', '.cursor-dot');
    addCursorPart('cursor-radar-ring', '.cursor-radar-ring');
    addCursorPart('cursor-ripple', '.cursor-ripple');
    let cursorLabel = cursor.querySelector('[data-cursor-label]');
    if (!cursorLabel) {
      cursorLabel = document.createElement('span');
      cursorLabel.dataset.cursorLabel = '';
      cursor.append(cursorLabel);
    }
    cursor.style.pointerEvents = 'none';
    const trails = Array.from({ length: 9 }, (_, index) => {
      const element = document.createElement('span');
      element.className = 'cursor-trail qa-cursor-trail';
      element.style.pointerEvents = 'none';
      element.style.opacity = '0';
      element.style.setProperty('--trail-scale', String(1 - index * 0.075));
      pointerLayer.append(element);
      return { element, x: 0, y: 0, scale: 1 - index * 0.075 };
    });
    pointerLayer.append(cursor);

    const syncPointerLayer = () => {
      const dialogs = Array.from(document.querySelectorAll('dialog[open]'));
      const parent = dialogs[dialogs.length - 1] || document.body;
      if (pointerLayer.parentElement !== parent) parent.append(pointerLayer);
    };
    if ('MutationObserver' in window) {
      const dialogObserver = new MutationObserver(syncPointerLayer);
      dialogObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
      document.querySelectorAll('dialog').forEach((element) => {
        dialogObserver.observe(element, { attributes: true, attributeFilter: ['open'] });
      });
    }
    document.addEventListener('toggle', syncPointerLayer, true);
    document.addEventListener('close', syncPointerLayer, true);

    let cursorFrame = 0;
    let cursorVisible = false;
    let pointerPresent = false;
    let currentX = 0;
    let currentY = 0;
    let targetX = 0;
    let targetY = 0;
    let lastPointerMove = 0;
    let lastMouseSample = null;
    let cursorClickTimer = 0;
    let hoveredControl = null;
    const clickedControls = new Map();
    const activeBursts = new Map();
    const clearHover = () => {
      if (!hoveredControl) return;
      hoveredControl.classList.remove('is-hovered');
      hoveredControl.style.removeProperty('--hover-x');
      hoveredControl.style.removeProperty('--hover-y');
      hoveredControl = null;
    };
    const removeBurst = (burst) => {
      window.clearTimeout(activeBursts.get(burst));
      activeBursts.delete(burst);
      burst.remove();
    };
    const clearBursts = () => {
      Array.from(activeBursts.keys()).forEach(removeBurst);
      clickedControls.forEach((timer, control) => {
        window.clearTimeout(timer);
        control.classList.remove('is-clicked');
      });
      clickedControls.clear();
      window.clearTimeout(cursorClickTimer);
      cursor.classList.remove('is-clicked');
    };
    const hideCursor = () => {
      root.classList.remove('custom-cursor-active');
      if (cursorFrame) window.cancelAnimationFrame(cursorFrame);
      cursorFrame = 0;
      cursorVisible = false;
      pointerPresent = false;
      pointerLayer.dataset.pointerActive = 'false';
      pointerLayer.classList.remove('is-mouse-active');
      cursor.classList.remove('is-visible', 'is-moving', 'is-action', 'is-pressed');
      trails.forEach(({ element }) => {
        element.style.opacity = '0';
        element.classList.remove('is-visible');
      });
      clearHover();
    };
    const positionCursor = () => {
      try {
        cursor.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`;
        const style = window.getComputedStyle(cursor);
        const layerStyle = window.getComputedStyle(pointerLayer);
        const bounds = cursorCrosshair.getBoundingClientRect();
        const visible = canAnimate() && cursorVisible && pointerPresent &&
          cursor.isConnected && pointerLayer.isConnected &&
          Number.isFinite(currentX) && Number.isFinite(currentY) &&
          style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0.01 &&
          layerStyle.display !== 'none' && layerStyle.visibility !== 'hidden' && Number(layerStyle.opacity) > 0 &&
          bounds.width > 0 && bounds.height > 0;
        root.classList.toggle('custom-cursor-active', visible);
      } catch (_) {
        hideCursor();
      }
    };
    const followPointer = (time) => {
      cursorFrame = 0;
      if (!canAnimate() || !cursorVisible || !pointerPresent) {
        hideCursor();
        return;
      }
      const elapsed = Math.max(0, time - lastPointerMove);
      const differenceX = targetX - currentX;
      const differenceY = targetY - currentY;
      currentX += differenceX * 0.42;
      currentY += differenceY * 0.42;
      positionCursor();
      cursor.classList.toggle('is-moving', elapsed < 350);
      const fade = Math.max(0, Math.min(1, 1 - (elapsed - 110) / 510));
      let previousX = currentX;
      let previousY = currentY;
      trails.forEach((trail, index) => {
        trail.x += (previousX - trail.x) * 0.29;
        trail.y += (previousY - trail.y) * 0.29;
        trail.element.style.transform = `translate3d(${trail.x.toFixed(2)}px, ${trail.y.toFixed(2)}px, 0) scale(${trail.scale})`;
        trail.element.style.opacity = String(fade * (0.82 - index * 0.063));
        trail.element.classList.toggle('is-visible', fade > 0);
        previousX = trail.x;
        previousY = trail.y;
      });
      if (elapsed < 650 || Math.abs(differenceX) + Math.abs(differenceY) > 0.15) {
        cursorFrame = window.requestAnimationFrame(followPointer);
      } else {
        currentX = targetX;
        currentY = targetY;
        positionCursor();
        cursor.classList.remove('is-moving');
      }
    };
    const updateHover = (target, x, y) => {
      const control = target ? target.closest(controlSelector) : null;
      if (control !== hoveredControl) {
        clearHover();
        hoveredControl = control;
        if (control) control.classList.add('is-hovered');
      }
      if (control) {
        const bounds = control.getBoundingClientRect();
        control.style.setProperty('--hover-x', `${(x - bounds.left).toFixed(1)}px`);
        control.style.setProperty('--hover-y', `${(y - bounds.top).toFixed(1)}px`);
      }
      return control;
    };
    const movePointer = (event) => {
      if (!isMouseInput(event)) {
        if (event.pointerType === 'touch') {
          root.classList.remove('has-mouse-pointer');
          lastMouseSample = null;
        }
        hideCursor();
        return;
      }
      root.classList.add('has-mouse-pointer');
      lastMouseSample = {
        pointerType: event.pointerType || 'mouse',
        clientX: event.clientX,
        clientY: event.clientY,
        target: event.target
      };
      if (!canAnimate()) {
        hideCursor();
        return;
      }
      syncPointerLayer();
      targetX = event.clientX;
      targetY = event.clientY;
      lastPointerMove = window.performance.now();
      pointerPresent = true;
      if (!cursorVisible) {
        currentX = targetX;
        currentY = targetY;
        trails.forEach((trail) => { trail.x = targetX; trail.y = targetY; });
        positionCursor();
        cursorVisible = true;
        pointerLayer.dataset.pointerActive = 'true';
        pointerLayer.classList.add('is-mouse-active');
        cursor.classList.add('is-visible');
      }
      const target = event.target instanceof Element ? event.target : null;
      const control = updateHover(target, targetX, targetY);
      let label = 'INSPECT';
      if (target && target.closest('[data-theme-toggle]')) label = 'THEME';
      else if (target && target.closest('[data-motion-toggle]')) label = 'MOTION';
      else if (target && target.closest('a[data-case]')) label = 'EXPLORE';
      else if (control) label = 'ACTIVATE';
      if (cursorLabel.textContent !== label) cursorLabel.textContent = label;
      cursor.classList.toggle('is-action', Boolean(control));
      cursor.classList.add('is-moving');
      if (!cursorFrame) cursorFrame = window.requestAnimationFrame(followPointer);
    };
    const flashControl = (control) => {
      if (!control || control.disabled || control.getAttribute('aria-disabled') === 'true') return;
      window.clearTimeout(clickedControls.get(control));
      control.classList.remove('is-clicked');
      void control.offsetWidth;
      control.classList.add('is-clicked');
      clickedControls.set(control, window.setTimeout(() => {
        control.classList.remove('is-clicked');
        clickedControls.delete(control);
      }, 550));
    };
    const burstAt = (x, y) => {
      if (!canAnimate()) return;
      syncPointerLayer();
      while (activeBursts.size >= 5) removeBurst(activeBursts.keys().next().value);
      const burst = document.createElement('span');
      burst.className = 'pointer-click';
      burst.style.left = `${x}px`;
      burst.style.top = `${y}px`;
      burst.style.pointerEvents = 'none';
      for (let index = 0; index < 6; index += 1) {
        const spark = document.createElement('i');
        spark.className = 'click-spark';
        spark.style.setProperty('--spark-angle', `${index * 60}deg`);
        burst.append(spark);
      }
      pointerLayer.append(burst);
      activeBursts.set(burst, window.setTimeout(() => removeBurst(burst), 700));
      if (cursorVisible) {
        window.clearTimeout(cursorClickTimer);
        cursor.classList.remove('is-clicked');
        void cursor.offsetWidth;
        cursor.classList.add('is-clicked');
        cursorClickTimer = window.setTimeout(() => cursor.classList.remove('is-clicked'), 550);
      }
    };
    const pressPointer = (event) => {
      if (isMouseInput(event)) movePointer(event);
      else hideCursor();
      if (!canAnimate()) return;
      if (cursorVisible) cursor.classList.add('is-pressed');
      const control = event.target instanceof Element ? event.target.closest(controlSelector) : null;
      flashControl(control);
      burstAt(event.clientX, event.clientY);
    };
    const moveEvent = 'PointerEvent' in window ? 'pointermove' : 'mousemove';
    const downEvent = 'PointerEvent' in window ? 'pointerdown' : 'mousedown';
    const upEvent = 'PointerEvent' in window ? 'pointerup' : 'mouseup';
    document.addEventListener(moveEvent, movePointer, { passive: true, capture: true });
    document.addEventListener(downEvent, pressPointer, { passive: true, capture: true });
    document.addEventListener(upEvent, () => cursor.classList.remove('is-pressed'), { passive: true });
    document.addEventListener('click', (event) => {
      if (event.detail !== 0 || !canAnimate() || !(event.target instanceof Element)) return;
      const control = event.target.closest(controlSelector);
      if (!control) return;
      const bounds = control.getBoundingClientRect();
      flashControl(control);
      burstAt(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2);
    });
    const leavePage = () => {
      lastMouseSample = null;
      hideCursor();
      clearBursts();
    };
    document.addEventListener('pointercancel', leavePage, { passive: true });
    document.documentElement.addEventListener('pointerleave', leavePage, { passive: true });
    window.addEventListener('blur', leavePage);
    window.addEventListener('pagehide', leavePage);
    window.addEventListener('beforeprint', leavePage);
    window.addEventListener('error', hideCursor);
    window.addEventListener('unhandledrejection', hideCursor);
    document.addEventListener('mouseout', (event) => {
      if (!event.relatedTarget) leavePage();
    }, { passive: true });

    const interactiveSurfaces = Array.from(document.querySelectorAll('.case-card, .signal-board, .expertise-grid article'));
    const resetSurface = (surface) => {
      surface.style.removeProperty('--pointer-x');
      surface.style.removeProperty('--pointer-y');
      surface.style.setProperty('--tilt-x', '0deg');
      surface.style.setProperty('--tilt-y', '0deg');
      surface.classList.remove('is-scanning');
    };
    const resetSurfaces = () => interactiveSurfaces.forEach(resetSurface);
    const surfaceAllowed = (event) => isMouseInput(event) && canAnimate();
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
        const tiltX = bounds.height ? -((y / bounds.height) - 0.5) * 6.8 : 0;
        const tiltY = bounds.width ? ((x / bounds.width) - 0.5) * 6.8 : 0;
        surface.style.setProperty('--pointer-x', `${x.toFixed(1)}px`);
        surface.style.setProperty('--pointer-y', `${y.toFixed(1)}px`);
        surface.style.setProperty('--tilt-x', `${Math.max(-3.4, Math.min(3.4, tiltX)).toFixed(2)}deg`);
        surface.style.setProperty('--tilt-y', `${Math.max(-3.4, Math.min(3.4, tiltY)).toFixed(2)}deg`);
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
            element.classList.add('reveal-ready', 'is-revealed');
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
      motionAllowed = resolveMotion();
      root.dataset.motion = motionAllowed ? 'running' : 'paused';
      root.classList.toggle('motion-paused', !motionAllowed);
      motionButtons.forEach((button) => {
        const label = button.querySelector('[data-motion-label]');
        const action = motionAllowed ? 'Pause motion' : 'Resume motion';
        if (label) label.textContent = label.hasAttribute('data-motion-short') ? (motionAllowed ? 'Motion on' : 'Motion off') : action;
        button.setAttribute('aria-pressed', String(!motionAllowed));
        button.disabled = false;
        button.setAttribute('aria-label', action);
        button.title = action;
      });
      if (!canAnimate()) {
        hideCursor();
        clearBursts();
        resetSurfaces();
        stopWords();
        revealEverything();
      } else {
        prepareReveals();
        startWords();
        if (lastMouseSample) movePointer(lastMouseSample);
      }
    };
    motionButtons.forEach((button) => {
      button.addEventListener('click', () => {
        explicitMotion = motionAllowed ? 'paused' : 'running';
        savePreference(motionKey, explicitMotion);
        applyMotion();
      });
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        lastMouseSample = null;
        hideCursor();
        clearBursts();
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
