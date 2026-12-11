(function () {
  'use strict';

  const entry = document.getElementById('project-notice-open');
  const notice = document.getElementById('project-notice');
  const seenKey = 'fnf-project-notice-20261212';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const openMs = 350, closeMs = 250;
  let animation = null, firstVisit = true;

  // Read before the game writes its local settings during startup.
  try {
    firstVisit = !localStorage.getItem('rhythm-court26') && !localStorage.getItem(seenKey);
  } catch { /* With storage disabled, show the notice for this visit. */ }

  function movePanel(closing) {
    const anchor = entry.getBoundingClientRect(), panel = notice.getBoundingClientRect();
    const dx = (anchor.left + anchor.right - panel.left - panel.right) / 2;
    const dy = (anchor.top + anchor.bottom - panel.top - panel.bottom) / 2;
    const sx = entry.offsetWidth / notice.offsetWidth, sy = entry.offsetHeight / notice.offsetHeight;
    const centered = 'translate(-50%,-50%) rotate(var(--note-orientation,0deg))';
    const frames = [
      {transform:'translate('+dx+'px,'+dy+'px) '+centered+' rotate(-2deg) scale('+sx+','+sy+')',opacity:.65},
      {transform:'translate(0,0) '+centered+' rotate(0deg) scale(1,1)',opacity:1}
    ];
    animation = notice.animate(closing ? frames.reverse() : frames, {
      duration:closing ? closeMs : openMs, easing:'cubic-bezier(.2,0,0,1)', fill:'both'
    });
    animation.onfinish = () => {
      if (notice.hasAttribute('data-closing')) notice.close();
      animation.cancel();
      animation = null;
    };
  }

  function open() {
    if (notice.open) return;
    notice.removeAttribute('data-closing');
    notice.showModal();
    try { localStorage.setItem(seenKey,'1'); } catch {}
    if (notice.animate && !reducedMotion.matches) movePanel(false);
  }

  function close(event) {
    if (event.type === 'cancel') event.preventDefault();
    if (!notice.open || notice.hasAttribute('data-closing')) return;
    notice.setAttribute('data-closing','');
    window.CourtSounds?.play('cancelMenu',{volume:.65,channel:'project-notice'});
    if (reducedMotion.matches || !notice.animate) {
      animation?.cancel();
      animation = null;
      notice.close();
    } else if (animation) {
      animation.playbackRate = -openMs / closeMs;
      animation.play();
    } else {
      movePanel(true);
    }
  }

  entry.addEventListener('click',open);
  notice.addEventListener('click',close);
  notice.addEventListener('cancel',close);
  notice.addEventListener('close',() => entry.focus({preventScroll:true}));
  // Keep the page's global menu shortcuts from reacting to modal input.
  window.addEventListener('keydown',event => {
    if (notice.open) event.stopImmediatePropagation();
  },true);
  window.addEventListener('keyup',event => {
    if (notice.open) event.stopImmediatePropagation();
  },true);
  if (firstVisit) document.addEventListener('DOMContentLoaded',open,{once:true});
})();
