import { PALETTES } from '../palettes.js';

export function setupHud(actions) {
  const hudEl = document.getElementById('hud');
  const revealBtn = document.getElementById('hud-reveal');
  const moodLabel = document.getElementById('mood-label');

  const camBtns = Array.from(document.querySelectorAll('[data-cam]'));
  const moodBtns = Array.from(document.querySelectorAll('[data-mood]'));
  const pixelBtn = document.getElementById('btn-pixel');
  const inkBtn = document.getElementById('btn-ink');
  const tourBtn = document.getElementById('btn-tour');
  const soundBtn = document.getElementById('btn-sound');
  const hideBtn = document.getElementById('btn-hide');

  function setActiveCam(idx) {
    camBtns.forEach((b, i) => b.classList.toggle('active', i === idx));
  }

  function setActiveMood(idx) {
    moodBtns.forEach((b, i) => b.classList.toggle('active', i === idx));
    moodLabel.textContent = PALETTES[idx].name;
  }

  function toggleHud(forceHidden) {
    const hidden = typeof forceHidden === 'boolean' ? forceHidden : !hudEl.classList.contains('hidden');
    hudEl.classList.toggle('hidden', hidden);
    revealBtn.classList.toggle('hidden', !hidden);
  }

  camBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.cam);
      setActiveCam(idx);
      actions.onSelectCamera(idx);
    });
  });

  moodBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.mood);
      setActiveMood(idx);
      actions.onSelectMood(idx);
    });
  });

  pixelBtn.addEventListener('click', () => {
    const label = actions.onCyclePixel();
    pixelBtn.textContent = `Pixel: ${label}`;
  });

  inkBtn.addEventListener('click', () => {
    const enabled = actions.onToggleInk();
    inkBtn.classList.toggle('active', enabled);
  });

  tourBtn.addEventListener('click', () => {
    const enabled = actions.onToggleDrift();
    tourBtn.classList.toggle('active', enabled);
  });

  soundBtn.addEventListener('click', () => {
    const playing = actions.onToggleSound();
    soundBtn.classList.toggle('active', playing);
    soundBtn.textContent = playing ? 'Audio: On' : 'Audio: Off';
  });

  hideBtn.addEventListener('click', () => toggleHud(true));
  revealBtn.addEventListener('click', () => toggleHud(false));

  window.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
    if (e.key >= '1' && e.key <= '5') {
      const idx = Number(e.key) - 1;
      setActiveCam(idx);
      actions.onSelectCamera(idx);
    } else if (e.key === 'h' || e.key === 'H') {
      toggleHud();
    } else if (e.key === 'm' || e.key === 'M') {
      const next = actions.onNextMood();
      setActiveMood(next);
    } else if (e.key === 'i' || e.key === 'I') {
      const enabled = actions.onToggleInk();
      inkBtn.classList.toggle('active', enabled);
    } else if (e.key === ' ') {
      e.preventDefault();
      const enabled = actions.onToggleDrift();
      tourBtn.classList.toggle('active', enabled);
    }
  });

  return { setActiveCam, setActiveMood, toggleHud };
}
