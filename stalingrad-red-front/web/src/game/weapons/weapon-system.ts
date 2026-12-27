import * as THREE from 'three';
import { PlayerController } from '../player/player-controller';
import type { PlayerState } from '../player/player-controller';

// =====================
// WEAPON BASE CLASS
// =====================

type WeaponStats = {
  damage: number;
  fireRate: number; // rounds per minute
  magazineSize: number;
  reserveAmmo: number;
  bulletSpread: number;
  range: number;
};

abstract class WeaponBase {
  protected readonly scene: THREE.Scene;
  protected readonly camera: THREE.PerspectiveCamera;
  protected readonly player: PlayerController;
  protected readonly model: THREE.Group;
  protected readonly muzzleFlash: THREE.Group;
  protected readonly audioManager: any;
  
  protected readonly stats: WeaponStats;
  protected readonly modelName: string;

  protected readonly currentMagazine: number;
  protected readonly maxMagazine: number;
  protected readonly currentReserve: number;
  protected readonly maxReserve: number;

  protected isFiring: boolean = false;
  private lastShotTime = 0;
  private readonly recoilAngle = 0.05;
  private currentPitchOffset = 0;

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    player: PlayerController,
    model: THREE.Group,
    stats: WeaponStats,
    modelName: string,
    audioManager: any
  ) {
    this.scene = scene;
    this.camera = camera;
    this.player = player;
    this.model = model;
    this.stats = stats;
    this.modelName = modelName;
    this.currentMagazine = stats.magazineSize;
    this.maxMagazine = stats.magazineSize;
    this.currentReserve = stats.reserveAmmo;
    this.maxReserve = stats.reserveAmmo;
    this.muzzleFlash = this.createMuzzleFlash();
    this.audioManager = audioManager;
    
    this.model.add(this.muzzleFlash);
  }

  abstract fire(): void;
  abstract reload(): void;
  abstract update(deltaTime: number): void;

  getAmmoDisplay(): string {
    return `${this.currentMagazine}/${this.currentReserve}`;
  }

  getIsEmpty(): boolean {
    return this.currentMagazine <= 0 && this.currentReserve <= 0;
  }

  protected shootBullet(
    origin: THREE.Vector3,
    direction: THREE.Vector3
  ): void {
    // Create bullet projectile or hitscan
    // Apply damage to enemy if hit
    // Muzzle flash
    // Bullet impact effects
    // Play firing sound
    
    this.currentMagazine--;
    this.playFiringSound();
    this.showMuzzleFlash();
    
    // Calculate spread
    const spread = this.stats.bulletSpread * Math.random();
    const rotatedDir = this.applySpread(direction, spread);
    
    // Raycast for hitscan
    const ray = new THREE.Raycaster(origin, rotatedDir, this.stats.range);
    const intersects = ray.intersectObjects(this.scene.children, true);
    
    if (intersects.length > 0) {
      const hit = intersects[0];
      this.onHit(hit);
    }
  }

  private applySpread(baseDir: THREE.Vector3, spread: number): THREE.Vector3 {
    const axis1 = new THREE.Vector3(-baseDir.z, baseDir.y, baseDir.x);
    const axis2 = baseDir.clone().cross(axis1);
    
    const spreadVec = axis1.clone().multiplyScalar(Math.random() * spread).add(
      axis2.clone().multiplyScalar(Math.random() * spread)
    );
    
    return baseDir.clone().add(spreadVec).normalize();
  }

  private showMuzzleFlash() {
    this.muzzleFlash.visible = true;
    setTimeout(() => { this.muzzleFlash.visible = false; }, 50);
  }

  private playFiringSound() {
    if (this.audioManager) {
      this.audioManager.play3D('fire', this.camera.position);
    }
  }

  protected onHit(hit: THREE.Intersection): void {
    // Will be overridden by specific weapon or combat system
  }

  getStats(): WeaponStats {
    return { ...this.stats };
  }
}

// =====================
// MOSIN-NAGANT BOLT-ACTION RIFLE
// =====================

type MosinStats = WeaponStats & {
  boltAction: true;
  boltTime: number; // seconds for bolt cycle
  chambered: boolean;
};

