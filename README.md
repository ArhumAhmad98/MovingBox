# MovingBox 📦

A local web app to track what's in each of your moving boxes.

## Features

- **Boxes** — numbered (default = largest current number + 1), with an editable description
- **Tracking numbers** — add a tracking number when creating a box or later from the box's page; the same number can be tracked by multiple boxes. Clicking a tracking number (on the box's page, or in the home list view) opens a page showing every box that tracks it. In the home list view, each box shows its tracking numbers under the description (tile view does not show them)
- **Items** — name, optional category (live-search dropdown of existing categories), quantity (with − / + buttons and typing), per-item value (CAD), auto-calculated total value, optional description and Amazon ASIN
- **Categories** — group items under a category; the search bar lists matching boxes (by description), items, and categories in separate sections, and clicking a category opens a page showing all its items with their boxes (tiles or list view)
- **Search results screen** — press Enter in the search bar to open a full screen of all matches, grouped into Boxes / Items / Categories sections; clicking a result navigates to its detail screen
- **View modes** — tiles or list on the home screen (boxes), box detail screen (items), category page, and tracking number page; preference is saved. On the home screen, boxes show their number as a small badge with the description as the main text
- **Navigation** — back arrow and home button on every sub-screen; the item edit screen also shows clickable chips for the item's box and category, jumping straight to their screens. On the box and category screens (tiles or list view), the subtitle under each item — its category or its box number — is also clickable and jumps to that category's or box's screen
- **Move** — from an item's page, move it (or part of it) into another box. If the destination already contains the same item (same name and per-item value, or same ASIN), you're asked whether to combine them into one (the combined item keeps the larger per-item value) or keep them as separate entries
- **Delete** — boxes and items can be deleted (with confirmation)
- **Dark mode** — toggle in the header; preference is saved with your data
- **Save / load moves** — export all boxes and items to a JSON file, or import one back (merge or replace); handy for moving data between machines or app versions
- **CSV export** — export all boxes and items to a CSV summary for the shipping company: one row per item, grouped by box, with each box's total item count and total value on a `TOTAL` row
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
      "trackingNumbers": ["1Z999AA10123456784"],
      "items": [
        {
          "id": "...",
          "name": "Mug",
          "category": "",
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

## Save / load moves

The navbar has two icons for this:

- **💾 Save move** — exports every box and item to a JSON file (e.g. `movingbox-move-2026-12-01_15-30-00.json`).
- **📥 Load move** — opens the file picker; after validating the file you can either **merge** the move into your current boxes or **replace** all current boxes with it. When merging, you choose how box numbers are handled:
  - *Keep same numbers* (default) — duplicates allowed
  - *Imported boxes first* — imported boxes keep their numbers; existing boxes get renumbered to start after the highest imported number
  - *Existing boxes first* — existing boxes keep their numbers; imported boxes get renumbered to start after the highest existing number

This is useful for portability: copy a saved move file to another machine (or a fresh install, e.g. when upgrading to a new Electron build) and load it back in. The import works against any running instance of this app — no server changes needed.

### Move file format

```json
{
  "format": "movingbox-move",
  "version": 1,
  "exportedAt": "2026-12-01T15:30:00.000Z",
  "boxes": [
    {
      "number": 1,
      "description": "Kitchen",
      "items": [
        {
          "name": "Mug",
          "category": "",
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

A plain `data.json` file is also accepted on import (extra fields like `id` and `settings` are ignored).

## CSV export (shipping summary)

The navbar has a 📄 button that exports every box and item to a CSV file (e.g. `movingbox-csv-2026-12-09_15-30-00.csv`). It's meant for the shipping company, which asks for a summary of the contents and value of each box:

- One row per item, grouped by box in box-number order
- The box description identifies each box (no box number column); boxes are separated by a blank line so you can see which box an item is in
- A `TOTAL` row after each box's items shows the total number of individual items (an item with quantity 3 counts as 3) and the box's total value

```csv
Box Description,Item Name,Quantity,Per Item Value,Total Value,Item Description,Category,ASIN
Kitchen,Mug,3,5.00,15.00,,Dishes,
Kitchen,Pan,2,10.00,20.00,Stainless steel,Kitchenware,B0ABC
Kitchen,TOTAL,5,,35.00,,,

Bedroom,Dresser,1,150.00,150.00,,Furniture,
Bedroom,TOTAL,1,,150.00,,,
```

## API (for future extensions)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/data` | All data |
| PUT | `/api/settings` | Update settings (`viewMode`, `theme`) |
| POST | `/api/boxes` | Create box |
| PUT | `/api/boxes/:id` | Update box |
| DELETE | `/api/boxes/:id` | Delete box + its items |
| POST | `/api/boxes/:id/tracking-numbers` | Add tracking number to box (`number`) — 409 if already on the box |
| DELETE | `/api/boxes/:id/tracking-numbers` | Remove tracking number from box (`number`) |
| POST | `/api/boxes/:id/items` | Add item |
| PUT | `/api/boxes/:id/items/:itemId` | Update item |
| POST | `/api/boxes/:id/items/:itemId/move` | Move an item (or part of it) into another box (`toBoxId`, `quantity`, `combine`) |
| DELETE | `/api/boxes/:id/items/:itemId` | Delete item |
