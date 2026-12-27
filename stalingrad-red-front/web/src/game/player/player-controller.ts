export type { PlayerState, InputState } from './types';

export class InputManager {
  private state: InputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    jump: false,
    sprint: false,
    crouch: false,
  };

  private readonly sensitivity: number = 0.002;
  private readonly baseSpeed = 0.15;
  const sprintMultiplier = 1.8;
  const crouchMultiplier = 0.6;

  constructor() {
    this.setupKeyboard();
  }

  private setupKeyboard() {
    window.addEventListener('keydown', (e) => {
      switch (e.code) {
        case 'KeyW': this.state.forward = true; break;
        case 'KeyS': this.state.backward = true; break;
        case 'KeyA': this.state.left = true; break;
        case 'KeyD': this.state.right = true; break;
        case 'ShiftLeft': this.state.sprint = true; break;
        case 'KeyC': this.state.crouch = true; break;
        case 'Space': this.state.jump = true; break;
      }
    });

    window.addEventListener('keyup', (e) => {
      switch (e.code) {
        case 'KeyW': this.state.forward = false; break;
        case 'KeyS': this.state.backward = false; break;
        case 'KeyA': this.state.left = false; break;
        case 'KeyD': this.state.right = false; break;
        case 'ShiftLeft': this.state.sprint = false; break;
        case 'KeyC': this.state.crouch = false; break;
        case 'Space': this.state.jump = false; break;
      }
    });
  }

  getMovementVector(dir: THREE.Vector3, camera: THREE.PerspectiveCamera, deltaTime: number): THREE.Vector3 {
    const speed = this.state.sprint
      ? this.baseSpeed * this.sprintMultiplier
      : this.baseSpeed * (this.state.crouch ? this.crouchMultiplier : 1);
    
    const matrix = new THREE.Matrix4();
    matrix.makeRotationY(camera.yaw || 0);
    return dir.applyMatrix4(matrix).multiplyScalar(speed * deltaTime);
  }

  get isSprinting(): boolean { return this.state.sprint; }
  get isCrouching(): boolean { return this.state.crouch; }
  get isJumping(): boolean { return this.state.jump; }
  get forward(): boolean { return this.state.forward; }
  get backward(): boolean { return this.state.backward; }
  get left(): boolean { return this.state.left; }
  get right(): boolean { return this.state.right; }
}

export interface PlayerControllerOptions {
  baseSpeed?: number;
  jumpForce?: number;
  crouchHeight?: number;
  standingHeight?: number;
  sensitivity?: number;
}

export class PlayerController {
  private input: InputManager;
  private camera: THREE.PerspectiveCamera;
  private scene: THREE.Scene;
  private groundBody: any;
  private canJump: boolean = true;
  private jumpForce = 0.4;
  private yawObject: THREE.Object3D;
  private pitchObject: THREE.Object3D;
  private cameraPitch = 0;
  private sensitivity = 0.002;
  private crouchHeight = 1.6;
  private standingHeight = 1.8;
  private crouchSpeedMultiplier = 0.6;
  private baseSpeed = 0.15;

  constructor(
    camera: THREE.PerspectiveCamera,
    scene: THREE.Scene,
    groundBody: any,
    options: PlayerControllerOptions = {}
  ) {
    this.camera = camera;
    this.scene = scene;
    this.groundBody = groundBody;
    this.input = new InputManager();
    this.sensitivity = options.sensitivity ?? 0.002;
    this.baseSpeed = options.baseSpeed ?? 0.15;
    this.jumpForce = options.jumpForce ?? 0.4;
    this.crouchHeight = options.crouchHeight ?? 1.6;
    this.standingHeight = options.standingHeight ?? 1.8;
    this.crouchSpeedMultiplier = options.crouchSpeedMultiplier ?? 0.6;

    this.yawObject = new THREE.Object3D();
    this.pitchObject = new THREE.Object3D();
    this.pitchObject.add(this.camera);
    this.yawObject.add(this.pitchObject);
    this.scene.add(this.yawObject);

    this.setupEventListeners();
  }

  private setupEventListeners() {
    document.addEventListener('mousemove', (event) => {
      if (!this.isPointerLocked()) return;

      this.cameraPitch -= event.movementY * this.sensitivity;
      this.cameraPitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, this.cameraPitch));

      this.pitchObject.rotation.x = this.cameraPitch;
      this.yawObject.rotation.y += event.movementX * this.sensitivity;
    });

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
    });

    document.addEventListener('pointerlockchange', () => {
      const isLocked = document.pointerLockElement === document.body;
      if (!isLocked) {
        this.cameraPitch = 0;
        this.pitchObject.rotation.x = 0;
        this.yawObject.rotation.y = 0;
      }
    });
  }

  private isPointerLocked(): boolean {
    return document.pointerLockElement === document.body;
  }

  update(deltaTime: number): void {
    const speed = this.baseSpeed * (this.input.isSprinting ? 1.8 : (this.input.isCrouching ? 0.6 : 1));
    // Physics integration would happen here with Rapier
  }

  getPosition(): THREE.Vector3 {
    return this.camera.position.clone();
  }

  getCamera(): THREE.PerspectiveCamera {
    return this.camera;
  }

  getYawObject(): THREE.Object3D {
    return this.yawObject;
  }

  getInput(): InputManager {
    return this.input;
  }
}