import * as THREE from 'three';
import { COLLECTIBLES, COLORS, PLAYER } from './constants.js';
import { CollisionSystem } from './CollisionSystem.js';
import { randomRange } from './utils/math.js';
import { disposeObject3D } from './utils/dispose.js';

const attractionVector = new THREE.Vector3();

export class CollectibleManager {
  constructor(scene) {
    this.scene = scene;
    this.pool = [];
    this.spawnTimer = 1.6;
    this.shared = this.createSharedResources();

    for (let index = 0; index < COLLECTIBLES.poolSize; index += 1) {
      const collectible = this.createCollectible();
      this.pool.push(collectible);
      this.scene.add(collectible.group);
    }
  }

  update(deltaTime, speed, elapsedTime, spawnEnabled = true) {
    if (spawnEnabled) {
      this.spawnTimer -= deltaTime;

      if (this.spawnTimer <= 0) {
        this.spawn();
        this.spawnTimer = this.getSpawnInterval(elapsedTime);
      }
    }

    this.pool.forEach((collectible) => {
      if (!collectible.active) return;

      collectible.group.position.z += speed * deltaTime;
      collectible.group.rotation.z += COLLECTIBLES.rotationSpeed * deltaTime;
      collectible.group.rotation.y = Math.sin(collectible.group.position.z * 0.08) * 0.25;

      const pulse = 1 + Math.sin(collectible.group.position.z * 0.36) * 0.06;
      collectible.glow.scale.setScalar(pulse);

      if (collectible.group.position.z > COLLECTIBLES.despawnZ) {
        this.release(collectible);
      }
    });
  }

  collect(playerSphere) {
    const hits = CollisionSystem.collectSphereHits(playerSphere, this.pool);
    hits.forEach((collectible) => this.release(collectible));

    return hits.length;
  }

  attractTo(targetPosition, radius, strength, deltaTime) {
    this.pool.forEach((collectible) => {
      if (!collectible.active) return;

      attractionVector.copy(targetPosition).sub(collectible.group.position);
      const distance = attractionVector.length();

      if (distance <= 0.001 || distance > radius) return;

      const pull = (1 - distance / radius) * strength * deltaTime;
      collectible.group.position.add(attractionVector.normalize().multiplyScalar(Math.min(distance, pull)));
    });
  }

  reset() {
    this.spawnTimer = 1.5;
    this.pool.forEach((collectible) => this.release(collectible));
  }

  dispose() {
    this.pool.forEach((collectible) => disposeObject3D(collectible.group));
    Object.values(this.shared.geometries).forEach((geometry) => geometry.dispose());
    Object.values(this.shared.materials).forEach((material) => material.dispose());
  }

  spawn() {
    const collectible = this.pool.find((item) => !item.active);
    if (!collectible) return;

    collectible.active = true;
    collectible.group.visible = true;
    collectible.group.position.set(
      randomRange(-PLAYER.bounds.x * 0.82, PLAYER.bounds.x * 0.82),
      randomRange(-PLAYER.bounds.y * 0.82, PLAYER.bounds.y * 0.82),
      COLLECTIBLES.spawnZ + randomRange(-4, 4),
    );
    collectible.group.rotation.set(0, 0, randomRange(0, Math.PI * 2));
    collectible.group.scale.setScalar(randomRange(0.88, 1.08));
  }

  // Scripted spawn used by the tutorial (single crystal at a known spot).
  spawnAt(x, y, z, scale = 1) {
    const collectible = this.pool.find((item) => !item.active);
    if (!collectible) return null;

    collectible.active = true;
    collectible.group.visible = true;
    collectible.group.position.set(x, y, z);
    collectible.group.rotation.set(0, 0, 0);
    collectible.group.scale.setScalar(scale);
    return collectible;
  }

  release(collectible) {
    collectible.active = false;
    collectible.group.visible = false;
  }

  getSpawnInterval(elapsedTime) {
    const interval = COLLECTIBLES.baseSpawnInterval - Math.min(elapsedTime * 0.003, 0.45);
    const jitter = randomRange(-COLLECTIBLES.spawnJitter, COLLECTIBLES.spawnJitter);

    return Math.max(COLLECTIBLES.minSpawnInterval, interval + jitter);
  }

  createCollectible() {
    const group = new THREE.Group();
    group.visible = false;

    const ring = new THREE.Mesh(this.shared.geometries.ring, this.shared.materials.ring);
    group.add(ring);

    const glow = new THREE.Mesh(this.shared.geometries.glow, this.shared.materials.glow);
    glow.scale.setScalar(1.22);
    group.add(glow);

    return {
      active: false,
      group,
      glow,
      getCollisionSphere() {
        return {
          center: this.group.position,
          radius: COLLECTIBLES.collisionRadius,
        };
      },
    };
  }

  createSharedResources() {
    return {
      geometries: {
        ring: new THREE.TorusGeometry(0.62, 0.055, 8, 28),
        glow: new THREE.TorusGeometry(0.62, 0.11, 8, 28),
      },
      materials: {
        ring: new THREE.MeshStandardMaterial({
          color: COLORS.ring,
          emissive: COLORS.ringGlow,
          emissiveIntensity: 0.95,
          roughness: 0.22,
          metalness: 0.18,
        }),
        glow: new THREE.MeshBasicMaterial({
          color: COLORS.ringGlow,
          transparent: true,
          opacity: 0.24,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      },
    };
  }
}
