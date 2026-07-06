'use strict';

const express = require('express');
const fs = require('fs/promises');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT || 8080);
const ROOT = __dirname;
const CONFIG_PATH = path.join(ROOT, 'config.json');
const EXAMPLE_CONFIG_PATH = path.join(ROOT, 'config.example.json');

app.use(express.json({ limit: '1mb' }));
app.use(express.static(ROOT, { index: 'index.html' }));

function normalizeBaseUrl(value) {
  return String(value || '').trim().replace(/\/+$/, '');
}
function cleanProvider(raw = {}) {
  const type = raw.type === 'ollama' ? 'ollama' : 'openai-compatible';
  return {
    id: String(raw.id || `provider-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '-'),
    name: String(raw.name || '未命名服務').trim(),
    type,
    baseUrl: normalizeBaseUrl(raw.baseUrl || (type === 'ollama' ? 'http://127.0.0.1:11434' : '')),
    apiKey: String(raw.apiKey || '').trim(),
    defaultModel: String(raw.defaultModel || '').trim()
  };
}
async function ensureConfig() {
  try { await fs.access(CONFIG_PATH); }
  catch { await fs.copyFile(EXAMPLE_CONFIG_PATH, CONFIG_PATH); }
}
async function readConfig() {
  await ensureConfig();
  const raw = await fs.readFile(CONFIG_PATH, 'utf8');
  const parsed = JSON.parse(raw);
  return { providers: Array.isArray(parsed.providers) ? parsed.providers.map(cleanProvider) : [] };
}
async function writeConfig(config) {
  const safe = { providers: (config.providers || []).map(cleanProvider) };
  const temp = `${CONFIG_PATH}.tmp`;
  await fs.writeFile(temp, JSON.stringify(safe, null, 2) + '\n', 'utf8');
  await fs.rename(temp, CONFIG_PATH);
  return safe;
}
function redact(provider) {
  const key = provider.apiKey || '';
  return { ...provider, apiKey: '', hasApiKey: Boolean(key), apiKeyHint: key ? `已儲存（末 4 碼：${key.slice(-4)}）` : '未設定' };
}
async function getProvider(id) {
  const config = await readConfig();
  const provider = config.providers.find(p => p.id === id);
  if (!provider) throw Object.assign(new Error('找不到指定的模型服務設定。'), { status: 404 });
  return provider;
}
function validateUrl(url) {
  let parsed;
  try { parsed = new URL(url); } catch { throw Object.assign(new Error('服務網址格式不正確。'), { status: 400 }); }
  const isLocal = ['localhost', '127.0.0.1', '::1'].includes(parsed.hostname);
  if (!['http:', 'https:'].includes(parsed.protocol)) throw Object.assign(new Error('服務網址必須是 HTTP 或 HTTPS。'), { status: 400 });
  // This tool is designed for explicitly configured providers. For remote use, HTTPS is required.
  if (!isLocal && parsed.protocol !== 'https:') throw Object.assign(new Error('遠端模型服務必須使用 HTTPS。'), { status: 400 });
  return parsed;
}
async function fetchJson(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const bodyText = await response.text();
    let data;
    try { data = bodyText ? JSON.parse(bodyText) : {}; } catch { data = { raw: bodyText }; }
    if (!response.ok) {
      const message = data?.error?.message || data?.message || data?.detail || `上游服務回應 HTTP ${response.status}`;
      throw Object.assign(new Error(message), { status: response.status, upstream: true });
    }
    return data;
  } finally { clearTimeout(timer); }
}
function authHeaders(provider) {
  return provider.apiKey ? { Authorization: `Bearer ${provider.apiKey}` } : {};
}

app.get('/api/health', (_req, res) => res.json({ ok: true, mode: 'server', configFile: 'config.json' }));

app.get('/api/providers', async (_req, res, next) => {
  try { const config = await readConfig(); res.json({ providers: config.providers.map(redact) }); }
  catch (err) { next(err); }
});

app.put('/api/providers', async (req, res, next) => {
  try {
    const incoming = Array.isArray(req.body?.providers) ? req.body.providers : null;
    if (!incoming) throw Object.assign(new Error('請提供 providers 陣列。'), { status: 400 });
    const seen = new Set();
    const existing = await readConfig();
    const existingMap = new Map(existing.providers.map(p => [p.id, p]));
    const providers = incoming.map(input => {
      const prior = existingMap.get(input.id);
      const key = input.apiKey === undefined || input.apiKey === '' ? (prior?.apiKey || '') : input.apiKey;
      const p = cleanProvider({ ...input, apiKey: key });
      if (!p.id || seen.has(p.id)) throw Object.assign(new Error('每個服務都需要唯一的 ID。'), { status: 400 });
      seen.add(p.id);
      validateUrl(p.baseUrl);
      return p;
    });
    const saved = await writeConfig({ providers });
    res.json({ ok: true, providers: saved.map(redact), message: '設定已安全寫入伺服器端 config.json。' });
  } catch (err) { next(err); }
});

app.post('/api/providers/:id/models', async (req, res, next) => {
  try {
    const provider = await getProvider(req.params.id);
    validateUrl(provider.baseUrl);
    let models;
    if (provider.type === 'ollama') {
      const data = await fetchJson(`${provider.baseUrl}/api/tags`);
      models = (data.models || []).map(m => ({ id: m.name, name: m.name, size: m.size, modifiedAt: m.modified_at }));
    } else {
      const data = await fetchJson(`${provider.baseUrl}/models`, { headers: { ...authHeaders(provider) } });
      models = (data.data || data.models || []).map(m => ({ id: m.id || m.name, name: m.name || m.id, ownedBy: m.owned_by || m.ownedBy || '' }));
    }
    models = models.filter(m => m.id).sort((a,b) => String(a.name).localeCompare(String(b.name)));
    res.json({ ok: true, provider: redact(provider), models });
  } catch (err) { next(err); }
});

app.post('/api/chat', async (req, res, next) => {
  try {
    const { providerId, model, messages, temperature = 0.2 } = req.body || {};
    if (!providerId || !model || !Array.isArray(messages) || messages.length === 0) throw Object.assign(new Error('缺少 providerId、model 或 messages。'), { status: 400 });
    const provider = await getProvider(providerId);
    validateUrl(provider.baseUrl);
    let content = '';
    if (provider.type === 'ollama') {
      const data = await fetchJson(`${provider.baseUrl}/api/chat`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, messages, stream: false, options: { temperature: Number(temperature) || 0.2 } })
      }, 60000);
      content = data?.message?.content || '';
    } else {
      const data = await fetchJson(`${provider.baseUrl}/chat/completions`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders(provider) },
        body: JSON.stringify({ model, messages, temperature: Number(temperature) || 0.2 })
      }, 60000);
      content = data?.choices?.[0]?.message?.content || '';
    }
    if (!content) throw Object.assign(new Error('模型未回傳可顯示文字。'), { status: 502 });
    res.json({ ok: true, content, provider: provider.name, model });
  } catch (err) { next(err); }
});

app.use((err, _req, res, _next) => {
  console.error(err);
  const status = err.status && Number.isInteger(err.status) ? err.status : 500;
  res.status(status).json({ ok: false, error: err.message || '伺服器發生未預期錯誤。' });
});

app.listen(PORT, async () => {
  await ensureConfig();
  console.log(`AI Disclosure Tool is running at http://localhost:${PORT}`);
  console.log(`Provider credentials are stored only in: ${CONFIG_PATH}`);
});
