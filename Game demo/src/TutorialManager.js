import { BOSS, PROJECTILE, STORAGE_KEYS, TUTORIAL } from './constants.js';
import { CollisionSystem } from './CollisionSystem.js';
import { randomRange } from './utils/math.js';

// The teaching steps, in order. `complete`/`done` are the finale and aren't counted.
const STEP_ORDER = ['movement', 'crystal', 'obstacle', 'powerup', 'shooting', 'boss'];

// A fully playable, guided tutorial level. It reuses the real player, world, obstacle,
// collectible, powerup, projectile and boss systems — nothing here re-implements gameplay.
// Each step is a small state in a machine that watches the live systems for a success
// condition, then advances. The plane is always under the player's control.
export class TutorialManager {
  constructor(systems) {
    this.player = systems.player;
    this.world = systems.world;
    this.obstacles = systems.obstacles;
    this.collectibles = systems.collectibles;
    this.powerups = systems.powerups;
    this.projectiles = systems.projectiles;
    this.boss = systems.boss;
    this.audio = systems.audio;
    this.currency = systems.currency;
    this.input = systems.input;
    this.ui = systems.ui;
    this.storage = systems.storage;

    this.active = false;
    this.step = null;
    this.shootingEnabled = false;
    this.entity = null; // current scripted pickup/obstacle
    this.entityManager = null; // which manager owns `entity`, for clean release
    this.targets = []; // shooting-section targets
    this.checks = {};
    this.moveFlags = { left: false, right: false, up: false, down: false };
    this.powerupPhase = 'collect';
    this.transitionTimer = 0;
    this.nextStep = null;
    this.defeatTimer = 0;
    this.hint = null;
    this.elapsed = 0;
  }

  isActive() {
    return this.active;
  }

  isCompleted() {
    return this.storage.getString(STORAGE_KEYS.tutorialDone, 'false') === 'true';
  }

  markDone() {
    this.storage.setString(STORAGE_KEYS.tutorialDone, 'true');
  }

  // Begin the tutorial. Game is expected to have reset all systems beforehand.
  start() {
    this.active = true;
    this.shootingEnabled = false;
    this.entity = null;
    this.entityManager = null;
    this.targets = [];
    this.checks = {};
    this.powerupPhase = 'collect';
    this.transitionTimer = 0;
    this.nextStep = null;
    this.defeatTimer = 0;
    this.hint = null;
    this.elapsed = 0;
    this.goto('movement');
  }

  stop() {
    this.active = false;
    this.shootingEnabled = false;
    this.releaseEntity();
    this.releaseTargets();
    this.ui.setShootButtonVisible(false);
  }

  update(deltaTime) {
    if (!this.active) return;

    this.elapsed += deltaTime;
    const speed = TUTORIAL.scrollSpeed;

    // The plane is always player-controlled, except the closing victory climb.
    const movement = (this.step === 'complete') ? { x: 0, y: 1 } : this.input.getMovement();
    this.player.update(deltaTime, movement);
    this.player.setShieldActive(this.powerups.hasShield());
    this.world.update(deltaTime, speed, true);

    const playerSphere = this.player.getCollisionSphere();

    // Move scripted entities with the real systems — no random spawning during the tutorial.
    this.obstacles.update(deltaTime, speed, this.elapsed, false);
    this.collectibles.update(deltaTime, speed, this.elapsed, false);
    this.powerups.update(deltaTime, speed, this.elapsed, playerSphere, false);
    if (this.boss.isBusy()) {
      this.boss.update(deltaTime, speed, this.elapsed, this.player.group.position);
    }

    if (this.transitionTimer > 0) {
      this.transitionTimer -= deltaTime;
      if (this.transitionTimer <= 0) {
        this.goto(this.nextStep);
      }
      this.refreshBanner();
      return;
    }

    switch (this.step) {
      case 'movement': this.updateMovement(); break;
      case 'crystal': this.updateCrystal(playerSphere); break;
      case 'obstacle': this.updateObstacle(playerSphere); break;
      case 'powerup': this.updatePowerup(playerSphere); break;
      case 'shooting': this.updateShooting(); break;
      case 'boss': this.updateBoss(); break;
      case 'complete': this.updateComplete(deltaTime); break;
      default: break; // 'done' waits on the completion overlay
    }

    // Once finished, the completion overlay owns the screen — don't redraw the banner over it.
    if (this.step !== 'done') {
      this.refreshBanner();
    }
  }

