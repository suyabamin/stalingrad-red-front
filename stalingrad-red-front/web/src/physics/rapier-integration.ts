import * as THREE from 'three';
import { RapierPhysicsPlugin, RapierDebugRenderer } from '@dimforge/rapier3d';

// =====================
// RAPIER 3D INTEGRATION
// =====================

// Initialize Rapier physics plugin
// This must be done after Three.js scene is created but before the game loop
let rapierPlugin: RapierPhysicsPlugin | null = null;
let rapierWorld: any = null;
let fixedStep = 1 / 60; // 60Hz fixed timestep
let lastFrame = 0;
let accumulator = 0;

// Debug renderer (optional, for development)
let debugRenderer: any = null;

// =====================
// INITIALIZE RAPIER
// =====================

/**
 * Initialize Rapier physics world.
 * Must be called once before the gameplay loop starts.
 */
export function initRapier(): boolean {
  try {
    // Import the physics plugin
    // @dimforge/rapier3d provides the physics simulation
    // The plugin is automatically available when imported
    
    // Create the physics plugin for Three.js
    rapierPlugin = new RapierPhysicsPlugin({
      gravity: new THREE.Vector3(0, -9.81, 0), // m/s²
    });
    
    // Create the physics world
    rapierWorld = rapierPlugin.createWorld();
    
    // Configure fixed timestep
    // accumulator tracks time between fixed steps
    lastFrame = performance.now();
    accumulator = 0;
    
    // Optional: enable debug rendering (remove/Comment out for production)
    // debugRenderer = new RapierDebugRenderer(rapierWorld);
    
    console.log('Rapier 3D physics initialized successfully');
    console.log('Gravity:', rapierWorld.gravity());
    console.log('Fixed timestep:', fixedStep);
    
    return true;
  } catch (error) {
    console.error('Failed to initialize Rapier 3D:', error);
    return false;
  }
}

/**
 * Get the physics world instance.
 */
export function getWorld(): any {
  return rapierWorld;
}

/**
 * Get the physics plugin instance.
 */
export function getPlugin(): RapierPhysicsPlugin | null {
  return rapierPlugin;
}

//**
 * Step the physics simulation.
 * Call this in the game loop with a delta time.
 */
export function stepPhysics(deltaTime: number): void {
  if (!rapierWorld) {
    console.warn('Rapier world not initialized. Call initRapier() first.');
    return;
  }
  
  // Accumulate time and step fixed timestep
  const now = performance.now();
  const delta = (now - lastFrame) / 1000; // convert to seconds
  lastFrame = now;
  accumulator += delta;
  
  // Step the world with fixed timestep
  // Max substeps prevent spiraling physics issues
  const maxSubsteps = 4;
  rapierWorld.step(fixedStep, accumulator, maxSubsteps);
  
  // Reset accumulator after stepping
  accumulator -= fixedStep * maxSubsteps;
  
  // DEBUG: sync visual meshes with physics bodies (will be done per-entity)
  // syncPhysicsVisuals();
}

// =====================
// PLAYER COLLIDER
// =====================

/**
 * Create a player capsule collider for Rapier.
 * @param radius - Capsule radius in meters (default 0.3)
 * @param height - Capsule height in meters (default 1.8)
 * @param position - Initial position in Three.js world units
 */
export function createPlayerCollider(radius = 0.3, height = 1.8, position = { x: 0, y: 0.9, z: 0 }): any {
  if (!rapierWorld) {
    console.error('Rapier world not initialized. Call initRapier() first.');
    return null;
  }
  
  // Capsule collider: cylinder + hemispheres at both ends
  // Rapier uses: radius, height (full height including hemispheres)
  // height = 2 * radius + cylinder_height
  // So: cylinder_height = height - 2 * radius
  const cylinderHeight = height - 2 * radius;
  
  // Create the collider
  // @dimforge/rapier3d defines ColliderDesc for this
  const collider = rapierWorld.createCollider(
    {
      shape: {
        // Capsule shape
        type: 'capsule',
        radius: radius,
        // height is the full height (cylinder + 2 hemispheres)
        height: height,
      },
      // Initial position (Three.js → Rapier conversion: Y-up, Z-forward)
      position: [
        position.x,
        position.y,
        position.z,
      ],
      // Collision group/filter
      // Group 1 = player, Group 2 = ground, Group 3 = environment
      collisionGroups: {
        //bits: 1, // player group bit
        // masks: 3, // collide with ground and environment
      },
    },
    'colliderHandle' // return handle for future reference
  );
  
  console.log('Player collider created', { radius, height, cylinderHeight, position });
  return collider;
}

/**
 * Create a ground plane collider.
 */
export function createGroundCollider(width = 100, height = 100, position = { x: 0, y: 0, z: 0 }): any {
  if (!rapierWorld) {
    console.error('Rapier world not initialized.');
    return null;
  }
  
  // Ground plane: large flat collider
  const collider = rapierWorld.createCollider(
    {
      shape: {
        type: 'plane',
        // plane normal points up (Y-up convention)
        normal: [0, 1, 0],
        // offset from origin
        offset: position.y,
      },
      position: [position.x, position.y, position.z],
      collisionGroups: {
        //bits: 2, // ground group
        // masks: 3, // collide with player
      },
    }
  );
  
  console.log('Ground collider created', { width, height, position });
  return collider;
}

// =====================
// PLAYER SYNC
// =====================

/**
 * Sync a Three.js mesh position with a Rapier physics body.
 * @param mesh - Three.js Mesh to sync
 * @param body - Rapier physics body handle
 */
export function syncMeshWithBody(mesh: THREE.Mesh, body: any): void {
  if (!body) return;
  
  const pos = body.translation(); // returns [x, y, z]
  const quat = body.rotation(); // returns [x, y, z, w] or quaternion
  
  // Update mesh position
  mesh.position.set(pos[0], pos[1], pos[2]);
  
  // Update mesh rotation
  // Rapier quaternion: (x, y, z, w) → Three.js: new THREE.Quaternion(x, y, z, w)
  if (Array.isArray(quat)) {
    mesh.quaternion.set(quat[0], quat[1], quat[2], quat[3]);
  } else {
    mesh.quaternion.set(quat.x, quat.y, quat.z, quat.w);
  }
}

// =====================
// EXPORTS
// =====================

export type { initRapier, getWorld, getPlugin, stepPhysics, createPlayerCollider, createGroundCollider, syncMeshWithBody };
