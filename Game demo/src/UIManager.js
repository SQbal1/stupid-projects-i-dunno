import { GAME_STATES, UI_SETTINGS } from './constants.js';
import { ShopUI } from './ShopUI.js';

export class UIManager {
  constructor(rootElement, { showGameplayMissions = true } = {}) {
    this.rootElement = rootElement;
    this.callbacks = {
      start: null,
      restart: null,
      pause: null,
      resume: null,
      mainMenu: null,
      shop: null,
      shopBuy: null,
      shopEquip: null,
      shopReset: null,
      shopClose: null,
      missionsToggle: null,
      settings: null,
      settingsClose: null,
      settingsAudioChange: null,
      settingsToggle: null,
      settingsAudioTest: null,
      settingsReset: null,
      tutorial: null,
      tutorialSkip: null,
      victoryContinue: null,
      shootStart: null,
      shootStop: null,
      uiClick: null,
      uiHover: null,
    };
    this.gameplayMissionsVisible = showGameplayMissions;
    this.biomePopupTimer = null;
    this.createUI();
    this.setGameplayMissionsVisible(this.gameplayMissionsVisible);
  }

  onStart(callback) {
    this.callbacks.start = callback;
  }

  onRestart(callback) {
    this.callbacks.restart = callback;
  }

  onPause(callback) {
    this.callbacks.pause = callback;
  }

  onResume(callback) {
    this.callbacks.resume = callback;
  }

  onMainMenu(callback) {
    this.callbacks.mainMenu = callback;
  }

  onShop(callback) {
    this.callbacks.shop = callback;
  }

  onShopBuy(callback) {
    this.callbacks.shopBuy = callback;
  }

  onShopEquip(callback) {
    this.callbacks.shopEquip = callback;
  }

  onShopReset(callback) {
    this.callbacks.shopReset = callback;
  }

  onShopClose(callback) {
    this.callbacks.shopClose = callback;
  }

  onMissionsToggle(callback) {
    this.callbacks.missionsToggle = callback;
  }

  onSettings(callback) {
    this.callbacks.settings = callback;
  }

  onSettingsClose(callback) {
    this.callbacks.settingsClose = callback;
  }

  onSettingsAudioChange(callback) {
    this.callbacks.settingsAudioChange = callback;
  }

  onSettingsToggle(callback) {
    this.callbacks.settingsToggle = callback;
  }

  onSettingsAudioTest(callback) {
    this.callbacks.settingsAudioTest = callback;
  }

  onSettingsReset(callback) {
    this.callbacks.settingsReset = callback;
  }

  onTutorial(callback) {
    this.callbacks.tutorial = callback;
  }

  onTutorialSkip(callback) {
    this.callbacks.tutorialSkip = callback;
  }

  onVictoryContinue(callback) {
    this.callbacks.victoryContinue = callback;
  }

  onShoot(start, stop) {
    this.callbacks.shootStart = start;
    this.callbacks.shootStop = stop;
  }

  onUIClick(callback) {
    this.callbacks.uiClick = callback;
  }

  onUIHover(callback) {
    this.callbacks.uiHover = callback;
  }

  setState(state) {
    this.rootElement.dataset.state = state;
    this.startOverlay.hidden = state !== GAME_STATES.START;
    this.pauseOverlay.hidden = state !== GAME_STATES.PAUSED;
    this.gameOverOverlay.hidden = state !== GAME_STATES.GAME_OVER;
    this.victoryOverlay.hidden = state !== GAME_STATES.VICTORY;
    this.tutorialBanner.hidden = state !== GAME_STATES.TUTORIAL;
    this.tutorialComplete.hidden = true; // re-shown by showTutorialComplete() at the finale
    this.pauseButton.hidden = state !== GAME_STATES.PLAYING;

    if (state !== GAME_STATES.TUTORIAL) {
      this.setShootButtonVisible(false);
    }
  }

  isShopOpen() {
    return !this.shop.panel.hidden;
  }

  isSettingsOpen() {
    return !this.settingsPanel.hidden;
  }