  // Projectile hits are resolved by Game after projectiles move, reusing CollisionSystem.
  handleProjectiles(projectiles) {
    if (this.step === 'shooting') {
      projectiles.getActiveProjectiles().forEach((projectile) => {
        const target = this.targets.find((entry) => entry.active
          && CollisionSystem.sphereIntersectsSphere(projectile.getCollisionSphere(), entry.getCollisionSphere()));
        if (target) {
          projectiles.release(projectile);
          this.obstacles.release(target);
          this.audio.playBossHit();
        }
      });
      return;
    }

    if (this.step === 'boss' && this.boss.active) {
      const bossSphere = this.boss.getCollisionSphere();
      projectiles.getActiveProjectiles().forEach((projectile) => {
        if (CollisionSystem.sphereIntersectsSphere(projectile.getCollisionSphere(), bossSphere)) {
          projectiles.release(projectile);
          this.audio.playBossHit();
          if (this.boss.takeDamage(PROJECTILE.damage)) {
            this.beginBossDefeat();
          }
        }
      });
    }
  }

  // ---- Steps -------------------------------------------------------------

  updateMovement() {
    const move = this.input.getMovement();
    const threshold = TUTORIAL.moveThreshold;
    if (move.x < -threshold) this.moveFlags.left = true;
    if (move.x > threshold) this.moveFlags.right = true;
    if (move.y > threshold) this.moveFlags.up = true;
    if (move.y < -threshold) this.moveFlags.down = true;

    if (this.moveFlags.left && this.moveFlags.right && this.moveFlags.up && this.moveFlags.down) {
      this.queueAdvance('crystal');
    }
  }

  updateCrystal(playerSphere) {
    if (!this.entity || !this.entity.active) {
      this.setEntity(
        this.collectibles,
        this.collectibles.spawnAt(randomRange(-1.6, 1.6), randomRange(-0.5, 0.9), -26, TUTORIAL.crystalScale),
      );
    }

    if (this.collectibles.collect(playerSphere) > 0) {
      this.audio.playCrystalCollect();
      this.checks.crystal = true;
      this.entity = null;
      this.queueAdvance('obstacle');
    }
  }

  updateObstacle(playerSphere) {
    if (!this.entity || !this.entity.active) {
      this.setEntity(
        this.obstacles,
        this.obstacles.spawnAt(randomRange(-1.1, 1.1), randomRange(-0.6, 0.9), -24, {
          scale: TUTORIAL.obstacleScale,
          speedMultiplier: TUTORIAL.obstacleSpeedMultiplier,
        }),
      );
    }

    if (!this.entity) return;

    const obstacleSphere = this.entity.getCollisionSphere();
    if (CollisionSystem.sphereIntersectsSphere(playerSphere, obstacleSphere)) {
      // Gentle, non-lethal retry — release and respawn so the player can try the dodge again.
      this.obstacles.release(this.entity);
      this.entity = null;
      this.hint = 'Careful! Steer around the rock.';
    } else if (this.entity.group.position.z > playerSphere.center.z + 1.6) {
      this.obstacles.release(this.entity);
      this.entity = null;
      this.checks.obstacle = true;
      this.queueAdvance('powerup');
    }
  }

