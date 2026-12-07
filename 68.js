const express = require('express');

const SOURCE = 'https://conflict-kansas-tigers-abraham.trycloudflare.com/api/68/thuong';
const PORT = process.env.PORT || 3000;
const REFRESH_MS = 5000;
const HISTORY_LIMIT = 20;

let cache = { latest: null, history: [], raw: null };
let lastError = null;

// Tach list tu response goc, ho tro nhieu shape
function extractList(json) {
  if (Array.isArray(json)) return json;
  if (json && typeof json === 'object') {
    for (const key of ['data', 'list', 'history', 'items', 'result', 'results']) {
      if (Array.isArray(json[key])) return json[key];
    }
    // Neu data la object chua list ben trong
    if (json.data && typeof json.data === 'object') {
      for (const key of ['list', 'history', 'items', 'result', 'results']) {
        if (Array.isArray(json.data[key])) return json.data[key];
      }
    }
  }
  return null;
}

async function fetchData() {
  const res = await fetch(SOURCE, {
    headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  const list = extractList(json);
  if (!list || list.length === 0) {
    // Khong phai dang list -> tra raw, history rong
    return { latest: json, history: [], raw: json };
  }
  return {
    latest: list[0],
    history: list.slice(0, HISTORY_LIMIT),
    raw: json
  };
}

async function refresh() {
  try {
    const data = await fetchData();
    cache = data;
    lastError = null;
    console.log(`[${new Date().toISOString()}] 68gb refreshed (history=${data.history.length})`);
  } catch (e) {
    lastError = e.message;
    console.error('Refresh loi:', e.message);
  }
}

const app = express();

app.get('/api/68', (req, res) => {
  if (!cache.latest) {
    return res.status(503).json({ error: 'Chua co du lieu', detail: lastError });
  }
  res.json(cache.latest);
});

app.get('/api/68/history', (req, res) => {
  if (!cache.history.length) {
    return res.status(503).json({ error: 'Chua co du lieu', detail: lastError });
  }
  res.json(cache.history);
});

app.get('/api/68/health', (req, res) => {
  res.json({
    ok: !!cache.latest,
    lastError,
    historyCount: cache.history.length
  });
});

app.listen(PORT, () => {
  console.log(`68GB API chay tai http://localhost:${PORT}/api/68`);
  refresh();
  setInterval(refresh, REFRESH_MS);
});
