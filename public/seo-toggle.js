(function () {
  'use strict';

  var track = document.querySelector('[data-seo-toggle]');
  if (!track) return;

  var thumb = track.querySelector('[data-toggle-thumb]');
  var options = [
    track.querySelector('[data-toggle-option="0"]'),
    track.querySelector('[data-toggle-option="1"]'),
    track.querySelector('[data-toggle-option="2"]'),
  ];
  if (!thumb || !options[0] || !options[1] || !options[2]) return;

  var REST_INDEX = 2;
  var MAX_INDEX = 2;
  var navigating = false;
  var navTimer = null;
  var drag = null;
  var cleanupListeners = null;
  var lastHandledPointerTime = 0;

  function clamp(num, min, max) {
    return Math.min(max, Math.max(min, num));
  }

  function prefersReducedMotion() {
    return Boolean(
      window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function setThumb(progress, scale) {
    var s = scale === undefined ? 1 : scale;
    thumb.style.transform = 'translateX(' + progress * 100 + '%) scale(' + s + ')';
    var activeIdx = clamp(Math.round(progress), 0, MAX_INDEX);
    for (var i = 0; i < options.length; i++) {
      if (i === activeIdx) {
        options[i].classList.add('is-active');
      } else {
        options[i].classList.remove('is-active');
      }
    }
  }

  function detachWindowListeners() {
    if (cleanupListeners) {
      cleanupListeners();
      cleanupListeners = null;
    }
  }

  function isOnGuidePage() {
    var path = window.location.pathname;
    return path === '/guide/' || path === '/guide' || path === '/guide/index.html';
  }

  function snapToRest() {
    thumb.classList.remove('is-dragging');
    setThumb(REST_INDEX, 1);
  }

  function slideToAndNavigate(targetIndex, href, delayMs) {
    if (navigating) return;
    navigating = true;
    thumb.classList.remove('is-pressing');
    thumb.classList.remove('is-dragging');
    setThumb(targetIndex, 1);

    var delay = prefersReducedMotion() ? 0 : delayMs;
    if (delay <= 0) {
      window.location.assign(href);
      return;
    }

    navTimer = window.setTimeout(function () {
      navTimer = null;
      window.location.assign(href);
    }, delay);
  }

  function resetToRestingState() {
    detachWindowListeners();
    if (navTimer !== null) {
      window.clearTimeout(navTimer);
      navTimer = null;
    }
    navigating = false;
    drag = null;
    thumb.classList.remove('is-pressing');
    thumb.classList.remove('is-dragging');
    setThumb(REST_INDEX, 1);
  }

  // Initialize resting state on Guide (index 2)
  setThumb(REST_INDEX, 1);

  // Prevent native desktop link-ghost dragging inside the segmented toggle
  track.addEventListener('dragstart', function (e) {
    e.preventDefault();
  });

  // Prevent iPadOS Safari / Android Chrome from hijacking touchmove once drag passes 8px threshold
  track.addEventListener(
    'touchmove',
    function (e) {
      if (drag === null || !e.cancelable) return;
      var touch = e.touches && e.touches[0];
      var passedThreshold =
        drag.isDragging ||
        (touch !== undefined && Math.abs(touch.clientX - drag.startX) >= 8);
      if (passedThreshold) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  // Click on Exams (0)
  options[0].addEventListener('click', function (e) {
    if (Date.now() - lastHandledPointerTime < 450) {
      e.preventDefault();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    slideToAndNavigate(0, options[0].href, 190);
  });

  // Click on History (1)
  options[1].addEventListener('click', function (e) {
    if (Date.now() - lastHandledPointerTime < 450) {
      e.preventDefault();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    slideToAndNavigate(1, options[1].href, 190);
  });

  // Click on Guide (2)
  options[2].addEventListener('click', function (e) {
    if (Date.now() - lastHandledPointerTime < 450) {
      e.preventDefault();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    if (isOnGuidePage()) {
      e.preventDefault();
      snapToRest();
    }
  });

  track.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    detachWindowListeners();

    var rect = track.getBoundingClientRect();
    var segmentWidth = rect.width / options.length;
    var pointerSegment =
      segmentWidth > 0
        ? clamp(Math.floor((e.clientX - rect.left) / segmentWidth), 0, MAX_INDEX)
        : REST_INDEX;

    drag = {
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      startX: e.clientX,
      trackLeft: rect.left,
      trackWidth: rect.width,
      startIndex: REST_INDEX,
      startedOnActive: pointerSegment === REST_INDEX,
      isDragging: false,
      latestProgress: REST_INDEX,
    };

    thumb.classList.add('is-pressing');

    function handleWindowPointerMove(moveEvent) {
      if (!drag || drag.pointerId !== moveEvent.pointerId) return;

      var deltaX = moveEvent.clientX - drag.startX;
      var threshold = drag.pointerType === 'touch' ? 8 : 6;
      if (!drag.isDragging && Math.abs(deltaX) < threshold) return;
      if (drag.trackWidth <= 0) return;

      if (!drag.isDragging) {
        drag.isDragging = true;
        thumb.classList.add('is-dragging');
      }

      var segWidth = drag.trackWidth / options.length;
      var progress = drag.startedOnActive
        ? clamp(drag.startIndex + deltaX / segWidth, 0, MAX_INDEX)
        : clamp(
            (moveEvent.clientX - drag.trackLeft - segWidth / 2) / segWidth,
            0,
            MAX_INDEX
          );

      drag.latestProgress = progress;
      setThumb(progress, 0.98);
    }

    function handleWindowPointerEnd(endEvent) {
      if (!drag || drag.pointerId !== endEvent.pointerId) return;

      var wasDragging = drag.isDragging;
      var pointerType = drag.pointerType;
      var trackWidth = drag.trackWidth;
      var finalProgress = drag.latestProgress;

      detachWindowListeners();
      drag = null;
      thumb.classList.remove('is-pressing');
      thumb.classList.remove('is-dragging');

      if (wasDragging) {
        lastHandledPointerTime = Date.now();
        var targetIdx = clamp(Math.round(finalProgress), 0, MAX_INDEX);
        if (targetIdx === 0) {
          slideToAndNavigate(0, options[0].href, 150);
        } else if (targetIdx === 1) {
          slideToAndNavigate(1, options[1].href, 150);
        } else if (!isOnGuidePage()) {
          slideToAndNavigate(2, options[2].href, 150);
        } else {
          snapToRest();
        }
        return;
      }

      if (
        endEvent.type === 'pointerup' &&
        pointerType === 'touch' &&
        trackWidth > 0
      ) {
        var liveRect = track.getBoundingClientRect();
        if (liveRect && liveRect.width > 0) {
          var slop = 16;
          var withinBounds =
            endEvent.clientX >= liveRect.left - slop &&
            endEvent.clientX <= liveRect.right + slop &&
            endEvent.clientY >= liveRect.top - slop &&
            endEvent.clientY <= liveRect.bottom + slop;

          if (withinBounds) {
            var tapTargetIdx = clamp(
              Math.floor(
                (endEvent.clientX - liveRect.left) /
                  (liveRect.width / options.length)
              ),
              0,
              MAX_INDEX
            );
            lastHandledPointerTime = Date.now();
            if (tapTargetIdx === 0) {
              slideToAndNavigate(0, options[0].href, 190);
            } else if (tapTargetIdx === 1) {
              slideToAndNavigate(1, options[1].href, 190);
            } else if (!isOnGuidePage()) {
              slideToAndNavigate(2, options[2].href, 0);
            } else {
              snapToRest();
            }
          }
        }
      }
    }

    window.addEventListener('pointermove', handleWindowPointerMove);
    window.addEventListener('pointerup', handleWindowPointerEnd);
    window.addEventListener('pointercancel', handleWindowPointerEnd);

    cleanupListeners = function () {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handleWindowPointerEnd);
      window.removeEventListener('pointercancel', handleWindowPointerEnd);
    };
  });

  track.addEventListener('keydown', function (e) {
    if (
      e.key !== 'ArrowLeft' &&
      e.key !== 'ArrowRight' &&
      e.key !== 'Home' &&
      e.key !== 'End'
    ) {
      return;
    }
    e.preventDefault();
    var focusedIndex = options.indexOf(document.activeElement);
    var currentIndex = focusedIndex >= 0 ? focusedIndex : REST_INDEX;
    var nextIndex = currentIndex;

    if (e.key === 'ArrowLeft') {
      nextIndex = Math.max(0, currentIndex - 1);
    } else if (e.key === 'ArrowRight') {
      nextIndex = Math.min(MAX_INDEX, currentIndex + 1);
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = MAX_INDEX;
    }

    options[nextIndex].focus();
  });

  window.addEventListener('pageshow', resetToRestingState);
})();