  // ---- Interactive tutorial UI ----
  setTutorialState({ stepIndex, stepCount, title, instruction, checks = [], note = '' }) {
    this.tutorialBanner.hidden = false;
    this.tutorialComplete.hidden = true;
    this.tutorialStep.textContent = `Step ${stepIndex}/${stepCount}`;
    this.tutorialTitle.textContent = title;
    this.tutorialInstruction.textContent = instruction;
    this.tutorialNote.textContent = note;
    this.tutorialNote.hidden = !note;
    this.tutorialChecks.innerHTML = checks
      .map((check) => `<span class="tutorial-check ${check.done ? 'done' : ''}">${check.done ? '✓' : '○'} ${check.label}</span>`)
      .join('');
  }

  showTutorialComplete({ bonus, totalCrystals }) {
    this.tutorialBanner.hidden = true;
    this.tutorialComplete.hidden = false;
    this.tutorialCompleteBonus.textContent = `+${Math.floor(bonus).toLocaleString()}`;
    this.tutorialCompleteTotal.textContent = Math.floor(totalCrystals).toLocaleString();
  }

  setShootButtonVisible(visible) {
    this.rootElement.classList.toggle('can-shoot', Boolean(visible));
  }

  updateHUD({ score, distance, runCrystals, totalCrystals, biome }) {
    this.scoreValue.textContent = Math.floor(score).toLocaleString();
    this.distanceValue.textContent = `${Math.floor(distance).toLocaleString()}m`;
    this.runCrystalValue.textContent = Math.floor(runCrystals).toLocaleString();
    this.totalCrystalValue.textContent = Math.floor(totalCrystals).toLocaleString();
    this.biomeValue.textContent = biome?.name || 'Cloud Kingdom';
  }

  updateBestStats({ bestScore, bestDistance, totalCrystals }) {
    this.bestScoreStart.textContent = Math.floor(bestScore).toLocaleString();
    this.bestDistanceStart.textContent = `${Math.floor(bestDistance).toLocaleString()}m`;
    this.totalStart.textContent = Math.floor(totalCrystals).toLocaleString();
  }

  updateMissions(missions) {
    const missionMarkup = this.renderMissionList(missions);
    this.startMissions.innerHTML = missionMarkup;
    this.pauseMissions.innerHTML = missionMarkup;
    this.missionFeed.innerHTML = this.renderMissionList(missions, true);
  }

  toggleGameplayMissions() {
    this.setGameplayMissionsVisible(!this.gameplayMissionsVisible);
    return this.gameplayMissionsVisible;
  }

  setGameplayMissionsVisible(isVisible) {
    this.gameplayMissionsVisible = Boolean(isVisible);
    this.rootElement.classList.toggle('missions-hidden', !this.gameplayMissionsVisible);
    this.missionFeed.classList.toggle('collapsed', !this.gameplayMissionsVisible);
    this.updateMissionToggleHint();
  }

  updateMissionToggleHint() {
    const action = this.gameplayMissionsVisible ? 'hide' : 'show';
    this.missionToggleHint.textContent = `Press H to ${action} missions`;
    this.missionToggleButton.setAttribute('aria-label', `${action === 'hide' ? 'Hide' : 'Show'} missions`);
    this.missionToggleButton.textContent = this.gameplayMissionsVisible ? 'Missions' : 'Show';
  }

  updatePowerups(effects) {
    this.powerupList.innerHTML = effects.length === 0
      ? '<span class="empty-chip">No powerups</span>'
      : effects.map((effect) => `
        <span class="powerup-chip">
          <strong>${effect.name}</strong>
          <em>${Math.ceil(effect.remaining)}s</em>
        </span>
      `).join('');
  }

  updateBoss(status) {
    this.bossHud.hidden = !status.active;
    if (!status.active) return;

    const percent = Math.max(0, Math.min(1, status.health / status.maxHealth));
    this.bossName.textContent = status.name;
    this.bossTimer.textContent = `${Math.ceil(status.health)} HP`;
    this.bossBar.style.transform = `scaleX(${percent})`;
    this.bossHud.dataset.phase = String(status.phase || 1);
  }

  showBiomePopup(biome) {
    if (!biome) return;

    window.clearTimeout(this.biomePopupTimer);
    this.biomePopup.textContent = biome.name;
    this.biomePopup.hidden = false;
    this.biomePopup.classList.add('visible');
    this.biomePopupTimer = window.setTimeout(() => {
      this.biomePopup.classList.remove('visible');
      this.biomePopup.hidden = true;
    }, 1800);
  }

