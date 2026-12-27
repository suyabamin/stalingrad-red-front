# Phase 17 — Owner Acceptance Preparation (2026-12-28, local only)

No commit / push / deploy in this phase. Purpose: everything that can be
verified without the owner's PC is verified; the rest is a short,
exact owner checklist. Manual playthrough and real UHD 620 FPS are
**PENDING OWNER** — not claimed anywhere below.

## 1. Verified now (evidence)

| Item | Result |
|---|---|
| GitHub main | `cfcd7ded2c8a` "add web edition phases 2-16 campaign map assets and release readiness" (read back via API, parent `d3e91ff`) |
| Unit tests | Vitest **103/103**, 16 files |
| Release-safe build | `npm run build:release` PASS; 9 UNKNOWN-licence .glb excluded (t34, panzer_iv, pillbox, rubble_pile, wall_brick, car_wreck, lamppost, barrel_fire, red_star_sentinel); dist has **11 .glb, 17 MB** |
| Release-safe audit | `npm run audit:release-safe` **0 FAIL, 0 WARN** |
| Default build | Owner's personal build with uploaded assets; licence UNKNOWN warning intact (Phase 16) |
| Campaign | M1–M6 + Pavlov slice (M7), simulated full playthrough + save persistence tested (Phase 15) |
| Map | `/map-reference`, Volgograd, layer toggles, OSM overlay, mission markers M1–M7, ODbL/OpenFreeMap attribution |

## 2. PENDING OWNER — PC checklist (Bangla)

### ধাপ ১: চালানো
```powershell
cd "D:\Stalingrad Red Front"; git pull; cd web; npm install; npm run dev
```
Browser: `http://localhost:5173` — terminal বন্ধ করো না।
Pull-এ main `cfcd7ded` বা তার পরের commit আসতে হবে।

### ধাপ ২: খেলা (Mission 1→6, তারপর 7 Pavlov)
Controls: WASD move, mouse look (click = capture), left mouse fire,
right mouse aim, **1** Mosin, **2** PPSh, **R** reload, Shift sprint,
Ctrl crouch, Space jump, Esc pause.

প্রতি mission-এ দেখো: objective marker/distance ঠিক, দেয়াল ভেদ হয় না,
গুলি লাগে (✕ hitmarker), enemy মরে, cover কাজ করে, সব enemy মেরে
◆ marker-এ গেলে পরের objective, শেষে Mission Complete + পরেরটা
unlock, মরলে Retry, Esc pause Resume/Restart, ammo pickup কাজ করে।
Mission 3-তে সিঁড়ি বেয়ে ২য়/৩য় তলা। আটকে গেলে screenshot পাঠাও।

### ধাপ ৩: FPS bench (আসল UHD 620 সংখ্যা)
Settings quality **Medium**, একে একে খোলো (১০ সেকেন্ড নিজে হাঁটবে,
tab title-এ `BENCH {...}` JSON আসবে):
```
http://localhost:5173/?mission=1&bench=1
http://localhost:5173/?mission=3&bench=1
http://localhost:5173/?mission=7&bench=1
```
তারপর quality **Low** করে Mission 1 আবার। প্রতিটার BENCH JSON copy
করে পাঠাও। খেলার সময় HUD FPS সাধারণত কত, যুদ্ধে কত নামে — জানাও।

### ধাপ ৪: report template
```
Mission 1-6 শেষ: হ্যাঁ/না (কোথায় আটকালে)
Pavlov (Mission 7): হ্যাঁ/না
BENCH M1 Medium: {...}
BENCH M3 Medium: {...}
BENCH M7 Medium: {...}
BENCH M1 Low: {...}
FPS সাধারণত __, যুদ্ধে __
Lag/blur: হ্যাঁ/না কোথায়
Control/শব্দ সমস্যা:
Bug (screenshot সহ):
```

## 3. After owner report (decisions)

1. FPS ঠিক থাকলে: Vercel deploy — Root Directory `web/`,
   Build Command **`npm run build:release`** (public build-এ
   UNKNOWN-licence asset থাকবে না), তারপর live `/map-reference`
   deep link যাচাই।
2. FPS কম হলে: quality preset / draw-call আরও কমানো, bench সংখ্যা
   অনুযায়ী।
3. Bug থাকলে: screenshot অনুযায়ী fix, তারপর আবার check।

## 4. Honest status

- Manual playthrough: **NOT DONE — owner PC pending**
- UHD 620 FPS: **NOT MEASURED — owner bench pending**
  (sandbox SwiftShader সংখ্যা game FPS নয়)
- Public/commercial release: release-safe build ready, কিন্তু deploy
  owner-এর সিদ্ধান্তের পরেই; default build-এর 9টা uploaded model-এর
  licence এখনো UNKNOWN।
