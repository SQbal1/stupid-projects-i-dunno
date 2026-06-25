import * as THREE from 'three';
import { BOSS, PLAYER } from './constants.js';
import { CollisionSystem } from './CollisionSystem.js';
import { clamp, randomRange } from './utils/math.js';
import { disposeObject3D } from './utils/dispose.js';

const bossCenter = new THREE.Vector3();

export class BossManager {
  constructor(scene) {
    this.scene = scene;
    this.active = false; // engaged and dangerous (attacks + lethal hazards)
    this.defeating = false; // playing the death animation
    this.triggered = false; // boss only fires once per run
    this.tutorialMode = false; // weakened, gentle attacks for the tutorial
    this.maxHealth = BOSS.maxHealth;
    this.health = this.maxHealth;
    this.attackInterval = BOSS.attackInterval;
    this.attackTimer = 0;
    this.patternIndex = 0;
    this.hitFlash = 0;
    this.defeatElapsed = 0;
    this.targetX = 0;
    this.targetY = 0;
    this.pool = [];
    this.shared = this.createSharedResources();
    this.bossGroup = this.createBossMesh();
    this.scene.add(this.bossGroup);

    for (let index = 0; index < BOSS.hazardPoolSize; index += 1) {
      const hazard = this.createHazard();
      this.pool.push(hazard);
      this.scene.add(hazard.group);
    }
  }

  reset() {
    this.active = false;
    this.defeating = false;
    this.triggered = false;
    this.tutorialMode = false;
    this.maxHealth = BOSS.maxHealth;
    this.health = this.maxHealth;
    this.attackInterval = BOSS.attackInterval;
    this.attackTimer = 0;
    this.patternIndex = 0;
    this.hitFlash = 0;
    this.defeatElapsed = 0;
    this.bossGroup.visible = false;
    this.restoreBossMesh();
    this.pool.forEach((hazard) => this.release(hazard));
  }

  tryStart(distance) {
    if (this.triggered || this.active || distance < BOSS.triggerDistance) {
      return false;
    }

    this.start();
    return true;
  }

  start() {
    this.active = true;
    this.defeating = false;
    this.triggered = true;
    this.tutorialMode = false;
    this.maxHealth = BOSS.maxHealth;
    this.health = this.maxHealth;
    this.attackInterval = BOSS.attackInterval;
    this.attackTimer = 1.4;
    this.patternIndex = 0;
    this.restoreBossMesh();
    this.bossGroup.visible = true;
    this.bossGroup.position.set(0, 0.8, -43);
  }

  // Weakened encounter for the tutorial: low HP, slow readable attacks.
  startTutorial(health = 32, attackInterval = 2.7) {
    this.active = true;
    this.defeating = false;
    this.triggered = true;
    this.tutorialMode = true;
    this.maxHealth = health;
    this.health = health;
    this.attackInterval = attackInterval;
    this.attackTimer = 2;
    this.patternIndex = 0;
    this.restoreBossMesh();
    this.bossGroup.visible = true;
    this.bossGroup.position.set(0, 0.8, -40);
  }

  update(deltaTime, speed, elapsedTime, target) {
    if (target) {
      this.targetX = target.x;
      this.targetY = target.y;
    }

    if (this.defeating) {
      this.animateDefeat(deltaTime);
      this.updateHazards(deltaTime, speed);
      return null;
    }

    if (!this.active) {
      this.updateHazards(deltaTime, speed);
      return null;
    }

    this.attackTimer -= deltaTime;
    this.animateBoss(deltaTime, elapsedTime);

    if (this.attackTimer <= 0) {
      this.spawnPattern();
      this.attackTimer = this.getAttackInterval();
    }

    this.updateHazards(deltaTime, speed);
    return null;
  }

  // Returns true exactly once, on the hit that drops the boss to 0 HP.
  takeDamage(amount) {
    if (!this.active) return false;

    this.health = Math.max(0, this.health - amount);
    this.hitFlash = 0.14;

    if (this.health <= 0) {
      this.active = false; // stop further damage / attacks immediately
      return true;
    }

    return false;
  }