  showGameOver({ score, bestScore, distance, bestDistance, crystalsEarned, totalCrystals }) {
    this.finalScore.textContent = Math.floor(score).toLocaleString();
    this.bestScore.textContent = Math.floor(bestScore).toLocaleString();
    this.finalDistance.textContent = `${Math.floor(distance).toLocaleString()}m`;
    this.bestDistance.textContent = `${Math.floor(bestDistance).toLocaleString()}m`;
    this.finalCrystals.textContent = Math.floor(crystalsEarned).toLocaleString();
    this.finalTotalCrystals.textContent = Math.floor(totalCrystals).toLocaleString();
    this.setState(GAME_STATES.GAME_OVER);
  }

  showVictory({ crystalsEarned, totalCrystals, missionCompleted }) {
    this.victoryCrystals.textContent = `+${Math.floor(crystalsEarned).toLocaleString()}`;
    this.victoryTotal.textContent = Math.floor(totalCrystals).toLocaleString();
    this.victoryMission.hidden = !missionCompleted;
    this.setState(GAME_STATES.VICTORY);
  }

  openShop(data) {
    this.shop.show(data);
  }

  closeShop() {
    this.shop.hide();
  }

  openSettings(data) {
    this.settingsPanel.hidden = false;
    this.updateSettings(data);
  }

  closeSettings() {
    this.settingsPanel.hidden = true;
  }

  updateSettings(data) {
    if (!data) return;

    this.musicSlider.value = Math.round(data.musicVolume * 100);
    this.sfxSlider.value = Math.round(data.sfxVolume * 100);
    this.musicValue.textContent = `${Math.round(data.musicVolume * 100)}%`;
    this.sfxValue.textContent = `${Math.round(data.sfxVolume * 100)}%`;
    this.muteToggle.checked = Boolean(data.muted);
    this.missionsSettingToggle.checked = Boolean(data.showGameplayMissions);
    this.reducedEffectsToggle.checked = Boolean(data.reducedVisualEffects);
    this.cameraShakeToggle.checked = Boolean(data.cameraShake);
  }

  refreshShop(data) {
    this.shop.update(data);
  }

  showShopMessage(message) {
    this.shop.setMessage(message);
  }

  setJoystick(active, pointer) {
    if (!active) {
      this.joystick.hidden = true;
      return;
    }

    const maxOffset = 42;
    const dx = Math.max(-maxOffset, Math.min(maxOffset, pointer.currentX - pointer.startX));
    const dy = Math.max(-maxOffset, Math.min(maxOffset, pointer.currentY - pointer.startY));

    this.joystick.hidden = false;
    this.joystick.style.transform = `translate(${pointer.startX}px, ${pointer.startY}px)`;
    this.joystickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  }

