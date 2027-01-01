// Phase 87 — flyable Mission 8 airplane, live enemy Panzer IV tank,
// usable anti-tank gun, AA/AT vs tank+plane, ammo counters, enemy
// detail. Pure/testable logic; Game.ts applies it. No heavy passes:
// shadow map stays High-only (Phase 86), Medium keeps the decorated
// city and gains only a handful of low-poly actors.

export const PHASE87_TAG = 'phase88-dogfight'
export const PHASE88_TAG = PHASE87_TAG
/** Uploaded Soviet fighter (vintage_fighter_plane, mint.gg CC0):
 * nose +Z, so PI maps nose to forward -Z. Prop ahead of nose. */
export const SOVIET_MODEL_YAW = Math.PI
export const SOVIET_PROP_Z = -4.6
export const DOGFIGHT = { waves:[2,2], wingmen:2, radio:['Orlov: Bandits ahead — break right!','Petrov: On your wing, covering!','Orlov: Second wave inbound!','Petrov: Airfield clear — bring her home.'] } as const
export const dogfightWaveTotal = () => DOGFIGHT.waves.reduce((a,b)=>a+b,0)

/** Uploaded bf109.glb geometry (measured from the file): fuselage lies
 * along +X with the nose/prop at +X (tailplane at -X, prop disc at +X),
 * wingspan along Z. Rotating the model +90° about Y maps nose +X to
 * -Z, the game's forward — the old rotation.y=PI left it sideways.
 * Panzer_iv.glb gun barrel points +Z, so PI maps it to forward -Z. */
export const BF109_MODEL_YAW = Math.PI / 2
export const BF109_PROP_Z = -4.35 // just ahead of the nose after yaw
export const PANZERIV_MODEL_YAW = Math.PI

// ---------- Smooth movement / animation (no jitter) ----------
// Every actor used to snap: player render pos used a wrong fixed-step
// alpha, enemies/allies lookAt()-snapped and changed velocity instantly,
// walk bob ran at fixed rate even standing still, tank hull/turret and
// plane bank/pitch moved in linear ramps with hard corners. The helpers
// below are frame-rate independent (exponential damping: the same wall
// time gives the same result at 30/60/144 Hz) and allocation-light, so
// Medium on UHD 620 pays a few flops per actor, no extra passes.
export const SMOOTH = {
  playerVelGround: 14, // responsive, ~70ms to most of target speed
  playerVelAir: 3.5,   // air momentum instead of instant air control
  eye: 10, bobAmp: 8, landDip: 7,
  enemyVel: 5.5, enemyYaw: 7,
  allyVel: 7, allyYaw: 8,
  tankHullYaw: 2.0, tankTurretYaw: 3.2, tankTurretPitch: 4,
  planeVisual: 9, planeCam: 5.5, enemyPlaneQuat: 4.5,
  barrel: 16, // AA/AT barrels track the mouse, just without steps
} as const

/** Exponential damp toward target. lambda = responsiveness (1/s);
 * never overshoots, identical result for any frame slicing of dt. */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  if (dt <= 0) return current
  return current + (target - current) * (1 - Math.exp(-lambda * dt))
}
export const wrapAngle = (a: number) => {
  while (a > Math.PI) a -= Math.PI * 2
  while (a < -Math.PI) a += Math.PI * 2
  return a
}
/** Damp an angle the short way round, optionally rate-capped
 * (tank hull/turret keep their mechanical slew limits, softened). */
export function dampAngle(current: number, target: number, lambda: number, dt: number,
  maxRate = Infinity): number {
  if (dt <= 0) return current
  const delta = wrapAngle(target - current)
  let step = delta * (1 - Math.exp(-lambda * dt))
  const cap = maxRate * dt
  step = Math.max(-cap, Math.min(cap, step))
  return wrapAngle(current + step)
}
export interface Vec2 { x: number; z: number }
export const dampVec2 = (cur: Vec2, target: Vec2, lambda: number, dt: number): Vec2 =>
  ({ x: damp(cur.x, target.x, lambda, dt), z: damp(cur.z, target.z, lambda, dt) })
/** Yaw that points a soldier group's +Z front (lookAt convention the
 * uploaded models use) along (dx,dz). Replaces lookAt() snapping. */
export const headingYaw = (dx: number, dz: number) => Math.atan2(dx, dz)

export interface Vec3Like { x: number; y: number; z: number }
/** Render position between the last two fixed physics steps.
 * alpha = accumulator/step in [0,1]. A jump larger than snapDist in
 * one step is a teleport (respawn/exit/tank push): snap, don't smear. */
