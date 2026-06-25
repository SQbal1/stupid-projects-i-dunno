import * as THREE from 'three';
import { BIOMES } from './constants.js';
import { clamp } from './utils/math.js';

const colorA = new THREE.Color();
const colorB = new THREE.Color();
const colorMixed = new THREE.Color();

export class BiomeManager {
  constructor(scene, world, obstacleManager) {
    this.scene = scene;
    this.world = world;
    this.obstacleManager = obstacleManager;
    this.currentIndex = -1;
    this.currentBiome = BIOMES.list[0];
    this.previousBiome = BIOMES.list[0];
    this.targetBiome = BIOMES.list[0];
    this.transitionElapsed = 0;
    this.timeSinceChange = BIOMES.minTimeBetweenChanges;
    this.transitioning = false;
  }

  reset() {
    this.currentIndex = 0;
    this.currentBiome = BIOMES.list[0];
    this.previousBiome = this.currentBiome;
    this.targetBiome = this.currentBiome;
    this.transitionElapsed = 0;
    this.timeSinceChange = BIOMES.minTimeBetweenChanges;
    this.transitioning = false;
    this.applyBiome(this.currentBiome);
    return this.currentBiome;
  }

  update(distance, deltaTime = 0, options = {}) {
    this.timeSinceChange += deltaTime;
    this.updateTransition(deltaTime);

    if (options.locked || this.timeSinceChange < BIOMES.minTimeBetweenChanges) {
      return null;
    }

    const biomeIndex = Math.floor(distance / BIOMES.intervalDistance) % BIOMES.list.length;

    if (biomeIndex === this.currentIndex) {
      return null;
    }

    this.previousBiome = this.currentBiome;
    this.currentIndex = biomeIndex;
    this.targetBiome = BIOMES.list[biomeIndex];
    this.currentBiome = this.targetBiome;
    this.transitionElapsed = 0;
    this.timeSinceChange = 0;
    this.transitioning = true;
    return this.currentBiome;
  }

  getCurrentBiome() {
    return this.currentBiome;
  }

  applyBiome(biome) {
    if (this.scene.fog) {
      this.scene.fog.color.setHex(biome.fog);
    }

    this.world.applyBiome(biome);
    this.obstacleManager.applyBiome(biome);
    document.body.style.background = [
      `radial-gradient(circle at 72% 18%, ${biome.sun}, transparent 22%)`,
      `linear-gradient(180deg, ${biome.skyTop} 0%, ${biome.skyMid} 54%, ${biome.skyBottom} 100%)`,
    ].join(',');
  }

  updateTransition(deltaTime) {
    if (!this.transitioning) return;

    this.transitionElapsed += deltaTime;
    const t = clamp(this.transitionElapsed / BIOMES.transitionDuration, 0, 1);
    const eased = t * t * (3 - 2 * t);
    const biome = this.mixBiomes(this.previousBiome, this.targetBiome, eased);
    this.applyBiome(biome);

    if (t >= 1) {
      this.transitioning = false;
      this.applyBiome(this.targetBiome);
    }
  }

  mixBiomes(from, to, t) {
    return {
      ...to,
      skyTop: this.mixCssColor(from.skyTop, to.skyTop, t),
      skyMid: this.mixCssColor(from.skyMid, to.skyMid, t),
      skyBottom: this.mixCssColor(from.skyBottom, to.skyBottom, t),
      fog: this.mixHex(from.fog, to.fog, t),
      ambientSky: this.mixHex(from.ambientSky, to.ambientSky, t),
      ambientGround: this.mixHex(from.ambientGround, to.ambientGround, t),
      sunLight: this.mixHex(from.sunLight, to.sunLight, t),
      cloud: this.mixHex(from.cloud, to.cloud, t),
      cloudShadow: this.mixHex(from.cloudShadow, to.cloudShadow, t),
      islandTop: this.mixHex(from.islandTop, to.islandTop, t),
      islandBottom: this.mixHex(from.islandBottom, to.islandBottom, t),
      obstacle: this.mixHex(from.obstacle, to.obstacle, t),
      obstacleDark: this.mixHex(from.obstacleDark, to.obstacleDark, t),
      obstacleMoss: this.mixHex(from.obstacleMoss, to.obstacleMoss, t),
      speedLine: this.mixHex(from.speedLine, to.speedLine, t),
    };
  }

  mixHex(from, to, t) {
    colorA.setHex(from);
    colorB.setHex(to);
    colorMixed.copy(colorA).lerp(colorB, t);
    return colorMixed.getHex();
  }

  mixCssColor(from, to, t) {
    colorA.set(from);
    colorB.set(to);
    colorMixed.copy(colorA).lerp(colorB, t);
    return `#${colorMixed.getHexString()}`;
  }
}