  getCollisionSphere() {
    // Hitbox sits at the front/head of the serpent where projectiles arrive.
    bossCenter.copy(this.bossGroup.position);
    bossCenter.z += 0.6;
    return { center: bossCenter, radius: BOSS.hitRadius };
  }

  beginDefeat() {
    this.active = false;
    this.defeating = true;
    this.defeatElapsed = 0;
    // Clear any in-flight hazards so the celebration moment can't kill the player.
    this.pool.forEach((hazard) => this.release(hazard));
  }

  finishDefeat() {
    this.defeating = false;
    this.bossGroup.visible = false;
    this.pool.forEach((hazard) => this.release(hazard));
  }

  isBusy() {
    return this.active || this.defeating;
  }

  getStatus() {
    return {
      active: this.active,
      name: this.tutorialMode ? `${BOSS.name} (Training)` : BOSS.name,
      health: this.health,
      maxHealth: this.maxHealth,
      phase: this.getPhase(),
    };
  }

  getPhase() {
    const frac = this.health / this.maxHealth;
    if (frac <= BOSS.phaseThreeHealth) return 3;
    if (frac <= BOSS.phaseTwoHealth) return 2;
    return 1;
  }

  getAttackInterval() {
    // Tutorial boss keeps a steady, gentle cadence so attacks stay readable.
    if (this.tutorialMode) {
      return this.attackInterval + randomRange(-0.1, 0.1);
    }

    // Otherwise the boss grows more aggressive as health falls (interval eases to the minimum).
    const frac = clamp(this.health / this.maxHealth, 0, 1);
    const interval = BOSS.minAttackInterval + (BOSS.attackInterval - BOSS.minAttackInterval) * frac;
    return interval + randomRange(-0.18, 0.18);
  }

  checkCollision(playerSphere) {
    return this.pool.find((hazard) => {
      if (!hazard.active || !hazard.armed) return false;

      if (hazard.type === 'laser') {
        const position = hazard.group.position;
        return (
          Math.abs(playerSphere.center.z - position.z) <= hazard.depth * 0.5 + playerSphere.radius
          && Math.abs(playerSphere.center.y - position.y) <= hazard.height * 0.5 + playerSphere.radius
          && Math.abs(playerSphere.center.x - position.x) <= hazard.width * 0.5 + playerSphere.radius
        );
      }

      return CollisionSystem.sphereIntersectsSphere(playerSphere, hazard.getCollisionSphere());
    });
  }

  releaseHazard(hazard) {
    if (hazard) {
      this.release(hazard);
    }
  }

  dispose() {
    disposeObject3D(this.bossGroup);
    this.pool.forEach((hazard) => disposeObject3D(hazard.group));
    Object.values(this.shared.geometries).forEach((geometry) => geometry.dispose());
    Object.values(this.shared.materials).forEach((material) => material.dispose());
  }

  updateHazards(deltaTime, speed) {
    this.pool.forEach((hazard) => {
      if (!hazard.active) return;

      hazard.group.position.z += speed * BOSS.hazardSpeedMultiplier * hazard.speedMultiplier * deltaTime;
      hazard.group.rotation.x += hazard.rotationSpeed.x * deltaTime;
      hazard.group.rotation.y += hazard.rotationSpeed.y * deltaTime;
      hazard.group.rotation.z += hazard.rotationSpeed.z * deltaTime;

      // Telegraph: hazards spend `telegraphDuration` arming before they become lethal.
      if (!hazard.armed) {
        hazard.armTimer -= deltaTime;
        const progress = clamp(1 - hazard.armTimer / BOSS.telegraphDuration, 0, 1);

        if (hazard.type === 'laser') {
          hazard.laser.material.opacity = 0.12 + progress * 0.5;
        } else {
          hazard.group.scale.setScalar(hazard.fullScale * (0.25 + progress * 0.75));
        }

        if (hazard.armTimer <= 0) {
          hazard.armed = true;
          if (hazard.type === 'laser') {
            hazard.laser.material.opacity = 0.62;
          } else {
            hazard.group.scale.setScalar(hazard.fullScale);
          }
        }
      }

      if (hazard.type === 'laser' && hazard.armed) {
        hazard.group.position.y += hazard.sweepSpeed * deltaTime;

        if (Math.abs(hazard.group.position.y) > PLAYER.bounds.y) {
          hazard.sweepSpeed *= -1;
        }
      }

      if (hazard.group.position.z > BOSS.despawnZ) {
        this.release(hazard);
      }
    });
  }