  updatePowerup(playerSphere) {
    if (this.powerupPhase === 'collect') {
      if (!this.powerups.hasShield() && (!this.entity || !this.entity.active)) {
        this.setEntity(
          this.powerups,
          this.powerups.spawnAt('shield', randomRange(-1, 1), randomRange(-0.4, 0.8), -24),
        );
      }

      // powerups.update() (called in update) auto-collects and activates the shield.
      if (this.powerups.hasShield()) {
        this.audio.playPowerupCollect('shield');
        this.audio.playShieldActivate();
        this.checks.collect = true;
        this.entity = null;
        this.powerupPhase = 'demo';
        this.hint = 'Shield up! Now fly INTO the rock — it absorbs one hit.';
      }
      return;
    }

    // Demo phase: a slow rock aimed at the plane shows shield absorption.
    if (!this.entity || !this.entity.active) {
      const position = this.player.group.position;
      this.setEntity(
        this.obstacles,
        this.obstacles.spawnAt(position.x, position.y, -19, { scale: 1, speedMultiplier: 0.5 }),
      );
    }

    if (!this.entity) return;

    if (CollisionSystem.sphereIntersectsSphere(playerSphere, this.entity.getCollisionSphere())) {
      this.powerups.consumeShield();
      this.player.setShieldActive(false);
      this.audio.playShieldAbsorb();
      this.checks.absorb = true;
      this.obstacles.release(this.entity);
      this.entity = null;
      this.queueAdvance('shooting');
    } else if (this.entity.group.position.z > playerSphere.center.z + 1.6) {
      // Missed the plane — respawn it aimed at the player again.
      this.obstacles.release(this.entity);
      this.entity = null;
    }
  }

  updateShooting() {
    if (this.targets.length > 0 && this.targets.every((target) => !target.active)) {
      this.targets = [];
      this.checks.targets = true;
      this.queueAdvance('boss');
    }
  }

  updateBoss() {
    // Damage + defeat are handled in handleProjectiles(); nothing to poll here.
  }

  updateComplete(deltaTime) {
    this.defeatTimer -= deltaTime;
    if (this.defeatTimer <= 0) {
      this.boss.finishDefeat();
      this.finish();
    }
  }

  // ---- Transitions -------------------------------------------------------

  beginBossDefeat() {
    this.boss.beginDefeat();
    this.projectiles.reset();
    this.shootingEnabled = false;
    this.ui.setShootButtonVisible(false);
    this.checks.boss = true;
    this.defeatTimer = BOSS.defeatDuration;
    this.audio.playBossDefeated();
    this.audio.playVictory();
    this.step = 'complete';
  }

  finish() {
    this.markDone();
    this.currency.awardBonus(TUTORIAL.bonusCrystals);
    this.step = 'done';
    this.shootingEnabled = false;
    this.ui.setShootButtonVisible(false);
    this.ui.updateBoss({ active: false });
    this.ui.showTutorialComplete({
      bonus: TUTORIAL.bonusCrystals,
      totalCrystals: this.currency.totalCrystals,
    });
    this.audio.playTutorialStep();
  }

  queueAdvance(nextStep) {
    this.nextStep = nextStep;
    this.transitionTimer = TUTORIAL.stepPauseDuration;
    this.hint = null;
    this.audio.playTutorialStep();
  }

  goto(step) {
    this.releaseEntity();
    this.releaseTargets();
    this.transitionTimer = 0;
    this.hint = null;
    this.step = step;

    if (step === 'movement') {
      this.moveFlags = { left: false, right: false, up: false, down: false };
    } else if (step === 'crystal') {
      this.checks.crystal = false;
    } else if (step === 'obstacle') {
      this.checks.obstacle = false;
    } else if (step === 'powerup') {
      this.powerupPhase = 'collect';
      this.checks.collect = false;
      this.checks.absorb = false;
    } else if (step === 'shooting') {
      this.spawnTargets();
      this.shootingEnabled = true;
      this.ui.setShootButtonVisible(true);
    } else if (step === 'boss') {
      this.boss.startTutorial(TUTORIAL.bossHealth, TUTORIAL.bossAttackInterval);
      this.audio.playBossAppear();
      this.shootingEnabled = true;
      this.ui.setShootButtonVisible(true);
    }
  }