export function interpPos(prev: Vec3Like, cur: Vec3Like, alpha: number, snapDist = 1.5): Vec3Like {
  const dx = cur.x - prev.x, dy = cur.y - prev.y, dz = cur.z - prev.z
  if (dx * dx + dy * dy + dz * dz > snapDist * snapDist) return { ...cur }
  const a = Math.max(0, Math.min(1, alpha))
  return { x: prev.x + dx * a, y: prev.y + dy * a, z: prev.z + dz * a }
}

/** Stride phase advances with distance actually travelled, so legs
 * and bob stop when the actor stops (old code bobbed standing still
 * and slid at mismatched rates). ~2.35 rad per metre. */
export const strideAdvance = (phase: number, speedMps: number, dt: number) =>
  phase + Math.max(0, speedMps) * dt * 2.35
/** Walk pose from stride phase + real speed: bob height, leg swing
 * (radians, opposite per leg), slight body roll. Zero at rest. */
export function walkPose(phase: number, speedMps: number) {
  const amp = Math.max(0, Math.min(1, speedMps / 3.2))
  const s = Math.sin(phase)
  return {
    amp,
    bob: Math.abs(s) * 0.05 * amp,
    legSwing: s * 0.6 * amp,
    roll: s * 0.035 * amp,
  }
}

// ---------- Player airplane flight model ----------
export interface FlightState { speed: number; throttle: number; bank: number; airborne: boolean }
export interface FlightInput { throttleUp: boolean; throttleDown: boolean; bankLeft: boolean; bankRight: boolean }
export const PLANE = {
  maxSpeed: 36, stallSpeed: 11, takeoffSpeed: 15, accel: 7,
  throttleRate: 0.55, bankRate: 2.4, maxBank: 0.85, turnRate: 0.85,
  ammo: 400, fireInterval: 0.09, hp: 100,
  bounds: { minX: -170, maxX: 170, minZ: -230, maxZ: 90, minY: 1.7, maxY: 72 },
} as const
export const newFlight = (): FlightState => ({ speed: 0, throttle: 0, bank: 0, airborne: false })

/** One flight step. W/S move the throttle (it stays where you leave
 * it), A/D bank (bank turns the plane), speed chases throttle.
 * Returns the new state + yaw change to apply to the heading. */
export function stepFlight(s: FlightState, input: FlightInput, dt: number, altitude: number) {
  const throttle = Math.max(0, Math.min(1,
    s.throttle + ((input.throttleUp ? 1 : 0) - (input.throttleDown ? 1 : 0)) * PLANE.throttleRate * dt))
  const targetSpeed = throttle * PLANE.maxSpeed
  const speed = s.speed + Math.max(-PLANE.accel * 1.6 * dt,
    Math.min(PLANE.accel * dt, targetSpeed - s.speed))
  const bankTarget = (input.bankRight ? 1 : 0) * PLANE.maxBank - (input.bankLeft ? 1 : 0) * PLANE.maxBank
  // damped bank (soft onset + settle, no linear-ramp corners), still
  // capped at the mechanical bank rate
  const bankDamped = damp(s.bank, bankTarget, 4, dt)
  const bank = s.bank + Math.max(-PLANE.bankRate * dt, Math.min(PLANE.bankRate * dt, bankDamped - s.bank))
  const airborne = altitude > PLANE.bounds.minY + 0.4 && speed >= PLANE.stallSpeed
  // banked turn only bites with airflow; on the ground A/D is steering-lite
  const yawDelta = -bank * PLANE.turnRate * dt * Math.min(1, speed / PLANE.takeoffSpeed)
  return { state: { speed, throttle, bank, airborne } as FlightState, yawDelta }
}
/** Vertical speed from pitch: climb needs speed; below stall the nose
 * drops (sink) instead of floating. Pitch + = nose up. */
export function flightVerticalSpeed(speed: number, pitch: number, altitude: number) {
  if (altitude <= PLANE.bounds.minY + 0.05 && speed < PLANE.takeoffSpeed) return 0 // rolling
  const climb = Math.sin(pitch) * speed * 0.72
  const sink = speed < PLANE.stallSpeed ? -(PLANE.stallSpeed - speed) * 0.55 : 0
  return climb + sink
}
export const planeCanTakeOff = (speed: number) => speed >= PLANE.takeoffSpeed
/** Forgiving landing: slow + low + near the marker counts; fast or
 * high passes do not. */
