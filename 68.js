const express = require('express');

const SOURCE = 'https://conflict-kansas-tigers-abraham.trycloudflare.com/api/68/thuong';
const PORT = process.env.PORT || 3000;
const REFRESH_MS = 5000;
const HISTORY_LIMIT = 20;

let cache = { latest: null, history: [] };
let lastError = null;

// Chuan hoa 1 phien tu response goc
function toSession(item) {
  return {
    phien: item.phien,
    xuc_xac_1: item.xuc_xac_1,
    xuc_xac_2: item.xuc_xac_2,
    xuc_xac_3: item.xuc_xac_3,
    tong: item.tong,
    ket_qua: item.ket_qua,
    update_at: item.update_at
  };
}

async function fetchData() {
  const res = await fetch(SOURCE, {
    headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();

  // Truong hop 1: response la object don (nhu hien tai)
  if (json && !Array.isArray(json) && json.phien != null) {
    return [toSession(json)];
  }

  // Truong hop 2: response la mang
  if (Array.isArray(json)) {
    return json.map(toSession);
  }

  // Truong hop 3: list nam trong key
  if (json && typeof json === 'object') {
    for (const key of ['data', 'list', 'history', 'items', 'result', 'results']) {
      if (Array.isArray(json[key])) return json[key].map(toSession);
    }
  }

  throw new Error('Khong doc duoc response');
}

async function refresh() {
  try {
    const sessions = await fetchData();
    lastError = null;

    for (const s of sessions) {
      if (!cache.latest || s.phien !== cache.latest.phien) {
        // phien moi -> them vao dau
        cache.history.unshift(s);
        // gioi han 20
        if (cache.history.length > HISTORY_LIMIT) {
          cache.history = cache.history.slice(0, HISTORY_LIMIT);
        }
      }
    }
    cache.latest = cache.history[0] || null;

    console.log(`[${new Date().toISOString()}] 68gb phien ${cache.latest?.phien} - history=${cache.history.length}`);
  } catch (e) {
    lastError = e.message;
    console.error('Refresh loi:', e.message);
  }
}

const app = express();

app.get('/api/68', (req, res) => {
  if (!cache.latest) return res.status(503).json({ error: 'Chua co du lieu', detail: lastError });
  res.json(cache.latest);
});

app.get('/api/68/history', (req, res) => {
  if (!cache.history.length) return res.status(503).json({ error: 'Chua co du lieu', detail: lastError });
  res.json(cache.history);
});

app.get('/api/68/health', (req, res) => {
  res.json({
    ok: !!cache.latest,
    lastError,
    phien: cache.latest?.phien ?? null,
    historyCount: cache.history.length
  });
});

app.listen(PORT, () => {
  console.log(`68GB API chay tai http://localhost:${PORT}/api/68`);
  refresh();
  setInterval(refresh, REFRESH_MS);
});