  spawnTargets() {
    this.targets = [];
    const xs = [-2.3, 0, 2.3];
    xs.forEach((x, index) => {
      const target = this.obstacles.spawnAt(x, randomRange(-0.3, 0.7), -19 - index * 0.4, {
        scale: TUTORIAL.targetScale,
        speedMultiplier: 0, // stationary targets, easy to line up and shoot
        variant: 'spire',
      });
      if (target) this.targets.push(target);
    });
  }

  setEntity(manager, entity) {
    this.entity = entity;
    this.entityManager = entity ? manager : null;
  }

  releaseEntity() {
    if (this.entity && this.entityManager) {
      this.entityManager.release(this.entity);
    }
    this.entity = null;
    this.entityManager = null;
  }

  releaseTargets() {
    this.targets.forEach((target) => this.obstacles.release(target));
    this.targets = [];
  }

  // ---- Banner ------------------------------------------------------------

  refreshBanner() {
    const data = this.getBannerData();
    this.ui.setTutorialState(data);

    if (this.step === 'boss' || this.step === 'complete') {
      this.ui.updateBoss(this.boss.getStatus());
    } else {
      this.ui.updateBoss({ active: false });
    }
  }

  getBannerData() {
    const stepIndex = STEP_ORDER.indexOf(this.step);
    const base = { stepIndex: stepIndex >= 0 ? stepIndex + 1 : STEP_ORDER.length, stepCount: STEP_ORDER.length };

    if (this.transitionTimer > 0) {
      return { ...base, title: 'Nice!', instruction: 'Great — get ready for the next move…', checks: [] };
    }

    switch (this.step) {
      case 'movement':
        return {
          ...base,
          title: 'Move',
          instruction: 'Use WASD / arrow keys — or drag on touch — to fly in every direction.',
          checks: [
            { label: 'Left', done: this.moveFlags.left },
            { label: 'Right', done: this.moveFlags.right },
            { label: 'Up', done: this.moveFlags.up },
            { label: 'Down', done: this.moveFlags.down },
          ],
        };
      case 'crystal':
        return {
          ...base,
          title: 'Collect',
          instruction: this.hint || 'Fly through the golden crystal to collect it.',
          checks: [{ label: 'Crystal', done: !!this.checks.crystal }],
        };
      case 'obstacle':
        return {
          ...base,
          title: 'Dodge',
          instruction: this.hint || 'Steer around the rock — don’t touch it.',
          checks: [{ label: 'Dodged', done: !!this.checks.obstacle }],
        };
      case 'powerup':
        return {
          ...base,
          title: 'Powerup',
          instruction: this.hint || (this.powerupPhase === 'collect'
            ? 'Grab the glowing blue Shield powerup.'
            : 'Shield blocks one hit — fly into the rock!'),
          checks: [
            { label: 'Shield', done: !!this.checks.collect },
            { label: 'Absorb hit', done: !!this.checks.absorb },
          ],
        };
      case 'shooting': {
        const left = this.targets.filter((target) => target.active).length;
        return {
          ...base,
          title: 'Shoot',
          instruction: 'Click, right-click, Shift, or tap to fire. Destroy all targets!',
          checks: this.targets.map((target, index) => ({ label: `Target ${index + 1}`, done: !target.active })),
          note: left > 0 ? `${left} left` : 'All clear!',
        };
      }
      case 'boss':
        return {
          ...base,
          title: 'Boss',
          instruction: 'Blast the Sky Serpent and dodge its attacks. Drain its health bar!',
          checks: [{ label: 'Defeat boss', done: !!this.checks.boss }],
        };
      case 'complete':
      case 'done':
        return {
          ...base,
          stepIndex: STEP_ORDER.length,
          title: 'Victory!',
          instruction: 'Sky Serpent defeated. Tutorial complete!',
          checks: [],
        };
      default:
        return { ...base, title: 'Tutorial', instruction: '', checks: [] };
    }
  }
}
