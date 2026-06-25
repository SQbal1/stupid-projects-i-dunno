import * as THREE from 'three';
import { PLAYER, POWERUPS } from './constants.js';
import { CollisionSystem } from './CollisionSystem.js';
import { randomChoice, randomRange } from './utils/math.js';
import { disposeObject3D } from './utils/dispose.js';

export class PowerupManager {
  constructor(scene) {
    this.scene = scene;
    this.pool = [];
    this.spawnTimer = 4.5;
    this.activeEffects = {
      shield: 0,
      magnet: 0,
      slowTime: 0,
    };
    this.shieldCharges = 0;
    this.usedThisRun = 0;
    this.shared = this.createSharedResources();

    for (let index = 0; index < POWERUPS.poolSize; index += 1) {
      const powerup = this.createPowerup();
      this.pool.push(powerup);
      this.scene.add(powerup.group);
    }
  }

  update(deltaTime, speed, elapsedTime, playerSphere, spawnEnabled = true) {
    this.updateEffects(deltaTime);

    if (spawnEnabled) {
      this.spawnTimer -= deltaTime;

      if (this.spawnTimer <= 0) {
        if (Math.random() <= POWERUPS.spawnChance) {
          this.spawn();
        }

        this.spawnTimer = this.getSpawnInterval(elapsedTime);
      }
    }

    const collected = [];

    this.pool.forEach((powerup) => {
      if (!powerup.active) return;

      powerup.group.position.z += speed * deltaTime;
      powerup.group.rotation.y += deltaTime * 1.8;
      powerup.halo.rotation.z -= deltaTime * 2.4;
      powerup.group.position.y += Math.sin(elapsedTime * 2.8 + powerup.floatOffset) * deltaTime * 0.18;
      // Gentle breathing pulse so powerups read as friendly, glowing pickups.
      const pulse = 1 + Math.sin(elapsedTime * 4.4 + powerup.floatOffset) * 0.09;
      powerup.inner.scale.setScalar(pulse);

      if (CollisionSystem.sphereIntersectsSphere(playerSphere, powerup.getCollisionSphere())) {
        this.activate(powerup.type);
        collected.push(powerup.type);
        this.release(powerup);
        return;
      }

      if (powerup.group.position.z > POWERUPS.despawnZ) {
        this.release(powerup);
      }
    });

    return collected;
  }

  reset() {
    this.spawnTimer = 4.5;
    this.activeEffects.shield = 0;
    this.activeEffects.magnet = 0;
    this.activeEffects.slowTime = 0;
    this.shieldCharges = 0;
    this.usedThisRun = 0;
    this.pool.forEach((powerup) => this.release(powerup));
  }

  activate(type) {
    if (type === 'shield') {
      this.activeEffects.shield = POWERUPS.shieldDuration;
      this.shieldCharges = 1;
    }

    if (type === 'magnet') {
      this.activeEffects.magnet = POWERUPS.magnetDuration;
    }

    if (type === 'slowTime') {
      this.activeEffects.slowTime = POWERUPS.slowTimeDuration;
    }

    this.usedThisRun += 1;
  }

  consumeShield() {
    if (!this.hasShield()) return false;

    this.shieldCharges = 0;
    this.activeEffects.shield = 0;
    return true;
  }

  hasShield() {
    return this.activeEffects.shield > 0 && this.shieldCharges > 0;
  }

  getSpeedMultiplier() {
    return this.activeEffects.slowTime > 0 ? POWERUPS.slowTimeMultiplier : 1;
  }

  getMagnetSettings() {
    if (this.activeEffects.magnet <= 0) return null;

    return {
      radius: POWERUPS.magnetRadius,
      strength: POWERUPS.magnetStrength,
    };
  }

  getActiveEffects() {
    return POWERUPS.types
      .map((type) => {
        const remaining = this.activeEffects[type.id] || 0;
        const duration = this.getDuration(type.id);

        return {
          id: type.id,
          name: type.name,
          remaining,
          duration,
        };
      })
      .filter((effect) => effect.remaining > 0);
  }

  dispose() {
    this.pool.forEach((powerup) => disposeObject3D(powerup.group));
    Object.values(this.shared.geometries).forEach((geometry) => geometry.dispose());
    Object.values(this.shared.materials).forEach((material) => material.dispose());
  }