  animateBoss(deltaTime, elapsedTime) {
    const aggression = 1 + (this.getPhase() - 1) * 0.5;
    this.bossGroup.position.x = Math.sin(elapsedTime * 0.7 * aggression) * 1.35;
    this.bossGroup.position.y = 0.95 + Math.sin(elapsedTime * 1.1 * aggression) * 0.3;
    this.bossGroup.rotation.z = Math.sin(elapsedTime * 0.8) * 0.12;

    this.bossGroup.children.forEach((segment, index) => {
      segment.position.y = segment.userData.basePos.y + Math.sin(elapsedTime * 2.1 + index * 0.58) * 0.16;
    });

    // White-hot flash when the boss is struck by a projectile.
    this.hitFlash = Math.max(0, this.hitFlash - deltaTime * 3.4);
    const flash = this.hitFlash;
    this.shared.materials.bossBody.emissiveIntensity = 0.35 + flash * 3;
    this.shared.materials.bossHead.emissiveIntensity = 0.6 + flash * 3;
  }

  animateDefeat(deltaTime) {
    this.defeatElapsed += deltaTime;
    const t = clamp(this.defeatElapsed / BOSS.defeatDuration, 0, 1);

    // Shrink, spin, drift up and break apart into fading fragments.
    this.bossGroup.scale.setScalar(Math.max(0.001, 1 - t));
    this.bossGroup.rotation.z += deltaTime * 7;
    this.bossGroup.position.y += deltaTime * 1.4;

    this.bossGroup.children.forEach((segment, index) => {
      segment.position.x = segment.userData.basePos.x + Math.sin(index * 1.7) * t * 2.2;
      segment.position.z = segment.userData.basePos.z - t * (1.5 + index * 0.3);
    });

    const opacity = clamp(1 - t, 0, 1);
    this.shared.materials.bossBody.opacity = opacity;
    this.shared.materials.bossHead.opacity = opacity;
    this.shared.materials.bossFin.opacity = opacity;

    if (t >= 1) {
      this.bossGroup.visible = false;
    }
  }

  spawnPattern() {
    const phase = this.getPhase();
    // Tutorial keeps to the two gentlest, most dodgeable patterns.
    const patterns = this.tutorialMode
      ? ['asteroids', 'mines']
      : phase >= 3
        ? ['asteroids', 'wall', 'laser', 'mines', 'asteroids']
        : phase === 2
          ? ['asteroids', 'wall', 'laser', 'mines']
          : ['asteroids', 'mines'];
    const pattern = patterns[this.patternIndex % patterns.length];
    this.patternIndex += 1;

    if (pattern === 'laser') {
      this.spawnLaser();
    } else if (pattern === 'wall') {
      this.spawnWall();
    } else if (pattern === 'asteroids') {
      this.spawnAsteroids();
    } else {
      this.spawnMines();
    }
  }

  // Hurls a small volley of asteroids aimed at the player's current lane (with spread to dodge).
  spawnAsteroids() {
    const count = BOSS.asteroidCount + (this.getPhase() - 1);
    const xLimit = PLAYER.bounds.x * 0.92;
    const yLimit = PLAYER.bounds.y * 0.92;

    for (let index = 0; index < count; index += 1) {
      const x = clamp(this.targetX + randomRange(-1.7, 1.7), -xLimit, xLimit);
      const y = clamp(this.targetY + randomRange(-1.3, 1.3), -yLimit, yLimit);
      this.spawnMine(x, y, BOSS.spawnZ + randomRange(-2.4, 2.4), randomRange(0.96, 1.22));
    }
  }

