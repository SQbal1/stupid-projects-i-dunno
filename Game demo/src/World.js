import * as THREE from 'three';
import { COLORS, WORLD } from './constants.js';
import { randomInt, randomRange } from './utils/math.js';
import { disposeObject3D } from './utils/dispose.js';

export class World {
  constructor(scene) {
    this.scene = scene;
    this.clouds = [];
    this.islands = [];
    this.speedLineData = [];
    this.reducedEffects = false;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.shared = this.createSharedResources();
    this.createLights();
    this.createClouds();
    this.createIslands();
    this.createSpeedLines();
  }

  update(deltaTime, speed, isPlaying = true) {
    const worldSpeed = isPlaying ? speed : speed * 0.24;

    this.clouds.forEach((cloud) => {
      cloud.position.z += worldSpeed * cloud.userData.speed * deltaTime;
      cloud.position.x += Math.sin((cloud.position.z + cloud.userData.driftOffset) * 0.02) * deltaTime * 0.18;

      if (cloud.position.z > WORLD.recycleZ) {
        this.resetCloud(cloud, true);
      }
    });

    this.islands.forEach((island) => {
      island.position.z += worldSpeed * island.userData.speed * deltaTime;
      island.rotation.y += island.userData.rotationSpeed * deltaTime;

      if (island.position.z > WORLD.recycleZ) {
        this.resetIsland(island, true);
      }
    });

    this.updateSpeedLines(deltaTime, worldSpeed, isPlaying);
  }

  reset() {
    this.clouds.forEach((cloud) => this.resetCloud(cloud));
    this.islands.forEach((island) => this.resetIsland(island));
    this.resetSpeedLines();
  }

  setReducedEffects(enabled) {
    this.reducedEffects = Boolean(enabled);
  }

  dispose() {
    disposeObject3D(this.root);
    Object.values(this.shared.geometries).forEach((geometry) => geometry.dispose());
    Object.values(this.shared.materials).forEach((material) => material.dispose());
    this.speedLineGeometry.dispose();
    this.speedLineMaterial.dispose();
  }

  createLights() {
    this.ambient = new THREE.HemisphereLight(0xf3fbff, 0xb7c5d8, 1.8);
    this.scene.add(this.ambient);

    this.sun = new THREE.DirectionalLight(0xffffff, 2.7);
    this.sun.position.set(-4.5, 7.5, 5.5);
    this.sun.castShadow = false;
    this.scene.add(this.sun);
  }

  createClouds() {
    for (let index = 0; index < WORLD.cloudCount; index += 1) {
      const cloud = this.createCloud();
      this.resetCloud(cloud);
      this.clouds.push(cloud);
      this.root.add(cloud);
    }
  }

  createIslands() {
    for (let index = 0; index < WORLD.islandCount; index += 1) {
      const island = this.createIsland();
      this.resetIsland(island);
      this.islands.push(island);
      this.root.add(island);
    }
  }