  createUI() {
    this.overlay = document.createElement('div');
    this.overlay.className = 'ui-layer';
    this.overlay.innerHTML = `
      <div class="hud" aria-live="polite">
        <div class="hud-group">
          <div class="hud-item">
            <span class="hud-label">Score</span>
            <strong data-score>0</strong>
          </div>
          <div class="hud-item">
            <span class="hud-label">Distance</span>
            <strong data-distance>0m</strong>
          </div>
          <div class="hud-item compact">
            <span class="hud-label">Run</span>
            <strong data-run-crystals>0</strong>
          </div>
          <div class="hud-item compact">
            <span class="hud-label">Total</span>
            <strong data-total-crystals>0</strong>
          </div>
          <div class="hud-item biome-item">
            <span class="hud-label">Biome</span>
            <strong data-biome>Cloud Kingdom</strong>
          </div>
        </div>
        <button class="icon-button pause-button" type="button" data-ui-action="pause" aria-label="Pause">
          <span></span>
          <span></span>
        </button>
      </div>

      <div class="status-stack">
        <div class="powerup-list" data-powerups></div>
        <div class="mission-control">
          <button class="mission-toggle-button" type="button" data-ui-action="toggle-missions">Missions</button>
          <span data-mission-toggle-hint>Press H to hide missions</span>
        </div>
        <div class="mission-feed" data-mission-feed></div>
      </div>

      <div class="boss-hud" data-boss-hud hidden>
        <div>
          <span data-boss-name>Sky Serpent</span>
          <strong data-boss-timer>45s</strong>
        </div>
        <div class="boss-bar"><span data-boss-bar></span></div>
      </div>

      <div class="biome-popup" data-biome-popup hidden></div>

      <div class="tutorial-banner" data-tutorial-banner hidden>
        <div class="tutorial-banner-head">
          <span class="tutorial-step" data-tutorial-step>Step 1/6</span>
          <button class="tutorial-skip" type="button" data-ui-action="tutorial-skip">Skip Tutorial</button>
        </div>
        <strong class="tutorial-banner-title" data-tutorial-title>Move</strong>
        <p class="tutorial-banner-instruction" data-tutorial-instruction></p>
        <div class="tutorial-checks" data-tutorial-checks></div>
        <span class="tutorial-note" data-tutorial-note hidden></span>
      </div>

      <section class="screen-panel start-panel wide-panel" data-panel="start">
        <div class="panel-columns">
          <div class="hero-copy">
            <p class="eyebrow">Indie prototype</p>
            <h1>Skyline Rush</h1>
            <p class="tagline">Dodge sky hazards, collect crystals, and survive the serpent route.</p>
            <div class="button-row">
              <button class="primary-button" type="button" data-ui-action="start">Play</button>
              <button class="secondary-button" type="button" data-ui-action="shop">Shop</button>
              <button class="secondary-button" type="button" data-ui-action="settings">Settings</button>
              <button class="secondary-button" type="button" data-ui-action="tutorial">Tutorial</button>
            </div>
            <p class="build-label">${UI_SETTINGS.buildLabel}</p>
            <div class="stat-strip">
              <div><span>Best Score</span><strong data-start-best-score>0</strong></div>
              <div><span>Best Distance</span><strong data-start-best-distance>0m</strong></div>
              <div><span>Crystals</span><strong data-start-total>0</strong></div>
            </div>
          </div>
          <aside class="missions-panel">
            <h3>Missions</h3>
            <div data-missions-start></div>
          </aside>
        </div>
      </section>

      <section class="screen-panel pause-panel wide-panel" data-panel="pause" hidden>
        <div class="pause-layout">
          <div>
            <p class="eyebrow">Paused</p>
            <h2>Skyline Rush</h2>
            <div class="button-row centered">
              <button class="primary-button" type="button" data-ui-action="resume">Resume</button>
              <button class="secondary-button" type="button" data-ui-action="restart">Restart</button>
              <button class="secondary-button" type="button" data-ui-action="main-menu">Main Menu</button>
              <button class="secondary-button" type="button" data-ui-action="settings">Settings</button>
            </div>
            <p class="pause-shortcuts">R restart · M main menu</p>
          </div>
          <aside class="missions-panel">
            <h3>Missions</h3>
            <div data-missions-pause></div>
          </aside>
        </div>
      </section>

      <section class="screen-panel game-over-panel wide-panel" data-panel="game-over" hidden>
        <p class="eyebrow">Flight Ended</p>
        <h2>Game Over</h2>
        <div class="result-grid expanded">
          <div><span>Score</span><strong data-final-score>0</strong></div>
          <div><span>Best</span><strong data-best-score>0</strong></div>
          <div><span>Distance</span><strong data-final-distance>0m</strong></div>
          <div><span>Best Distance</span><strong data-best-distance>0m</strong></div>
          <div><span>Earned</span><strong data-final-crystals>0</strong></div>
          <div><span>Total</span><strong data-final-total-crystals>0</strong></div>
        </div>
        <div class="button-row centered">
          <button class="primary-button" type="button" data-ui-action="restart">Retry</button>
          <button class="secondary-button" type="button" data-ui-action="main-menu">Main Menu</button>
          <button class="secondary-button" type="button" data-ui-action="shop">Shop</button>
          <button class="secondary-button" type="button" data-ui-action="settings">Settings</button>
        </div>
        <p class="pause-shortcuts">R restart · M main menu</p>
      </section>

      <section class="settings-panel" data-panel="settings" hidden>
        <div class="settings-header">
          <div>
            <p class="eyebrow">Flight Settings</p>
            <h2>Settings</h2>
          </div>
          <button class="text-button" type="button" data-ui-action="settings-close">Close</button>
        </div>

        <div class="settings-grid">
          <label class="setting-row range-row">
            <span>
              <strong>Music volume</strong>
              <em>Ambient flight bed.</em>
            </span>
            <input type="range" min="0" max="100" step="1" data-setting-range="music">
            <b data-music-value>45%</b>
          </label>

          <label class="setting-row range-row">
            <span>
              <strong>SFX volume</strong>
              <em>Clicks, pickups, shots, and impacts.</em>
            </span>
            <input type="range" min="0" max="100" step="1" data-setting-range="sfx">
            <b data-sfx-value>82%</b>
          </label>

          <label class="setting-row toggle-row">
            <span>
              <strong>Master mute</strong>
              <em>Silences music and effects.</em>
            </span>
            <input type="checkbox" data-setting-toggle="muted">
            <i></i>
          </label>

          <label class="setting-row toggle-row">
            <span>
              <strong>Mission panel visibility</strong>
              <em>Same preference as the in-game H toggle.</em>
            </span>
            <input type="checkbox" data-setting-toggle="missions">
            <i></i>
          </label>

          <label class="setting-row toggle-row">
            <span>
              <strong>Reduced visual effects</strong>
              <em>Lowers speed-line intensity for readability.</em>
            </span>
            <input type="checkbox" data-setting-toggle="reduced-effects">
            <i></i>
          </label>

          <label class="setting-row toggle-row">
            <span>
              <strong>Camera shake</strong>
              <em>Reserved for impact polish; defaults subtle.</em>
            </span>
            <input type="checkbox" data-setting-toggle="camera-shake">
            <i></i>
          </label>
        </div>

        <div class="settings-info-grid">
          <section class="settings-card">
            <h3>Controls</h3>
            <ul class="controls-list">
              <li><span>Move</span><strong>WASD / Arrows / Drag</strong></li>
              <li><span>Shoot</span><strong>Click / Shift / Fire</strong></li>
              <li><span>Pause</span><strong>P</strong></li>
              <li><span>Hide Missions</span><strong>H</strong></li>
              <li><span>Restart</span><strong>R on pause or game over</strong></li>
              <li><span>Main Menu</span><strong>M on pause or game over</strong></li>
            </ul>
          </section>

          <section class="settings-card">
            <h3>Current Build Includes</h3>
            <ul class="checklist">
              <li>✓ Tutorial</li>
              <li>✓ Shop</li>
              <li>✓ Boss Fight</li>
              <li>✓ Powerups</li>
              <li>✓ Biomes</li>
              <li>✓ Customization</li>
            </ul>
          </section>
        </div>

        <div class="settings-actions">
          <button class="primary-button" type="button" data-ui-action="settings-audio-test">Test Sound</button>
          <button class="secondary-button" type="button" data-ui-action="tutorial">Replay Tutorial</button>
          <div>
            <button class="danger-button" type="button" data-ui-action="settings-reset">Reset Progress</button>
            <p>Reset progress clears crystals, purchases, missions, tutorial completion, and best scores. Audio and display settings are kept.</p>
          </div>
        </div>
      </section>

      <section class="screen-panel victory-panel" data-panel="victory" hidden>
        <p class="eyebrow">Sky Serpent Down</p>
        <h2>Boss Defeated</h2>
        <p class="tagline victory-tagline">You shot down the Sky Serpent. The skies are clear — keep flying!</p>
        <div class="result-grid victory-grid">
          <div><span>Crystals Earned</span><strong data-victory-crystals>+0</strong></div>
          <div><span>Total Crystals</span><strong data-victory-total>0</strong></div>
        </div>
        <p class="victory-mission" data-victory-mission hidden>✓ Mission complete: Survive a boss encounter</p>
        <div class="button-row centered">
          <button class="primary-button" type="button" data-ui-action="victory-continue">Continue</button>
        </div>
      </section>

      <section class="screen-panel tutorial-complete-panel" data-panel="tutorial-complete" hidden>
        <p class="eyebrow">Training Complete</p>
        <h2>Tutorial Complete</h2>
        <p class="tagline victory-tagline">You’ve mastered the basics — bonus crystals added to your stash!</p>
        <div class="result-grid victory-grid">
          <div><span>Bonus Crystals</span><strong data-tutorial-bonus>+0</strong></div>
          <div><span>Total Crystals</span><strong data-tutorial-total>0</strong></div>
        </div>
        <div class="button-row centered">
          <button class="primary-button" type="button" data-ui-action="start">Play Now</button>
          <button class="secondary-button" type="button" data-ui-action="main-menu">Main Menu</button>
        </div>
      </section>

      <div class="touch-joystick" hidden aria-hidden="true">
        <div class="touch-joystick__base"></div>
        <div class="touch-joystick__knob"></div>
      </div>

      <button class="shoot-button" type="button" data-ui-action="shoot" aria-label="Shoot">Fire</button>
    `;

    this.rootElement.appendChild(this.overlay);
    this.scoreValue = this.overlay.querySelector('[data-score]');
    this.distanceValue = this.overlay.querySelector('[data-distance]');
    this.runCrystalValue = this.overlay.querySelector('[data-run-crystals]');
    this.totalCrystalValue = this.overlay.querySelector('[data-total-crystals]');
    this.biomeValue = this.overlay.querySelector('[data-biome]');
    this.powerupList = this.overlay.querySelector('[data-powerups]');
    this.missionToggleHint = this.overlay.querySelector('[data-mission-toggle-hint]');
    this.missionToggleButton = this.overlay.querySelector('[data-ui-action="toggle-missions"]');
    this.missionFeed = this.overlay.querySelector('[data-mission-feed]');
    this.startMissions = this.overlay.querySelector('[data-missions-start]');
    this.pauseMissions = this.overlay.querySelector('[data-missions-pause]');
    this.bestScoreStart = this.overlay.querySelector('[data-start-best-score]');
    this.bestDistanceStart = this.overlay.querySelector('[data-start-best-distance]');
    this.totalStart = this.overlay.querySelector('[data-start-total]');
    this.finalScore = this.overlay.querySelector('[data-final-score]');
    this.bestScore = this.overlay.querySelector('[data-best-score]');
    this.finalDistance = this.overlay.querySelector('[data-final-distance]');
    this.bestDistance = this.overlay.querySelector('[data-best-distance]');
    this.finalCrystals = this.overlay.querySelector('[data-final-crystals]');
    this.finalTotalCrystals = this.overlay.querySelector('[data-final-total-crystals]');
    this.startOverlay = this.overlay.querySelector('[data-panel="start"]');
    this.pauseOverlay = this.overlay.querySelector('[data-panel="pause"]');
    this.gameOverOverlay = this.overlay.querySelector('[data-panel="game-over"]');
    this.settingsPanel = this.overlay.querySelector('[data-panel="settings"]');
    this.victoryOverlay = this.overlay.querySelector('[data-panel="victory"]');
    this.victoryCrystals = this.overlay.querySelector('[data-victory-crystals]');
    this.victoryTotal = this.overlay.querySelector('[data-victory-total]');
    this.victoryMission = this.overlay.querySelector('[data-victory-mission]');
    this.tutorialBanner = this.overlay.querySelector('[data-tutorial-banner]');
    this.tutorialStep = this.overlay.querySelector('[data-tutorial-step]');
    this.tutorialTitle = this.overlay.querySelector('[data-tutorial-title]');
    this.tutorialInstruction = this.overlay.querySelector('[data-tutorial-instruction]');
    this.tutorialChecks = this.overlay.querySelector('[data-tutorial-checks]');
    this.tutorialNote = this.overlay.querySelector('[data-tutorial-note]');
    this.tutorialComplete = this.overlay.querySelector('[data-panel="tutorial-complete"]');
    this.tutorialCompleteBonus = this.overlay.querySelector('[data-tutorial-bonus]');
    this.tutorialCompleteTotal = this.overlay.querySelector('[data-tutorial-total]');
    this.pauseButton = this.overlay.querySelector('[data-ui-action="pause"]');
    this.shootButton = this.overlay.querySelector('[data-ui-action="shoot"]');
    this.bossHud = this.overlay.querySelector('[data-boss-hud]');
    this.bossName = this.overlay.querySelector('[data-boss-name]');
    this.bossTimer = this.overlay.querySelector('[data-boss-timer]');
    this.bossBar = this.overlay.querySelector('[data-boss-bar]');
    this.biomePopup = this.overlay.querySelector('[data-biome-popup]');
    this.joystick = this.overlay.querySelector('.touch-joystick');
    this.joystickKnob = this.overlay.querySelector('.touch-joystick__knob');
    this.musicSlider = this.overlay.querySelector('[data-setting-range="music"]');
    this.sfxSlider = this.overlay.querySelector('[data-setting-range="sfx"]');
    this.musicValue = this.overlay.querySelector('[data-music-value]');
    this.sfxValue = this.overlay.querySelector('[data-sfx-value]');
    this.muteToggle = this.overlay.querySelector('[data-setting-toggle="muted"]');
    this.missionsSettingToggle = this.overlay.querySelector('[data-setting-toggle="missions"]');
    this.reducedEffectsToggle = this.overlay.querySelector('[data-setting-toggle="reduced-effects"]');
    this.cameraShakeToggle = this.overlay.querySelector('[data-setting-toggle="camera-shake"]');

    this.shop = new ShopUI(this.overlay, {
      onClose: () => this.callbacks.shopClose?.(),
      onBuy: (type, id) => this.callbacks.shopBuy?.(type, id),
      onEquip: (type, id) => this.callbacks.shopEquip?.(type, id),
      onReset: () => this.callbacks.shopReset?.(),
    });

    this.overlay.addEventListener('click', (event) => {
      if (event.target.closest('button')) {
        this.callbacks.uiClick?.();
      }

      const action = event.target.closest('[data-ui-action]');
      if (!action) return;

      if (action.dataset.uiAction === 'start') this.callbacks.start?.();
      if (action.dataset.uiAction === 'restart') this.callbacks.restart?.();
      if (action.dataset.uiAction === 'main-menu') this.callbacks.mainMenu?.();
      if (action.dataset.uiAction === 'pause') this.callbacks.pause?.();
      if (action.dataset.uiAction === 'resume') this.callbacks.resume?.();
      if (action.dataset.uiAction === 'shop') this.callbacks.shop?.();
      if (action.dataset.uiAction === 'settings') this.callbacks.settings?.();
      if (action.dataset.uiAction === 'settings-close') this.callbacks.settingsClose?.();
      if (action.dataset.uiAction === 'settings-audio-test') this.callbacks.settingsAudioTest?.();
      if (action.dataset.uiAction === 'settings-reset'
        && window.confirm('Reset crystals, purchases, missions, tutorial completion, and best scores?')) {
        this.callbacks.settingsReset?.();
      }
      if (action.dataset.uiAction === 'toggle-missions') this.callbacks.missionsToggle?.();
      if (action.dataset.uiAction === 'tutorial') this.callbacks.tutorial?.();
      if (action.dataset.uiAction === 'tutorial-skip') this.callbacks.tutorialSkip?.();
      if (action.dataset.uiAction === 'victory-continue') this.callbacks.victoryContinue?.();
    });

    this.overlay.addEventListener('pointerover', (event) => {
      if (event.target.closest('button')) {
        this.callbacks.uiHover?.();
      }
    });

    this.settingsPanel.addEventListener('input', (event) => {
      const range = event.target.closest('[data-setting-range]');
      if (!range) return;

      this.callbacks.settingsAudioChange?.(range.dataset.settingRange, Number(range.value) / 100);
    });

    this.settingsPanel.addEventListener('change', (event) => {
      const toggle = event.target.closest('[data-setting-toggle]');
      if (!toggle) return;

      this.callbacks.settingsToggle?.(toggle.dataset.settingToggle, toggle.checked);
    });

    // Mobile shoot button: press-and-hold fires continuously (handled via pointer, not click).
    const startShoot = (event) => {
      event.preventDefault();
      this.callbacks.shootStart?.();
    };
    const stopShoot = () => this.callbacks.shootStop?.();
    this.shootButton.addEventListener('pointerdown', startShoot);
    this.shootButton.addEventListener('pointerup', stopShoot);
    this.shootButton.addEventListener('pointercancel', stopShoot);
    this.shootButton.addEventListener('pointerleave', stopShoot);
  }

  renderMissionList(missions, compact = false) {
    if (!missions || missions.length === 0) return '';

    return `
      <ul class="mission-list ${compact ? 'compact' : ''}">
        ${missions.map((mission) => {
          const percent = Math.min(100, Math.floor((mission.progress / mission.goal) * 100));
          return `
            <li class="${mission.completed ? 'complete' : ''}">
              <div>
                <span>${mission.title}</span>
                <strong>${mission.completed ? 'Done' : `${Math.floor(mission.progress)}/${mission.goal}`}</strong>
              </div>
              <i style="transform: scaleX(${percent / 100})"></i>
            </li>
          `;
        }).join('')}
      </ul>
    `;
  }
}
