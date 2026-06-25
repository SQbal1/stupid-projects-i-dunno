export const GAME_STATES = Object.freeze({
  START: 'start',
  PLAYING: 'playing',
  PAUSED: 'paused',
  GAME_OVER: 'game-over',
  VICTORY: 'victory',
  TUTORIAL: 'tutorial',
});

export const COLORS = Object.freeze({
  skyTop: '#5db9f6',
  skyMid: '#b8e8ff',
  skyBottom: '#ffe2ae',
  fog: 0xaedfff,
  cloud: 0xf7fbff,
  cloudShadow: 0xd6eef7,
  planeBody: 0xf4f7fb,
  planeWing: 0x1f9ecb,
  planeAccent: 0xffc857,
  obstacle: 0x6e7180,
  obstacleDark: 0x484c5b,
  obstacleMoss: 0x7ac77f,
  ring: 0xffd166,
  ringGlow: 0xfff1a6,
  speedLine: 0xffffff,
});

export const SCENE = Object.freeze({
  fogNear: 26,
  fogFar: 120,
  cameraFov: 58,
  cameraNear: 0.1,
  cameraFar: 180,
  cameraStart: { x: 0, y: 2.25, z: 8.4 },
  cameraLookAt: { x: 0, y: 0.25, z: -9 },
  pixelRatioLimit: 2,
});

export const PLAYER = Object.freeze({
  startPosition: { x: 0, y: 0, z: 0 },
  bounds: { x: 5.1, y: 3.05 },
  moveSpeed: 7.8,
  positionDamping: 12,
  rotationDamping: 10,
  maxRoll: 0.72,
  maxPitch: 0.36,
  collisionRadius: 0.62,
  idleBobAmount: 0.06,
  idleBobSpeed: 2.4,
  trailPoints: 34,
});

export const DIFFICULTY = Object.freeze({
  baseSpeed: 14,
  maxSpeed: 33,
  speedGrowthPerSecond: 0.12,
  spawnAccelerationPerSecond: 0.015,
});

export const DISTANCE = Object.freeze({
  metersPerWorldUnit: 10,
});

export const OBSTACLES = Object.freeze({
  poolSize: 30,
  spawnZ: -88,
  despawnZ: 10,
  baseSpawnInterval: 1.45,
  minSpawnInterval: 0.52,
  spawnJitter: 0.3,
  minScale: 0.65,
  maxScale: 1.45,
  sidePadding: 0.55,
});

export const COLLECTIBLES = Object.freeze({
  poolSize: 18,
  spawnZ: -82,
  despawnZ: 9,
  baseSpawnInterval: 2.15,
  minSpawnInterval: 1.0,
  spawnJitter: 0.45,
  collisionRadius: 0.82,
  rotationSpeed: 2.7,
  magnetEase: 9,
});

export const WORLD = Object.freeze({
  cloudCount: 34,
  islandCount: 10,
  speedLineCount: 96,
  resetZMin: -108,
  resetZMax: -42,
  recycleZ: 18,
});

export const SCORE = Object.freeze({
  timeRate: 12,
  ringBonus: 150,
});

export const CURRENCY = Object.freeze({
  ringValue: 1,
  endDistanceDivisor: 450,
  endScoreDivisor: 1200,
  bossReward: 180,
});

// Player shooting. Individual tunables map to PROJECTILE_SPEED / PROJECTILE_LIFETIME /
// PROJECTILE_DAMAGE / PROJECTILE_FIRE_COOLDOWN / PROJECTILE_POOL_SIZE from the brief.
export const PROJECTILE = Object.freeze({
  speed: 78, // PROJECTILE_SPEED (world units per second, travels forward into -Z)
  lifetime: 1.7, // PROJECTILE_LIFETIME (seconds before recycle)
  damage: 9, // PROJECTILE_DAMAGE (HP removed from boss per hit)
  fireCooldown: 0.16, // PROJECTILE_FIRE_COOLDOWN (seconds between shots)
  poolSize: 28, // PROJECTILE_POOL_SIZE (max concurrent bullets)
  maxDistance: 110, // recycle once a bullet travels this far from the muzzle
  radius: 0.18,
  color: 0xfff39a,
  glow: 0xffd166,
});