  spawnLaser() {
    const hazard = this.getHazard();
    if (!hazard) return;

    this.activateHazard(hazard, 'laser', 0, randomRange(-PLAYER.bounds.y * 0.72, PLAYER.bounds.y * 0.72), BOSS.spawnZ);
    hazard.width = BOSS.laserWidth;
    hazard.height = BOSS.laserHeight;
    hazard.depth = 0.72;
    hazard.sweepSpeed = randomRange(-0.42, 0.42);
    hazard.fullScale = 1;
    hazard.group.rotation.set(0, 0, randomRange(-0.08, 0.08));
    hazard.laser.visible = true;
    hazard.mine.visible = false;
    hazard.laser.scale.set(BOSS.laserWidth, BOSS.laserHeight, 0.72);
    hazard.laser.material.opacity = 0.12;
  }

  spawnWall() {
    const xs = [-4.3, -2.15, 0, 2.15, 4.3];
    const ys = [-2.45, -1.2, 0.05, 1.3, 2.55];
    const gapX = xs[Math.floor(Math.random() * xs.length)];
    const gapY = ys[Math.floor(Math.random() * ys.length)];

    ys.forEach((y) => {
      xs.forEach((x) => {
        if (Math.abs(x - gapX) < 1.2 && Math.abs(y - gapY) < BOSS.wallGapHeight) return;

        this.spawnMine(x, y, BOSS.spawnZ + randomRange(-1.2, 1.2), randomRange(0.68, 0.96));
      });
    });
  }

  spawnMines() {
    const count = this.tutorialMode ? 8 : 16;
    for (let index = 0; index < count; index += 1) {
      const angle = index * 0.72 + this.patternIndex;
      const radius = 0.8 + index * 0.18;
      const x = clamp(Math.cos(angle) * radius, -PLAYER.bounds.x * 0.86, PLAYER.bounds.x * 0.86);
      const y = clamp(Math.sin(angle) * radius, -PLAYER.bounds.y * 0.86, PLAYER.bounds.y * 0.86);

      this.spawnMine(x, y, BOSS.spawnZ - index * 0.72, 0.62);
    }
  }

  spawnMine(x, y, z, scale = 0.75) {
    const hazard = this.getHazard();
    if (!hazard) return;

    this.activateHazard(hazard, 'mine', x, y, z);
    hazard.radius = BOSS.mineRadius * scale;
    hazard.fullScale = scale;
    hazard.group.scale.setScalar(scale * 0.25);
    hazard.mine.visible = true;
    hazard.laser.visible = false;
  }

  getHazard() {
    return this.pool.find((hazard) => !hazard.active);
  }

  activateHazard(hazard, type, x, y, z) {
    hazard.active = true;
    hazard.armed = false;
    hazard.armTimer = BOSS.telegraphDuration;
    hazard.type = type;
    hazard.group.visible = true;
    hazard.group.position.set(x, y, z);
    hazard.group.scale.setScalar(1);
    hazard.speedMultiplier = randomRange(0.96, 1.08);
    hazard.rotationSpeed.set(
      randomRange(-0.6, 0.6),
      randomRange(-0.8, 0.8),
      randomRange(-0.6, 0.6),
    );
  }

  release(hazard) {
    hazard.active = false;
    hazard.armed = false;
    hazard.group.visible = false;
  }

