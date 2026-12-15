const DEFAULT_CANDIDATE_MODELS = [
  'gemini-flash-lite-latest',
  'gemini-flash-latest',
  'gemini-3-flash-preview',
];

const getCandidateModels = () => {
  const configured = process.env.GEMINI_MODEL?.trim();
  if (!configured) return DEFAULT_CANDIDATE_MODELS;
  return [configured, ...DEFAULT_CANDIDATE_MODELS.filter((m) => m !== configured)];
};

const getApiKey = () => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    const err = new Error('GEMINI_API_KEY is not configured in environment variables');
    err.statusCode = 503;
    throw err;
  }
  return apiKey;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const combineSignals = (externalSignal, timeoutMs) => {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(new Error(`Gemini request timed out after ${timeoutMs}ms`));
  }, timeoutMs);

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason || new Error('Request aborted by client'));
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      onExternalAbort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const cleanup = () => {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  };

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup,
  };
};

const buildRequestBody = ({ prompt, systemInstruction, contents, temperature = 0.35, maxOutputTokens = 1200, responseMimeType }) => {
  const normalizedContents = Array.isArray(contents) && contents.length > 0
    ? contents
    : [{ role: 'user', parts: [{ text: String(prompt || '') }] }];

  const body = {
    contents: normalizedContents,
    generationConfig: {
      temperature,
      maxOutputTokens,
    },
  };

  if (systemInstruction) {
    body.systemInstruction = {
      parts: [{ text: systemInstruction }],
    };
  }

  if (responseMimeType) {
    body.generationConfig.responseMimeType = responseMimeType;
  }

  return JSON.stringify(body);
};

const extractPartsText = (parts = []) => {
  if (!Array.isArray(parts)) return '';
  return parts
    .filter((p) => p && typeof p.text === 'string' && !p.thought)
    .map((p) => p.text)
    .join('');
};

/**
 * Sends a prompt (or multi-turn contents) to Gemini with automated model fallback,
 * timeout protection, and controlled retry on transient 429/503 responses.
 */
const generateWithGemini = async (promptOrOptions, extraOptions = {}) => {
  const apiKey = getApiKey();
  const options = typeof promptOrOptions === 'string'
    ? { prompt: promptOrOptions, ...extraOptions }
    : { ...(promptOrOptions || {}), ...extraOptions };

  const overallTimeoutMs = options.timeoutMs || 15000;
  const perAttemptTimeoutMs = Math.min(8000, overallTimeoutMs);
  const deadline = Date.now() + overallTimeoutMs;
  const maxRetries = options.retries ?? 1;
  const models = getCandidateModels();
  const payload = buildRequestBody(options);

  let lastError = null;

  for (let mIdx = 0; mIdx < models.length; mIdx++) {
    const model = models[mIdx];
    const retriesForModel = mIdx === 0 ? maxRetries : 0;

    for (let attempt = 0; attempt <= retriesForModel; attempt++) {
      const remaining = deadline - Date.now();
      if (remaining <= 500) {
        throw lastError || new Error(`Gemini API exceeded ${overallTimeoutMs}ms overall deadline`);
      }
      if (options.signal?.aborted) {
        throw new Error('Request aborted by client');
      }

      const { signal, didTimeout, cleanup } = combineSignals(options.signal, Math.min(perAttemptTimeoutMs, remaining));

      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          signal,
        });

        if (!response.ok) {
          const errorBody = await response.text();
          const err = new Error(`Gemini (${model}) returned ${response.status}: ${errorBody.slice(0, 300)}`);
          err.statusCode = response.status;
          lastError = err;

          if ((response.status === 429 || response.status === 503) && attempt < retriesForModel) {
            await sleep(350 * (attempt + 1));
            continue;
          }
          break;
        }

        const data = await response.json();
        const text = extractPartsText(data?.candidates?.[0]?.content?.parts);
        if (text) return text;

        lastError = new Error(`Gemini (${model}) returned empty content`);
        break;
      } catch (err) {
        if (options.signal?.aborted && !didTimeout()) {
          throw err;
        }
        lastError = didTimeout() ? new Error(`Gemini (${model}) timed out`) : err;
        if (attempt < retriesForModel && !didTimeout()) {
          await sleep(250);
          continue;
        }
        break;
      } finally {
        cleanup();
      }
    }
  }

  throw lastError || new Error('Gemini API call failed across all candidate models');
};

/**
 * Streams generated text tokens from Gemini SSE endpoint (`streamGenerateContent?alt=sse`)
 * with model fallback, timeouts, client abort support, and transient retry before first token.
 */
const streamWithGemini = async ({
  prompt,
  systemInstruction,
  contents,
  temperature = 0.35,
  maxOutputTokens = 1200,
  timeoutMs = 25000,
  signal: externalSignal,
  onChunk,
}) => {
  const apiKey = getApiKey();
  const models = getCandidateModels();
  const payload = buildRequestBody({ prompt, systemInstruction, contents, temperature, maxOutputTokens });
  const deadline = Date.now() + timeoutMs;

  let lastError = null;

  for (const model of models) {
    const remaining = deadline - Date.now();
    if (remaining <= 500) {
      throw lastError || new Error(`Gemini stream exceeded ${timeoutMs}ms overall deadline`);
    }
    if (externalSignal?.aborted) {
      throw new Error('Request aborted by client');
    }

    const { signal, didTimeout, cleanup } = combineSignals(externalSignal, Math.min(10000, remaining));
    let emittedAny = false;

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${apiKey}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        signal,
      });

      if (!response.ok || !response.body) {
        const errorBody = await response.text().catch(() => '');
        const err = new Error(`Gemini stream (${model}) returned ${response.status}: ${errorBody.slice(0, 300)}`);
        err.statusCode = response.status;
        lastError = err;
        continue;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let fullText = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr || jsonStr === '[DONE]') continue;

          try {
            const parsed = JSON.parse(jsonStr);
            const delta = extractPartsText(parsed?.candidates?.[0]?.content?.parts);
            if (delta) {
              emittedAny = true;
              fullText += delta;
              if (typeof onChunk === 'function') {
                onChunk(delta, fullText);
              }
            }
          } catch {
            // Ignore partial JSON frames across chunk boundaries
          }
        }
      }

      if (buffer.trim().startsWith('data:')) {
        try {
          const parsed = JSON.parse(buffer.trim().slice(5).trim());
          const delta = extractPartsText(parsed?.candidates?.[0]?.content?.parts);
          if (delta) {
            emittedAny = true;
            fullText += delta;
            if (typeof onChunk === 'function') onChunk(delta, fullText);
          }
        } catch {
          // ignore trailing partial frame
        }
      }

      if (fullText) {
        return { text: fullText, model };
      }

      lastError = new Error(`Gemini stream (${model}) returned empty content`);
    } catch (err) {
      if (externalSignal?.aborted && !didTimeout()) {
        throw err;
      }
      lastError = didTimeout() ? new Error(`Gemini stream (${model}) timed out`) : err;
      if (emittedAny) {
        throw lastError;
      }
    } finally {
      cleanup();
    }
  }

  throw lastError || new Error('Gemini streaming failed across all candidate models');
};

generateWithGemini.streamWithGemini = streamWithGemini;
generateWithGemini.getCandidateModels = getCandidateModels;

module.exports = generateWithGemini;
