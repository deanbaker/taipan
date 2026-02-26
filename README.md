# Taipan!

A Progressive Web App recreation of the classic 1982 Apple II trading game.

You are a trader in the 1860s South China Sea — buy and sell goods between 7 ports, fight pirates, manage debt with a moneylender, and try to retire as a millionaire.

## Quick Start

```
make serve
```

Then open http://localhost:8080 in your browser.

## How to Play

1. **Start a new game** — choose a firm name, then pick "Cash" ($400 + $5,000 debt) or "Guns" (5 cannons, no debt)
2. **Trade goods** — buy low, sell high across 7 ports: Hong Kong, Shanghai, Nagasaki, Saigon, Manila, Singapore, Batavia
3. **Manage finances** — use the bank (Hong Kong only) to earn 0.5% monthly interest, repay debt to Elder Brother Wu before the 10% monthly interest crushes you
4. **Fight or flee pirates** — fire your cannons, run away, or throw cargo overboard to escape
5. **Retire** — return to Hong Kong with a net worth of $1,000,000+ to retire and receive your rating

### Goods

| Good    | Base Price | Strategy                        |
|---------|------------|---------------------------------|
| Opium   | ~1,000     | High profit, risk of seizure    |
| Silk    | ~100       | Solid mid-range trade           |
| Arms    | ~10        | Cheap, fills hold fast          |
| General | ~1         | Bulk filler                     |

### Hong Kong Features

- **Bank** — deposit/withdraw, earns 0.5%/month
- **Warehouse** — store up to 10,000 units of cargo between voyages
- **Elder Brother Wu** — borrow/repay loans (10%/month compound interest!)
- **Retire** — available when net worth reaches $1,000,000

### Score Ratings

| Score  | Title          |
|--------|----------------|
| 50,000+| Ma Tsu         |
| 8,000+ | Master Taipan  |
| 1,000+ | Taipan         |
| 500+   | Compradore     |
| < 500  | Galley Hand    |

Score = (cash + bank - debt) / 100 / months played

## Features

- Fully offline — works without internet after first load
- Installable as a PWA (Add to Home Screen)
- Auto-saves at every port arrival and before/after combat
- Mobile-first with 48px touch targets
- Retro green-on-black CRT aesthetic

## Architecture

- No build tools — plain HTML, CSS, vanilla JavaScript
- Single-page app with hidden screen divs
- State machine drives all game flow
- Single serializable state object for save/load via localStorage

## File Structure

```
taipan/
  index.html          — app shell, all screens, PWA registration
  manifest.json       — PWA manifest
  sw.js               — service worker (cache-first, precaches all assets)
  css/style.css       — retro theme, responsive layout, CRT scanlines
  js/data.js          — constants: ports, prices, probabilities, ratings
  js/storage.js       — localStorage save/load with versioning
  js/ui.js            — DOM rendering, screen transitions, input handling
  js/combat.js        — sea battle system (fight/run/throw)
  js/game.js          — main engine: state machine, turn flow, events
  icons/              — PWA icons (192, 512, apple-touch)
```

## Development

```
make serve    # start local server on port 8080
make clean    # remove generated icons
make icons    # regenerate PWA icons
```

## Credits

Based on the 1982 Apple II game "Taipan!" by Art Canfil. Reference implementation: [ebassett/taipan](https://github.com/ebassett/taipan) (C port of original BASIC source).
