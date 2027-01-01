import { describe, it, expect } from 'vitest'
import {
  PHASE87_TAG, BF109_MODEL_YAW, BF109_PROP_Z, PANZERIV_MODEL_YAW,
  PLANE, newFlight, stepFlight, flightVerticalSpeed, planeCanTakeOff,
  planeLanded, PLANE_CONTROLS_HINT, MISSION8_OBJECTIVES, mission8Stage,
  TANK, tankInMission, gunDamage, tankHitsToKill, pickTankTarget,
  tankAdvance, stepTankAmmo, AT_GUN, stepEmplacement, enemyModelFor,
  FLAG_POLES, ENEMY_DETAIL, HAND_GRIP, phase87Profile, GRAPHICS_FEATURES,
  SMOOTH, damp, dampAngle, dampVec2, wrapAngle, headingYaw, interpPos,
  strideAdvance, walkPose, tankSpeedStep,
} from './phase87'
import { BUILD_TAG, MISSIONS, MISSION08 } from './data'
import { isMissionPlayable } from './campaign'
import { presentationFor } from './presentation'
import { ENCOUNTERS } from './gameplay'
import {
  bevelProfile, normalMapProfile, roughnessMapProfile, aoProfile,
  hdriProfile, softShadowProfile, particleProfile, reflectionPhase81,
  volumetricProfile, dofProfile, motionBlurProfile, finalGradeProfile,
  finalGradeFilter, phase86Profile, phase65Profile,
} from './graphics'

