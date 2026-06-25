import * as THREE from 'three';
import {
  BOSS,
  BIOMES,
  AUDIO,
  DIFFICULTY,
  DISTANCE,
  GAME_STATES,
  PROJECTILE,
  SCENE,
  SCORE,
  STORAGE_KEYS,
} from './constants.js';
import { AudioManager } from './AudioManager.js';
import { BiomeManager } from './BiomeManager.js';
import { BossManager } from './BossManager.js';
import { CollectibleManager } from './CollectibleManager.js';
import { CollisionSystem } from './CollisionSystem.js';
import { CurrencyManager } from './CurrencyManager.js';
import { CustomizationManager } from './CustomizationManager.js';
import { InputManager } from './InputManager.js';
import { MissionManager } from './MissionManager.js';
import { ObstacleManager } from './ObstacleManager.js';
import { Player } from './Player.js';
import { PowerupManager } from './PowerupManager.js';
import { ProjectileManager } from './ProjectileManager.js';
import { StorageManager } from './StorageManager.js';
import { TutorialManager } from './TutorialManager.js';
import { UIManager } from './UIManager.js';
import { World } from './World.js';
import { clamp, damp } from './utils/math.js';

const cameraTarget = new THREE.Vector3();
const desiredCameraPosition = new THREE.Vector3();
const lookAtTarget = new THREE.Vector3();

export class Game {
  constructor(rootElement) {
    this.rootElement = rootElement;
    this.storage = new StorageManager();
    this.state = GAME_STATES.START;
    this.elapsedTime = 0;
    this.distance = 0;
    this.score = 0;
    this.speed = DIFFICULTY.baseSpeed;
    this.bossSurvived = false;
    this.fireCooldown = 0;
    this.shootButtonHeld = false;
    this.bossDefeat = { active: false, timer: 0 };
    this.lastBossReward = 0;
    this.bossMissionCompleted = false;
    this.reducedVisualEffects = this.storage.getString(STORAGE_KEYS.reducedVisualEffects, 'false') === 'true';
    this.cameraShakeEnabled = this.storage.getString(STORAGE_KEYS.cameraShake, 'true') !== 'false';
    this.cameraShakeTimer = 0;
    this.cameraShakeIntensity = 0;
    this.bestScore = this.storage.getNumber(STORAGE_KEYS.bestScore, 0);
    this.bestDistance = this.storage.getNumber(STORAGE_KEYS.bestDistance, 0);

    this.update = this.update.bind(this);
    this.handleResize = this.handleResize.bind(this);
  }

