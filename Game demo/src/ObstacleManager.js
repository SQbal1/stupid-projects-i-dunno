import * as THREE from 'three';
import { COLORS, DIFFICULTY, OBSTACLES, PLAYER } from './constants.js';
import { clamp, randomChoice, randomRange } from './utils/math.js';
import { disposeObject3D } from './utils/dispose.js';

const ROCK_VARIANTS = ['cluster', 'spire', 'island'];

export class ObstacleManager {
  constructor(scene) {
    this.scene = scene;
    this.pool = [];
    this.spawnTimer = 0.8;
    this.shared = this.createSharedResources();

    for (let index = 0; index < OBSTACLES.poolSize; index += 1) {
      const obstacle = this.createObstacle();
      this.pool.push(obstacle);
      this.scene.add(obstacle.group);
    }
  }

  update(deltaTime, speed, elapsedTime, spawnEnabled = true) {
    if (spawnEnabled) {
      this.spawnTimer -= deltaTime;

      if (this.spawnTimer <= 0) {
        this.spawn(elapsedTime);
        this.spawnTimer = this.getSpawnInterval(elapsedTime);
      }
    }

    this.pool.forEach((obstacle) => {
      if (!obstacle.active) return;

      obstacle.group.position.z += speed * obstacle.speedMultiplier * deltaTime;
      obstacle.group.rotation.x += obstacle.rotationSpeed.x * deltaTime;
      obstacle.group.rotation.y += obstacle.rotationSpeed.y * deltaTime;
      obstacle.group.rotation.z += obstacle.rotationSpeed.z * deltaTime;

      if (obstacle.group.position.z > OBSTACLES.despawnZ) {
        this.release(obstacle);
      }
    });
  }

  reset() {
    this.spawnTimer = 1.4;
    this.pool.forEach((obstacle) => this.release(obstacle));
  }

  getActiveObstacles() {
    return this.pool.filter((obstacle) => obstacle.active);
  }

  dispose() {
    this.pool.forEach((obstacle) => disposeObject3D(obstacle.group));
    Object.values(this.shared.geometries).forEach((geometry) => geometry.dispose());
    Object.values(this.shared.materials).forEach((material) => material.dispose());
  }

  applyBiome(biome) {
    this.shared.materials.rock.color.setHex(biome.obstacle);
    this.shared.materials.darkRock.color.setHex(biome.obstacleDark);
    this.shared.materials.moss.color.setHex(biome.obstacleMoss);
  }

  spawn(elapsedTime) {
    const obstacle = this.pool.find((item) => !item.active);
    if (!obstacle) return;

    const scale = randomRange(OBSTACLES.minScale, OBSTACLES.maxScale);
    const xLimit = PLAYER.bounds.x - OBSTACLES.sidePadding;
    const yLimit = PLAYER.bounds.y - OBSTACLES.sidePadding;

    obstacle.active = true;
    obstacle.group.visible = true;
    let x = randomRange(-xLimit, xLimit);
    let y = randomRange(-yLimit, yLimit);

    if (elapsedTime < 7 && Math.abs(x) < 1.25 && Math.abs(y) < 0.95) {
      x = clamp(x + (Math.random() > 0.5 ? 1.9 : -1.9), -xLimit, xLimit);
    }

    obstacle.group.position.set(x, y, OBSTACLES.spawnZ + randomRange(-5, 5));
    obstacle.group.rotation.set(
      randomRange(-0.8, 0.8),
      randomRange(-Math.PI, Math.PI),
      randomRange(-0.6, 0.6),
    );
    obstacle.group.scale.setScalar(scale);
    obstacle.rotationSpeed.set(
      randomRange(-0.35, 0.35),
      randomRange(-0.5, 0.5),
      randomRange(-0.28, 0.28),
    );
    obstacle.speedMultiplier = randomRange(0.94, 1.08);
    obstacle.collisionRadius = scale * randomRange(0.56, 0.78);

    this.applyVariant(obstacle, randomChoice(ROCK_VARIANTS), elapsedTime);
  }

