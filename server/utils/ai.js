// Text generation through OpenRouter or Gemini, whichever is configured.
const TIMEOUT = 120_000;

const GEMINI_MODEL = () => process.env.GEMINI_MODEL || "gemini-3.8-flash";
const GEMINI_IMAGE_MODEL = () => process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image";
const OPENROUTER_MODEL = () => process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct";

const geminiKey = () => process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

const postJson = async (provider, url, headers, body, retries = 1) => {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if ((response.status === 429 || response.status === 503) && retries > 0) {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    return postJson(provider, url, headers, body, retries - 1);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`${provider}: ${data.error?.message || `HTTP ${response.status}`}`);
  }
  return data;
};

const callGemini = async (model, body) => {
  const data = await postJson(
    "Gemini",
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    { "x-goog-api-key": geminiKey() },
    body
  );
  const candidate = data.candidates?.[0];
  return { parts: candidate?.content?.parts || [], finishReason: candidate?.finishReason };
};

const geminiText = async (prompt, { json }) => {
  // No output cap: thinking tokens count towards it and would cut the answer short
  const { parts, finishReason } = await callGemini(GEMINI_MODEL(), {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    ...(json && { generationConfig: { responseMimeType: "application/json" } }),
  });
  if (finishReason === "MAX_TOKENS") throw new Error("Gemini: the response was cut off");
  return parts.filter((part) => !part.thought).map((part) => part.text || "").join("");
};

const openRouterText = async (prompt, { maxTokens, json }) => {
  const data = await postJson(
    "OpenRouter",
    "https://openrouter.ai/api/v1/chat/completions",
    { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "X-Title": "Buddhimaan" },
    {
      model: OPENROUTER_MODEL(),
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7,
      max_tokens: maxTokens,
      ...(json && { response_format: { type: "json_object" } }),
    }
  );
  const choice = data.choices?.[0];
  if (choice?.finish_reason === "length") throw new Error("OpenRouter: the response was cut off");
  return choice?.message?.content || "";
};

export const generateText = async (prompt, { maxTokens = 2000, json = false } = {}) => {
  const providers = [];
  if (process.env.OPENROUTER_API_KEY) providers.push(openRouterText);
  if (geminiKey()) providers.push(geminiText);
  if (!providers.length) {
    throw new Error("No AI provider configured. Set OPENROUTER_API_KEY or GEMINI_API_KEY.");
  }

  let lastError;
  for (const provider of providers) {
    try {
      const text = (await provider(prompt, { maxTokens, json })).trim();
      if (text) return text;
      lastError = new Error("The AI returned an empty response. Please try again.");
    } catch (error) {
      console.error("AI provider failed:", error.message);
      lastError = error;
    }
  }
  throw lastError;
};

export const generateJson = async (prompt, options) => {
  const raw = await generateText(prompt, { ...options, json: true });
  try {
    return JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
  } catch {
    console.error("AI returned invalid JSON:", raw.slice(0, 300));
    throw new Error("The AI returned an unreadable response. Please try again.");
  }
};

export const hasGemini = () => Boolean(geminiKey());

// Edits an image with a text instruction. Returns { buffer, mime }.
export const editImageWithGemini = async (buffer, mime, instruction) => {
  const { parts } = await callGemini(GEMINI_IMAGE_MODEL(), {
    contents: [{
      role: "user",
      parts: [
        { inlineData: { mimeType: mime, data: buffer.toString("base64") } },
        { text: instruction },
      ],
    }],
  });
  const image = parts.find((part) => part.inlineData && !part.thought)?.inlineData;
  if (!image) throw new Error("Gemini: no image returned");
  return { buffer: Buffer.from(image.data, "base64"), mime: image.mimeType };
};