  init() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xaedfff, SCENE.fogNear, SCENE.fogFar);

    this.camera = new THREE.PerspectiveCamera(
      SCENE.cameraFov,
      window.innerWidth / window.innerHeight,
      SCENE.cameraNear,
      SCENE.cameraFar,
    );
    this.camera.position.set(SCENE.cameraStart.x, SCENE.cameraStart.y, SCENE.cameraStart.z);
    this.camera.lookAt(SCENE.cameraLookAt.x, SCENE.cameraLookAt.y, SCENE.cameraLookAt.z);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, SCENE.pixelRatioLimit));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.className = 'game-canvas';
    this.rootElement.appendChild(this.renderer.domElement);

    this.clock = new THREE.Clock();
    this.currency = new CurrencyManager(this.storage);
    this.customization = new CustomizationManager(this.storage);
    this.missions = new MissionManager(this.storage);
    this.world = new World(this.scene);
    this.player = new Player(this.scene);
    this.obstacles = new ObstacleManager(this.scene);
    this.collectibles = new CollectibleManager(this.scene);
    this.powerups = new PowerupManager(this.scene);
    this.projectiles = new ProjectileManager(this.scene);
    this.boss = new BossManager(this.scene);
    this.biomes = new BiomeManager(this.scene, this.world, this.obstacles);
    this.input = new InputManager(this.rootElement);
    this.ui = new UIManager(this.rootElement, {
      showGameplayMissions: this.storage.getString(STORAGE_KEYS.showGameplayMissions, 'true') !== 'false',
    });
    this.audio = new AudioManager(this.storage);
    // Interactive tutorial drives the real systems — pass it the live managers, not copies.
    this.tutorial = new TutorialManager({
      player: this.player,
      world: this.world,
      obstacles: this.obstacles,
      collectibles: this.collectibles,
      powerups: this.powerups,
      projectiles: this.projectiles,
      boss: this.boss,
      audio: this.audio,
      currency: this.currency,
      input: this.input,
      ui: this.ui,
      storage: this.storage,
    });

    this.bindEvents();
    this.world.setReducedEffects(this.reducedVisualEffects);
    this.applyCustomization();
    this.resetSession();
    this.setState(GAME_STATES.START);

    // First-time players drop straight into the playable tutorial.
    if (!this.tutorial.isCompleted()) {
      this.startTutorial();
    }

    window.addEventListener('resize', this.handleResize);
    this.input.init();
    this.renderer.setAnimationLoop(this.update);
  }

  bindEvents() {
    this.ui.onStart(() => this.startGame());
    this.ui.onRestart(() => this.startGame());
    this.ui.onMainMenu(() => this.returnToMainMenu());
    this.ui.onPause(() => this.togglePause());
    this.ui.onResume(() => this.togglePause());
    this.ui.onShop(() => this.openShop());
    this.ui.onShopBuy((type, id) => this.handleShopPurchase(type, id));
    this.ui.onShopEquip((type, id) => this.handleShopEquip(type, id));
    this.ui.onShopReset(() => this.resetProgress());
    this.ui.onShopClose(() => this.ui.closeShop());
    this.ui.onMissionsToggle(() => this.toggleGameplayMissions());
    this.ui.onSettings(() => this.openSettings());
    this.ui.onSettingsClose(() => this.ui.closeSettings());
    this.ui.onSettingsAudioChange((type, value) => this.handleAudioSetting(type, value));
    this.ui.onSettingsToggle((type, checked) => this.handleSettingsToggle(type, checked));
    this.ui.onSettingsAudioTest(() => this.testAudio());
    this.ui.onSettingsReset(() => this.resetProgress());
    this.ui.onTutorial(() => this.startTutorial());
    this.ui.onTutorialSkip(() => this.skipTutorial());
    this.ui.onVictoryContinue(() => this.continueAfterVictory());
    this.ui.onUIClick(() => {
      this.audio.unlock();
      this.audio.playUIClick();
    });
    this.ui.onUIHover(() => this.audio.playUIHover());
    this.ui.onShoot(
      () => {
        this.shootButtonHeld = true;
        this.requestShoot();
      },
      () => {
        this.shootButtonHeld = false;
      },
    );
    this.input.on('start', () => this.handleStartRequest());
    this.input.on('pause', () => this.togglePause());
    this.input.on('togglemissions', () => this.toggleGameplayMissions());
    this.input.on('restart', () => this.handleRestartRequest());
    this.input.on('mainmenu', () => this.handleMainMenuRequest());
    this.input.on('shoot', () => this.requestShoot());
    this.input.on('pointerchange', (pointer) => this.ui.setJoystick(pointer.active, pointer));
  }

  update() {
    const deltaTime = Math.min(this.clock.getDelta(), 0.034);

    if (this.state === GAME_STATES.PLAYING) {
      this.updatePlaying(deltaTime);
    } else if (this.state === GAME_STATES.TUTORIAL) {
      this.updateTutorial(deltaTime);
    } else {
      this.player.update(deltaTime, { x: 0, y: 0 });
      this.player.setShieldActive(false);
      this.world.update(deltaTime, DIFFICULTY.baseSpeed, false);
      this.boss.update(deltaTime, DIFFICULTY.baseSpeed, this.elapsedTime);
      this.updateCamera(deltaTime);
    }

    this.renderer.render(this.scene, this.camera);
  }

  updatePlaying(deltaTime) {
    // While the boss death/celebration animation plays, run a safe scripted sequence instead.
    if (this.bossDefeat.active) {
      this.updateBossDefeat(deltaTime);
      return;
    }

    this.fireCooldown = Math.max(0, this.fireCooldown - deltaTime);

    this.elapsedTime += deltaTime;
    this.speed = clamp(
      DIFFICULTY.baseSpeed + this.elapsedTime * DIFFICULTY.speedGrowthPerSecond,
      DIFFICULTY.baseSpeed,
      DIFFICULTY.maxSpeed,
    );

    const effectiveSpeed = this.speed * this.powerups.getSpeedMultiplier();
    this.distance += effectiveSpeed * DISTANCE.metersPerWorldUnit * deltaTime;

    const biomeChange = this.biomes.update(this.distance, deltaTime, {
      locked: (BIOMES.disableDuringBoss && this.boss.active)
        || (BIOMES.disableDuringCelebration && this.bossDefeat.active),
    });
    if (biomeChange) {
      this.audio.playBiomeTransition();
      this.ui.showBiomePopup(biomeChange);
    }

    if (this.boss.tryStart(this.distance)) {
      this.audio.playBossAppear();
      this.ui.showBiomePopup({ name: 'Sky Serpent Incoming' });
    }

    const movement = this.input.getMovement();
    this.player.update(deltaTime, movement);

    let playerSphere = this.player.getCollisionSphere();
    const powerupsCollected = this.powerups.update(
      deltaTime,
      effectiveSpeed,
      this.elapsedTime,
      playerSphere,
      true,
    );

    powerupsCollected.forEach((type) => {
      this.audio.playPowerupCollect(type);
      if (type === 'shield') {
        this.audio.playShieldActivate();
      }
    });

    const magnet = this.powerups.getMagnetSettings();
    if (magnet) {
      this.collectibles.attractTo(this.player.group.position, magnet.radius, magnet.strength, deltaTime);
    }

    this.world.update(deltaTime, effectiveSpeed, true);
    this.obstacles.update(deltaTime, effectiveSpeed, this.elapsedTime, !this.boss.active);
    this.collectibles.update(deltaTime, effectiveSpeed, this.elapsedTime);

    // Continuous fire while a fire source is held (mouse button, Shift, or mobile button).
    if (this.input.isFiring() || this.shootButtonHeld) {
      this.requestShoot();
    }
    this.projectiles.update(deltaTime);

    this.boss.update(deltaTime, effectiveSpeed, this.elapsedTime, this.player.group.position);
    this.handleProjectileBossCollisions();

    // Killing the boss this frame kicks off the defeat sequence; skip lethal collision checks.
    if (this.bossDefeat.active) {
      this.updateCamera(deltaTime);
      return;
    }

    playerSphere = this.player.getCollisionSphere();
    this.handleCollections(playerSphere);

    if (this.handleCollisions(playerSphere)) {
      return;
    }

    this.score += SCORE.timeRate * deltaTime * (this.speed / DIFFICULTY.baseSpeed);
    this.handleMissionProgress();
    this.player.setShieldActive(this.powerups.hasShield());
    this.refreshRuntimeUI();
    this.updateCamera(deltaTime);
  }

  // Pooled, cooldown-gated weapon. Fires during live gameplay and the tutorial's shooting/boss
  // steps — never on menus, pause, or non-shooting tutorial steps.
  requestShoot() {
    const canShoot = (this.state === GAME_STATES.PLAYING && !this.bossDefeat.active)
      || (this.state === GAME_STATES.TUTORIAL && this.tutorial.shootingEnabled);
    if (!canShoot) return;
    if (this.fireCooldown > 0) return;

    this.fireCooldown = PROJECTILE.fireCooldown;
    this.projectiles.spawn(this.player.getFireOrigin(), this.player.getForwardDirection());
    this.audio.playShoot();
  }

  handleProjectileBossCollisions() {
    if (!this.boss.active) return;

    const bossSphere = this.boss.getCollisionSphere();
    const projectiles = this.projectiles.getActiveProjectiles();

    for (let index = 0; index < projectiles.length; index += 1) {
      const projectile = projectiles[index];
      if (!CollisionSystem.sphereIntersectsSphere(projectile.getCollisionSphere(), bossSphere)) {
        continue;
      }

      this.projectiles.release(projectile);
      const defeated = this.boss.takeDamage(PROJECTILE.damage);
      this.audio.playBossHit();
      this.addCameraShake(0.06, 0.035);

      if (defeated) {
        this.startBossDefeat();
        break;
      }
    }
  }

  startBossDefeat() {
    this.boss.beginDefeat();
    this.projectiles.reset();
    this.bossDefeat.active = true;
    this.bossDefeat.timer = BOSS.defeatDuration;

    // Reward + mission completion happen now so the victory screen can report them.
    this.bossSurvived = true;
    this.lastBossReward = BOSS.reward;
    this.currency.awardBonus(BOSS.reward);
    this.handleMissionProgress();
    this.bossMissionCompleted = Boolean(
      this.missions.getMissions().find((mission) => mission.type === 'boss')?.completed,
    );

    this.audio.playBossDefeated();
    this.audio.playVictory();
    this.ui.showBiomePopup({ name: 'Sky Serpent Defeated!' });
    this.ui.updateBoss(this.boss.getStatus());
    this.bestScore = Math.max(this.bestScore, Math.floor(this.score));
    this.bestDistance = Math.max(this.bestDistance, Math.floor(this.distance));
  }

  updateBossDefeat(deltaTime) {
    this.bossDefeat.timer -= deltaTime;

    // The plane soars upward in a short victory climb while the boss breaks apart.
    const idleSpeed = this.speed * 0.6;
    this.player.update(deltaTime, { x: 0, y: 1 });
    this.player.setShieldActive(false);
    this.world.update(deltaTime, idleSpeed, true);
    this.obstacles.update(deltaTime, idleSpeed, this.elapsedTime, false);
    this.collectibles.update(deltaTime, idleSpeed, this.elapsedTime);
    this.projectiles.update(deltaTime);
    this.boss.update(deltaTime, idleSpeed, this.elapsedTime);
    this.updateCamera(deltaTime);

    if (this.bossDefeat.timer <= 0) {
      this.finishBossDefeat();
    }
  }

  finishBossDefeat() {
    this.bossDefeat.active = false;
    this.boss.finishDefeat();
    this.projectiles.reset();
    this.ui.updateBoss(this.boss.getStatus());

    this.state = GAME_STATES.VICTORY;
    this.ui.showVictory({
      crystalsEarned: this.lastBossReward,
      totalCrystals: this.currency.totalCrystals,
      missionCompleted: this.bossMissionCompleted,
    });
  }

  continueAfterVictory() {
    if (this.state !== GAME_STATES.VICTORY) return;

    this.clock.getDelta(); // discard the paused interval so the run resumes smoothly
    this.setState(GAME_STATES.PLAYING);
    this.refreshRuntimeUI();
  }

  startTutorial() {
    this.audio.unlock();
    this.audio.startMusic();
    this.ui.closeShop();
    this.ui.closeSettings();
    this.resetSession();
    this.setState(GAME_STATES.TUTORIAL);
    this.tutorial.start();
  }

  skipTutorial() {
    this.tutorial.markDone();
    this.returnToMainMenu();
  }

  updateTutorial(deltaTime) {
    this.fireCooldown = Math.max(0, this.fireCooldown - deltaTime);
    this.tutorial.update(deltaTime);

    if (this.tutorial.shootingEnabled && (this.input.isFiring() || this.shootButtonHeld)) {
      this.requestShoot();
    }

    this.projectiles.update(deltaTime);
    this.tutorial.handleProjectiles(this.projectiles);
    this.updateCamera(deltaTime);
  }

  handleCollections(playerSphere) {
    const collectedCrystals = this.collectibles.collect(playerSphere);
    if (collectedCrystals <= 0) return;

    this.currency.collectCrystals(collectedCrystals);
    this.score += collectedCrystals * SCORE.ringBonus;
    this.audio.playCrystalCollect();
  }

  handleCollisions(playerSphere) {
    const obstacleHit = CollisionSystem.firstSphereHit(playerSphere, this.obstacles.getActiveObstacles());
    const bossHit = this.boss.checkCollision(playerSphere);

    if (!obstacleHit && !bossHit) {
      return false;
    }

    if (this.powerups.consumeShield()) {
      if (obstacleHit) {
        this.obstacles.release(obstacleHit);
      }

      if (bossHit) {
        this.boss.releaseHazard(bossHit);
      }

      this.player.setShieldActive(false);
      this.audio.playShieldAbsorb();
      this.addCameraShake(0.16, 0.08);
      return false;
    }

    this.endGame();
    return true;
  }

  handleMissionProgress() {
    const completedMissions = this.missions.update({
      elapsedTime: this.elapsedTime,
      distance: this.distance,
      runCrystals: this.currency.runCrystals,
      powerupsUsed: this.powerups.usedThisRun,
      bossSurvived: this.bossSurvived,
    });

    completedMissions.forEach((mission) => {
      this.currency.awardBonus(mission.reward);
      this.audio.playMissionComplete();
      this.ui.showBiomePopup({ name: `Mission Complete +${mission.reward}` });
    });
  }

  refreshRuntimeUI() {
    this.ui.updateHUD({
      score: this.score,
      distance: this.distance,
      runCrystals: this.currency.runCrystals,
      totalCrystals: this.currency.totalCrystals,
      biome: this.biomes.getCurrentBiome(),
    });
    this.ui.updatePowerups(this.powerups.getActiveEffects());
    this.ui.updateBoss(this.boss.getStatus());
    this.ui.updateMissions(this.missions.getMissions());
    this.ui.updateBestStats({
      bestScore: this.bestScore,
      bestDistance: this.bestDistance,
      totalCrystals: this.currency.totalCrystals,
    });
    this.ui.refreshShop(this.getShopData());
    if (this.ui.isSettingsOpen()) {
      this.ui.updateSettings(this.getSettingsData());
    }
  }

  updateCamera(deltaTime) {
    this.cameraShakeTimer = Math.max(0, this.cameraShakeTimer - deltaTime);
    if (this.cameraShakeTimer === 0) {
      this.cameraShakeIntensity = 0;
    }
    cameraTarget.copy(this.player.group.position);
    desiredCameraPosition.set(
      cameraTarget.x * 0.18,
      SCENE.cameraStart.y + cameraTarget.y * 0.13,
      SCENE.cameraStart.z,
    );

    if (this.cameraShakeEnabled && this.cameraShakeTimer > 0 && !this.reducedVisualEffects) {
      const strength = this.cameraShakeIntensity * (this.cameraShakeTimer / 0.18);
      desiredCameraPosition.x += Math.sin(this.elapsedTime * 88) * strength;
      desiredCameraPosition.y += Math.cos(this.elapsedTime * 71) * strength;
    }

    this.camera.position.x = damp(this.camera.position.x, desiredCameraPosition.x, 4.5, deltaTime);
    this.camera.position.y = damp(this.camera.position.y, desiredCameraPosition.y, 4.5, deltaTime);
    this.camera.position.z = damp(this.camera.position.z, desiredCameraPosition.z, 4.5, deltaTime);

    lookAtTarget.set(cameraTarget.x * 0.22, cameraTarget.y * 0.2, SCENE.cameraLookAt.z);
    this.camera.lookAt(lookAtTarget);
  }

  addCameraShake(duration, intensity) {
    if (!this.cameraShakeEnabled || this.reducedVisualEffects) return;

    this.cameraShakeTimer = Math.max(this.cameraShakeTimer, duration);
    this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, intensity);
  }

  startGame() {
    this.audio.unlock();
    this.audio.startMusic();
    this.audio.playStart();
    this.tutorial.stop();
    this.ui.closeShop();
    this.ui.closeSettings();
    this.resetSession();
    this.setState(GAME_STATES.PLAYING);
  }

  resetSession() {
    this.elapsedTime = 0;
    this.distance = 0;
    this.score = 0;
    this.speed = DIFFICULTY.baseSpeed;
    this.bossSurvived = false;
    this.fireCooldown = 0;
    this.shootButtonHeld = false;
    this.bossDefeat.active = false;
    this.bossDefeat.timer = 0;
    this.cameraShakeTimer = 0;
    this.cameraShakeIntensity = 0;
    this.bossMissionCompleted = false;
    this.lastBossReward = 0;
    this.currency.resetRun();
    this.missions.resetRun();
    this.player?.reset();
    this.player?.setShieldActive(false);
    this.world?.reset();
    this.obstacles?.reset();
    this.collectibles?.reset();
    this.powerups?.reset();
    this.projectiles?.reset();
    this.boss?.reset();
    this.biomes?.reset();
    this.applyCustomization();
    this.refreshRuntimeUI();
    this.clock?.getDelta();
  }

  // True when a modal surface owns input — R/M/Space must not reach the game.
  // The tutorial is its own state, so the pause/game-over shortcuts already can't fire there.
  isOverlayBlocking() {
    return this.ui.isShopOpen() || this.ui.isSettingsOpen();
  }

  handleStartRequest() {
    if (this.isOverlayBlocking()) return;

    if (this.state === GAME_STATES.START || this.state === GAME_STATES.GAME_OVER) {
      this.startGame();
      return;
    }

    if (this.state === GAME_STATES.PAUSED) {
      this.togglePause();
    }
  }

  togglePause() {
    if (this.state === GAME_STATES.PLAYING) {
      this.setState(GAME_STATES.PAUSED);
      this.refreshRuntimeUI();
      return;
    }

    if (this.state === GAME_STATES.PAUSED) {
      this.clock.getDelta();
      this.setState(GAME_STATES.PLAYING);
    }
  }

  // R shortcut: restart from the pause or game-over screen (ignored mid-run and behind overlays).
  handleRestartRequest() {
    if (this.isOverlayBlocking()) return;
    if (this.state !== GAME_STATES.PAUSED && this.state !== GAME_STATES.GAME_OVER) return;

    this.startGame();
  }

  // M shortcut: return to the main menu from the pause or game-over screen.
  handleMainMenuRequest() {
    if (this.isOverlayBlocking()) return;
    if (this.state !== GAME_STATES.PAUSED && this.state !== GAME_STATES.GAME_OVER) return;

    this.returnToMainMenu();
  }

  toggleGameplayMissions() {
    if (this.state !== GAME_STATES.PLAYING) return;

    const isVisible = this.ui.toggleGameplayMissions();
    this.storage.setString(STORAGE_KEYS.showGameplayMissions, String(isVisible));
  }

  returnToMainMenu() {
    this.tutorial.stop();
    this.ui.closeShop();
    this.ui.closeSettings();
    this.resetSession();
    this.refreshRuntimeUI();
    this.setState(GAME_STATES.START);
  }

  endGame() {
    if (this.state !== GAME_STATES.PLAYING || this.bossDefeat.active) return;

    this.audio.playCrash();
    this.addCameraShake(0.18, 0.12);
    this.currency.awardEndBonus(this.score, this.distance);
    this.bestScore = Math.max(this.bestScore, Math.floor(this.score));
    this.bestDistance = Math.max(this.bestDistance, Math.floor(this.distance));
    this.storage.setNumber(STORAGE_KEYS.bestScore, this.bestScore);
    this.storage.setNumber(STORAGE_KEYS.bestDistance, this.bestDistance);
    this.ui.updateBestStats({
      bestScore: this.bestScore,
      bestDistance: this.bestDistance,
      totalCrystals: this.currency.totalCrystals,
    });
    this.ui.showGameOver({
      score: this.score,
      bestScore: this.bestScore,
      distance: this.distance,
      bestDistance: this.bestDistance,
      crystalsEarned: this.currency.getRunEarned(),
      totalCrystals: this.currency.totalCrystals,
    });
    this.state = GAME_STATES.GAME_OVER;
  }

  openShop() {
    this.ui.closeSettings();
    this.ui.openShop(this.getShopData());
  }

  openSettings() {
    this.ui.closeShop();
    this.ui.openSettings(this.getSettingsData());
  }

  handleAudioSetting(type, value) {
    if (type === 'music') {
      this.audio.setMusicVolume(value);
      this.audio.startMusic();
    }

    if (type === 'sfx') {
      this.audio.setSfxVolume(value);
    }

    this.ui.updateSettings(this.getSettingsData());
  }

  handleSettingsToggle(type, checked) {
    if (type === 'muted') {
      this.audio.setMuted(checked);
      if (!checked) {
        this.audio.startMusic();
      }
    }

    if (type === 'missions') {
      this.ui.setGameplayMissionsVisible(checked);
      this.storage.setString(STORAGE_KEYS.showGameplayMissions, String(checked));
    }

    if (type === 'reduced-effects') {
      this.reducedVisualEffects = Boolean(checked);
      this.storage.setString(STORAGE_KEYS.reducedVisualEffects, String(this.reducedVisualEffects));
      this.world.setReducedEffects(this.reducedVisualEffects);
    }

    if (type === 'camera-shake') {
      this.cameraShakeEnabled = Boolean(checked);
      this.storage.setString(STORAGE_KEYS.cameraShake, String(this.cameraShakeEnabled));
      if (!this.cameraShakeEnabled) {
        this.cameraShakeTimer = 0;
        this.cameraShakeIntensity = 0;
      }
    }

    this.ui.updateSettings(this.getSettingsData());
  }

  testAudio() {
    this.audio.unlock();

    if (this.audio.sfxVolume <= 0) {
      this.audio.setSfxVolume(AUDIO.defaultSfxVolume);
    }

    if (this.audio.muted) {
      this.audio.setMuted(false);
    }

    this.audio.playUIClick();
    this.audio.playMissionComplete();
    this.ui.updateSettings(this.getSettingsData());
  }

  handleShopPurchase(type, id) {
    const result = this.customization.purchase(type, id, this.currency);
    this.applyCustomization();
    this.refreshRuntimeUI();
    this.ui.showShopMessage(result.message);
  }

  handleShopEquip(type, id) {
    const result = this.customization.equip(type, id);
    this.applyCustomization();
    this.refreshRuntimeUI();
    this.ui.showShopMessage(result.message);
  }

  resetProgress() {
    this.storage.resetProgress();
    this.bestScore = 0;
    this.bestDistance = 0;
    this.currency.resetAll();
    this.customization.resetAll();
    this.missions.resetAll();
    this.applyCustomization();
    this.refreshRuntimeUI();
    this.ui.showShopMessage('Progress reset.');
    this.ui.updateSettings(this.getSettingsData());
  }

  getShopData() {
    return {
      skins: this.customization.getSkins(),
      trails: this.customization.getTrails(),
      totalCrystals: this.currency.totalCrystals,
    };
  }

  getSettingsData() {
    return {
      ...this.audio.getSettings(),
      showGameplayMissions: this.ui.gameplayMissionsVisible,
      reducedVisualEffects: this.reducedVisualEffects,
      cameraShake: this.cameraShakeEnabled,
    };
  }

  applyCustomization() {
    if (!this.player || !this.customization) return;

    this.player.applySkin(this.customization.getEquippedSkin());
    this.player.applyTrail(this.customization.getEquippedTrail());
  }

  setState(state) {
    this.state = state;
    this.ui.setState(state);
  }

  handleResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, SCENE.pixelRatioLimit));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  destroy() {
    window.removeEventListener('resize', this.handleResize);
    this.renderer.setAnimationLoop(null);
    this.input.destroy();
    this.player.dispose();
    this.world.dispose();
    this.obstacles.dispose();
    this.collectibles.dispose();
    this.powerups.dispose();
    this.projectiles.dispose();
    this.boss.dispose();
    this.audio.stopMusic();
    this.renderer.dispose();
  }
}