  createBossMesh() {
    const group = new THREE.Group();
    group.visible = false;

    for (let index = 0; index < 9; index += 1) {
      const segment = new THREE.Mesh(this.shared.geometries.segment, this.shared.materials.bossBody);
      segment.position.set(
        Math.sin(index * 0.64) * 0.52,
        0,
        -index * 0.74,
      );
      segment.scale.setScalar(1.1 - index * 0.045);
      segment.userData.basePos = segment.position.clone();
      group.add(segment);
    }

    const head = new THREE.Mesh(this.shared.geometries.head, this.shared.materials.bossHead);
    head.rotation.x = -Math.PI / 2;
    head.position.z = 0.7;
    head.scale.set(1.1, 1.1, 1.25);
    head.userData.basePos = head.position.clone();
    group.add(head);

    const wingA = new THREE.Mesh(this.shared.geometries.wing, this.shared.materials.bossFin);
    wingA.position.set(-1.1, 0, -1.2);
    wingA.rotation.z = -0.25;
    wingA.userData.basePos = wingA.position.clone();
    group.add(wingA);

    const wingB = wingA.clone();
    wingB.position.x = 1.1;
    wingB.rotation.z = 0.25;
    wingB.userData.basePos = wingB.position.clone();
    group.add(wingB);

    return group;
  }

  // Restore mesh transforms/materials after a defeat animation or between runs.
  restoreBossMesh() {
    this.bossGroup.scale.setScalar(1);
    this.bossGroup.rotation.set(0, 0, 0);
    this.bossGroup.children.forEach((segment) => {
      segment.position.copy(segment.userData.basePos);
    });
    this.shared.materials.bossBody.opacity = 1;
    this.shared.materials.bossHead.opacity = 1;
    this.shared.materials.bossFin.opacity = 1;
    this.shared.materials.bossBody.emissiveIntensity = 0.35;
    this.shared.materials.bossHead.emissiveIntensity = 0.6;
  }

  createHazard() {
    const group = new THREE.Group();
    group.visible = false;

    const mine = new THREE.Mesh(this.shared.geometries.mine, this.shared.materials.mine);
    group.add(mine);

    // Each laser owns its material so its telegraph opacity animates independently.
    const laser = new THREE.Mesh(this.shared.geometries.laser, this.shared.materials.laser.clone());
    laser.visible = false;
    group.add(laser);

    return {
      active: false,
      armed: false,
      armTimer: 0,
      type: 'mine',
      group,
      mine,
      laser,
      radius: BOSS.mineRadius,
      fullScale: 1,
      width: 1,
      height: 1,
      depth: 1,
      sweepSpeed: 0,
      speedMultiplier: 1,
      rotationSpeed: new THREE.Vector3(),
      getCollisionSphere() {
        return {
          center: this.group.position,
          radius: this.radius,
        };
      },
    };
  }

  createSharedResources() {
    return {
      geometries: {
        segment: new THREE.DodecahedronGeometry(0.62, 0),
        head: new THREE.ConeGeometry(0.76, 1.35, 7),
        wing: new THREE.BoxGeometry(1.85, 0.09, 0.5),
        mine: new THREE.IcosahedronGeometry(0.64, 0),
        laser: new THREE.BoxGeometry(1, 1, 1),
      },
      materials: {
        bossBody: new THREE.MeshStandardMaterial({
          color: 0x514686,
          emissive: 0x25214d,
          emissiveIntensity: 0.35,
          roughness: 0.5,
          flatShading: true,
          transparent: true,
        }),
        bossHead: new THREE.MeshStandardMaterial({
          color: 0x96f2ff,
          emissive: 0x4fd8ff,
          emissiveIntensity: 0.6,
          roughness: 0.28,
          flatShading: true,
          transparent: true,
        }),
        bossFin: new THREE.MeshStandardMaterial({
          color: 0xff5f7e,
          emissive: 0xff305e,
          emissiveIntensity: 0.35,
          roughness: 0.36,
          flatShading: true,
          transparent: true,
        }),
        mine: new THREE.MeshStandardMaterial({
          color: 0xd05cff,
          emissive: 0x7d32ff,
          emissiveIntensity: 0.72,
          roughness: 0.38,
          flatShading: true,
        }),
        laser: new THREE.MeshBasicMaterial({
          color: 0xff426a,
          transparent: true,
          opacity: 0.62,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      },
    };
  }
}
