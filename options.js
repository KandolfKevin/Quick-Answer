const SETTINGS_KEY = "settings";
const PROVIDERS = {
  openai: "openai",
  google: "google",
  anthropic: "anthropic"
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
  ],
  anthropic: [
    "claude-sonnet-4-20250514",
    "claude-opus-4-1-20250805",
    "claude-3-7-sonnet-20250219",
    "claude-3-5-haiku-20241022"
  ]
};
const DEFAULT_SETTINGS = {
  provider: PROVIDERS.openai,
  openaiApiKey: "",
  googleApiKey: "",
  anthropicApiKey: "",
  openaiModel: MODEL_OPTIONS.openai[0],
  googleModel: MODEL_OPTIONS.google[0],
  anthropicModel: MODEL_OPTIONS.anthropic[0]
};

const form = document.getElementById("settings-form");
const providerInput = document.getElementById("provider");
const openaiApiKeyInput = document.getElementById("openaiApiKey");
const googleApiKeyInput = document.getElementById("googleApiKey");
const anthropicApiKeyInput = document.getElementById("anthropicApiKey");
const openaiModelInput = document.getElementById("openaiModel");
const googleModelInput = document.getElementById("googleModel");
const anthropicModelInput = document.getElementById("anthropicModel");
const status = document.getElementById("status");

renderModelOptions(openaiModelInput, MODEL_OPTIONS.openai);
renderModelOptions(googleModelInput, MODEL_OPTIONS.google);
renderModelOptions(anthropicModelInput, MODEL_OPTIONS.anthropic);

initialize().catch((error) => {
  console.error("Failed to load settings", error);
  setStatus("Einstellungen konnten nicht geladen werden.", true);
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  try {
    const settings = {
      provider: normalizeProvider(providerInput.value),
      openaiApiKey: openaiApiKeyInput.value.trim(),
      googleApiKey: googleApiKeyInput.value.trim(),
      anthropicApiKey: anthropicApiKeyInput.value.trim(),
      openaiModel: openaiModelInput.value || DEFAULT_SETTINGS.openaiModel,
      googleModel: googleModelInput.value || DEFAULT_SETTINGS.googleModel,
      anthropicModel: anthropicModelInput.value || DEFAULT_SETTINGS.anthropicModel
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
  anthropicApiKeyInput.value = settings.anthropicApiKey;
  openaiModelInput.value = settings.openaiModel;
  googleModelInput.value = settings.googleModel;
  anthropicModelInput.value = settings.anthropicModel;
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

  if (!MODEL_OPTIONS.anthropic.includes(settings.anthropicModel)) {
    settings.anthropicModel = DEFAULT_SETTINGS.anthropicModel;
  }

  settings.provider = normalizeProvider(settings.provider);
  settings.openaiApiKey = String(settings.openaiApiKey || "").trim();
  settings.googleApiKey = String(settings.googleApiKey || "").trim();
  settings.anthropicApiKey = String(settings.anthropicApiKey || "").trim();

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
  const provider = normalizeProvider(providerInput.value);
  toggleField(openaiApiKeyInput, provider === PROVIDERS.openai);
  toggleField(openaiModelInput, provider === PROVIDERS.openai);
  toggleField(googleApiKeyInput, provider === PROVIDERS.google);
  toggleField(googleModelInput, provider === PROVIDERS.google);
  toggleField(anthropicApiKeyInput, provider === PROVIDERS.anthropic);
  toggleField(anthropicModelInput, provider === PROVIDERS.anthropic);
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

function normalizeProvider(provider) {
  if (provider === PROVIDERS.google) {
    return PROVIDERS.google;
  }

  if (provider === PROVIDERS.anthropic) {
    return PROVIDERS.anthropic;
  }

  return PROVIDERS.openai;
}
