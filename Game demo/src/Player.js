import * as THREE from 'three';
import { COLORS, PLAYER } from './constants.js';
import { clamp, damp } from './utils/math.js';
import { disposeObject3D } from './utils/dispose.js';

const collisionCenter = new THREE.Vector3();
const fireOrigin = new THREE.Vector3();
const fireLocalNose = new THREE.Vector3(0, 0, -1.15);
const forwardDirection = new THREE.Vector3(0, 0, -1);

export class Player {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.targetPosition = new THREE.Vector3(
      PLAYER.startPosition.x,
      PLAYER.startPosition.y,
      PLAYER.startPosition.z,
    );
    this.trailHistory = [];
    this.shieldActive = false;
    this.elapsed = 0;
    this.collisionSphere = {
      center: collisionCenter,
      radius: PLAYER.collisionRadius,
    };

    this.createMesh();
    this.createTrail();
    this.reset();
    this.scene.add(this.group);
  }

  update(deltaTime, input) {
    this.elapsed += deltaTime;

    this.targetPosition.x = clamp(
      this.targetPosition.x + input.x * PLAYER.moveSpeed * deltaTime,
      -PLAYER.bounds.x,
      PLAYER.bounds.x,
    );
    this.targetPosition.y = clamp(
      this.targetPosition.y + input.y * PLAYER.moveSpeed * deltaTime,
      -PLAYER.bounds.y,
      PLAYER.bounds.y,
    );

    this.group.position.x = damp(
      this.group.position.x,
      this.targetPosition.x,
      PLAYER.positionDamping,
      deltaTime,
    );
    this.group.position.y = damp(
      this.group.position.y,
      this.targetPosition.y + Math.sin(this.elapsed * PLAYER.idleBobSpeed) * PLAYER.idleBobAmount,
      PLAYER.positionDamping,
      deltaTime,
    );

    this.group.rotation.z = damp(
      this.group.rotation.z,
      -input.x * PLAYER.maxRoll,
      PLAYER.rotationDamping,
      deltaTime,
    );
    this.group.rotation.x = damp(
      this.group.rotation.x,
      input.y * PLAYER.maxPitch,
      PLAYER.rotationDamping,
      deltaTime,
    );
    this.propeller.rotation.z += deltaTime * 34;
    this.updateTrail(deltaTime);
    this.updateShield(deltaTime);
  }

  reset() {
    this.elapsed = 0;
    this.targetPosition.set(PLAYER.startPosition.x, PLAYER.startPosition.y, PLAYER.startPosition.z);
    this.group.position.copy(this.targetPosition);
    this.group.rotation.set(0, 0, 0);
    this.resetTrail();
  }

  applySkin(skin) {
    if (!skin?.colors) return;

    this.materials.body.color.setHex(skin.colors.body);
    this.materials.wing.color.setHex(skin.colors.wing);
    this.materials.accent.color.setHex(skin.colors.accent);
    this.materials.accent.emissive.setHex(skin.colors.accent);
    this.materials.cockpit.color.setHex(skin.colors.cockpit);
  }

  applyTrail(trail) {
    if (!trail || !this.trailMaterial) return;

    this.trailMaterial.color.setHex(trail.color);
    this.trailMaterial.opacity = trail.opacity;
  }

  setShieldActive(active) {
    this.shieldActive = active;
    this.shieldMesh.visible = active;
  }

  getCollisionSphere() {
    collisionCenter.copy(this.group.position);
    collisionCenter.z -= 0.12;
    return this.collisionSphere;
  }

  // World-space muzzle point at the nose of the plane (where projectiles spawn).
  getFireOrigin() {
    this.group.updateMatrixWorld();
    fireOrigin.copy(fireLocalNose).applyMatrix4(this.group.matrixWorld);
    return fireOrigin;
  }

  // Normalized forward direction the plane fires along (into the world, -Z).
  getForwardDirection() {
    forwardDirection.set(0, 0, -1);
    return forwardDirection;
  }

  dispose() {
    disposeObject3D(this.trail);
    disposeObject3D(this.group);
  }

  createMesh() {
    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: COLORS.planeBody,
      roughness: 0.48,
      metalness: 0.08,
      flatShading: true,
    });
    const wingMaterial = new THREE.MeshStandardMaterial({
      color: COLORS.planeWing,
      roughness: 0.5,
      metalness: 0.05,
      flatShading: true,
    });
    const accentMaterial = new THREE.MeshStandardMaterial({
      color: COLORS.planeAccent,
      roughness: 0.42,
      metalness: 0.1,
      emissive: COLORS.planeAccent,
      emissiveIntensity: 0.08,
      flatShading: true,
    });
    const darkMaterial = new THREE.MeshStandardMaterial({
      color: 0x263143,
      roughness: 0.6,
      metalness: 0.15,
      flatShading: true,
    });
    this.materials = {
      body: bodyMaterial,
      wing: wingMaterial,
      accent: accentMaterial,
      cockpit: darkMaterial,
    };

    const fuselage = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.27, 1.55, 8, 1),
      bodyMaterial,
    );
    fuselage.rotation.x = Math.PI / 2;
    fuselage.castShadow = true;
    this.group.add(fuselage);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.52, 8), accentMaterial);
    nose.rotation.x = -Math.PI / 2;
    nose.position.z = -1;
    nose.castShadow = true;
    this.group.add(nose);

    const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), darkMaterial);
    cockpit.scale.set(0.82, 0.45, 1.15);
    cockpit.position.set(0, 0.18, -0.34);
    cockpit.castShadow = true;
    this.group.add(cockpit);

    const mainWing = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.08, 0.38), wingMaterial);
    mainWing.position.set(0, -0.02, -0.04);
    mainWing.castShadow = true;
    this.group.add(mainWing);

    const tailWing = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.06, 0.25), wingMaterial);
    tailWing.position.set(0, 0.02, 0.72);
    tailWing.castShadow = true;
    this.group.add(tailWing);

    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.26), wingMaterial);
    tailFin.position.set(0, 0.26, 0.68);
    tailFin.rotation.x = -0.16;
    tailFin.castShadow = true;
    this.group.add(tailFin);

    this.propeller = new THREE.Group();
    this.propeller.position.z = -1.31;

    const propBladeA = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.86, 0.035), darkMaterial);
    const propBladeB = propBladeA.clone();
    propBladeB.rotation.z = Math.PI / 2;
    this.propeller.add(propBladeA, propBladeB);

    const propHub = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), accentMaterial);
    this.propeller.add(propHub);
    this.group.add(this.propeller);

    this.shieldMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.12, 18, 10),
      new THREE.MeshBasicMaterial({
        color: 0x72e8ff,
        transparent: true,
        opacity: 0.18,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.shieldMesh.visible = false;
    this.group.add(this.shieldMesh);

    this.group.scale.setScalar(0.92);
  }

  createTrail() {
    this.trailGeometry = new THREE.BufferGeometry();
    this.trailPositions = new Float32Array(PLAYER.trailPoints * 3);
    this.trailGeometry.setAttribute('position', new THREE.BufferAttribute(this.trailPositions, 3));
    this.trailMaterial = new THREE.LineBasicMaterial({
      color: 0xdff8ff,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.trail = new THREE.Line(this.trailGeometry, this.trailMaterial);
    this.scene.add(this.trail);
  }

  resetTrail() {
    this.trailHistory = [];

    for (let index = 0; index < PLAYER.trailPoints; index += 1) {
      this.trailHistory.push({ x: this.group.position.x, y: this.group.position.y });
    }

    this.updateTrail(0);
  }

  updateTrail(deltaTime) {
    const tail = {
      x: this.group.position.x,
      y: this.group.position.y - 0.02,
    };

    this.trailHistory.unshift(tail);
    if (this.trailHistory.length > PLAYER.trailPoints) {
      this.trailHistory.pop();
    }

    for (let index = 0; index < PLAYER.trailPoints; index += 1) {
      const point = this.trailHistory[index] || tail;
      const offset = index * 3;
      const tailLag = index / PLAYER.trailPoints;
      this.trailPositions[offset] = point.x + Math.sin(this.elapsed * 5 + index * 0.42) * 0.025 * tailLag;
      this.trailPositions[offset + 1] = point.y - tailLag * 0.15;
      this.trailPositions[offset + 2] = this.group.position.z + 0.95 + index * 0.17;
    }

    this.trailGeometry.attributes.position.needsUpdate = true;
    this.trail.visible = true;
  }

  updateShield(deltaTime) {
    if (!this.shieldMesh.visible) return;

    const pulse = 1.02 + Math.sin(this.elapsed * 7.5) * 0.045;
    this.shieldMesh.scale.setScalar(pulse);
    this.shieldMesh.rotation.y += deltaTime * 1.2;
  }
}
