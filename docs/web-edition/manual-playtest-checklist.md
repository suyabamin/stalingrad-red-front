# Manual Playtest Checklist — Web Edition (owner PC / UHD 620)

তোমার PC-তে খেলে এই checklist ধরে check করে report পাঠাও।
Play on your PC, check each item, send back the report at the bottom.

## 1. চালানো / Run

```powershell
cd "D:\Stalingrad Red Front"; git pull; cd web; npm install; npm run dev
```

Browser-এ খোলো: `http://localhost:5173`
Terminal বন্ধ করো না। / Keep the terminal open.

## 2. Controls (key-by-key)

| Key | কাজ / Action |
|---|---|
| **W A S D** | হাঁটা / move |
| **Mouse** | তাকানো / look (game-এ click করলে mouse capture হবে) |
| **Left mouse** | গুলি / fire (hold = PPSh auto) |
| **Right mouse** (hold) | aim / ADS |
| **1** | Mosin-Nagant |
| **2** | PPSh-41 |
| **R** | reload |
| **Shift** (hold) | sprint / দৌড় |
| **Ctrl** (hold) | crouch / বসা (cover-এর পেছনে) |
| **Space** | jump / লাফ |
| **Esc** | pause menu |

## 3. প্রতি mission-এ যা check করবে / Per-mission checks

Mission 1 থেকে 6 পরপর খেলো (শেষ করলে পরেরটা unlock হবে),
তারপর Mission 7 (Pavlov slice, সবসময় unlocked)।

- [ ] Mission শুরু হয়, mouse capture হয়, HUD-এ objective + distance দেখায়
- [ ] হাঁটা/দৌড়/crouch/jump ঠিকমতো কাজ করে, দেয়াল ভেদ করে যাওয়া যায় না
- [ ] গুলি লাগে (hitmarker ✕), enemy মরে, ammo কমে, **R** reload হয়
- [ ] দেয়াল/cover-এর পেছনে থাকলে enemy-র গুলি লাগে না
- [ ] সব enemy মেরে ◆ marker-এ গেলে পরের objective আসে
- [ ] Mission শেষে "Mission Complete", পরের mission unlock হয়
- [ ] মরলে Retry কাজ করে; Esc pause থেকে Resume/Restart কাজ করে
- [ ] Ammo pickup-এর উপর দিয়ে হাঁটলে reserve ammo বাড়ে
- [ ] Mission 3: সিঁড়ি বেয়ে ২য়/৩য় তলায় ওঠা যায়, আটকে যায় না
- [ ] শব্দ শোনা যায় (গুলি, reload, hit) — বেশি জোরে/আস্তে হলে জানাও
- [ ] কোথাও আটকে গেলে / ভেদ করে গেলে / অদ্ভুত দেখালে screenshot পাঠাও

## 4. FPS bench (আসল সংখ্যা দরকার / real numbers needed)

Settings-এ quality **Medium** রেখে এই link খোলো, ১০ সেকেন্ড নিজে
হাঁটবে, তারপর browser tab-এর title-এ `BENCH {...}` JSON আসবে:

```
http://localhost:5173/?mission=1&bench=1
http://localhost:5173/?mission=3&bench=1
http://localhost:5173/?mission=7&bench=1
```

তারপর quality **Low** করে Mission 1 আবার:

```
http://localhost:5173/?mission=1&bench=1
```

প্রতিটার BENCH JSON copy করে পাঠাও। HUD-এর FPS সংখ্যাটাও খেলার
সময় কেমন থাকে (সাধারণত কত, যুদ্ধের সময় কত নামে) জানাও।

## 5. Report template (copy করে পূরণ করে পাঠাও)

```
PC: UHD 620, quality Medium/Low, browser: Chrome
Mission 1-6 শেষ হয়েছে: হ্যাঁ/না (কোথায় আটকালে লেখো)
Pavlov slice (Mission 7): হ্যাঁ/না
BENCH M1 Medium: {...}
BENCH M3 Medium: {...}
BENCH M7 Medium: {...}
BENCH M1 Low: {...}
খেলার সময় FPS: সাধারণত __, যুদ্ধে __
Lag/blur আছে: হ্যাঁ/না, কোথায়:
Control সমস্যা:
শব্দ সমস্যা:
অন্য bug (screenshot সহ):
```
