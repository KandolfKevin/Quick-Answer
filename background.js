const SETTINGS_KEY = "settings";
const RESULT_PREFIX = "result:";
const OPENAI_URL = "https://api.openai.com/v1/responses";
const GOOGLE_URL = "https://generativelanguage.googleapis.com/v1beta/models";
const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const BADGE_TIMEOUT_MS = 3500;
const PROVIDERS = {
  openai: "openai",
  google: "google",
  anthropic: "anthropic"
};
const MODEL_OPTIONS = {
  openai: ["gpt-4.1-mini", "gpt-4.1", "gpt-4o-mini", "gpt-4o"],
  google: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"],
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

chrome.runtime.onInstalled.addListener(async () => {
  const settings = await getSettings();
  await chrome.storage.local.set({
    [SETTINGS_KEY]: settings
  });
});

chrome.commands.onCommand.addListener(async (command) => {
  try {
    if (command === "analyze-current-tab") {
      await analyzeCurrentTab();
      return;
    }

    if (command === "toggle-answer-overlay") {
      await toggleCurrentTabOverlay();
    }
  } catch (error) {
    console.error("Command handling failed", error);
  }
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  await clearResult(tabId);
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
  if (!("url" in changeInfo)) {
    return;
  }

  await clearResult(tabId);
  await sendToTab(tabId, {
    type: "hide-overlay"
  });
});

async function analyzeCurrentTab() {
  const tab = await getActiveTab();

  if (tab?.id == null || tab?.windowId == null) {
    return;
  }

  if (!isSupportedTab(tab)) {
    await setBadge(tab.id, "ERR", "#8b0000");
    await sendToTab(tab.id, {
      type: "show-mini-message",
      message: "Diese Seite wird nicht unterstuetzt.",
      tone: "error"
    });
    return;
  }

  const settings = await getSettings();
  const providerApiKey = getProviderApiKey(settings);
  if (!providerApiKey) {
    await setBadge(tab.id, "KEY", "#8b5a00");
    await sendToTab(tab.id, {
      type: "show-mini-message",
      message: `Bitte zuerst den API-Key fuer ${getProviderLabel(settings.provider)} in den Optionen speichern.`,
      tone: "error"
    });
    return;
  }

  await setBadge(tab.id, "...", "#1f6feb");

  try {
    await ensureTabReceiver(tab.id);

    const screenshotUrl = await chrome.tabs.captureVisibleTab(tab.windowId, {
      format: "png"
    });

    const answer = await analyzeScreenshot({ settings, screenshotUrl });

    const result = {
      answer,
      visible: false,
      updatedAt: Date.now(),
      url: tab.url || ""
    };

    await saveResult(tab.id, result);
    await sendToTab(tab.id, {
      type: "hide-overlay"
    });
    await setBadge(tab.id, "OK", "#137333");
  } catch (error) {
    console.error("Analysis failed", error);
    await setBadge(tab.id, "ERR", "#8b0000");
    await sendToTab(tab.id, {
      type: "show-mini-message",
      message: getReadableError(error),
      tone: "error"
    });
  }
}

async function toggleCurrentTabOverlay() {
  const tab = await getActiveTab();
  if (!tab?.id) {
    return;
  }

  if (!isSupportedTab(tab)) {
    await sendToTab(tab.id, {
      type: "show-mini-message",
      message: "Diese Seite wird nicht unterstuetzt.",
      tone: "error"
    });
    return;
  }

  await ensureTabReceiver(tab.id);

  const result = await getResult(tab.id);
  if (!result?.answer) {
    await sendToTab(tab.id, {
      type: "show-mini-message",
      message: "Noch keine Analyse vorhanden.",
      tone: "info"
    });
    return;
  }

  if (result.url && tab.url && result.url !== tab.url) {
    await clearResult(tab.id);
    await sendToTab(tab.id, {
      type: "show-mini-message",
      message: "Die letzte Antwort passt nicht mehr zur aktuellen Seite.",
      tone: "info"
    });
    return;
  }

  const nextVisible = !result.visible;
  await saveResult(tab.id, {
    ...result,
    visible: nextVisible
  });

  await sendToTab(tab.id, {
    type: "set-overlay",
    visible: nextVisible,
    answer: result.answer
  });
}

async function analyzeScreenshot({ settings, screenshotUrl }) {
  if (settings.provider === PROVIDERS.google) {
    return analyzeWithGoogle({ settings, screenshotUrl });
  }

  if (settings.provider === PROVIDERS.anthropic) {
    return analyzeWithAnthropic({ settings, screenshotUrl });
  }

  return analyzeWithOpenAI({ settings, screenshotUrl });
}

async function analyzeWithOpenAI({ settings, screenshotUrl }) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch(OPENAI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${settings.openaiApiKey}`
      },
      body: JSON.stringify({
        model: settings.openaiModel,
        input: [
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: [
                  "Analyze the screenshot of a browser page.",
                  "If it contains a question, identify the best short answer.",
                  "If it is multiple choice, return the correct option label or option text.",
                  "If it is an open question, return only a very short answer.",
                  "Do not explain your reasoning.",
                  "Respond with JSON only in this exact shape: {\"answer\":\"...\"}.",
                  "If the screenshot does not contain a clear question, use {\"answer\":\"Unclear\"}."
                ].join(" ")
              },
              {
                type: "input_image",
                image_url: screenshotUrl
              }
            ]
          }
        ],
        max_output_tokens: 120
      }),
      signal: controller.signal
    });

    const rawBody = await response.text();
    const payload = parseJsonSafe(rawBody);

    if (!response.ok) {
      const apiMessage = payload?.error?.message || `OpenAI request failed with status ${response.status}.`;
      throw new Error(apiMessage);
    }

    const answer = extractAnswer(payload);
    if (!answer) {
      throw new Error("Die API hat keine verwertbare Antwort geliefert.");
    }

    return answer;
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("Die Anfrage an OpenAI hat zu lange gedauert.");
    }

    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function analyzeWithGoogle({ settings, screenshotUrl }) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);
  const imagePart = parseDataUrl(screenshotUrl);

  try {
    const response = await fetch(`${GOOGLE_URL}/${encodeURIComponent(settings.googleModel)}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": settings.googleApiKey
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: [
                  "Analyze the screenshot of a browser page.",
                  "If it contains a question, identify the best short answer.",
                  "If it is multiple choice, return the correct option label or option text.",
                  "If it is an open question, return only a very short answer.",
                  "Do not explain your reasoning.",
                  "Respond with JSON only in this exact shape: {\"answer\":\"...\"}.",
                  "If the screenshot does not contain a clear question, use {\"answer\":\"Unclear\"}."
                ].join(" ")
              },
              {
                inline_data: {
                  mime_type: imagePart.mimeType,
                  data: imagePart.data
                }
              }
            ]
          }
        ],
        generationConfig: {
          responseMimeType: "application/json",
          responseJsonSchema: {
            type: "object",
            properties: {
              answer: {
                type: "string"
              }
            },
            required: ["answer"]
          }
        }
      }),
      signal: controller.signal
    });

    const rawBody = await response.text();
    const payload = parseJsonSafe(rawBody);

    if (!response.ok) {
      const apiMessage = payload?.error?.message || `Google request failed with status ${response.status}.`;
      throw new Error(apiMessage);
    }

    const answer = extractGoogleAnswer(payload);
    if (!answer) {
      throw new Error("Google hat keine verwertbare Antwort geliefert.");
    }

    return answer;
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("Die Anfrage an Google hat zu lange gedauert.");
    }

    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function analyzeWithAnthropic({ settings, screenshotUrl }) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);
  const imagePart = parseDataUrl(screenshotUrl);

  try {
    const response = await fetch(ANTHROPIC_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": settings.anthropicApiKey,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: settings.anthropicModel,
        max_tokens: 120,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image",
                source: {
                  type: "base64",
                  media_type: imagePart.mimeType,
                  data: imagePart.data
                }
              },
              {
                type: "text",
                text: [
                  "Analyze the screenshot of a browser page.",
                  "If it contains a question, identify the best short answer.",
                  "If it is multiple choice, return the correct option label or option text.",
                  "If it is an open question, return only a very short answer.",
                  "Do not explain your reasoning.",
                  "Respond with JSON only in this exact shape: {\"answer\":\"...\"}.",
                  "If the screenshot does not contain a clear question, use {\"answer\":\"Unclear\"}."
                ].join(" ")
              }
            ]
          }
        ]
      }),
      signal: controller.signal
    });

    const rawBody = await response.text();
    const payload = parseJsonSafe(rawBody);

    if (!response.ok) {
      const apiMessage = payload?.error?.message || `Anthropic request failed with status ${response.status}.`;
      throw new Error(apiMessage);
    }

    const answer = extractAnthropicAnswer(payload);
    if (!answer) {
      throw new Error("Anthropic hat keine verwertbare Antwort geliefert.");
    }

    return answer;
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("Die Anfrage an Anthropic hat zu lange gedauert.");
    }

    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

