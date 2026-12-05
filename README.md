<div align="center">

<img src="public/title.png" alt="Space Shooter" width="650">

# 3D Space Shooter

A browser-based arcade space shooter built with Three.js and Vite.

[![Three.js](https://img.shields.io/badge/Three.js-000000?style=for-the-badge&logo=three.js&logoColor=white)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/docs/Web/JavaScript)

</div>

## Overview

**3D Space Shooter** is a complete arcade experience that combines real-time 3D gameplay with a ship hangar, progression system, upgrades, campaign levels, power-ups, bosses, and persistent player data.

Your objective is to clear each mission before the timer expires, collect coins and gems, improve your fleet, and defeat powerful boss ships every fifth level.

## Screenshots

| Main Menu | Hangar |
| --- | --- |
| <img src="docs/screenshots/main-menu.png" alt="Main menu screenshot" width="400"> | <img src="docs/screenshots/hangar.png" alt="Hangar screenshot" width="400"> |

| Gameplay | Campaign Map |
| --- | --- |
| <img src="docs/screenshots/gameplay.png" alt="Gameplay screenshot" width="400"> | <img src="docs/screenshots/campaign-map.png" alt="Campaign map screenshot" width="400"> |

## Features

- Real-time 3D gameplay powered by Three.js
- Five selectable ships and five drone options
- 20-level campaign with unlockable progression
- Boss battles every fifth level
- Timed missions with kill targets
- Bullet, fire-rate, and armor upgrades
- Shield, magnet, health, coin, gem, and energy drops
- Coin and gem economy
- Hourly energy regeneration
- Daily rewards and action panels
- Persistent progression with `localStorage`
- Sound effects and looping background music
- Victory, defeat, retry, skip, and quit flows
- Responsive full-screen game presentation

## Controls

| Action | Control |
| --- | --- |
| Move left | `Left Arrow` |
| Move right | `Right Arrow` |
| Fire laser | `Space` |
| Select ships and menu items | Mouse |

## Gameplay

1. Start the game from the title screen.
2. Open the hangar and choose a ship or drone.
3. Upgrade bullet capacity, fire rate, or armor.
4. Open the campaign map and select an unlocked level.
5. Spend energy to begin the mission.
6. Destroy enemies or defeat the boss before time runs out.
7. Collect drops and earn coins, gems, and level rewards.

## Tech Stack

- **JavaScript** - Game and interface logic
- **Three.js** - 3D rendering, scenes, sprites, and effects
- **Vite** - Development server and production builds
- **HTML5** - Application structure
- **CSS3** - UI styling and responsive layouts
- **Web Audio API** - Sound effects
- **Local Storage** - Player progression and economy

## Project Structure

```text
space-shooter/
├── index.html
├── package.json
├── public/
│   ├── title.png
│   ├── background.jpg
│   ├── Ship 1.png ... Ship 5.png
│   └── drone1.png ... drone5.png
├── docs/
│   └── screenshots/
└── src/
    ├── main.js
    ├── style.css
    ├── assets/
    └── entities/
```

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 18 or newer
- npm

### Installation

```bash
git clone <your-repository-url>
cd "space shooter"
npm install
```

### Run Locally

```bash
npm run dev
```

Open the local URL shown by Vite in your browser.

### Production Build

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

## Updating Screenshots

Screenshots are stored in `docs/screenshots/`:

- `main-menu.png`
- `hangar.png`
- `gameplay.png`
- `campaign-map.png`

Keep PNG files at an aspect ratio close to 16:9 for consistent README formatting.

## Progress Data

The game stores data in the browser under keys beginning with `spaceShooter_`, including:

- Coins and gems
- Energy and last energy update
- Maximum unlocked level
- Completed level stars

Progress can be reset by clearing the site's local storage from browser developer tools.

## Future Improvements

- Mobile touch controls
- Additional enemy and boss types
- Audio settings and music volume controls
- Weapon variations
- Cloud save and account support
- Achievement system
- Automated tests

## Contributing

Contributions are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Commit your changes.
4. Open a pull request.

## License

No license is currently specified. Add a `LICENSE` file if you intend to distribute or accept contributions to this project.