  // Scripted spawn used by the tutorial — fixed position/scale/speed, no randomness.
  spawnAt(x, y, z, { scale = 1, speedMultiplier = 1, variant = 'cluster', spin = true } = {}) {
    const obstacle = this.pool.find((item) => !item.active);
    if (!obstacle) return null;

    obstacle.active = true;
    obstacle.group.visible = true;
    obstacle.group.position.set(x, y, z);
    obstacle.group.rotation.set(0, randomRange(-Math.PI, Math.PI), 0);
    obstacle.group.scale.setScalar(scale);
    obstacle.rotationSpeed.set(
      spin ? randomRange(-0.3, 0.3) : 0,
      spin ? randomRange(-0.5, 0.5) : 0,
      spin ? randomRange(-0.22, 0.22) : 0,
    );
    obstacle.speedMultiplier = speedMultiplier;
    obstacle.collisionRadius = scale * 0.6;
    this.applyVariant(obstacle, variant, 0);
    return obstacle;
  }

  release(obstacle) {
    obstacle.active = false;
    obstacle.group.visible = false;
  }

  getSpawnInterval(elapsedTime) {
    const interval = OBSTACLES.baseSpawnInterval - elapsedTime * DIFFICULTY.spawnAccelerationPerSecond;
    const jitter = randomRange(-OBSTACLES.spawnJitter, OBSTACLES.spawnJitter);

    return Math.max(OBSTACLES.minSpawnInterval, interval + jitter);
  }

  createObstacle() {
    const group = new THREE.Group();
    group.visible = false;

    const core = new THREE.Mesh(this.shared.geometries.rock, this.shared.materials.rock);
    core.castShadow = true;
    group.add(core);

    const shardA = new THREE.Mesh(this.shared.geometries.shard, this.shared.materials.darkRock);
    shardA.position.set(0.32, 0.16, -0.18);
    shardA.scale.set(0.55, 0.7, 0.6);
    shardA.castShadow = true;
    group.add(shardA);

    const shardB = new THREE.Mesh(this.shared.geometries.rock, this.shared.materials.darkRock);
    shardB.position.set(-0.34, -0.14, 0.18);
    shardB.scale.set(0.45, 0.52, 0.42);
    shardB.castShadow = true;
    group.add(shardB);

    const moss = new THREE.Mesh(this.shared.geometries.mossCap, this.shared.materials.moss);
    moss.position.y = 0.54;
    moss.scale.set(0.95, 0.18, 0.76);
    moss.castShadow = true;
    group.add(moss);

    return {
      active: false,
      group,
      rotationSpeed: new THREE.Vector3(),
      speedMultiplier: 1,
      collisionRadius: 1,
      getCollisionSphere() {
        return {
          center: this.group.position,
          radius: this.collisionRadius,
        };
      },
    };
  }

  createSharedResources() {
    return {
      geometries: {
        rock: new THREE.DodecahedronGeometry(1, 0),
        shard: new THREE.ConeGeometry(0.7, 1.25, 6),
        mossCap: new THREE.DodecahedronGeometry(0.75, 0),
      },
      materials: {
        rock: new THREE.MeshStandardMaterial({
          color: COLORS.obstacle,
          roughness: 0.88,
          metalness: 0.02,
          flatShading: true,
        }),
        darkRock: new THREE.MeshStandardMaterial({
          color: COLORS.obstacleDark,
          roughness: 0.92,
          metalness: 0.02,
          flatShading: true,
        }),
        moss: new THREE.MeshStandardMaterial({
          color: COLORS.obstacleMoss,
          roughness: 0.75,
          metalness: 0.02,
          flatShading: true,
        }),
      },
    };
  }

  applyVariant(obstacle, variant, elapsedTime) {
    const [core, shardA, shardB, moss] = obstacle.group.children;
    const lateGameScale = clamp(1 + elapsedTime / 180, 1, 1.25);

    core.visible = true;
    shardA.visible = true;
    shardB.visible = true;
    moss.visible = variant === 'island';

    if (variant === 'spire') {
      core.scale.set(0.65, 1.35 * lateGameScale, 0.65);
      shardA.scale.set(0.3, 0.82, 0.3);
      shardB.visible = false;
      moss.visible = false;
      obstacle.collisionRadius *= 0.92;
      return;
    }

    if (variant === 'island') {
      core.scale.set(1.12 * lateGameScale, 0.72, 0.88);
      shardA.scale.set(0.42, 0.55, 0.44);
      shardB.scale.set(0.34, 0.42, 0.34);
      obstacle.collisionRadius *= 1.05;
      return;
    }

    core.scale.set(0.88 * lateGameScale, 0.88, 0.88);
    shardA.scale.set(0.5, 0.68, 0.52);
    shardB.scale.set(0.42, 0.48, 0.42);
  }
}
