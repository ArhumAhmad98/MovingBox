#!/usr/bin/env node
/**
 * MovingBox — local moving-inventory web app.
 *
 * Zero dependencies: uses only Node.js built-in modules, so the whole folder
 * (server.js + public/ + data.json) can be copied to a USB drive and run on
 * any machine with Node.js installed via:  node server.js [port]
 *
 * Data is persisted in data.json next to this file.
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = parseInt(process.argv[2] || process.env.PORT || '3000', 10);
const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DATA_FILE = path.join(ROOT_DIR, 'data.json');

// ---------------------------------------------------------------------------
// Data layer
// ---------------------------------------------------------------------------

function defaultData() {
  return { settings: { viewMode: 'tiles', theme: 'light' }, boxes: [] };
}

function normalize(data) {
  if (!data || typeof data !== 'object') return defaultData();
  if (!Array.isArray(data.boxes)) data.boxes = [];
  for (const box of data.boxes) {
    if (!box || typeof box !== 'object') continue;
    if (!Array.isArray(box.items)) box.items = [];
    // Tracking numbers are stored as a plain array of strings on each box
    // (a number may appear in several boxes). Normalize legacy data that
    // predates this feature.
    if (!Array.isArray(box.trackingNumbers)) box.trackingNumbers = [];
    box.trackingNumbers = box.trackingNumbers
      .filter((t) => typeof t === 'string' && t.trim() !== '')
      .map((t) => t.trim());
    for (const item of box.items) {
      if (!item || typeof item !== 'object') continue;
      item.quantity = Number(item.quantity) || 1;
      item.perItemValue = Number(item.perItemValue) || 0;
      item.name = String(item.name ?? '');
      item.description = String(item.description ?? '');
      item.asin = String(item.asin ?? '');
      item.category = String(item.category ?? '');
    }
  }
  if (!data.settings || typeof data.settings !== 'object') data.settings = {};
  if (data.settings.viewMode !== 'tiles' && data.settings.viewMode !== 'list') {
    data.settings.viewMode = 'tiles';
  }
  if (data.settings.theme !== 'light' && data.settings.theme !== 'dark') {
    data.settings.theme = 'light';
  }
  return data;
}

function loadData() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    return normalize(JSON.parse(raw));
  } catch (err) {
    // Missing or corrupt file: start fresh.
    return defaultData();
  }
}

function saveData(data) {
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n');
  fs.renameSync(tmp, DATA_FILE); // atomic on the same filesystem
}

// ---------------------------------------------------------------------------
// Validation helpers
// ---------------------------------------------------------------------------

function validateBox(body) {
  const errors = [];
  let number = null; // null means "not provided" -> server applies the default
  if (body.number !== undefined && body.number !== null && String(body.number).trim() !== '') {
    const n = Number(body.number);
    if (!Number.isInteger(n) || n < 1) {
      errors.push('Box number must be a whole number of at least 1.');
    } else {
      number = n;
    }
  }
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  return { errors, number, description };
}

// A tracking number is any non-empty string (free text, carrier-agnostic).
// Returns the trimmed value, or null if invalid.
function validateTrackingNumber(value) {
  if (typeof value !== 'string' || value.trim() === '') return null;
  return value.trim();
}

function validateItem(body) {
  const errors = [];
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (name === '') errors.push('Name is required.');

  const quantity = Number(body.quantity);
  if (!Number.isInteger(quantity) || quantity < 1) {
    errors.push('Quantity must be a whole number of at least 1.');
  }

  const perItemValue = Number(body.perItemValue);
  if (isNaN(perItemValue) || perItemValue < 0) {
    errors.push('Per-item value must be $0 or more.');
  }

  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const asin = typeof body.asin === 'string' ? body.asin.trim() : '';
  const category = typeof body.category === 'string' ? body.category.trim() : '';

  return {
    errors,
    name: name || null,
    quantity: Number.isInteger(quantity) && quantity >= 1 ? quantity : null,
    perItemValue: !isNaN(perItemValue) && perItemValue >= 0 ? perItemValue : null,
    description,
    asin,
    category,
  };
}

function itemTotal(item) {
  return Math.round(item.quantity * item.perItemValue * 100) / 100;
}

// Two items are considered the same when their names and per-item values match,
// or when they share a non-empty ASIN (an ASIN uniquely identifies a product
// regardless of how it was named).
function isSameItem(a, b) {
  const sameNameValue = a.name === b.name && a.perItemValue === b.perItemValue;
  const sameAsin = a.asin !== '' && a.asin === b.asin;
  return sameNameValue || sameAsin;
}

function withTotals(box) {
  return {
    ...box,
    items: box.items.map((item) => ({ ...item, totalValue: itemTotal(item) })),
    itemCount: box.items.length,
    totalValue: Math.round(box.items.reduce((sum, i) => sum + itemTotal(i), 0) * 100) / 100,
  };
}

// ---------------------------------------------------------------------------
// HTTP helpers
// ---------------------------------------------------------------------------

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(new Error('Invalid JSON body'));
      }
    });
  });
}

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function serveStatic(req, res) {
  let urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (urlPath === '/') urlPath = '/index.html';
  const filePath = path.join(PUBLIC_DIR, path.normalize(urlPath));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }
  fs.readFile(filePath, (err, buf) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(buf);
  });
}

// ---------------------------------------------------------------------------
// API routes
// ---------------------------------------------------------------------------

function handleApi(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const pathParts = url.pathname.split('/').filter(Boolean); // e.g. ['api', 'boxes', '123']

  (async () => {
    try {
      if (req.method === 'GET' && pathParts.join('/') === 'api/data') {
        sendJson(res, 200, loadData());
        return;
      }

      // PUT /api/settings
      if (req.method === 'PUT' && pathParts.join('/') === 'api/settings') {
        const body = await readBody(req);
        const data = loadData();
        if (body.viewMode !== undefined && body.viewMode !== null) {
          if (body.viewMode !== 'tiles' && body.viewMode !== 'list') {
            return sendJson(res, 400, { error: 'Invalid view mode' });
          }
          data.settings.viewMode = body.viewMode;
        }
        if (body.theme !== undefined && body.theme !== null) {
          if (body.theme !== 'light' && body.theme !== 'dark') {
            return sendJson(res, 400, { error: 'Invalid theme' });
          }
          data.settings.theme = body.theme;
        }
        saveData(data);
        sendJson(res, 200, { ok: true });
        return;
      }

      // POST /api/boxes
      if (req.method === 'POST' && pathParts.join('/') === 'api/boxes') {
        const body = await readBody(req);
        const data = loadData();
        const v = validateBox(body);
        if (v.errors.length) return sendJson(res, 400, { error: v.errors.join(' ') });

        // Optional tracking numbers on creation (array of strings).
        let trackingNumbers = [];
        if (Array.isArray(body.trackingNumbers)) {
          for (const tn of body.trackingNumbers) {
            const t = validateTrackingNumber(tn);
            if (t === null) {
              v.errors.push('Each tracking number must be a non-empty string.');
              break;
            }
            if (!trackingNumbers.includes(t)) trackingNumbers.push(t);
          }
        }
        if (v.errors.length) return sendJson(res, 400, { error: v.errors.join(' ') });

        // Default number: largest current number + 1 (or 1 if none).
        const numbers = data.boxes.map((b) => Number(b.number)).filter(Number.isInteger);
        const nextNumber = v.number ?? (numbers.length ? Math.max(...numbers) + 1 : 1);

        const box = {
          id: crypto.randomUUID(),
          number: nextNumber,
          description: v.description,
          items: [],
          trackingNumbers,
        };
        data.boxes.push(box);
        saveData(data);
        sendJson(res, 201, withTotals(box));
        return;
      }

      // PUT /api/boxes/:id
      if (req.method === 'PUT' && pathParts[0] === 'api' && pathParts[1] === 'boxes' && pathParts.length === 3) {
        const body = await readBody(req);
        const data = loadData();
        const box = data.boxes.find((b) => b.id === pathParts[2]);
        if (!box) return sendJson(res, 404, { error: 'Box not found' });

        const v = validateBox(body);
        if (v.errors.length) return sendJson(res, 400, { error: v.errors.join(' ') });
        if (v.number === null) return sendJson(res, 400, { error: 'Box number is required.' });
        box.number = v.number;
        box.description = v.description;
        saveData(data);
        sendJson(res, 200, withTotals(box));
        return;
      }

      // DELETE /api/boxes/:id
      if (req.method === 'DELETE' && pathParts[0] === 'api' && pathParts[1] === 'boxes' && pathParts.length === 3) {
        const data = loadData();
        const idx = data.boxes.findIndex((b) => b.id === pathParts[2]);
        if (idx === -1) return sendJson(res, 404, { error: 'Box not found' });
        data.boxes.splice(idx, 1);
        saveData(data);
        sendJson(res, 200, { ok: true });
        return;
      }

      // POST /api/boxes/:id/tracking-numbers
      if (req.method === 'POST' && pathParts[0] === 'api' && pathParts[1] === 'boxes' && pathParts.length === 4 && pathParts[3] === 'tracking-numbers') {
        const body = await readBody(req);
        const data = loadData();
        const box = data.boxes.find((b) => b.id === pathParts[2]);
        if (!box) return sendJson(res, 404, { error: 'Box not found' });

        const number = validateTrackingNumber(body.number);
        if (number === null) return sendJson(res, 400, { error: 'Tracking number is required.' });
        if (box.trackingNumbers.includes(number)) {
          return sendJson(res, 409, { error: 'Tracking number already added to this box.' });
        }

        box.trackingNumbers.push(number);
        saveData(data);
        sendJson(res, 201, withTotals(box));
        return;
      }

      // DELETE /api/boxes/:id/tracking-numbers
      if (req.method === 'DELETE' && pathParts[0] === 'api' && pathParts[1] === 'boxes' && pathParts.length === 4 && pathParts[3] === 'tracking-numbers') {
        const body = await readBody(req);
        const data = loadData();
        const box = data.boxes.find((b) => b.id === pathParts[2]);
        if (!box) return sendJson(res, 404, { error: 'Box not found' });

        const number = validateTrackingNumber(body.number);
        if (number === null) return sendJson(res, 400, { error: 'Tracking number is required.' });
        const idx = box.trackingNumbers.indexOf(number);
        if (idx === -1) return sendJson(res, 404, { error: 'Tracking number not found' });

        box.trackingNumbers.splice(idx, 1);
        saveData(data);
        sendJson(res, 200, { ok: true });
        return;
      }

      // POST /api/boxes/:id/items
      if (req.method === 'POST' && pathParts[0] === 'api' && pathParts[1] === 'boxes' && pathParts[2] !== undefined && pathParts[3] === 'items' && pathParts.length === 4) {
        const body = await readBody(req);
        const data = loadData();
        const box = data.boxes.find((b) => b.id === pathParts[2]);
        if (!box) return sendJson(res, 404, { error: 'Box not found' });

        const v = validateItem(body);
        if (v.errors.length) return sendJson(res, 400, { error: v.errors.join(' ') });

        const item = {
          id: crypto.randomUUID(),
          name: v.name,
          quantity: v.quantity,
          perItemValue: v.perItemValue,
          description: v.description,
          asin: v.asin,
          category: v.category,
        };
        box.items.push(item);
        saveData(data);
        sendJson(res, 201, { ...item, totalValue: itemTotal(item) });
        return;
      }

      // PUT /api/boxes/:id/items/:itemId
      if (req.method === 'PUT' && pathParts[0] === 'api' && pathParts[1] === 'boxes' && pathParts[3] === 'items' && pathParts.length === 5) {
        const body = await readBody(req);
        const data = loadData();
        const box = data.boxes.find((b) => b.id === pathParts[2]);
        if (!box) return sendJson(res, 404, { error: 'Box not found' });
        const item = box.items.find((i) => i.id === pathParts[4]);
        if (!item) return sendJson(res, 404, { error: 'Item not found' });

        const v = validateItem(body);
        if (v.errors.length) return sendJson(res, 400, { error: v.errors.join(' ') });
        item.name = v.name;
        item.quantity = v.quantity;
        item.perItemValue = v.perItemValue;
        item.description = v.description;
        item.asin = v.asin;
        item.category = v.category;
        saveData(data);
        sendJson(res, 200, { ...item, totalValue: itemTotal(item) });
        return;
      }

      // POST /api/boxes/:id/items/:itemId/move
      if (req.method === 'POST' && pathParts[0] === 'api' && pathParts[1] === 'boxes' && pathParts[3] === 'items' && pathParts.length === 6) {
        const body = await readBody(req);
        const data = loadData();
        const fromBox = data.boxes.find((b) => b.id === pathParts[2]);
        if (!fromBox) return sendJson(res, 404, { error: 'Box not found' });
        const item = fromBox.items.find((i) => i.id === pathParts[4]);
        if (!item) return sendJson(res, 404, { error: 'Item not found' });

        const toBox = data.boxes.find((b) => b.id === body.toBoxId);
        if (!toBox) return sendJson(res, 404, { error: 'Target box not found' });
        if (toBox.id === fromBox.id) return sendJson(res, 400, { error: 'Cannot move an item into its own box.' });

        const quantity = Number(body.quantity);
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > item.quantity) {
          return sendJson(res, 400, { error: `Quantity must be a whole number between 1 and ${item.quantity}.` });
        }

        const combine = body.combine === true;
        // If the target box already has the same item (same name + value, or
        // same ASIN) and the user chose to combine, merge into it. The combined
        // item keeps the larger per-item value of the two.
        const match = toBox.items.find((i) => isSameItem(i, item));
        let combined = false;
        if (match && combine) {
          match.quantity += quantity;
          if (item.perItemValue > match.perItemValue) match.perItemValue = item.perItemValue;
          combined = true;
        } else {
          toBox.items.push({
            id: crypto.randomUUID(),
            name: item.name,
            quantity,
            perItemValue: item.perItemValue,
            description: item.description,
            asin: item.asin,
            category: item.category,
          });
        }

        // Remove the moved quantity from the source box (delete the item if
        // nothing is left).
        if (item.quantity === quantity) {
          const idx = fromBox.items.findIndex((i) => i.id === item.id);
          fromBox.items.splice(idx, 1);
        } else {
          item.quantity -= quantity;
        }

        saveData(data);
        sendJson(res, 200, { ok: true, moved: quantity, combined });
        return;
      }

      // DELETE /api/boxes/:id/items/:itemId
      if (req.method === 'DELETE' && pathParts[0] === 'api' && pathParts[1] === 'boxes' && pathParts[3] === 'items' && pathParts.length === 5) {
        const data = loadData();
        const box = data.boxes.find((b) => b.id === pathParts[2]);
        if (!box) return sendJson(res, 404, { error: 'Box not found' });
        const idx = box.items.findIndex((i) => i.id === pathParts[4]);
        if (idx === -1) return sendJson(res, 404, { error: 'Item not found' });
        box.items.splice(idx, 1);
        saveData(data);
        sendJson(res, 200, { ok: true });
        return;
      }

      sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      sendJson(res, 500, { error: err.message || 'Internal server error' });
    }
  })();
}

// ---------------------------------------------------------------------------
// Server
// ---------------------------------------------------------------------------

const server = http.createServer((req, res) => {
  if (req.url.startsWith('/api/')) {
    handleApi(req, res);
  } else {
    serveStatic(req, res);
  }
});

server.listen(PORT, () => {
  console.log(`MovingBox running at http://localhost:${PORT}`);
  console.log(`Data file: ${DATA_FILE}`);
});