export class MosinNagant extends WeaponBase {
  private boltTimer = 0;
  private isBoltCycling = false;
  private lastBoltPosition = 0; // -1 = back, 0 = forward, 1 = forward locked

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    player: PlayerController,
    model: THREE.Group,
    stats: MosinStats,
    audioManager: any
  ) {
    super(scene, camera, player, model, stats as WeaponStats, 'mosin-nagant', audioManager);
    
    // Override stats with Mosin-specific values
    this.stats.fireRate = 30; // rounds per minute (very slow for bolt-action)
    this.stats.magazineSize = 5;
    this.stats.reserveAmmo = 20;
    this.stats.bulletSpread = 0.001;
    this.stats.range = 500;
  }

  fire(): void {
    if (this.isFiring || this.currentMagazine <= 0 || this.currentReserve <= 0) return;
    if (this.isBoltCycling) return; // Can't fire while bolt is cycling
    
    const now = performance.now();
    if (now - this.lastShotTime < 60000 / this.stats.fireRate) return; // Fire rate cooldown
    
    this.isFiring = true;
    this.lastShotTime = now;
    this.currentMagazine--;
    this.currentReserve--;
    
    // Shoot bullet with Mosin-specific spread
    const origin = this.getMuzzlePosition();
    const direction = this.getForwardDirection();
    this.shootBullet(origin, direction);
    
    // Start bolt cycling
    this.startBoltCycle();
  }

  private startBoltCycle() {
    this.isBoltCycling = true;
    this.boltTimer = this.stats.boltTime || 2.0; // 2 seconds for full bolt cycle
    
    // Set bolt animation
    this.model.traverse((child) => {
      if (child.name.includes('bolt')) {
        // Animate bolt movement
      }
    });
  }

  update(deltaTime: number): void {
    // Update bolt cycle timer
    if (this.isBoltCycling && this.boltTimer > 0) {
      this.boltTimer -= deltaTime;
      
      // Animate bolt moving back and forth
      const progress = 1 - this.boltTimer / this.stats.boltTime;
      
      if (this.boltTimer <= 0) {
        this.isBoltCycling = false;
        this.currentMagazine = Math.max(0, this.currentMagazine); // Round is chambered
      }
    }
    
    // Decrease firing flag
    if (this.isFiring) {
      this.isFiring = false;
    }
  }

  reload(): void {
    if (this.isBoltCycling) return; // Can't reload while bolt cycling
    if (this.currentMagazine >= this.maxMagazine) return; // Magazine full
    if (this.currentReserve <= 0) return; // No reserve ammo
    
    // Bolt-action reload: eject spent round, load new round from reserve
    const roundsToLoad = Math.min(this.maxMagazine - this.currentMagazine, this.currentReserve);
    this.currentReserve -= roundsToLoad;
    this.currentMagazine += roundsToLoad;
    
    // Play reload sound
    this.audioManager?.play('reload');
    
    // Animate reload
    this.model.traverse((child) => {
      if (child.name.includes('bolt')) {
        // Reload animation
      }
    });
  }
}

// =====================
// PPSH-41 SUBMACHINE GUN
// =====================

type PPSHStats = WeaponStats & {
  fullAuto: true;
  magazineSize: number;
  rateOfFire: number; // rounds per second
};

export class PPSH41 extends WeaponBase {
  private isFullyAuto: boolean = true;
  private lastShotTime = 0;

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    player: PlayerController,
    model: THREE.Group,
    stats: PPSHStats,
    audioManager: any
  ) {
    super(scene, camera, player, model, stats as WeaponStats, 'ppsh-41', audioManager);
    
    // Override stats with PPSH-specific values
    this.stats.fireRate = 600; // rounds per minute = 10 rounds per second
    this.stats.magazineSize = 35;
    this.stats.reserveAmmo = 210;
    this.stats.bulletSpread = 0.002;
    this.stats.range = 200;
  }

  fire(): void {
    if (this.isFiring || this.currentMagazine <= 0 || this.currentReserve <= 0) return;
    
    const now = performance.now();
    if (now - this.lastShotTime < 1000 / (this.stats.fireRate / 60)) return; // Fire rate cooldown
    
    this.isFiring = true;
    this.lastShotTime = now;
    this.currentMagazine--;
    this.currentReserve--;
    
    // Shoot bullet with PPSH spread
    const origin = this.getMuzzlePosition();
    const direction = this.getForwardDirection();
    this.shootBullet(origin, direction);
    
    // Recoil
    this.applyRecoil();
  }

  update(deltaTime: number): void {
    // Auto-fire while button held (full auto)
    if (this.isFiring && this.currentMagazine > 0 && this.currentReserve > 0) {
      const now = performance.now();
      if (now - this.lastShotTime < 1000 / (this.stats.fireRate / 60)) {
        // Fire another round
        this.fire();
      }
    }
    
    // Decrease firing flag when released
    // (Handled by input system - just reset if not holding fire)
    if (!this.input.isHeld()) {
      this.isFiring = false;
    }
  }

  reload(): void {
    if (this.isBoltCycling) return;
    if (this.currentMagazine >= this.maxMagazine) return;
    if (this.currentReserve <= 0) return;
    
    // PPSH reload: swap magazine
    const spaceInMag = this.maxMagazine - this.currentMagazine;
    const roundsToLoad = Math.min(spaceInMag, this.currentReserve);
    
    this.currentReserve -= roundsToLoad;
    this.currentMagazine += roundsToLoad;
    
    // Play reload sound
    this.audioManager?.play('reload');
    
    // Animate reload
    this.model.traverse((child) => {
      if (child.name.includes('magazine')) {
        // Magazine swap animation
      }
    });
  }
}