  updateEffects(deltaTime) {
    Object.keys(this.activeEffects).forEach((key) => {
      this.activeEffects[key] = Math.max(0, this.activeEffects[key] - deltaTime);
    });

    if (this.activeEffects.shield === 0) {
      this.shieldCharges = 0;
    }
  }

  spawn() {
    const powerup = this.pool.find((item) => !item.active);
    if (!powerup) return;

    const type = randomChoice(POWERUPS.types);
    powerup.active = true;
    powerup.type = type.id;
    powerup.floatOffset = randomRange(0, Math.PI * 2);
    powerup.group.visible = true;
    powerup.group.position.set(
      randomRange(-PLAYER.bounds.x * 0.78, PLAYER.bounds.x * 0.78),
      randomRange(-PLAYER.bounds.y * 0.72, PLAYER.bounds.y * 0.72),
      POWERUPS.spawnZ + randomRange(-4, 4),
    );
    powerup.group.rotation.set(randomRange(-0.35, 0.35), randomRange(0, Math.PI * 2), 0);

    powerup.assemblies.forEach((assembly) => {
      assembly.visible = assembly.userData.type === type.id;
    });
    powerup.inner.scale.setScalar(1);
    powerup.halo.material.color.setHex(type.glow);
  }

  // Scripted spawn of a specific powerup type at a known spot (used by the tutorial).
  spawnAt(typeId, x, y, z) {
    const powerup = this.pool.find((item) => !item.active);
    if (!powerup) return null;

    const type = POWERUPS.types.find((entry) => entry.id === typeId) || POWERUPS.types[0];
    powerup.active = true;
    powerup.type = type.id;
    powerup.floatOffset = randomRange(0, Math.PI * 2);
    powerup.group.visible = true;
    powerup.group.position.set(x, y, z);
    powerup.group.rotation.set(0, 0, 0);
    powerup.inner.scale.setScalar(1);
    powerup.assemblies.forEach((assembly) => {
      assembly.visible = assembly.userData.type === type.id;
    });
    powerup.halo.material.color.setHex(type.glow);
    return powerup;
  }

  release(powerup) {
    powerup.active = false;
    powerup.group.visible = false;
  }

  getSpawnInterval(elapsedTime) {
    const eased = Math.min(elapsedTime * 0.02, 2.2);
    return Math.max(
      POWERUPS.minSpawnInterval,
      POWERUPS.baseSpawnInterval - eased + randomRange(-POWERUPS.spawnJitter, POWERUPS.spawnJitter),
    );
  }

  getDuration(type) {
    if (type === 'shield') return POWERUPS.shieldDuration;
    if (type === 'magnet') return POWERUPS.magnetDuration;
    return POWERUPS.slowTimeDuration;
  }

  createPowerup() {
    const group = new THREE.Group();
    group.visible = false;

    // `inner` holds the icon geometry and is what pulses; the halo spins separately around it.
    const inner = new THREE.Group();
    group.add(inner);

    const shield = this.buildShield();
    shield.userData.type = 'shield';
    inner.add(shield);

    const magnet = this.buildMagnet();
    magnet.userData.type = 'magnet';
    inner.add(magnet);

    const slowTime = this.buildSlowTime();
    slowTime.userData.type = 'slowTime';
    inner.add(slowTime);

    const halo = new THREE.Mesh(this.shared.geometries.halo, this.shared.materials.halo.clone());
    halo.rotation.x = Math.PI / 2;
    group.add(halo);

    return {
      active: false,
      type: 'shield',
      group,
      inner,
      halo,
      assemblies: [shield, magnet, slowTime],
      floatOffset: 0,
      getCollisionSphere() {
        return {
          center: this.group.position,
          radius: POWERUPS.collisionRadius,
        };
      },
    };
  }

  // Shield: glowing cyan core inside a transparent orb, wrapped in a hexagonal ring.
  buildShield() {
    const assembly = new THREE.Group();

    const core = new THREE.Mesh(this.shared.geometries.shieldCore, this.shared.materials.shieldCore);
    assembly.add(core);

    const shell = new THREE.Mesh(this.shared.geometries.shieldShell, this.shared.materials.shieldShell);
    assembly.add(shell);

    const ring = new THREE.Mesh(this.shared.geometries.shieldRing, this.shared.materials.shieldCore);
    ring.rotation.x = Math.PI / 2;
    assembly.add(ring);

    return assembly;
  }

