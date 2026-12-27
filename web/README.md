# Stalingrad: Red Front — Web Edition

Browser FPS (Three.js + TypeScript + React + Vite), separate from the Godot Desktop Edition.
The Godot project and its assets are untouched; this folder is additive only.

## Run
```powershell
cd web
npm install
npm run dev
```
Open the printed URL. Click a mission, then click the game to capture the mouse (pointer lock).
Direct mission link for testing: `/?mission=1` … `/?mission=6`

## Controls
WASD move · mouse look · left mouse fire · right mouse aim · 1 Mosin-Nagant · 2 PPSh-41 ·
R reload · Shift sprint · Ctrl crouch · Space jump · Esc pause

## Campaign
Six missions (Across the Volga → The Final Stand), each with 3 sequential objectives:
clear the enemy group, then reach the gold marker. Progress, unlocks and settings persist in
browser localStorage (`srf-web-save`).

## Deploy (Vercel, not deployed by this change)
Root Directory `web`, Framework Vite, Install `npm ci`, Output `dist`.
Build Command: `npm run build:release` for the public release-safe build
(excludes UNKNOWN-licence owner-uploaded models, procedural replacements;
see docs/web-edition/phase16-release-blocker-closure.md), or
`npm run build` for the owner's personal build with uploaded assets.

## Implementation notes / honest limits
- All geometry is original procedural Three.js; all audio is original synthesized Web Audio.
  No repository model/audio asset is used, because item-level licenses for the candidate
  Mosin/PPSh/soldier/arms assets are unresolved (HOLD per docs/web-edition/ASSET_POLICY.md).
- Collision is custom AABB (not Rapier): chosen to keep the bundle small and UHD 620-friendly;
  revisit if physics props are added.
- Enemy soldiers are procedural (no skeletal animation); AI has patrol/alert/combat/strafe/death.
- Verified: unit tests, production build, headless Chromium render of menu + missions 1 and 4.
  NOT verified: real UHD 620 FPS, manual full-campaign playthrough, pointer-lock feel on the owner's PC.
