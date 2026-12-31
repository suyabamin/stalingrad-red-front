import RAPIER from '@dimforge/rapier3d-compat'

import { SPEEDS } from './data'
export { SPEEDS }
export const PLAYER = { standHeight: 1.8, crouchHeight: 1.6, radius: 0.3 }
// Rapier capsule takes half-height of the cylindrical section: total = 2*(halfHeight+radius)
export const halfHeightFor = (total: number) => total / 2 - PLAYER.radius

export interface BoxDef { x: number; y: number; z: number; w: number; h: number; d: number; rx?: number }

export class Physics {
  world!: RAPIER.World
  player!: RAPIER.RigidBody
  private playerCollider!: RAPIER.Collider
  ready = false
  private acc = 0
  private prev = { x: 0, y: 0.95, z: 8 } // translation before the last fixed step
  readonly step = 1 / 60
  crouched = false
  private disposed = false

  async init(spawn: { x: number; y: number; z: number }, boxes: BoxDef[]) {
    if (this.ready) return
    await RAPIER.init()
    this.world = new RAPIER.World({ x: 0, y: -SPEEDS.gravity, z: 0 })
    this.world.timestep = this.step
    // ground
    const ground = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.5, -45))
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(120, 0.5, 140), ground)
    for (const b of boxes) {
      const desc = RAPIER.RigidBodyDesc.fixed().setTranslation(b.x, b.y, b.z)
      if (b.rx) desc.setRotation({ x: Math.sin(b.rx / 2), y: 0, z: 0, w: Math.cos(b.rx / 2) }) // stair ramp
      const body = this.world.createRigidBody(desc)
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(b.w / 2, b.h / 2, b.d / 2), body)
    }
    this.player = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(spawn.x, spawn.y, spawn.z)
        .lockRotations().setCcdEnabled(true).setLinearDamping(0).setCanSleep(false))
    this.playerCollider = this.world.createCollider(
      RAPIER.ColliderDesc.capsule(halfHeightFor(PLAYER.standHeight), PLAYER.radius).setFriction(0), this.player)
    this.world.step() // build query pipeline so castRay works before first frame
    const t = this.player.translation(); this.prev = { x: t.x, y: t.y, z: t.z }
    this.ready = true
  }

  /** Fixed-timestep stepping with accumulator; returns steps run. */
  advance(dt: number, beforeStep: () => void): number {
    if (!this.ready || this.disposed) return 0
    this.acc = Math.min(this.acc + dt, 0.25) // tab-inactivity spike clamp
    let steps = 0
    while (this.acc >= this.step && steps < 5) {
      const t = this.player.translation(); this.prev = { x: t.x, y: t.y, z: t.z }
      beforeStep(); this.world.step(); this.acc -= this.step; steps++ }
    if (steps === 5) this.acc = 0
    return steps
  }

  pos() { return this.player.translation() }
  /** Translation before the most recent fixed step, for render
   * interpolation: render = lerp(prevPos, pos, interpAlpha). This is
   * what makes 120Hz/30Hz displays smooth over a 60Hz simulation. */
  prevPos() { return this.prev }
  interpAlpha() { return Math.max(0, Math.min(1, this.acc / this.step)) }
  /** Phase21 checkpoint respawn: move capsule, zero velocity. */
  teleport(x:number,y:number,z:number){ if(!this.ready||this.disposed) return
    this.player.setTranslation({x,y,z},true); this.player.setLinvel({x:0,y:0,z:0},true)
    this.prev = { x, y, z }; this.acc = 0 } // no interpolation smear across a teleport
  vel() { return this.player.linvel() }

  setMoveVelocity(x: number, z: number) {
    const v = this.player.linvel()
    this.player.setLinvel({ x, y: v.y, z }, true)
  }
  jump(): boolean {
    if (!this.grounded()) return false
    const v = this.player.linvel()
    this.player.setLinvel({ x: v.x, y: SPEEDS.jump, z: v.z }, true)
    return true
  }
  grounded(): boolean {
    if (!this.ready) return false
    const p = this.pos()
    const half = this.crouched ? PLAYER.crouchHeight / 2 : PLAYER.standHeight / 2
    const ray = new RAPIER.Ray({ x: p.x, y: p.y - half + 0.05, z: p.z }, { x: 0, y: -1, z: 0 })
    const hit = this.world.castRay(ray, 0.22, true, undefined, undefined, this.playerCollider)
    return !!hit && Math.abs(this.vel().y) < 1.2
  }
  /** Resize capsule for crouch; refuses to stand under an obstruction. */
  setCrouch(want: boolean): boolean {
    if (!this.ready || want === this.crouched) return this.crouched
    const p = this.pos()
    if (!want) { // headroom check above crouched head
      const ray = new RAPIER.Ray({ x: p.x, y: p.y + PLAYER.crouchHeight / 2, z: p.z }, { x: 0, y: 1, z: 0 })
      const hit = this.world.castRay(ray, PLAYER.standHeight - PLAYER.crouchHeight + 0.05, true, undefined, undefined, this.playerCollider)
      if (hit) return true // stay crouched
    }
    const total = want ? PLAYER.crouchHeight : PLAYER.standHeight
    this.world.removeCollider(this.playerCollider, true)
    this.playerCollider = this.world.createCollider(
      RAPIER.ColliderDesc.capsule(halfHeightFor(total), PLAYER.radius).setFriction(0), this.player)
    // keep feet planted
    const dy = (want ? -1 : 1) * (PLAYER.standHeight - PLAYER.crouchHeight) / 2
    this.player.setTranslation({ x: p.x, y: p.y + dy, z: p.z }, true)
    this.crouched = want
    return this.crouched
  }
  /** Distance to first environment hit along ray, or null. Player excluded. */
  raycastEnv(origin: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, maxDist = 220): number | null {
    if (!this.ready) return null
    const hit = this.world.castRay(new RAPIER.Ray(origin, dir), maxDist, true, undefined, undefined, this.playerCollider)
    return hit ? hit.timeOfImpact : null
  }
  dispose() {
    if (this.disposed) return
    this.disposed = true
    if (this.ready) { this.world.free(); this.ready = false }
  }
}

/** Lightweight physics test arena: ground handled by Physics, these are the solids. */
export const TEST_ARENA: BoxDef[] = [
  { x: 0, y: 2, z: -10, w: 20, h: 4, d: 1 },   // boundary wall N
  { x: 0, y: 2, z: 10, w: 20, h: 4, d: 1 },    // boundary wall S
  { x: -10, y: 2, z: 0, w: 1, h: 4, d: 20 },   // boundary wall W
  { x: 10, y: 2, z: 0, w: 1, h: 4, d: 20 },    // boundary wall E
  { x: -3, y: 2, z: -4, w: 6, h: 4, d: 0.6 },  // internal wall left of doorway
  { x: 4.5, y: 2, z: -4, w: 3, h: 4, d: 0.6 }, // internal wall right of doorway (gap x 0..3)
  { x: 5, y: 0.4, z: 3, w: 3, h: 0.8, d: 1 },  // low obstacle
  { x: -5, y: 0.5, z: 4, w: 4, h: 1, d: 4 },   // raised platform
  { x: 6, y: 1.75, z: -7, w: 4, h: 0.5, d: 4 },// overhead obstruction (underside 1.5m)
]
export { RAPIER }
