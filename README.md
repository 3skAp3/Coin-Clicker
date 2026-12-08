# Coin Clicker 🪙

A polished idle/clicker game where you flip coins, build streaks, buy upgrades, and climb through three tiers of power.

## Play instantly (no install needed)

Just open this file in any browser:

**→ [play.html](https://github.com/3skAp3/Coin-Clicker/blob/main/play.html)**

### How to play right now:
1. Click the link above
2. Click the **⋯** (three dots) button → **Download** / **View raw**
3. Open the downloaded `play.html` file in Chrome, Edge, or Firefox

That’s it. No Node, no `npm install`, nothing required.

## Features

- **Three difficulty modes**: Easy (costs ÷2), Normal, Hard (costs ×2)
- **Streak system** with shields and doublers
- **Passive income** upgrades
- **Auto-flippers** that get faster with upgrades
- **Golden coins** that fly across the screen for big bonuses
- **Export / Import saves** as JSON
- **Minecraft-style splash texts** on the title screen
- Beautiful themed UI that changes color per mode and tier

## For developers (Vite version)

If you want the full source + hot reload:

```bash
git clone https://github.com/3skAp3/Coin-Clicker.git
cd Coin-Clicker
npm install
npm run dev
```

## Tech

- **Standalone version** (`play.html`): pure HTML + React + Framer Motion loaded from CDN
- **Dev version**: React 19 + TypeScript + Vite + Motion
