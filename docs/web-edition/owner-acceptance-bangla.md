# Owner Acceptance Checklist (Bangla) — Phase 48

## 1. নতুন version নিশ্চিত করো
```powershell
cd "D:\Stalingrad Red Front"; git pull; git log --oneline -1; cd web; npm install; npm run dev
```
Browser: http://localhost:5173 — menu-তে build tag **`phase48-owner-acceptance`**
না দেখলে পুরোনো server চলছে (Ctrl+C দিয়ে বন্ধ করে আবার চালাও)।

## 2. Hardware bench (UHD 620) — ৪টা BENCH JSON পাঠাও
Quality **Medium**, Adaptive **Auto** রেখে একে একে খোলো, শেষ হলে
console-এর BENCH JSON পুরোটা copy করে পাঠাও:
- http://localhost:5173/?mission=1&bench=1
- http://localhost:5173/?mission=3&bench=1
- http://localhost:5173/?mission=7&bench=1
- Quality **Low** করে: http://localhost:5173/?mission=1&bench=1
JSON-এ renderer-এ Intel/UHD লেখা থাকতে হবে — SwiftShader হলে গণনা হবে না।

## 3. Manual campaign খেলো
Mission 1–6 শেষ করো (সব unlocked), Mission 6 ending দেখো। জানাও:
কোন mission শেষ হলো, FPS কেমন, lag (নাই/কিছু/বেশি), blur আছে কিনা,
control ঠিক কিনা, sound ঠিক কিনা, কোথাও আটকে গেলে screenshot।

## 4. Controls মনে রাখো
WASD চলা · Shift দৌড় · Ctrl crouch · Space jump · 1 Mosin · 2 PPSh ·
3 MP40 · 4 TT-33 · 5 C96 · R reload · ডান mouse aim · E interact/AA ·
F squad hold/follow · G regroup · Esc pause

Bench JSON + manual report পেলেই gate নিজে verdict দেবে:
সব ঠিক থাকলে READY FOR RELEASE REVIEW, FPS 30-এর নিচে হলে আগে optimize।