export const planeLanded = (speed: number, altitude: number, distToMarker: number) =>
  altitude <= PLANE.bounds.minY + 1.2 && speed <= 15 && distToMarker <= 16
export const PLANE_CONTROLS_HINT =
  '✈ PLANE — E enter/exit · W/S throttle · mouse steer · A/D bank · Space / left mouse shoot · C camera'

// ---------- Mission 8 objective chain (achievable in order) ----------
export interface Mission8Progress { tookOff: boolean; enemyPlaneDown: boolean; tankDown: boolean; landed: boolean; kills?: number }
export const MISSION8_OBJECTIVES = [
  'Enter your Soviet Yak fighter (E) and take off from the airfield',
  'Dogfight Wave 1 — shoot down 2 Bf 109s (Space / left mouse, aim at ◎)',
  'Dogfight Wave 2 — shoot down 2 more Bf 109s with your wingmen',
  'Land back on the runway marker and stop',
] as const
/** Current objective index from progress flags; flags are cumulative so
 * killing the tank early (e.g. with the AT gun) still counts. */
export function mission8Stage(p: Mission8Progress): number {
  if (!p.tookOff) return 0
  const k=p.kills??(p.enemyPlaneDown?dogfightWaveTotal():0)
  if (k<DOGFIGHT.waves[0]) return 1
  if (k<dogfightWaveTotal()) return 2
  if (!p.landed) return 3
  return 4
}
/** Bearing arrow + distance for target marker HUD. */
export function targetCue(dx:number,dz:number,yaw:number){
  const dist=Math.round(Math.hypot(dx,dz))
  let rel=Math.atan2(-dx,-dz)-yaw; while(rel>Math.PI)rel-=Math.PI*2; while(rel<-Math.PI)rel+=Math.PI*2
  const arrow=Math.abs(rel)<0.35?'▲':rel>2.6||rel<-2.6?'▼':rel>0?'▶':'◀'
  return {dist,arrow,rel}
}

// ---------- Enemy tank (uploaded panzer_iv, live) ----------
export const TANK = {
  hp: 320, speed: 2.6, stopRange: 26, fireInterval: 3.4, shellSpeed: 44,
  shellDamagePlayer: 16, shellDamageAlly: 22, splashRadius: 4.2,
  shells: 24, reloadTime: 8, turretRate: 0.9,
} as const
/** Outdoor missions get the live tank; the house interior does not. */
export const tankInMission = (theme: string) => theme !== 'house'
export type DamageSource = 'rifle' | 'smg' | 'pistol' | 'aa' | 'at' | 'plane-guns' | 'ally' | 'artillery'
/** Both emplaced guns hurt BOTH targets (owner requirement):
 * AA chips armour and shreds aircraft; the AT gun cracks armour in
 * ~4 shells and still brings a plane down in 2 direct hits. */
export function gunDamage(source: DamageSource, target: 'tank' | 'plane' | 'soldier'): number {
  const table: Record<DamageSource, Record<string, number>> = {
    rifle: { tank: 4, plane: 7, soldier: 80 },
    smg: { tank: 1, plane: 3, soldier: 18 },
    pistol: { tank: 1, plane: 3, soldier: 26 },
    aa: { tank: 6, plane: 9, soldier: 30 },
    at: { tank: 90, plane: 55, soldier: 90 },
    'plane-guns': { tank: 14, plane: 16, soldier: 34 },
    ally: { tank: 3, plane: 0, soldier: 26 },
    artillery: { tank: 60, plane: 0, soldier: 70 },
  }
  return table[source][target] ?? 0
}
export const tankHitsToKill = (source: DamageSource) =>
  Math.ceil(TANK.hp / Math.max(1, gunDamage(source, 'tank')))

export interface TankTarget { kind: 'player' | 'ally'; dist: number; alive: boolean; altitude?: number }
/** Tank engages the shooter team: nearest living target it can reach.
 * A player high in the plane is left to the flak; low passes get shelled. */
export function pickTankTarget(cands: TankTarget[]): TankTarget | null {
  const reachable = cands.filter(c => c.alive && !(c.kind === 'player' && (c.altitude ?? 0) > 26))
  if (!reachable.length) return null
  return reachable.reduce((a, b) => (b.dist < a.dist ? b : a))
}
/** Tank advance: drives toward its target until stopRange, then holds
 * and shells. Never drives through the player. */
export function tankAdvance(dist: number, dt: number): number {
  return dist > TANK.stopRange ? Math.min(TANK.speed * dt, dist - TANK.stopRange) : 0
}
/** Smoothed tank drive: speed eases in (heavy hull), eases out as it
 * nears stopRange, decays when the hull is still slewing onto the
 * target (canDrive false). Step never overshoots stopRange. */
