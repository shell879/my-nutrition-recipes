// Shared cook mode. Builds the cook view into any container: a <dialog> on the
// Recipe Builder pages, or a plain element on the /cook/ pages. Holds no data and
// makes no API calls; callers pass the recipe in.
(function (global) {
  const SIZES = [1, 1.2, 1.45, 1.75, 2.1];

  function escapeHtml(value = '') {
    return String(value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[char]));
  }

  function itemsFor(drink, side) {
    return (Array.isArray(drink.ingredients) ? drink.ingredients : [])
      .filter((item) => String(item?.side || '').toUpperCase() === side && typeof item.name === 'string' && item.name.trim())
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  }

  function handoffKey(scope, id) {
    return `cook-recipe:${scope}:${String(id)}`;
  }

  function saveHandoff(scope, drink) {
    try {
      sessionStorage.setItem(handoffKey(scope, drink.id), JSON.stringify(drink));
      return true;
    } catch (error) {
      return false;
    }
  }

  function loadHandoff(scope, id) {
    try {
      const raw = sessionStorage.getItem(handoffKey(scope, id));
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  function mount(root, options = {}) {
    const isDialog = root.tagName === 'DIALOG';
    const { scope = 'default', pageUrl = '', keepAwake = true } = options;
    const showPageLink = isDialog && Boolean(pageUrl);
    const state = { drink: null, checkedIngredients: new Set(), checkedSteps: new Set(), sizeIndex: 1 };
    let wakeLock = null;

    root.classList.add('cook-mode');
    if (isDialog) root.classList.add('cook-dialog');
    root.innerHTML = `
      <header class="cook-header">
        <div>
          <p class="eyebrow">Cook mode</p>
          <h2 class="cook-title" data-cook-title></h2>
        </div>
        <div class="cook-controls">
          <button type="button" data-cook-action="smaller" aria-label="Smaller text">A−</button>
          <button type="button" data-cook-action="larger" aria-label="Larger text">A+</button>
          ${showPageLink ? '<a class="cook-page-link" data-cook-page-link>Open full page</a>' : ''}
          ${isDialog ? '<button type="button" data-cook-action="close">Close</button>' : ''}
        </div>
      </header>
      <p class="cook-wake" data-cook-wake aria-live="polite"></p>
      <section class="cook-now">
        <h3 class="cook-section-title">Now</h3>
        <p class="cook-current-step" data-cook-current aria-live="polite"></p>
        <button type="button" class="primary cook-done" data-cook-action="done">Done, next step</button>
      </section>
      <div class="cook-columns">
        <section>
          <h3 class="cook-section-title">Ingredients</h3>
          <ul class="cook-list" data-cook-ingredients></ul>
        </section>
        <section>
          <h3 class="cook-section-title">Steps</h3>
          <ul class="cook-list" data-cook-steps></ul>
        </section>
      </div>`;

    const $ = (selector) => root.querySelector(selector);

    function setWakeStatus(text) {
      $('[data-cook-wake]').textContent = text;
    }

    function render() {
      const drink = state.drink;
      if (!drink) return;
      const ingredients = itemsFor(drink, 'TOP');
      const steps = itemsFor(drink, 'BOTTOM');
      const nextStep = steps.findIndex((_, index) => !state.checkedSteps.has(index));
      const allDone = steps.length > 0 && nextStep < 0;

      root.style.setProperty('--cook-scale', SIZES[state.sizeIndex]);
      $('[data-cook-title]').textContent = drink.name;
      $('[data-cook-action="smaller"]').disabled = state.sizeIndex === 0;
      $('[data-cook-action="larger"]').disabled = state.sizeIndex === SIZES.length - 1;
      $('[data-cook-current]').textContent = !steps.length
        ? 'No steps listed for this recipe.'
        : allDone ? 'All steps done. Enjoy!' : steps[nextStep].name.trim();
      const doneButton = $('[data-cook-action="done"]');
      doneButton.hidden = !steps.length;
      doneButton.disabled = nextStep < 0;

      $('[data-cook-ingredients]').innerHTML = ingredients.length ? ingredients.map((item, index) => {
        const done = state.checkedIngredients.has(index);
        return `<li><label class="cook-check ${done ? 'is-done' : ''}">
          <input type="checkbox" data-cook-kind="ingredient" data-index="${index}" ${done ? 'checked' : ''} />
          <span>${escapeHtml(item.name.trim())}</span></label></li>`;
      }).join('') : '<li>No ingredients listed.</li>';

      $('[data-cook-steps]').innerHTML = steps.length ? steps.map((item, index) => {
        const done = state.checkedSteps.has(index);
        const current = index === nextStep;
        return `<li><label class="cook-check ${done ? 'is-done' : ''} ${current ? 'is-current' : ''}">
          <input type="checkbox" data-cook-kind="step" data-index="${index}" ${done ? 'checked' : ''} />
          <span>${index + 1}. ${escapeHtml(item.name.trim())}</span></label></li>`;
      }).join('') : '<li>No steps listed.</li>';

      const pageLink = $('[data-cook-page-link]');
      if (pageLink) pageLink.href = `${pageUrl}?id=${encodeURIComponent(drink.id)}`;
    }

    function changeSize(delta) {
      state.sizeIndex = Math.min(SIZES.length - 1, Math.max(0, state.sizeIndex + delta));
      render();
    }

    function completeStep() {
      if (!state.drink) return;
      const steps = itemsFor(state.drink, 'BOTTOM');
      const nextStep = steps.findIndex((_, index) => !state.checkedSteps.has(index));
      if (nextStep < 0) return;
      state.checkedSteps.add(nextStep);
      render();
    }

    async function requestWakeLock() {
      if (!keepAwake) return;
      if (!('wakeLock' in navigator)) {
        setWakeStatus('This browser cannot keep the screen on. Adjust your screen timeout in settings.');
        return;
      }
      try {
        const lock = await navigator.wakeLock.request('screen');
        if (!isActive()) {
          lock.release().catch(() => {});
          return;
        }
        wakeLock = lock;
        wakeLock.addEventListener('release', () => { wakeLock = null; });
        setWakeStatus('The screen will stay on while cook mode is open.');
      } catch (error) {
        console.error('Screen wake lock failed:', error);
        setWakeStatus('The screen could not be kept on. Adjust your screen timeout in settings.');
      }
    }

    function releaseWakeLock() {
      wakeLock?.release().catch(() => {});
      wakeLock = null;
    }

    function isActive() {
      return isDialog ? root.open : Boolean(state.drink);
    }

    function start(drink) {
      state.drink = drink;
      state.checkedIngredients.clear();
      state.checkedSteps.clear();
      render();
    }

    root.addEventListener('click', (event) => {
      const button = event.target.closest('[data-cook-action]');
      if (button) {
        const action = button.dataset.cookAction;
        if (action === 'larger') changeSize(1);
        if (action === 'smaller') changeSize(-1);
        if (action === 'done') completeStep();
        if (action === 'close') root.close();
        return;
      }
      if (event.target.closest('[data-cook-page-link]') && state.drink) {
        saveHandoff(scope, state.drink);
      }
    });

    root.addEventListener('change', (event) => {
      const input = event.target.closest('input[data-cook-kind]');
      if (!input) return;
      const set = input.dataset.cookKind === 'step' ? state.checkedSteps : state.checkedIngredients;
      const index = Number(input.dataset.index);
      if (input.checked) set.add(index);
      else set.delete(index);
      render();
      root.querySelector(`input[data-cook-kind="${input.dataset.cookKind}"][data-index="${index}"]`)?.focus();
    });

    if (isDialog) {
      root.addEventListener('close', () => {
        releaseWakeLock();
        state.drink = null;
        state.checkedIngredients.clear();
        state.checkedSteps.clear();
      });
    }

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && isActive() && !wakeLock) requestWakeLock();
    });

    return {
      open(drink) {
        start(drink);
        root.showModal();
        requestWakeLock();
      },
      show(drink) {
        start(drink);
        requestWakeLock();
      }
    };
  }

  global.CookMode = { mount, saveHandoff, loadHandoff };
})(window);