export const COSMETICS = Object.freeze({
  skins: [
    {
      id: 'scout',
      name: 'Scout',
      description: 'Clean white frame with bright blue wings.',
      cost: 0,
      colors: { body: 0xf4f7fb, wing: 0x1f9ecb, accent: 0xffc857, cockpit: 0x263143 },
    },
    {
      id: 'falcon',
      name: 'Falcon',
      description: 'Deep teal body with crisp silver accents.',
      cost: 150,
      colors: { body: 0xd7f9ff, wing: 0x087c9f, accent: 0xffffff, cockpit: 0x18314f },
    },
    {
      id: 'phantom',
      name: 'Phantom',
      description: 'Stealth graphite shell with violet highlights.',
      cost: 350,
      colors: { body: 0x2f3448, wing: 0x6f63ff, accent: 0xb8b4ff, cockpit: 0x0f1320 },
    },
    {
      id: 'crimson-jet',
      name: 'Crimson Jet',
      description: 'Fast red racing livery with ember trim.',
      cost: 500,
      colors: { body: 0xf8e8df, wing: 0xd43d37, accent: 0xff9f1c, cockpit: 0x35130e },
    },
    {
      id: 'golden-eagle',
      name: 'Golden Eagle',
      description: 'Premium gold finish with ivory wings.',
      cost: 900,
      colors: { body: 0xffe28a, wing: 0xfff7d6, accent: 0xe59700, cockpit: 0x3b2d12 },
    },
  ],
  trails: [
    {
      id: 'sky-trail',
      name: 'Sky Trail',
      description: 'Soft blue-white vapor trail.',
      cost: 0,
      color: 0xdff8ff,
      secondary: 0x7ad9ff,
      opacity: 0.5,
    },
    {
      id: 'fire-trail',
      name: 'Fire Trail',
      description: 'Warm orange streaks with a hot core.',
      cost: 200,
      color: 0xff8f2a,
      secondary: 0xffdf75,
      opacity: 0.58,
    },
    {
      id: 'plasma-trail',
      name: 'Plasma Trail',
      description: 'Electric violet glow with neon edges.',
      cost: 400,
      color: 0x8a7cff,
      secondary: 0x6ff4ff,
      opacity: 0.62,
    },
    {
      id: 'lightning-trail',
      name: 'Lightning Trail',
      description: 'Sharp white-blue arcs for high-speed runs.',
      cost: 700,
      color: 0xf2fbff,
      secondary: 0x5dd8ff,
      opacity: 0.72,
    },
  ],
});

export const POWERUPS = Object.freeze({
  poolSize: 10,
  spawnZ: -78,
  despawnZ: 9,
  baseSpawnInterval: 8.5,
  minSpawnInterval: 5.2,
  spawnJitter: 2,
  spawnChance: 0.82,
  collisionRadius: 0.78,
  shieldDuration: 18,
  magnetDuration: 10,
  magnetRadius: 7.2,
  magnetStrength: 13,
  slowTimeDuration: 8,
  slowTimeMultiplier: 0.55,
  types: [
    { id: 'shield', name: 'Shield', color: 0x4ff0ff, glow: 0x9bfcff, icon: 'SH' },
    { id: 'magnet', name: 'Magnet', color: 0xff5f7e, glow: 0xffd0db, icon: 'MG' },
    { id: 'slowTime', name: 'Slow Time', color: 0xb07bff, glow: 0xe0c8ff, icon: 'ST' },
  ],
});

export const MISSIONS = Object.freeze([
  {
    id: 'survive-60',
    title: 'Survive 60 seconds',
    type: 'time',
    goal: 60,
    reward: 120,
  },
  {
    id: 'collect-25',
    title: 'Collect 25 crystals in one run',
    type: 'crystals',
    goal: 25,
    reward: 140,
  },
  {
    id: 'reach-1500',
    title: 'Reach 1500 meters',
    type: 'distance',
    goal: 1500,
    reward: 160,
  },
  {
    id: 'use-3-powerups',
    title: 'Use 3 powerups in one run',
    type: 'powerups',
    goal: 3,
    reward: 150,
  },
  {
    id: 'survive-boss',
    title: 'Survive a boss encounter',
    type: 'boss',
    goal: 1,
    reward: 300,
  },
]);

export const BIOMES = Object.freeze({
  intervalDistance: 4500,
  transitionDuration: 3,
  minTimeBetweenChanges: 75,
  disableDuringBoss: true,
  disableDuringTutorial: true,
  disableDuringCelebration: true,
  list: [
    {
      id: 'cloud-kingdom',
      name: 'Cloud Kingdom',
      skyTop: '#5db9f6',
      skyMid: '#b8e8ff',
      skyBottom: '#ffe2ae',
      sun: 'rgba(255, 242, 186, 0.78)',
      fog: 0xaedfff,
      ambientSky: 0xf3fbff,
      ambientGround: 0xb7c5d8,
      sunLight: 0xffffff,
      cloud: 0xf7fbff,
      cloudShadow: 0xd6eef7,
      islandTop: 0x7ac77f,
      islandBottom: 0x484c5b,
      obstacle: 0x6e7180,
      obstacleDark: 0x484c5b,
      obstacleMoss: 0x7ac77f,
      speedLine: 0xffffff,
    },
    {
      id: 'sunset-canyon',
      name: 'Sunset Canyon',
      skyTop: '#f68f6a',
      skyMid: '#ffd28b',
      skyBottom: '#6fb7d8',
      sun: 'rgba(255, 231, 160, 0.82)',
      fog: 0xffc488,
      ambientSky: 0xffe2b8,
      ambientGround: 0xbf7a61,
      sunLight: 0xfff0c8,
      cloud: 0xfff1d6,
      cloudShadow: 0xe3a680,
      islandTop: 0xc7ba5d,
      islandBottom: 0x8b5546,
      obstacle: 0x9b6658,
      obstacleDark: 0x623d43,
      obstacleMoss: 0xc7ba5d,
      speedLine: 0xfff5dd,
    },
    {
      id: 'storm-zone',
      name: 'Storm Zone',
      skyTop: '#506a96',
      skyMid: '#8ba7c8',
      skyBottom: '#c7e2e5',
      sun: 'rgba(174, 222, 255, 0.42)',
      fog: 0x819ab8,
      ambientSky: 0xaed1ff,
      ambientGround: 0x536179,
      sunLight: 0xb8d6ff,
      cloud: 0xcfd9e8,
      cloudShadow: 0x8796aa,
      islandTop: 0x6aa185,
      islandBottom: 0x313847,
      obstacle: 0x515a6f,
      obstacleDark: 0x2a3040,
      obstacleMoss: 0x6aa185,
      speedLine: 0xbff4ff,
    },
    {
      id: 'void-sector',
      name: 'Void Sector',
      skyTop: '#17182d',
      skyMid: '#362b68',
      skyBottom: '#77c7d2',
      sun: 'rgba(144, 112, 255, 0.42)',
      fog: 0x39315f,
      ambientSky: 0xb8a7ff,
      ambientGround: 0x1b1c30,
      sunLight: 0xd7ccff,
      cloud: 0xcac7ff,
      cloudShadow: 0x68639c,
      islandTop: 0x7ee6c4,
      islandBottom: 0x24213d,
      obstacle: 0x514686,
      obstacleDark: 0x211e37,
      obstacleMoss: 0x7ee6c4,
      speedLine: 0xe6ddff,
    },
  ],
});

