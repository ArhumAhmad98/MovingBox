# MovingBox 📦

A local web app to track what's in each of your moving boxes.

## Features

- **Boxes** — numbered (default = largest current number + 1), with an editable description
- **Items** — name, quantity (with − / + buttons and typing), per-item value (CAD), auto-calculated total value, optional description and Amazon ASIN
- **Home screen** — all boxes as tiles or list (view preference is saved)
- **Navigation** — back arrow and home button on every sub-screen
- **Delete** — boxes and items can be deleted (with confirmation)
- **Dark mode** — toggle in the header; preference is saved with your data
- **File-based storage** — everything lives in `data.json` next to this folder

## Requirements

- Node.js 18+ (no other dependencies — only built-in modules are used)

## Running

```bash
node server.js          # starts at http://localhost:3000
node server.js 4000     # or pick another port
```

Then open <http://localhost:3000> in your browser.

## Portability (USB use)

The whole app is self-contained in this folder. To move it to another machine:

1. Copy the entire `MovingBox` folder (including `data.json`) to a USB drive or another computer.
2. Install Node.js on that machine if needed ([nodejs.org](https://nodejs.org)).
3. Run `node server.js` from inside the folder.

Your data travels with the folder — nothing is stored in the browser.

## Data format (`data.json`)

```json
{
  "settings": { "viewMode": "tiles", "theme": "light" },
  "boxes": [
    {
      "id": "...",
      "number": 1,
      "description": "Kitchen",
      "items": [
        {
          "id": "...",
          "name": "Mug",
          "quantity": 3,
          "perItemValue": 5.00,
          "description": "",
          "asin": ""
        }
      ]
    }
  ]
}
```

Total values are always derived as `quantity × per-item-value` and are not stored separately.

## API (for future extensions)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/data` | All data |
| PUT | `/api/settings` | Update settings (`viewMode`, `theme`) |
| POST | `/api/boxes` | Create box |
| PUT | `/api/boxes/:id` | Update box |
| DELETE | `/api/boxes/:id` | Delete box + its items |
| POST | `/api/boxes/:id/items` | Add item |
| PUT | `/api/boxes/:id/items/:itemId` | Update item |
| DELETE | `/api/boxes/:id/items/:itemId` | Delete item |