describe('phase87 mission 8 flyable airplane', () => {
  it('tag + mission 8 unlocked/signposted, Pavlov stays mission 7', () => {
    expect(BUILD_TAG).toBe(PHASE87_TAG)
    expect(MISSIONS.map(m => m.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(MISSIONS[6].theme).toBe('pavlov')
    expect(MISSIONS[7].theme).toBe('airfield')
    expect(isMissionPlayable(8, 1)).toBe(true)
    expect(presentationFor(8).tagline).toContain('fighter')
    expect(ENCOUNTERS[8]).toHaveLength(MISSIONS[7].objectives.length)
    expect(MISSIONS[7].objectives.map(o => o.text)).toEqual([...MISSION8_OBJECTIVES])
  })
  it('bf109 model yaw puts nose forward (-Z), prop at nose; panzer barrel forward', () => {
    // model nose is +X in the file; rotation.y=+90deg maps +X -> -Z
    const nose = { x: Math.cos(BF109_MODEL_YAW), z: -Math.sin(BF109_MODEL_YAW) }
    expect(nose.x).toBeCloseTo(0); expect(nose.z).toBeCloseTo(-1)
    expect(BF109_PROP_Z).toBeLessThan(-4) // ahead of the nose, not sideways
    // panzer_iv barrel is +Z in the file; PI maps +Z -> -Z
    expect(Math.cos(PANZERIV_MODEL_YAW)).toBeCloseTo(-1)
  })
  it('flight: W throttle spools to takeoff, S slows, A/D bank turns', () => {
    let f = newFlight()
    for (let i = 0; i < 600; i++) f = stepFlight(f,
      { throttleUp: true, throttleDown: false, bankLeft: false, bankRight: false }, 1 / 60, 1.7).state
    expect(f.throttle).toBe(1); expect(planeCanTakeOff(f.speed)).toBe(true)
    expect(f.speed).toBeLessThanOrEqual(PLANE.maxSpeed)
    const banked = stepFlight(f, { throttleUp: false, throttleDown: false, bankLeft: false, bankRight: true }, 0.5, 30)
    expect(banked.state.bank).toBeGreaterThan(0.3); expect(banked.yawDelta).toBeLessThan(0)
    const left = stepFlight(f, { throttleUp: false, throttleDown: false, bankLeft: true, bankRight: false }, 0.5, 30)
    expect(left.yawDelta).toBeGreaterThan(0)
    let slow = f
    for (let i = 0; i < 600; i++) slow = stepFlight(slow,
      { throttleUp: false, throttleDown: true, bankLeft: false, bankRight: false }, 1 / 60, 30).state
    expect(slow.speed).toBeLessThan(PLANE.stallSpeed)
  })
  it('climb needs speed, stall sinks, landing is forgiving but real', () => {
    expect(flightVerticalSpeed(30, 0.4, 30)).toBeGreaterThan(3)
    expect(flightVerticalSpeed(6, 0.2, 30)).toBeLessThan(0)
    expect(flightVerticalSpeed(8, 0.4, PLANE.bounds.minY)).toBe(0) // rolling
    expect(planeLanded(10, 2.2, 8)).toBe(true)
    expect(planeLanded(30, 2.2, 8)).toBe(false)   // too fast
    expect(planeLanded(10, 40, 8)).toBe(false)    // still high
    expect(planeLanded(10, 2.2, 90)).toBe(false)  // not at the marker
    expect(MISSION08.landingMarker.radius).toBe(16)
  })
  it('objective chain achievable in order, early tank kill still counts', () => {
    const p = { tookOff: false, enemyPlaneDown: false, tankDown: false, landed: false }
    expect(mission8Stage(p)).toBe(0)
    expect(mission8Stage({ ...p, tookOff: true })).toBe(1)
    expect(mission8Stage({ ...p, tookOff: true, kills: 2 })).toBe(2) // wave 1 done
    expect(mission8Stage({ ...p, tookOff: true, tankDown: true })).toBe(1) // dogfight first
    expect(mission8Stage({ tookOff: true, enemyPlaneDown: true, tankDown: true, landed: false })).toBe(3)
    expect(mission8Stage({ tookOff: true, enemyPlaneDown: true, tankDown: true, landed: true })).toBe(4)
  })
  it('persistent HUD hint names every plane control + ammo exists', () => {
    for (const k of ['E enter/exit', 'W/S throttle', 'mouse steer', 'A/D bank', 'Space', 'C camera'])
      expect(PLANE_CONTROLS_HINT).toContain(k)
    expect(PLANE.ammo).toBeGreaterThan(100)
  })
})

describe('phase87 enemy tank + AT/AA guns', () => {
  it('tank in outdoor missions only, moves to stop range, shells counted', () => {
    expect(tankInMission('streets')).toBe(true)
    expect(tankInMission('airfield')).toBe(true)
    expect(tankInMission('house')).toBe(false)
    expect(tankAdvance(60, 1)).toBeCloseTo(TANK.speed)
    expect(tankAdvance(TANK.stopRange, 1)).toBe(0)
    let a: { shells: number; reloadT: number } = { shells: TANK.shells, reloadT: 0 }
    a = stepTankAmmo(a, 0, true); expect(a.shells).toBe(TANK.shells - 1)
    a = { shells: 1, reloadT: 0 }; a = stepTankAmmo(a, 0, true)
    expect(a.shells).toBe(0); expect(a.reloadT).toBe(TANK.reloadTime)
    a = stepTankAmmo(a, TANK.reloadTime + 0.1, false)
    expect(a.shells).toBe(TANK.shells)
  })
  it('tank attacks the shooter team: nearest living, high plane spared', () => {
    const t = pickTankTarget([
      { kind: 'player', dist: 40, alive: true, altitude: 1.7 },
      { kind: 'ally', dist: 22, alive: true },
      { kind: 'ally', dist: 9, alive: false },
    ])
    expect(t?.kind).toBe('ally'); expect(t?.dist).toBe(22)
    expect(pickTankTarget([{ kind: 'player', dist: 30, alive: true, altitude: 45 }])).toBeNull()
    expect(pickTankTarget([{ kind: 'player', dist: 30, alive: true, altitude: 10 }])?.kind).toBe('player')
  })
  it('BOTH AA and AT damage BOTH tank and plane; AT cracks armour', () => {
    expect(gunDamage('aa', 'tank')).toBeGreaterThan(0)
    expect(gunDamage('aa', 'plane')).toBeGreaterThan(0)
    expect(gunDamage('at', 'tank')).toBeGreaterThan(0)
    expect(gunDamage('at', 'plane')).toBeGreaterThan(0)
    expect(tankHitsToKill('at')).toBeLessThanOrEqual(4)
    expect(tankHitsToKill('plane-guns')).toBeLessThanOrEqual(24)
    expect(gunDamage('rifle', 'tank')).toBeGreaterThan(0) // never a soft-lock
  })
  it('AT ammo counter + reload discipline', () => {
    let a: { ammo: number; reloadT: number } = { ammo: AT_GUN.shells, reloadT: 0 }
    a = stepEmplacement(a, 0, true, AT_GUN.shells, AT_GUN.reloadTime)
    expect(a.ammo).toBe(AT_GUN.shells - 1)
    a = stepEmplacement({ ammo: 1, reloadT: 0 }, 0, true, AT_GUN.shells, AT_GUN.reloadTime)
    expect(a.ammo).toBe(0); expect(a.reloadT).toBeGreaterThan(0)
    a = stepEmplacement(a, AT_GUN.reloadTime + 0.1, false, AT_GUN.shells, AT_GUN.reloadTime)
    expect(a.ammo).toBe(AT_GUN.shells)
  })
})

describe('phase87 enemy upgrade + hands', () => {
  it('uploaded German models where feasible, flag poles + detail', () => {
    expect(enemyModelFor('assault', 1)).toBe('panzergrenadier')
    expect(enemyModelFor('rifleman', 0)).toBe('panzergrenadier')
    expect(enemyModelFor('officer', 0)).toBe('procedural')
    expect(enemyModelFor('marksman', 3)).toBe('procedural')
    expect(FLAG_POLES.length).toBeGreaterThanOrEqual(3)
    expect(ENEMY_DETAIL.armband).toBe(true)
    expect(ENEMY_DETAIL.gasMaskCanister).toBe(true)
    expect(ENEMY_DETAIL.flagSentries).toBe(2) // wehrmacht_soldier model
  })
  it('hands are rounded capsule fingers on the grip, no blocky box', () => {
    expect(HAND_GRIP.fingers).toBe(4)
    expect(HAND_GRIP.segmentsPerFinger).toBe(3)
    expect(HAND_GRIP.knuckleSpheres).toBe(true)
    expect(HAND_GRIP.blockySkinBox).toBe(false)
  })
})

describe('phase87 graphics verification — owner list inside decorated city (Medium spawn)', () => {
  const outdoor = ['river', 'streets', 'factory', 'encirclement', 'final', 'pavlov', 'airfield']
  it('feature list is the full owner list', () => {
    expect([...GRAPHICS_FEATURES]).toEqual([
      'bevel', 'normal-maps', 'roughness-maps', 'ambient-occlusion', 'hdri',
      'soft-shadows', 'particles', 'reflections', 'volumetric-light',
      'depth-of-field', 'motion-blur', 'color-grading'])
  })
  it('phase86 decorated city intact at Medium spawn, every outdoor mission', () => {
    for (const theme of outdoor) {
      const p = phase86Profile(theme, 'medium', false)
      expect(p.spawnBuildings).toBe(12)          // dense decorated buildings
      expect(p.buildingInnerFace).toBeLessThan(7) // close to spawn, visible
      expect(p.tank).toBe(true); expect(p.crateStacks).toBeGreaterThan(0)
      expect(p.daytimeShafts).toBe(0); expect(p.daytimeFogBanks).toBe(0)
      expect(p.contactOpacity).toBeLessThanOrEqual(0.1)  // no black discs
      expect(p.scorchOpacity).toBeLessThanOrEqual(0.15)  // no white rings/discs
      expect(p.cssFilterMedium).toBe(false)      // no Medium FPS collapse
      expect(volumetricProfile(theme, 'medium', false).shafts).toBe(0) // no day shafts
      expect(phase65Profile(theme, 'medium', false).fogBanks).toBe(0)
    }
    expect(phase86Profile('house', 'medium', false).spawnBuildings).toBe(0)
    expect(phase86Profile('encirclement', 'medium', false).village).toBe(true)
  })
  it('bevel/normal/roughness/AO/HDRI remain on Medium, bounded cost', () => {
    expect(bevelProfile('medium').enabled).toBe(true)
    expect(bevelProfile('medium').maxBoxes).toBeLessThanOrEqual(140)
    expect(bevelProfile('medium').drawCalls).toBe(0)
    expect(normalMapProfile('medium').strength).toBeGreaterThan(0.5)
    expect(roughnessMapProfile('medium').plainMaterials).toBe(true)
    expect(aoProfile('medium').intensity).toBeGreaterThan(0.5)
    expect(aoProfile('medium').ssao).toBe(false) // baked-style, no heavy pass
    expect(hdriProfile('medium', false).pmrem).toBe(true)
    expect(hdriProfile('medium', false).intensity).toBeGreaterThan(0.5)
    expect(hdriProfile('medium', false).resolution).toBeLessThanOrEqual(512)
  })
  it('soft shadows High-only (Medium broke the environment), High keeps them', () => {
    expect(softShadowProfile('medium').type).toBe('off')
    expect(softShadowProfile('medium').mapSize).toBe(0)
    expect(softShadowProfile('medium').mediumShadows).toBe(false)
    expect(softShadowProfile('high').mapSize).toBeGreaterThan(0)
    expect(softShadowProfile('high').radius).toBeGreaterThan(0)
    expect(phase87Profile('medium').shadowMap).toBe(false)
    expect(phase87Profile('high').shadowMap).toBe(true)
    expect(phase87Profile('medium').heavyPasses).toBe(0)
  })
  it('particles/reflections/volumetric/DOF/motion blur/grading remain, Medium-safe', () => {
    for (const theme of outdoor) {
      const pp = particleProfile(theme, 'medium')
      expect(pp.count).toBeGreaterThan(0); expect(pp.count).toBeLessThanOrEqual(170)
      expect(pp.drawCalls).toBe(1)
    }
    expect(reflectionPhase81('medium').mode).toBe('env-fallback') // no 2nd render pass
    expect(reflectionPhase81('medium').puddleEnv).toBeGreaterThan(2)
    expect(reflectionPhase81('high').planar).toBe(true)
    expect(volumetricProfile('streets', 'medium', true).shafts).toBeGreaterThan(0) // night kept
    expect(volumetricProfile('streets', 'medium', false).opacity).toBe(0)
    expect(dofProfile('medium').enabled).toBe(true)
    expect(dofProfile('medium').adsOnly).toBe(true)
    expect(dofProfile('medium').bokehPass).toBe(false)
    expect(motionBlurProfile('medium').enabled).toBe(true)
    expect(motionBlurProfile('medium').centreSharp).toBe(true)
    expect(motionBlurProfile('medium').velocityBuffer).toBe(false)
    const grade = finalGradeProfile('streets', 'medium', false, 'cinematic')
    expect(grade.aces).toBe(true); expect(grade.saturation).toBeGreaterThan(1)
    expect(grade.filter).toBe(false) // Medium: no CSS filter FPS cost
    expect(finalGradeFilter('streets', 'medium', false, 'cinematic')).toBe('none')
  })
})

describe('phase87 smooth movement / animation (no jitter)', () => {
  it('damp is frame-rate independent and never overshoots', () => {
    const run = (hz: number) => { let v = 0; for (let i = 0; i < hz; i++) v = damp(v, 10, 5, 1 / hz); return v }
    expect(run(30)).toBeCloseTo(run(60), 6)
    expect(run(60)).toBeCloseTo(run(144), 6)
    expect(run(60)).toBeLessThan(10) // approaches, no overshoot
    expect(damp(3, 9, 5, 0)).toBe(3) // dt=0 is a no-op
    const v = dampVec2({ x: 0, z: 0 }, { x: 4, z: -2 }, 7, 1 / 60)
    expect(v.x).toBeGreaterThan(0); expect(v.x).toBeLessThan(4); expect(v.z).toBeLessThan(0)
  })
  it('dampAngle turns the short way and respects the slew cap', () => {
    const deg = Math.PI / 180
    // 170deg -> -170deg is +20deg through 180, not -340deg the long way
    const turned = dampAngle(170 * deg, -170 * deg, 7, 0.1)
    expect(Math.abs(wrapAngle(turned - 170 * deg))).toBeGreaterThan(0.05)
    expect(wrapAngle(turned - 170 * deg)).toBeGreaterThan(0) // moved toward +180
    // tank turret cap: one frame can never exceed turretRate*dt
    const capped = dampAngle(0, Math.PI, SMOOTH.tankTurretYaw, 1 / 60, TANK.turretRate)
    expect(Math.abs(capped)).toBeLessThanOrEqual(TANK.turretRate / 60 + 1e-9)
    expect(headingYaw(1, 0)).toBeCloseTo(Math.PI / 2)  // +Z front toward +X
    expect(headingYaw(0, -1)).toBeCloseTo(Math.PI)     // toward -Z
  })
  it('render interpolation lerps physics steps and snaps on teleport', () => {
    const prev = { x: 0, y: 0.95, z: 8 }, cur = { x: 0, y: 0.95, z: 7.9 }
    expect(interpPos(prev, cur, 0).z).toBeCloseTo(8)
    expect(interpPos(prev, cur, 0.5).z).toBeCloseTo(7.95)
    expect(interpPos(prev, cur, 1).z).toBeCloseTo(7.9)
    expect(interpPos(prev, cur, 2).z).toBeCloseTo(7.9) // alpha clamped
    const teleported = interpPos(prev, { x: 0, y: 0.95, z: -40 }, 0.5)
    expect(teleported.z).toBe(-40) // respawn: snap, no smear across the map
  })
  it('walk pose: legs/bob only while actually moving, stride from distance', () => {
    expect(walkPose(1.2, 0).bob).toBe(0)
    expect(walkPose(1.2, 0).legSwing).toBe(0) // standing still = no leg swing
    const walk = walkPose(Math.PI / 2, 3.2)
    expect(walk.legSwing).toBeGreaterThan(0.5)
    expect(walk.bob).toBeGreaterThan(0.04)
    expect(walkPose(Math.PI / 2, 1.6).legSwing).toBeLessThan(walk.legSwing) // scales with speed
    expect(strideAdvance(0, 0, 1)).toBe(0)
    expect(strideAdvance(0, 3.2, 0.5)).toBeCloseTo(strideAdvance(0, 1.6, 1)) // distance-based
  })
  it('tank drive eases in, eases out at stop range, decays while slewing', () => {
    let s = tankSpeedStep(0, 60, 1 / 60)
    expect(s.speed).toBeGreaterThan(0); expect(s.speed).toBeLessThan(TANK.speed) // no instant full speed
    for (let i = 0; i < 600; i++) s = tankSpeedStep(s.speed, 60, 1 / 60)
    expect(s.speed).toBeCloseTo(TANK.speed, 1)
    const near = tankSpeedStep(TANK.speed, TANK.stopRange + 0.5, 1 / 60)
    expect(near.step).toBeLessThanOrEqual(0.5) // never overshoots stop range
    expect(tankSpeedStep(TANK.speed, TANK.stopRange, 1 / 60).step).toBe(0)
    const slewing = tankSpeedStep(TANK.speed, 60, 0.5, false)
    expect(slewing.speed).toBeLessThan(TANK.speed) // hull turning: drive decays
  })
  it('plane bank settles smoothly without overshoot, Medium cost unchanged', () => {
    let f = { ...newFlight(), speed: 30, throttle: 1 }
    let prevBank = 0
    for (let i = 0; i < 240; i++) {
      f = stepFlight(f, { throttleUp: false, throttleDown: false, bankLeft: false, bankRight: true }, 1 / 60, 30).state
      expect(f.bank).toBeGreaterThanOrEqual(prevBank - 1e-9) // monotonic settle
      expect(f.bank).toBeLessThanOrEqual(PLANE.maxBank)
      prevBank = f.bank
    }
    expect(f.bank).toBeCloseTo(PLANE.maxBank, 2)
    expect(phase87Profile('medium').smoothMotion).toBe(true)
    expect(phase87Profile('medium').heavyPasses).toBe(0)
    expect(phase87Profile('medium').shadowMap).toBe(false) // Phase86 city guard intact
  })
})