function extractAnswer(payload) {
  const outputText = payload?.output_text;
  if (typeof outputText === "string" && outputText.trim()) {
    return parseAnswerText(outputText);
  }

  const chunks = [];
  for (const item of payload?.output || []) {
    for (const content of item?.content || []) {
      if (content?.type === "output_text" && typeof content.text === "string") {
        chunks.push(content.text);
      }
    }
  }

  if (!chunks.length) {
    return "";
  }

  return parseAnswerText(chunks.join("\n"));
}

function extractGoogleAnswer(payload) {
  const chunks = [];

  for (const candidate of payload?.candidates || []) {
    for (const part of candidate?.content?.parts || []) {
      if (typeof part?.text === "string" && part.text.trim()) {
        chunks.push(part.text);
      }
    }
  }

  if (!chunks.length) {
    return "";
  }

  return parseAnswerText(chunks.join("\n"));
}

function extractAnthropicAnswer(payload) {
  const chunks = [];

  for (const block of payload?.content || []) {
    if (block?.type === "text" && typeof block.text === "string" && block.text.trim()) {
      chunks.push(block.text);
    }
  }

  if (!chunks.length) {
    return "";
  }

  return parseAnswerText(chunks.join("\n"));
}

function parseAnswerText(text) {
  const trimmed = stripCodeFences(text.trim());

  try {
    const parsed = JSON.parse(trimmed);
    return sanitizeAnswer(parsed?.answer || "");
  } catch (_error) {
    const match = trimmed.match(/"answer"\s*:\s*"([^"]+)"/i);
    if (match) {
      return sanitizeAnswer(match[1]);
    }

    return sanitizeAnswer(trimmed);
  }
}