export function tankSpeedStep(currentSpeed: number, dist: number, dt: number, canDrive = true) {
  const desired = canDrive && dist > TANK.stopRange
    ? Math.min(TANK.speed, (dist - TANK.stopRange) * 0.55) : 0
  const speed = damp(currentSpeed, desired, 1.5, dt)
  const step = Math.min(speed * dt, Math.max(0, dist - TANK.stopRange))
  return { speed, step }
}
export interface TankAmmo { shells: number; reloadT: number }
export function stepTankAmmo(a: TankAmmo, dt: number, fired: boolean): TankAmmo {
  if (a.reloadT > 0) {
    const reloadT = a.reloadT - dt
    return reloadT <= 0 ? { shells: TANK.shells, reloadT: 0 } : { shells: a.shells, reloadT }
  }
  if (fired) {
    const shells = a.shells - 1
    return shells <= 0 ? { shells: 0, reloadT: TANK.reloadTime } : { shells, reloadT: 0 }
  }
  return a
}

// ---------- Anti-tank gun (usable, E) ----------
export const AT_GUN = { shells: 12, reloadTime: 2.6, fireInterval: 1.5, range: 190 } as const
export interface EmplacementAmmo { ammo: number; reloadT: number }
/** Shared emplacement ammo discipline (AT shells; AA keeps aaStep). */
export function stepEmplacement(a: EmplacementAmmo, dt: number, fired: boolean,
  mag: number, reloadTime: number): EmplacementAmmo {
  if (a.reloadT > 0) {
    const reloadT = a.reloadT - dt
    return reloadT <= 0 ? { ammo: mag, reloadT: 0 } : { ammo: a.ammo, reloadT }
  }
  if (fired && a.ammo > 0) {
    const ammo = a.ammo - 1
    return ammo <= 0 ? { ammo: 0, reloadT: reloadTime } : { ammo, reloadT: 0 }
  }
  return a
}

// ---------- Enemy upgrade: models, flags, detail ----------
/** Uploaded German models where feasible: panzergrenadier (posed,
 * carries MP40) for assault + half the riflemen; officer/marksman keep
 * the detailed procedural figure (cap/binoculars/scope read better);
 * the unrigged A-pose wehrmacht model stands as flag sentries. */
export function enemyModelFor(role: string, spawnIdx: number): 'panzergrenadier' | 'procedural' {
  if (role === 'assault') return 'panzergrenadier'
  if (role === 'rifleman' && spawnIdx % 2 === 0) return 'panzergrenadier'
  return 'procedural'
}
export const FLAG_POLES = [
  { x: -11, z: -30 }, { x: 11, z: -52 }, { x: -11, z: -72 },
] as const
export const ENEMY_DETAIL = {
  armband: true, gasMaskCanister: true, breadBag: true,
  entrenchingTool: true, collarTabs: true, shoulderBoards: true,
  flagSentries: 2, // wehrmacht_soldier model, static at flag poles
} as const

// ---------- Shooter hands (rounded grip, not blocky) ----------
export const HAND_GRIP = {
  palm: 'rounded-sphere', fingers: 4, segmentsPerFinger: 3,
  knuckleSpheres: true, thumb: 'capsule', wrist: 'capsule',
  blockySkinBox: false, // Phase87 removes the old box "hand"
} as const

// ---------- Performance guard (Medium UHD 620, Phase86 city kept) ----------
export function phase87Profile(quality: 'low' | 'medium' | 'high') {
  return {
    shadowMap: quality === 'high', // Phase86: Medium shadow hid the city
    smoothMotion: true, // damped/interpolated actors, zero extra passes
    tank: true, atGun: true, flags: FLAG_POLES.length,
    extraActors: 3, // tank + AT gun + (Mission 8) player plane
    heavyPasses: 0,
  }
}

/** Owner graphics list (Phases 74-85) that must REMAIN inside the
 * Phase86 decorated environment, verified at spawn on Medium:
 * no environment loss, no discs, no daytime shafts, no FPS collapse.
 * Soft shadows are High-only because the Medium shadow map hid the
 * environment on the owner's PC (Phase86 finding). */
export const GRAPHICS_FEATURES = [
  'bevel','normal-maps','roughness-maps','ambient-occlusion','hdri',
  'soft-shadows','particles','reflections','volumetric-light',
  'depth-of-field','motion-blur','color-grading',
] as const
