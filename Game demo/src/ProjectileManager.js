import * as THREE from 'three';
import { PROJECTILE } from './constants.js';
import { disposeObject3D } from './utils/dispose.js';

// Pooled forward-firing projectiles. Bullets are recycled by lifetime or travel distance,
// so there is a fixed ceiling on live meshes and no per-shot allocation/leak.
export class ProjectileManager {
  constructor(scene) {
    this.scene = scene;
    this.pool = [];
    this.shared = this.createSharedResources();

    for (let index = 0; index < PROJECTILE.poolSize; index += 1) {
      const projectile = this.createProjectile();
      this.pool.push(projectile);
      this.scene.add(projectile.group);
    }
  }

  // Fire a bullet from `origin` travelling along `direction`. Returns false when the pool is
  // saturated (acts as a natural concurrent-bullet limiter alongside the fire cooldown).
  spawn(origin, direction) {
    const projectile = this.pool.find((item) => !item.active);
    if (!projectile) return false;

    projectile.active = true;
    projectile.life = PROJECTILE.lifetime;
    projectile.group.visible = true;
    projectile.group.position.copy(origin);
    projectile.origin.copy(origin);
    projectile.velocity.copy(direction).normalize().multiplyScalar(PROJECTILE.speed);
    return true;
  }

  update(deltaTime) {
    this.pool.forEach((projectile) => {
      if (!projectile.active) return;

      projectile.group.position.addScaledVector(projectile.velocity, deltaTime);
      projectile.spin += deltaTime * 12;
      projectile.halo.rotation.z = projectile.spin;
      projectile.life -= deltaTime;

      if (
        projectile.life <= 0
        || projectile.origin.distanceTo(projectile.group.position) > PROJECTILE.maxDistance
      ) {
        this.release(projectile);
      }
    });
  }

  getActiveProjectiles() {
    return this.pool.filter((projectile) => projectile.active);
  }

  release(projectile) {
    projectile.active = false;
    projectile.group.visible = false;
  }

  reset() {
    this.pool.forEach((projectile) => this.release(projectile));
  }

  dispose() {
    this.pool.forEach((projectile) => disposeObject3D(projectile.group));
    Object.values(this.shared.geometries).forEach((geometry) => geometry.dispose());
    Object.values(this.shared.materials).forEach((material) => material.dispose());
  }

  createProjectile() {
    const group = new THREE.Group();
    group.visible = false;

    const core = new THREE.Mesh(this.shared.geometries.core, this.shared.materials.core);
    group.add(core);

    const halo = new THREE.Mesh(this.shared.geometries.halo, this.shared.materials.halo);
    group.add(halo);

    return {
      active: false,
      group,
      halo,
      spin: 0,
      life: 0,
      velocity: new THREE.Vector3(),
      origin: new THREE.Vector3(),
      getCollisionSphere() {
        return {
          center: this.group.position,
          radius: PROJECTILE.radius * 1.6,
        };
      },
    };
  }

  createSharedResources() {
    return {
      geometries: {
        core: new THREE.SphereGeometry(PROJECTILE.radius, 10, 8),
        halo: new THREE.SphereGeometry(PROJECTILE.radius * 2.1, 10, 8),
      },
      materials: {
        core: new THREE.MeshBasicMaterial({ color: PROJECTILE.color }),
        halo: new THREE.MeshBasicMaterial({
          color: PROJECTILE.glow,
          transparent: true,
          opacity: 0.34,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      },
    };
  }
}