function stripCodeFences(text) {
  return text
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();
}

function sanitizeAnswer(answer) {
  return String(answer || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 140);
}

async function getSettings() {
  const { [SETTINGS_KEY]: stored } = await chrome.storage.local.get(SETTINGS_KEY);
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

  return {
    provider: normalizeProvider(settings.provider),
    openaiApiKey: String(settings.openaiApiKey || "").trim(),
    googleApiKey: String(settings.googleApiKey || "").trim(),
    anthropicApiKey: String(settings.anthropicApiKey || "").trim(),
    openaiModel: normalizeModel(settings.openaiModel, MODEL_OPTIONS.openai, DEFAULT_SETTINGS.openaiModel),
    googleModel: normalizeModel(settings.googleModel, MODEL_OPTIONS.google, DEFAULT_SETTINGS.googleModel),
    anthropicModel: normalizeModel(settings.anthropicModel, MODEL_OPTIONS.anthropic, DEFAULT_SETTINGS.anthropicModel)
  };
}

async function getActiveTab() {
  const tabs = await chrome.tabs.query({
    active: true,
    currentWindow: true
  });

  return tabs[0];
}

function isSupportedTab(tab) {
  return Boolean(tab?.url && /^https?:\/\//i.test(tab.url));
}

async function saveResult(tabId, result) {
  await chrome.storage.session.set({
    [getResultKey(tabId)]: result
  });
}

async function getResult(tabId) {
  const key = getResultKey(tabId);
  const data = await chrome.storage.session.get(key);
  return data[key];
}

async function clearResult(tabId) {
  await chrome.storage.session.remove(getResultKey(tabId));
}

function getResultKey(tabId) {
  return `${RESULT_PREFIX}${tabId}`;
}

async function sendToTab(tabId, message) {
  try {
    await chrome.tabs.sendMessage(tabId, message);
  } catch (error) {
    if (!String(error?.message || "").includes("Receiving end does not exist")) {
      console.warn("Unable to send message to tab", error);
    }
  }
}

async function ensureTabReceiver(tabId) {
  try {
    const response = await chrome.tabs.sendMessage(tabId, {
      type: "ping"
    });

    if (response?.ok) {
      return;
    }
  } catch (error) {
    if (!String(error?.message || "").includes("Receiving end does not exist")) {
      throw error;
    }
  }

  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content.js"]
  });
}

async function setBadge(tabId, text, color) {
  await chrome.action.setBadgeBackgroundColor({
    tabId,
    color
  });
  await chrome.action.setBadgeText({
    tabId,
    text
  });

  setTimeout(() => {
    chrome.action.setBadgeText({
      tabId,
      text: ""
    }).catch(() => {});
  }, BADGE_TIMEOUT_MS);
}

function getReadableError(error) {
  const message = String(error?.message || "Unbekannter Fehler.");

  if (/401/.test(message) || /incorrect api key/i.test(message)) {
    return "API-Key ungueltig oder abgelaufen.";
  }

  if (/api key not valid/i.test(message) || /invalid api key/i.test(message)) {
    return "API-Key ungueltig oder abgelaufen.";
  }

  if (/authentication_error/i.test(message) || /invalid x-api-key/i.test(message)) {
    return "API-Key ungueltig oder abgelaufen.";
  }

  if (/429/.test(message)) {
    return "Zu viele Anfragen. Bitte kurz warten.";
  }

  return message;
}

function parseJsonSafe(text) {
  try {
    return JSON.parse(text);
  } catch (_error) {
    return null;
  }
}

function parseDataUrl(dataUrl) {
  const match = String(dataUrl).match(/^data:(.+?);base64,(.+)$/);
  if (!match) {
    throw new Error("Screenshot konnte nicht fuer den API-Upload vorbereitet werden.");
  }

  return {
    mimeType: match[1],
    data: match[2]
  };
}

function getProviderApiKey(settings) {
  if (settings.provider === PROVIDERS.google) {
    return settings.googleApiKey;
  }

  if (settings.provider === PROVIDERS.anthropic) {
    return settings.anthropicApiKey;
  }

  return settings.openaiApiKey;
}

function getProviderLabel(provider) {
  if (provider === PROVIDERS.google) {
    return "Google";
  }

  if (provider === PROVIDERS.anthropic) {
    return "Anthropic";
  }

  return "OpenAI";
}

function normalizeModel(value, allowedModels, fallback) {
  const model = String(value || "").trim();
  return allowedModels.includes(model) ? model : fallback;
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