  // Magnet: pink/red horseshoe — a U-shaped arc with two prongs capped by bright tips.
  buildMagnet() {
    const assembly = new THREE.Group();

    const arc = new THREE.Mesh(this.shared.geometries.magnetArc, this.shared.materials.magnetBody);
    arc.position.y = 0.06;
    assembly.add(arc);

    const prongGeometry = this.shared.geometries.magnetProng;
    const leftProng = new THREE.Mesh(prongGeometry, this.shared.materials.magnetBody);
    leftProng.position.set(-0.34, -0.26, 0);
    assembly.add(leftProng);

    const rightProng = new THREE.Mesh(prongGeometry, this.shared.materials.magnetBody);
    rightProng.position.set(0.34, -0.26, 0);
    assembly.add(rightProng);

    const tipGeometry = this.shared.geometries.magnetTip;
    const leftTip = new THREE.Mesh(tipGeometry, this.shared.materials.magnetTip);
    leftTip.position.set(-0.34, -0.5, 0);
    assembly.add(leftTip);

    const rightTip = new THREE.Mesh(tipGeometry, this.shared.materials.magnetTip);
    rightTip.position.set(0.34, -0.5, 0);
    assembly.add(rightTip);

    return assembly;
  }

  // Slow Time: purple hourglass (two cones tip-to-tip) inside a rotating ring.
  buildSlowTime() {
    const assembly = new THREE.Group();

    const topCone = new THREE.Mesh(this.shared.geometries.hourCone, this.shared.materials.slowGlass);
    topCone.position.y = 0.22;
    assembly.add(topCone);

    const bottomCone = new THREE.Mesh(this.shared.geometries.hourCone, this.shared.materials.slowGlass);
    bottomCone.position.y = -0.22;
    bottomCone.rotation.x = Math.PI;
    assembly.add(bottomCone);

    const ring = new THREE.Mesh(this.shared.geometries.slowRing, this.shared.materials.slowRing);
    ring.rotation.x = Math.PI / 2.4;
    assembly.add(ring);

    return assembly;
  }

  createSharedResources() {
    return {
      geometries: {
        shieldCore: new THREE.IcosahedronGeometry(0.26, 0),
        shieldShell: new THREE.SphereGeometry(0.5, 16, 12),
        shieldRing: new THREE.TorusGeometry(0.58, 0.06, 6, 6),
        magnetArc: new THREE.TorusGeometry(0.34, 0.13, 10, 16, Math.PI),
        magnetProng: new THREE.BoxGeometry(0.22, 0.34, 0.22),
        magnetTip: new THREE.BoxGeometry(0.24, 0.16, 0.24),
        hourCone: new THREE.ConeGeometry(0.34, 0.42, 14),
        slowRing: new THREE.TorusGeometry(0.56, 0.045, 8, 26),
        halo: new THREE.TorusGeometry(0.82, 0.04, 8, 24),
      },
      materials: {
        shieldCore: new THREE.MeshStandardMaterial({
          color: 0x4ff0ff,
          emissive: 0x3fe6ff,
          emissiveIntensity: 0.85,
          roughness: 0.2,
          flatShading: true,
        }),
        shieldShell: new THREE.MeshStandardMaterial({
          color: 0x9bfcff,
          emissive: 0x4ff0ff,
          emissiveIntensity: 0.4,
          roughness: 0.1,
          metalness: 0.0,
          transparent: true,
          opacity: 0.28,
        }),
        magnetBody: new THREE.MeshStandardMaterial({
          color: 0xff5f7e,
          emissive: 0xff2f55,
          emissiveIntensity: 0.55,
          roughness: 0.3,
          flatShading: true,
        }),
        magnetTip: new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xffe9ef,
          emissiveIntensity: 0.7,
          roughness: 0.25,
          flatShading: true,
        }),
        slowGlass: new THREE.MeshStandardMaterial({
          color: 0xb07bff,
          emissive: 0x8a4fff,
          emissiveIntensity: 0.6,
          roughness: 0.18,
          flatShading: true,
          transparent: true,
          opacity: 0.78,
        }),
        slowRing: new THREE.MeshStandardMaterial({
          color: 0xe0c8ff,
          emissive: 0xc6a3ff,
          emissiveIntensity: 0.7,
          roughness: 0.2,
          flatShading: true,
        }),
        halo: new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.4,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      },
    };
  }
}
