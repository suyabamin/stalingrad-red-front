import * as THREE from 'three';
import { initRapier, getWorld, getPlugin, stepPhysics, createPlayerCollider, createGroundCollider, syncMeshWithBody } from '../physics/rapier-integration';
import { PlayerController } from '../player/player-controller';
import type { PlayerState } from '../types';

// =====================
// GAME CORE MODULE
// =====================

export class Game {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private playerController: PlayerController;
  private currentWeapon: any = null;
  private currentStats: any = null;
  private weapons: Map<string, any> = new Map();
  private weaponStats: Map<string, any> = new Map();
  private weaponModels: Map<string, THREE.Group> = new Map();
  private weaponOrder: string[] = ['mosin', 'ppsh'];
  private weaponIndex = 0;
  private isPaused = false;
  private mockAudioManager: any = {
    play: (name: string, pos: THREE.Vector3) => {
      console.log(`Audio: ${name} at (${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}, ${pos.z.toFixed(1)})`);
    }
  };
  private rapierInitialized = false;
  private lastTime = performance.now();
  private fpsStats = { frames: 0, lastSecond: this.lastTime };

  constructor(canvas: HTMLCanvasElement, initialWeapon: 'mosin' | 'ppsh' = 'mosin') {
    // === SCENE SETUP ===
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0a0a);

    // === CAMERA ===
    this.camera = new THREE.PerspectiveCamera(
      75,
      canvas.clientWidth / canvas.clientHeight,
      0.1,
      1000
    );
    this.camera.position.set(0, 1.6, 0);

    // === RENDERER ===
    this.renderer = new THREE.WebGLRenderer({ antialias: true, canvas });
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;

    // === PLAYER CONTROLLER ===
    this.playerController = new PlayerController(
      this.camera,
      this.scene,
      null // groundBody - will be set after physics init
    );

    // === RAPIER PHYSICS INITIALIZATION ===
    this.initRapierPhysics();

    // === INPUT EVENT LISTENERS ===
    this.setupEventListeners();

    // === RESIZE HANDLER ===
    window.addEventListener('resize', () => this.onResize());
  }

  private initRapierPhysics(): void {
    // Initialize Rapier 3D physics
    const success = initRapier();
    
    if (success) {
      this.rapierInitialized = true;
      
      // Create ground collider
      const groundCollider = createGroundCollider(100, 100, { x: 0, y: 0, z: 0 });
      if (groundCollider) {
        console.log('Ground physics collider created');
      }
      
      // Create player collider (capsule)
      const playerCollider = createPlayerCollider(0.3, 1.8, { x: 0, y: 0.9, z: 0 });
      if (playerCollider) {
        console.log('Player physics collider created');
        // Store player collider reference for sync
        // The playerController will use this for movement validation
      }
      
      // Sync initial positions
      // The player model will be synchronized with the physics body each frame
    } else {
      console.warn('Rapier physics initialization failed - gameplay will run without physics');
      this.rapierInitialized = false;
    }
  }

  private setupEventListeners() {
    // Keyboard input
    window.addEventListener('keydown', (e) => this.handleKeyDown(e));
    window.addEventListener('keyup', (e) => this.handleKeyUp(e));

    // Mouse fire
    window.addEventListener('mousedown', (e) => {
      if (e.button === 0 && !this.isPaused && this.rapierInitialized) {
        this.currentWeapon?.fire();
        this.mockAudioManager.play('fire', this.camera.position);
      }
    });

    // Weapon switching
    window.addEventListener('keydown', (e) => {
      if (this.isPaused) return;
      if (e.code === 'Key1') {
        this.setWeapon('mosin');
      }
      if (e.code === 'Key2') {
        this.setWeapon('ppsh');
      }
    });
  }

  private handleKeyDown(e: KeyboardEvent) {
    this.playerController.handleKeyDown(e);
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.playerController.handleKeyUp(e);
  }

  private onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  /** 
   * Set the current weapon by name 
   */
  public setWeapon(weaponName: 'mosin' | 'ppsh'): void {
    // Remove existing weapon if needed
    this.currentWeapon = this.weapons.get(weaponName);
    this.currentStats = this.weaponStats.get(weaponName);
    this.updateAmmoDisplay();
    
    // Update HUD
    const weaponEl = document.getElementById('weapon');
    if (weaponEl && this.currentWeapon) {
      weaponEl.textContent = `Weapon: ${this.currentWeapon.constructor.name.replace('Weapon', '')}`;
    }
  }

  /** 
   * Fire the current weapon 
   */
  public fireWeapon(): void {
    if (!this.rapierInitialized) {
      console.warn('Cannot fire: Rapier physics not initialized');
      return;
    }
    if (!this.currentWeapon) return;
    this.currentWeapon.fire();
    this.mockAudioManager.play('fire', this.camera.position);
    this.updateAmmoDisplay();
  }

  /** 
   * Get the current weapon 
   */
  public getCurrentWeapon(): any {
    return this.currentWeapon;
  }

  /** 
   * Update game state each frame 
   */
  public update(deltaTime: number): void {
    if (this.isPaused) return;

    // Update player controller
    this.playerController.update(deltaTime);

    // Update weapon
    this.currentWeapon?.update(deltaTime);

    // --- RAPIER PHYSICS STEP ---
    if (this.rapierInitialized) {
      stepPhysics(deltaTime);
      
      // Sync player visuals with physics body
      // In a full implementation, we'd have a reference to the player's physics body
      // and sync its transform to the visual mesh
      // syncMeshWithBody(playerMesh, playerBody);
    }

    // Synchronize camera to player position
    // The camera follows the player model with a fixed offset
    const playerPos = this.playerController.getPosition();
    this.camera.position.copy(playerPos);
    this.camera.position.y = 1.6; // eye height
  }

  /** 
   * Render the scene 
   */
  public render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  /** 
   * Get delta time in seconds 
   */
  public getDeltaTime(): number {
    return (performance.now() - this.lastTime) / 1000;
  }

  /** 
   Get the scene for post-processing or UI 
   */
  public getScene(): THREE.Scene {
    return this.scene;
  }

  /** 
   Get the camera 
   */
  public getCamera(): THREE.PerspectiveCamera {
    return this.camera;
  }
}