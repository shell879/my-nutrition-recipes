const recipeNameForm = $('recipe-name-form');
const recipeNameCheckbox = $('recipe-name-api-enabled');
const recipeNameSubmit = recipeNameForm.querySelector('button[type="submit"]');
const recipeNameStatus = $('recipe-name-status');

function recipeNameStatusText(message, isError = false) {
  recipeNameStatus.textContent = message;
  recipeNameStatus.classList.toggle('error', isError);
}

function recipeNameControls(enabled) {
  recipeNameCheckbox.disabled = !enabled;
  recipeNameSubmit.disabled = !enabled;
}

async function loadRecipeNameSettings() {
  recipeNameControls(false);
  try {
    const result = await request('recipe-name-settings');
    recipeNameCheckbox.checked = result.apiNinjasEnabled !== false;
    recipeNameStatusText('Setting loaded.');
    recipeNameControls(true);
  } catch (error) {
    recipeNameStatusText(`Could not load the setting: ${error.message}`, true);
  }
}

recipeNameForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  recipeNameControls(false);
  try {
    const result = await request('recipe-name-settings', { apiNinjasEnabled: recipeNameCheckbox.checked });
    recipeNameCheckbox.checked = result.apiNinjasEnabled;
    recipeNameStatusText(result.apiNinjasEnabled
      ? 'API Ninjas lookup is on.'
      : 'API Ninjas lookup is off. The AI generator will be used.');
  } catch (error) {
    recipeNameStatusText(`Could not save the setting: ${error.message}`, true);
  } finally {
    recipeNameControls(true);
  }
});

loadRecipeNameSettings();
