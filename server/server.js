// Tiny mock upload server. Fails randomly so the app's error/retry paths are visible.
const express = require('express');
const multer = require('multer');

const PORT = process.env.PORT || 3000;
const FAIL_RATE = Number(process.env.FAIL_RATE ?? 0.4); // reject before processing
const LOSE_RESPONSE_RATE = Number(process.env.LOSE_RATE ?? 0.1); // process, then return 500

const app = express();
const upload = multer({ dest: 'uploads/' });
const received = new Map(); // idempotency key -> record

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

app.post('/upload', upload.single('file'), async (req, res) => {
  await sleep(300 + Math.random() * 900); // simulate slow network
  const key = req.get('Idempotency-Key') || req.body.id;

  if (Math.random() < FAIL_RATE) {
    console.log(`[FAIL ] ${key}`);
    return res.status(500).json({ error: 'Random failure' });
  }

  if (received.has(key)) {
    console.log(`[DUP  ] ${key} (already stored, not saving again)`);
    return res.json({ ok: true, duplicate: true, id: key });
  }

  received.set(key, { type: req.body.type, file: req.file?.filename, at: Date.now() });
  console.log(`[OK   ] ${key} total=${received.size}`);

  if (Math.random() < LOSE_RESPONSE_RATE) {
    console.log(`[LOST ] ${key} (stored, but response "lost")`);
    return res.status(500).json({ error: 'Response lost' });
  }
  res.json({ ok: true, id: key });
});

app.get('/health', (_req, res) => res.json({ ok: true, stored: received.size }));

app.listen(PORT, '0.0.0.0', () =>
  console.log(`Mock server on :${PORT}  fail=${FAIL_RATE} lostResponse=${LOSE_RESPONSE_RATE}`)
);