export const BOSS = Object.freeze({
  name: 'Sky Serpent',
  triggerDistance: 2500, // BOSS_TRIGGER_DISTANCE
  reward: 180, // BOSS_REWARD_CRYSTALS
  maxHealth: 120, // BOSS_MAX_HEALTH
  hitRadius: 2.35, // how generous the boss hitbox is for player projectiles
  // BOSS_PHASE thresholds (fraction of max health). Boss gets more aggressive below each.
  phaseTwoHealth: 0.6,
  phaseThreeHealth: 0.3,
  attackInterval: 2.45, // BOSS_ATTACK_INTERVAL (phase 1 seconds between attacks)
  minAttackInterval: 1.15, // fastest cadence reached at low health
  telegraphDuration: 0.62, // warning window before a hazard becomes lethal
  defeatDuration: 2.6, // length of the death animation before the victory overlay
  // BOSS_PROJECTILE_DAMAGE: boss hazards are contact-lethal (one hit ends the run unless shielded).
  contactLethal: true,
  spawnZ: -86,
  despawnZ: 10,
  hazardPoolSize: 64,
  hazardSpeedMultiplier: 1.02,
  laserHeight: 0.32,
  laserWidth: 10,
  wallGapHeight: 1.55,
  mineRadius: 0.42,
  asteroidRadius: 0.66,
  asteroidCount: 3,
});

// Interactive tutorial level. Drives the existing systems at a gentle pace.
export const TUTORIAL = Object.freeze({
  scrollSpeed: 9, // gentle world speed during the tutorial
  moveThreshold: 0.32, // input magnitude that counts as "moved" in a direction
  stepPauseDuration: 0.8, // brief "Nice!" beat between steps
  crystalScale: 1.9,
  obstacleSpeedMultiplier: 0.42, // slow, easy-to-read obstacles
  obstacleScale: 1.15,
  targetCount: 3,
  targetScale: 0.9,
  bossHealth: 32, // weakened tutorial Sky Serpent
  bossAttackInterval: 2.7, // slower, readable attacks
  bonusCrystals: 60, // reward for finishing the tutorial
});

export const INPUT = Object.freeze({
  pointerSensitivity: 82,
  deadZone: 0.04,
});

export const AUDIO = Object.freeze({
  defaultMusicVolume: 0.45,
  defaultSfxVolume: 0.82,
  sfxBoost: 2.4,
  collectRateLimit: 0.045,
  shootRateLimit: 0.085,
  uiHoverRateLimit: 0.08,
});

export const UI_SETTINGS = Object.freeze({
  buildLabel: 'Demo Build v0.3',
});

export const STORAGE_KEYS = Object.freeze({
  bestScore: 'skyline-rush-best-score',
  bestDistance: 'skyline-rush-best-distance',
  totalCrystals: 'skyline-rush-total-crystals',
  purchasedSkins: 'skyline-rush-purchased-skins',
  equippedSkin: 'skyline-rush-equipped-skin',
  purchasedTrails: 'skyline-rush-purchased-trails',
  equippedTrail: 'skyline-rush-equipped-trail',
  completedMissions: 'skyline-rush-completed-missions',
  showGameplayMissions: 'skylineRush.showGameplayMissions',
  tutorialDone: 'skylineRush.tutorialDone',
  musicVolume: 'skylineRush.musicVolume',
  sfxVolume: 'skylineRush.sfxVolume',
  masterMuted: 'skylineRush.masterMuted',
  reducedVisualEffects: 'skylineRush.reducedVisualEffects',
  cameraShake: 'skylineRush.cameraShake',
});
