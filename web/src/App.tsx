import { lazy, Suspense, useEffect, useRef, useState } from 'react'
const MapReferencePage=lazy(()=>import('./map-reference/MapReferencePage'))
import { Game, type HudState, type Settings } from './game/Game'
import { MISSIONS, MISSION06, BUILD_TAG } from './game/data'
import { parseRoute } from './game/qa'
import { loadSaveFrom, persistSaveTo, completeMission, isMissionPlayable, type SaveState } from './game/campaign'
import { RELEASE_SAFE } from './game/release'
import { presentationFor, introLineAt, introDone, INTRO_LINE_MS } from './game/presentation'
import { DIFFICULTIES, encounterFor, type Difficulty } from './game/gameplay'
import { lowHealthVignette } from './game/graphics'

type Screen='menu'|'missions'|'settings'|'briefing'|'intro'|'playing'|'paused'|'complete'|'dead'|'credits'

export default function App(){
  if(parseRoute(window.location.pathname,window.location.search).kind==='map') return <Suspense fallback={<div style={{color:'#f2ead8',padding:20}}>Loading map…</div>}><MapReferencePage/></Suspense>
  const [save]=useState<SaveState>(()=>loadSaveFrom(localStorage))
  const [screen,setScreen]=useState<Screen>('menu')
  const [missionId,setMissionId]=useState(1)
  const [unlocked,setUnlocked]=useState<number>(save.unlocked)
  const [campaignDone,setCampaignDone]=useState<boolean>(save.campaignDone)
  const [settings,setSettings]=useState<Settings>(save.settings)
  const saveRef=useRef(save); saveRef.current={unlocked,campaignDone,settings}
  const [hud,setHud]=useState<HudState|null>(null)
  const [kills,setKills]=useState(0); const [introMs,setIntroMs]=useState(0)
  const hostRef=useRef<HTMLDivElement>(null); const gameRef=useRef<Game|null>(null)
  const screenRef=useRef(screen); screenRef.current=screen

  const persist=(next:SaveState)=>{ saveRef.current=next; persistSaveTo(localStorage,next) }
  const stopGame=()=>{ gameRef.current?.dispose(); gameRef.current=null }
  const startMission=(id:number)=>{
    stopGame(); setMissionId(id); setScreen('playing')
    requestAnimationFrame(()=>{ if(!hostRef.current) return
      const g=new Game(hostRef.current,id,settings,{
        onHud:setHud,
        onComplete:(k)=>{ setKills(k); const next=completeMission(saveRef.current,id); setUnlocked(next.unlocked); setCampaignDone(next.campaignDone); persist(next); setScreen('complete') },
        onDeath:()=>setScreen('dead'),
        onPause:()=>{ if(screenRef.current==='playing'){ gameRef.current?.setPaused(true); setScreen('paused') } },
      }); gameRef.current=g; g.start() }) }
  useEffect(()=>{ const r=parseRoute(location.pathname,location.search)
    if(r.kind==='game'&&r.missionId) startMission(r.missionId)
    return ()=>stopGame() },[]) // eslint-disable-line
  const mission=MISSIONS[missionId-1]; const pres=presentationFor(missionId)
  useEffect(()=>{ if(screen!=='intro') return; setIntroMs(0); const t0=performance.now()
    const iv=setInterval(()=>{ const el=performance.now()-t0; setIntroMs(el)
      if(introDone(pres.intro,el)){ clearInterval(iv); startMission(missionId) } },120)
    const key=(e:KeyboardEvent)=>{ if(['Enter','Space','Escape'].includes(e.code)){ clearInterval(iv); startMission(missionId) } }
    addEventListener('keydown',key); return ()=>{ clearInterval(iv); removeEventListener('keydown',key) } },[screen]) // eslint-disable-line

  return <div className="app" style={{'--hud-scale':settings.hudScale??1} as React.CSSProperties}>
    <div ref={hostRef} className="game-host"/>
    {(screen==='playing'||screen==='paused')&&hud&&<>
      <div className="crosshair" style={{'--sp':`${hud.spread}px`} as React.CSSProperties}><i className="ch-t"/><i className="ch-b"/><i className="ch-l"/><i className="ch-r"/></div>
      {hud.hitmark>0&&<div className="hitmark">✕</div>}
      {hud.damageFlash>0&&<div className="damage" style={{opacity:hud.damageFlash}}/>}
      {lowHealthVignette(hud.health)>0&&<div className="lowhp" style={{opacity:lowHealthVignette(hud.health)}}/>}
      <div className="hud-top"><div className="objective"><span className="bearing" style={{transform:`rotate(${hud.bearing-Math.PI/2}rad)`}}>➤</span> {hud.objective} · {hud.distance}m</div>
        <div className="enemies">Enemies left: {hud.enemiesLeft} · Kills: {hud.kills}</div></div>
      <div className="hud-bottom">
        <div className="health"><div className="health-bar" style={{width:`${hud.health}%`}}/><span>HP {hud.health}</span></div>
        <div className="ammo"><b className={hud.ammo===0?'empty':hud.ammo<=3?'low':''}>{hud.ammo}</b> / {hud.reserve}<span>{hud.weapon}{hud.reloading?` · RELOADING ${hud.reloadPct}%`:''}</span>
        <span className="slots">{['1 Mosin','2 PPSh','3 MP40','4 TT-33','5 C96'].map((w,i)=><em key={w} className={i===hud.weaponIdx?'on':''}>{w}</em>)}</span>
        {hud.reloading&&<span className="reload-bar"><i style={{width:`${hud.reloadPct}%`}}/></span>}</div>
      </div>
      {settings.showFps!==false&&<div className="fps">{hud.fps} FPS</div>}
      {hud.loading&&<div className="loading">{hud.loading}</div>}
      {hud.notice&&<div className="notice">{hud.notice}</div>}
      {hud.role&&<div className="roles">{hud.role}</div>}
      {hud.encounter&&<div className="encounter">⚔ {hud.encounter} · {hud.checkpoint} · {hud.difficulty}</div>}
      {hud.squad&&<div className="squad">★ {hud.squad}</div>}
      {hud.aircraft&&<div className="aircraft">{hud.aircraft}<span className="plane-bar"><i style={{width:`${hud.planeHp}%`}}/></span></div>}
      {hud.prompt.startsWith('AA GUN')&&<div className="aa-hud">AA ammo {hud.aaAmmo}/60 · heat <span className="heat-bar"><i style={{width:`${hud.aaHeat}%`}}/></span></div>}
      {hud.vehicle&&<div className="aa-hud" style={{bottom:122}}>{hud.vehicle}</div>}
      {hud.prompt&&<div className="prompt">{hud.prompt}</div>}
      <div className="hint">[{BUILD_TAG}] WASD move · E interact / AA gun / AT gun / plane · C plane camera · Shift sprint · Ctrl crouch · Space jump · 1 Mosin · 2 PPSh · 3 MP40 · 4 TT-33 · 5 C96 · R reload · F squad hold/follow · G regroup · Right mouse aim · Esc pause</div>
    </>}
    {screen==='menu'&&<div className="panel menu">
      <div className="kicker">BROWSER FPS · THREE.JS</div><h1>STALINGRAD<br/><span>RED FRONT</span></h1>
      <p className="sub">Web Edition — six-mission campaign + Pavlov slice + Mission 8 Soviet Yak airfield dogfight.</p>
      <p className="campaign-status">🔓 All 8 missions unlocked — play any mission, no progression needed{campaignDone?' · 🏆 Campaign complete — Stalingrad Holds':''} · Squad: Pvt. Volkov ★ Zorynka</p>
      {unlocked>1&&!campaignDone&&<button className="primary" onClick={()=>{setMissionId(unlocked);setScreen('briefing')}}>▶ Continue — Mission {unlocked}: {MISSIONS[unlocked-1].title}</button>}
      <button className="primary" onClick={()=>{setMissionId(1);setScreen('briefing')}}>▶ New Campaign</button>
      <button className="primary" onClick={()=>setScreen('missions')}>🔓 Mission Select — All 8 Unlocked</button>
      <button onClick={()=>setScreen('settings')}>Settings</button>
      <button onClick={()=>setScreen('credits')}>Credits</button>
      <button onClick={()=>{window.location.pathname='/map-reference'}}>🗺 Volgograd Map Reference</button>
      <p className="note">Build: {BUILD_TAG} — if you do not see this tag, an old version is running (stop the old server, git pull, restart).</p><p className="note">Desktop keyboard + mouse recommended. Click a mission, then click the game to capture the mouse.</p></div>}
    {screen==='missions'&&<div className="panel"><h2>🔓 Mission Select — All Unlocked</h2><p className="note">Every mission is open for testing, whatever your save progress. Click any card to play.</p>
      <div className="mission-grid">{MISSIONS.map(m=>{const pr=presentationFor(m.id);return <button key={m.id} className="mission-card" style={{borderTop:`3px solid ${pr.accent}`}} disabled={!isMissionPlayable(m.id,unlocked)} onClick={()=>{setMissionId(m.id);setScreen('briefing')}}>
        <b>{m.id}. {m.title} 🔓{m.id===7?' ★ slice':m.id===8?' ✈ flyable plane':(m.id<unlocked||(m.id===6&&campaignDone))?' ✓':''}</b>
        <span>{pr.date} · {pr.location}</span><span>{pr.tagline}</span>
        <span className="note">{m.objectives.length} objectives · {m.objectives.reduce((a,o)=>a+o.enemies,0)} hostiles</span></button>})}</div>
      <button onClick={()=>setScreen('menu')}>← Back</button></div>}
    {screen==='briefing'&&<div className="panel briefing" style={{borderTop:`4px solid ${pres.accent}`}}><div className="kicker">MISSION {mission.id} · {pres.date}</div><h2>{mission.title}</h2>
      <p className="tagline">{pres.tagline}</p>
      <p className="dossier">📍 {pres.location} · {pres.unit}<br/>★ Squad: Pvt. Volkov (rifleman) · Zorynka (sentinel) — F hold/follow<br/>✚ Field dressing, ammo crates, field radio &amp; phone are marked with gold rings — press E.</p>
      <p>{mission.briefing}</p><h3>Objectives</h3>
      <ol>{mission.objectives.map((o,i)=><li key={o.text}>{o.text} — <em>{encounterFor(mission.id,i).label}</em>; clear all enemies, then reach the ◆ marker (checkpoint saved)</li>)}</ol>
      <p className="note">Difficulty: {DIFFICULTIES[settings.difficulty??'soldier'].label} — {DIFFICULTIES[settings.difficulty??'soldier'].description} Change in Settings. Death respawns at the last checkpoint.</p>
      <p className="note">Controls: WASD · mouse look · left mouse fire · right mouse aim · 1-5 weapons · E interact / AA gun / AT gun / enter plane · F squad · R reload · Shift sprint · Ctrl crouch · Space jump{mission.id===8?' · PLANE: W/S throttle · mouse steer · A/D bank · Space/left mouse shoot · C camera · E exit':''}</p>
      <button className="primary" onClick={()=>setScreen('intro')}>▶ Start Mission</button>
      <button onClick={()=>startMission(mission.id)}>Skip intro ▸</button>
      <button onClick={()=>setScreen('menu')}>← Back</button></div>}
    {screen==='intro'&&<div className="panel intro" onClick={()=>startMission(missionId)}>
      <div className="kicker">{pres.date} · {pres.location}</div><h2>{mission.title}</h2>
      <p className="intro-line">{pres.intro[introLineAt(pres.intro,introMs)]}</p>
      <div className="intro-dots">{pres.intro.map((_,i)=><i key={i} className={i<=introLineAt(pres.intro,introMs)?'on':''}/>)}</div>
      <p className="note">Click / Enter / Space to skip · auto-starts in {Math.max(0,Math.ceil((pres.intro.length*INTRO_LINE_MS-introMs)/1000))}s</p></div>}
    {screen==='settings'&&<div className="panel"><h2>Settings</h2>
      <label>Graphics quality
        <select value={settings.quality} onChange={e=>{const s={...settings,quality:e.target.value as Settings['quality']};setSettings(s);persist({...saveRef.current,settings:s})}}>
          <option value="low">Low (UHD 620 safe)</option><option value="medium">Medium</option><option value="high">High</option></select></label>
      <label>Color grade
        <select value={settings.grade??'cinematic'} onChange={e=>{const s={...settings,grade:e.target.value as Settings['grade']};setSettings(s);persist({...saveRef.current,settings:s})}}>
          <option value="cinematic">Cinematic teal-orange</option><option value="neutral">Neutral</option></select></label>
      <label>Adaptive quality (manual override wins)
        <select value={settings.adaptive??'auto'} onChange={e=>{const s={...settings,adaptive:e.target.value as Settings['adaptive']};setSettings(s);persist({...saveRef.current,settings:s})}}>
          <option value="auto">Auto (frame-time)</option><option value="full">Full quality locked</option><option value="balanced">Balanced locked</option><option value="performance">Performance locked</option></select></label>
      <label>Difficulty
        <select value={settings.difficulty??'soldier'} onChange={e=>{const s={...settings,difficulty:e.target.value as Difficulty};setSettings(s);persist({...saveRef.current,settings:s})}}>
          <option value="recruit">Recruit — forgiving</option><option value="soldier">Soldier — intended fight</option><option value="veteran">Veteran — punishing</option></select></label>
      <label>Mouse sensitivity {settings.sensitivity.toFixed(1)}
        <input type="range" min="0.4" max="2" step="0.1" value={settings.sensitivity}
          onChange={e=>{const s={...settings,sensitivity:+e.target.value};setSettings(s);persist({...saveRef.current,settings:s})}}/></label>
      <label>Volume {Math.round(settings.volume*100)}%
        <input type="range" min="0" max="1" step="0.05" value={settings.volume}
          onChange={e=>{const s={...settings,volume:+e.target.value};setSettings(s);persist({...saveRef.current,settings:s})}}/></label>
      <label>Field of view {settings.fov??75}°
        <input type="range" min="60" max="100" step="1" value={settings.fov??75}
          onChange={e=>{const s={...settings,fov:+e.target.value};setSettings(s);persist({...saveRef.current,settings:s})}}/></label>
      <label>HUD scale {Math.round((settings.hudScale??1)*100)}%
        <input type="range" min="0.8" max="1.3" step="0.05" value={settings.hudScale??1}
          onChange={e=>{const s={...settings,hudScale:+e.target.value};setSettings(s);persist({...saveRef.current,settings:s})}}/></label>
      <label className="check"><input type="checkbox" checked={!!settings.invertY}
        onChange={e=>{const s={...settings,invertY:e.target.checked};setSettings(s);persist({...saveRef.current,settings:s})}}/> Invert mouse Y</label>
      <label className="check"><input type="checkbox" checked={!!settings.night}
        onChange={e=>{const s={...settings,night:e.target.checked};setSettings(s);persist({...saveRef.current,settings:s})}}/> 🌙 Night operations (moonlight + searchlights)</label>
      <label className="check"><input type="checkbox" checked={settings.showFps!==false}
        onChange={e=>{const s={...settings,showFps:e.target.checked};setSettings(s);persist({...saveRef.current,settings:s})}}/> Show FPS counter</label>
      <button onClick={()=>setScreen(screenRef.current==='settings'?'menu':'menu')}>← Back</button></div>}
    {screen==='paused'&&<div className="panel"><h2>Paused</h2>
      <button className="primary" onClick={()=>{setScreen('playing');gameRef.current?.setPaused(false)}}>▶ Resume</button>
      <button onClick={()=>startMission(missionId)}>Restart Mission</button>
      <button onClick={()=>{stopGame();setScreen('menu')}}>Main Menu</button></div>}
    {screen==='complete'&&<div className="panel"><h2>Mission Complete ✓</h2>
      <p>{mission.title} secured. Kills: {kills}</p>
      {missionId<6?<button className="primary" onClick={()=>{setMissionId(missionId+1);setScreen('briefing')}}>Next Mission →</button>
        :missionId===8?<p>✈ Captured Bf 109 brought home — airfield secured.</p>
        :missionId===7?<p>★ Pavlov vertical slice complete.</p>
        :<><p>🏆 {MISSION06.campaignEnding.title}</p><p>{MISSION06.campaignEnding.text}</p>
          <button onClick={()=>{stopGame();setScreen('credits')}}>Credits</button>
          <button onClick={()=>{window.location.pathname='/map-reference'}}>🗺 Volgograd Map Reference</button></>}
      <button onClick={()=>startMission(missionId)}>↻ Replay Mission</button>
      <button onClick={()=>{stopGame();setScreen('menu')}}>Main Menu</button></div>}
    {screen==='dead'&&<div className="panel"><h2>You fell at Stalingrad</h2>
      {hud&&hud.checkpoint&&!hud.checkpoint.startsWith('Checkpoint 1/')&&<button className="primary" onClick={()=>{ if(gameRef.current?.respawnAtCheckpoint()) setScreen('playing'); else startMission(missionId) }}>↩ Respawn at {hud.checkpoint}</button>}
      <button onClick={()=>startMission(missionId)}>Retry Mission from start</button>
      <button onClick={()=>{stopGame();setScreen('menu')}}>Main Menu</button></div>}
    {screen==='credits'&&<div className="panel"><h2>Credits</h2>
      <p>Stalingrad: Red Front — Web Edition. Godot Desktop Edition remains the canonical project in this repository.</p>
      <p>3D assets (CC BY 4.0): "WW2 German Wehrmacht Soldier" by Tactical_Gamer; "City Ruins Environment" by falk lochmann; "low-poly Pz.Kpfw. I Ausf. A" by D_U; "Low Poly Hs-129" by PolyDucky — via Sketchfab, https://creativecommons.org/licenses/by/4.0/</p>
      <p>Environment textures and props: Poly Haven (polyhaven.com), CC0 1.0 — broken brick / cracked concrete / rubble / damaged road / plaster / factory brick / burned ground textures; concrete road barrier, cannon, ammo box, wooden military crate, jerrycan and barrel models.</p>
      <p>Phase 18 combat: owner-uploaded gun/character/aircraft models and recorded weapon audio integrated at owner instruction (licence UNKNOWN, excluded from release-safe build); Soviet teammate model CC0 (mint.gg). Fire/explosion/smoke sprite VFX: threefx sprite sheets, CC0 (see assets/vfx/LICENSE). No Vefects/Pyrolux assets used. PPSh-41 / TT-33 / Mauser C96 models: "WW2 Low Poly Weapons Pack" by J.AkioHonda, CC-BY-4.0 (Phase 22 extracts).</p>
      <p>Remaining geometry and fallback audio: original procedural / synthesized for the Web Edition.</p>
      <p>Map reference: MapLibre GL JS; map data © OpenStreetMap contributors (ODbL 1.0, attribution + share-alike for the derived AOI dataset in assets/osm); tiles/style © OpenFreeMap. Modern Volgograd is a geographic reference only, not the 1942 battlefield.</p>
      {RELEASE_SAFE
        ? <p>Release-safe build: owner-uploaded models with licence UNKNOWN are excluded and replaced with original procedural geometry. Panzergrenadier model: CC0 per project integration report. See assets/ASSET_MANIFEST.md.</p>
        : <p>Owner-uploaded 3D assets integrated at owner instruction (T-34, Panzer IV, pillbox, car wreck, rubble pile, brick wall, lamppost, burning barrel, Red Star Sentinel): licence UNKNOWN — verify source/licence or replace before any commercial or public release. Panzergrenadier model: CC0 per project integration report. See assets/ASSET_MANIFEST.md.</p>}
      <p>Historical framing: missions are labelled INSPIRED / FICTIONAL in their briefings; no fictional event is presented as documented history.</p>
      <button onClick={()=>setScreen('menu')}>← Back</button></div>}
  </div>
}
