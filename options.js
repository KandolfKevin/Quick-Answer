const SETTINGS_KEY = "settings";
const PROVIDERS = {
  openai: "openai",
  google: "google"
};
const MODEL_OPTIONS = {
  openai: [
    "gpt-4.1-mini",
    "gpt-4.1",
    "gpt-4o-mini",
    "gpt-4o"
  ],
  google: [
    "gemini-2.5-flash",
    "gemini-2.5-pro",
    "gemini-2.0-flash"
  ]
};
const DEFAULT_SETTINGS = {
  provider: PROVIDERS.openai,
  openaiApiKey: "",
  googleApiKey: "",
  openaiModel: MODEL_OPTIONS.openai[0],
  googleModel: MODEL_OPTIONS.google[0]
};

const form = document.getElementById("settings-form");
const providerInput = document.getElementById("provider");
const openaiApiKeyInput = document.getElementById("openaiApiKey");
const googleApiKeyInput = document.getElementById("googleApiKey");
const openaiModelInput = document.getElementById("openaiModel");
const googleModelInput = document.getElementById("googleModel");
const status = document.getElementById("status");

renderModelOptions(openaiModelInput, MODEL_OPTIONS.openai);
renderModelOptions(googleModelInput, MODEL_OPTIONS.google);

initialize().catch((error) => {
  console.error("Failed to load settings", error);
  setStatus("Einstellungen konnten nicht geladen werden.", true);
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  try {
    const settings = {
      provider: providerInput.value === PROVIDERS.google ? PROVIDERS.google : PROVIDERS.openai,
      openaiApiKey: openaiApiKeyInput.value.trim(),
      googleApiKey: googleApiKeyInput.value.trim(),
      openaiModel: openaiModelInput.value || DEFAULT_SETTINGS.openaiModel,
      googleModel: googleModelInput.value || DEFAULT_SETTINGS.googleModel
    };

    await chrome.storage.local.set({
      [SETTINGS_KEY]: settings
    });

    setStatus("Gespeichert.");
  } catch (error) {
    console.error("Failed to save settings", error);
    setStatus("Speichern fehlgeschlagen.", true);
  }
});

providerInput.addEventListener("change", updateProviderVisibility);

async function initialize() {
  const { [SETTINGS_KEY]: stored } = await chrome.storage.local.get(SETTINGS_KEY);
  const settings = normalizeSettings(stored);

  providerInput.value = settings.provider;
  openaiApiKeyInput.value = settings.openaiApiKey;
  googleApiKeyInput.value = settings.googleApiKey;
  openaiModelInput.value = settings.openaiModel;
  googleModelInput.value = settings.googleModel;
  updateProviderVisibility();
}

function normalizeSettings(stored) {
  const settings = {
    ...DEFAULT_SETTINGS,
    ...(stored || {})
  };

  if (!settings.openaiApiKey && stored?.apiKey) {
    settings.openaiApiKey = String(stored.apiKey).trim();
  }

  if ((!settings.openaiModel || settings.openaiModel === DEFAULT_SETTINGS.openaiModel) && stored?.model) {
    settings.openaiModel = String(stored.model).trim();
  }

  if (!MODEL_OPTIONS.openai.includes(settings.openaiModel)) {
    settings.openaiModel = DEFAULT_SETTINGS.openaiModel;
  }

  if (!MODEL_OPTIONS.google.includes(settings.googleModel)) {
    settings.googleModel = DEFAULT_SETTINGS.googleModel;
  }

  settings.provider = settings.provider === PROVIDERS.google ? PROVIDERS.google : PROVIDERS.openai;
  settings.openaiApiKey = String(settings.openaiApiKey || "").trim();
  settings.googleApiKey = String(settings.googleApiKey || "").trim();

  return settings;
}

function renderModelOptions(select, values) {
  for (const value of values) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    select.appendChild(option);
  }
}

function updateProviderVisibility() {
  const provider = providerInput.value === PROVIDERS.google ? PROVIDERS.google : PROVIDERS.openai;
  toggleField(openaiApiKeyInput, provider === PROVIDERS.openai);
  toggleField(openaiModelInput, provider === PROVIDERS.openai);
  toggleField(googleApiKeyInput, provider === PROVIDERS.google);
  toggleField(googleModelInput, provider === PROVIDERS.google);
}

function toggleField(input, visible) {
  const field = input.closest(".field");
  if (!field) {
    return;
  }

  field.hidden = !visible;
}

function setStatus(message, isError = false) {
  status.textContent = message;
  status.style.color = isError ? "#8b0000" : "#0f8a6a";

  window.clearTimeout(setStatus.timeoutId);
  setStatus.timeoutId = window.setTimeout(() => {
    status.textContent = "";
  }, 2400);
}