  createSpeedLines() {
    const positions = new Float32Array(WORLD.speedLineCount * 2 * 3);
    this.speedLineGeometry = new THREE.BufferGeometry();
    this.speedLineGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.speedLineMaterial = new THREE.LineBasicMaterial({
      color: COLORS.speedLine,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.speedLines = new THREE.LineSegments(this.speedLineGeometry, this.speedLineMaterial);
    this.root.add(this.speedLines);
    this.resetSpeedLines();
  }

  updateSpeedLines(deltaTime, speed, isPlaying) {
    const playingOpacity = this.reducedEffects ? 0.12 : 0.3;
    this.speedLineMaterial.opacity = isPlaying ? playingOpacity : 0.08;

    const positions = this.speedLineGeometry.attributes.position.array;

    this.speedLineData.forEach((line, index) => {
      if (this.reducedEffects && index % 2 === 1) {
        const offset = index * 6;
        positions[offset] = 0;
        positions[offset + 1] = 0;
        positions[offset + 2] = 20;
        positions[offset + 3] = 0;
        positions[offset + 4] = 0;
        positions[offset + 5] = 20;
        return;
      }

      line.z += speed * line.speed * deltaTime * 1.45;

      if (line.z > 8) {
        this.resetSpeedLine(line, true);
      }

      const offset = index * 6;
      positions[offset] = line.x;
      positions[offset + 1] = line.y;
      positions[offset + 2] = line.z;
      positions[offset + 3] = line.x;
      positions[offset + 4] = line.y;
      positions[offset + 5] = line.z - line.length;
    });

    this.speedLineGeometry.attributes.position.needsUpdate = true;
  }

  resetSpeedLines() {
    this.speedLineData = [];

    for (let index = 0; index < WORLD.speedLineCount; index += 1) {
      const line = {};
      this.resetSpeedLine(line);
      this.speedLineData.push(line);
    }

    this.updateSpeedLines(0, 0, false);
  }

  resetSpeedLine(line, aheadOnly = false) {
    line.x = randomRange(-8.5, 8.5);
    line.y = randomRange(-4.6, 4.8);
    line.z = aheadOnly ? randomRange(WORLD.resetZMin, WORLD.resetZMax) : randomRange(WORLD.resetZMin, 8);
    line.length = randomRange(1.2, 3.6);
    line.speed = randomRange(0.95, 1.35);
  }

  createCloud() {
    const cloud = new THREE.Group();
    const puffCount = randomInt(3, 5);

    for (let index = 0; index < puffCount; index += 1) {
      const puff = new THREE.Mesh(
        this.shared.geometries.cloudPuff,
        index % 2 === 0 ? this.shared.materials.cloud : this.shared.materials.cloudShadow,
      );
      puff.position.set(
        randomRange(-0.8, 0.8),
        randomRange(-0.18, 0.25),
        randomRange(-0.25, 0.25),
      );
      puff.scale.set(
        randomRange(0.55, 1.25),
        randomRange(0.28, 0.62),
        randomRange(0.42, 0.85),
      );
      cloud.add(puff);
    }

    return cloud;
  }

  resetCloud(cloud, aheadOnly = false) {
    const side = Math.random() > 0.5 ? 1 : -1;
    cloud.position.set(
      side * randomRange(4.4, 10.5),
      randomRange(-2.8, 5.6),
      aheadOnly ? randomRange(WORLD.resetZMin, WORLD.resetZMax) : randomRange(WORLD.resetZMin, WORLD.recycleZ),
    );
    cloud.rotation.set(randomRange(-0.15, 0.15), randomRange(-0.5, 0.5), randomRange(-0.1, 0.1));
    cloud.scale.setScalar(randomRange(0.75, 2.2));
    cloud.userData.speed = randomRange(0.12, 0.3);
    cloud.userData.driftOffset = randomRange(-100, 100);
  }

  createIsland() {
    const island = new THREE.Group();

    const top = new THREE.Mesh(this.shared.geometries.islandTop, this.shared.materials.islandTop);
    top.position.y = 0.08;
    top.castShadow = true;
    island.add(top);

    const bottom = new THREE.Mesh(this.shared.geometries.islandBottom, this.shared.materials.islandBottom);
    bottom.position.y = -0.35;
    bottom.rotation.x = Math.PI;
    bottom.castShadow = true;
    island.add(bottom);

    return island;
  }

  resetIsland(island, aheadOnly = false) {
    const side = Math.random() > 0.5 ? 1 : -1;
    island.position.set(
      side * randomRange(7.5, 13.5),
      randomRange(-3.4, 2.4),
      aheadOnly ? randomRange(WORLD.resetZMin, WORLD.resetZMax) : randomRange(WORLD.resetZMin, WORLD.recycleZ),
    );
    island.rotation.set(randomRange(-0.22, 0.22), randomRange(0, Math.PI * 2), randomRange(-0.12, 0.12));
    island.scale.setScalar(randomRange(0.8, 1.8));
    island.userData.speed = randomRange(0.22, 0.38);
    island.userData.rotationSpeed = randomRange(-0.12, 0.12);
  }

  applyBiome(biome) {
    this.ambient.color.setHex(biome.ambientSky);
    this.ambient.groundColor.setHex(biome.ambientGround);
    this.sun.color.setHex(biome.sunLight);
    this.shared.materials.cloud.color.setHex(biome.cloud);
    this.shared.materials.cloudShadow.color.setHex(biome.cloudShadow);
    this.shared.materials.islandTop.color.setHex(biome.islandTop);
    this.shared.materials.islandBottom.color.setHex(biome.islandBottom);
    this.speedLineMaterial.color.setHex(biome.speedLine);
  }

  createSharedResources() {
    return {
      geometries: {
        cloudPuff: new THREE.SphereGeometry(1, 8, 6),
        islandTop: new THREE.CylinderGeometry(0.9, 1.2, 0.3, 7),
        islandBottom: new THREE.ConeGeometry(1.05, 1.05, 7),
      },
      materials: {
        cloud: new THREE.MeshStandardMaterial({
          color: COLORS.cloud,
          roughness: 0.95,
          metalness: 0,
          transparent: true,
          opacity: 0.9,
          flatShading: true,
        }),
        cloudShadow: new THREE.MeshStandardMaterial({
          color: COLORS.cloudShadow,
          roughness: 0.96,
          metalness: 0,
          transparent: true,
          opacity: 0.72,
          flatShading: true,
        }),
        islandTop: new THREE.MeshStandardMaterial({
          color: COLORS.obstacleMoss,
          roughness: 0.78,
          flatShading: true,
        }),
        islandBottom: new THREE.MeshStandardMaterial({
          color: COLORS.obstacleDark,
          roughness: 0.9,
          flatShading: true,
        }),
      },
    };
  }
}
