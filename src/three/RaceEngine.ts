import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from '../audio/soundEngine';
import {
  CAPY_GRADATION_ROSTER,
  CHASSIS_OPTIONS,
  DIFFICULTY_MAP,
  FREE_SKINS,
  TRACKS,
} from '../data/gameData';
import {
  CameraMode,
  CarCustomization,
  DifficultyId,
  GameScreen,
  HudSnapshot,
} from '../types/game';
import { BuiltCarRig, buildRaceCar } from './carBuilder';
import { CollectiblesAndRainSystem } from './collectiblesAndRain';
import { BuiltTrack, buildTrack } from './trackBuilder';

interface RacerEntity {
  index: number;
  name: string;
  number: number;
  isPlayer: boolean;
  color: string;
  rig: BuiltCarRig;
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
  steerAngle: number;
  sampleIndex: number;
  t: number;
  lap: number;
  maxForwardProgress: number;
  totalProgress: number;
  nitro: number;
  boosting: boolean;
  boostPadTimer: number;
  finished: boolean;
  finishTime: number | null;
  aiLaneOffset: number;
  aiLaneTimer: number;
  skillOffset: number;
  wheelSpin: number;
}

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  boost: boolean;
}

// Reusable math temporaries (zero GC in loop)
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _forwardVec = new THREE.Vector3();
const _targetVec = new THREE.Vector3();
const _diffVec = new THREE.Vector3();

export class RaceEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;
  private envRT: THREE.WebGLRenderTarget | null = null;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private track: BuiltTrack | null = null;
  private collectibles: CollectiblesAndRainSystem | null = null;
  private racers: RacerEntity[] = [];

  private screen: GameScreen = 'title';
  private trackId = TRACKS[0].id;
  private difficultyId: DifficultyId = 'medium';
  private customization: CarCustomization;
  private cameraMode: CameraMode = 'chase';

  private countdownTimer = 0;
  private lastCountdownBeep = 4;
  private timeRemainingSeconds = 150;
  private elapsedRaceSeconds = 0;
  private finishReason: 'completed' | 'time_up' | null = null;

  private raceCoins = 0;
  private raceMoneyGold = 0;
  private goldRainCaught = 0;

  private hitstopTimer = 0;
  private cameraShake = 0;
  private showcaseAngle = 0.65;

  private clock = new THREE.Clock();
  private elapsedTotal = 0;
  private frameId = 0;
  private disposed = false;
  private contextLost = false;
  private hudEmitAccum = 0;

  public input: InputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    boost: false,
  };

  private onHudUpdate: (hud: HudSnapshot) => void;
  private onContextLostChange?: (lost: boolean) => void;

  constructor(
    container: HTMLElement,
    initialCustomization: CarCustomization,
    onHudUpdate: (hud: HudSnapshot) => void,
    onContextLostChange?: (lost: boolean) => void,
  ) {
    this.container = container;
    this.customization = initialCustomization;
    this.onHudUpdate = onHudUpdate;
    this.onContextLostChange = onContextLostChange;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );

    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      65,
      (container.clientWidth || window.innerWidth) /
        (container.clientHeight || window.innerHeight),
      0.2,
      1400,
    );

    // Procedural studio environment map for metallic cars & gold coins
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    // Warm key sun + cool hemisphere fill
    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x78350f, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4dc, 1.85);
    this.sunLight.position.set(80, 140, 60);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    const d = 140;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 360;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.renderer.domElement.addEventListener(
      'webglcontextlost',
      this.handleContextLost,
    );
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.handleContextRestored,
    );
    window.addEventListener('resize', this.handleResize);

    this.loadTrackAndRacers(this.trackId);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.emitHud();
    this.tick();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
    this.onContextLostChange?.(true);
  };

  private handleContextRestored = () => {
    this.contextLost = false;
    this.onContextLostChange?.(false);
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public setTrack(trackId: string): void {
    if (this.trackId === trackId && this.track) return;
    this.trackId = trackId;
    this.loadTrackAndRacers(trackId);
    this.emitHud();
  }

  public setDifficulty(difficultyId: DifficultyId): void {
    this.difficultyId = difficultyId;
    const trk = this.getTrackConfig();
    const diff = DIFFICULTY_MAP[difficultyId];
    this.timeRemainingSeconds = Math.max(
      45,
      trk.minuteLimitSeconds + diff.timeBonusSeconds,
    );
    this.emitHud();
  }

  public setCustomization(custom: CarCustomization): void {
    this.customization = custom;
    this.rebuildPlayerCar();
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    if (screen === 'title' || screen === 'garage') {
      soundEngine.stopEngine();
      this.resetGridPositions();
    } else if (screen === 'paused') {
      soundEngine.stopEngine();
    } else if (screen === 'racing') {
      soundEngine.startEngine();
    }
    this.emitHud();
  }

  public cycleCameraMode(): CameraMode {
    const order: CameraMode[] = ['chase', 'hood', 'far'];
    const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.cameraMode = next;
    this.emitHud();
    return next;
  }

  public startRace(): void {
    this.resetGridPositions();
    const trk = this.getTrackConfig();
    const diff = DIFFICULTY_MAP[this.difficultyId];
    this.timeRemainingSeconds = Math.max(
      45,
      trk.minuteLimitSeconds + diff.timeBonusSeconds,
    );
    this.elapsedRaceSeconds = 0;
    this.raceCoins = 0;
    this.raceMoneyGold = 0;
    this.goldRainCaught = 0;
    this.finishReason = null;
    this.countdownTimer = 3.2;
    this.lastCountdownBeep = 4;
    this.screen = 'countdown';
    this.collectibles?.triggerGoldShower(12);
    soundEngine.startEngine();
    this.emitHud();
  }

  private getTrackConfig() {
    return TRACKS.find((t) => t.id === this.trackId) ?? TRACKS[0];
  }

  private loadTrackAndRacers(trackId: string): void {
    // Cleanup old track/collectibles/racers
    if (this.track) {
      this.scene.remove(this.track.group);
      this.track.dispose();
    }
    if (this.collectibles) {
      this.scene.remove(this.collectibles.group);
      this.collectibles.dispose();
    }
    this.racers.forEach((r) => {
      this.scene.remove(r.rig.group);
      r.rig.dispose();
    });
    this.racers = [];

    const cfg = TRACKS.find((t) => t.id === trackId) ?? TRACKS[0];
    this.scene.background = new THREE.Color(cfg.skyHex);
    this.scene.fog = new THREE.FogExp2(cfg.fogHex, 0.0028);

    if (cfg.sceneryType === 'night_gp') {
      this.sunLight.intensity = 1.35;
      this.hemiLight.intensity = 0.65;
    } else {
      this.sunLight.intensity = 1.85;
      this.hemiLight.intensity = 0.85;
    }

    this.track = buildTrack(cfg, this.maxAnisotropy);
    this.scene.add(this.track.group);

    this.collectibles = new CollectiblesAndRainSystem(
      this.track,
      this.maxAnisotropy,
    );
    this.scene.add(this.collectibles.group);

    // Spawn all 20 Capybara Gradation Racers
    const skin =
      FREE_SKINS.find((s) => s.id === this.customization.skinId) ??
      FREE_SKINS[0];

    for (let i = 0; i < CAPY_GRADATION_ROSTER.length; i++) {
      const prof = CAPY_GRADATION_ROSTER[i];
      const rig = prof.isPlayer
        ? buildRaceCar({
            chassis: this.customization.chassis,
            primaryHex: skin.primaryHex,
            secondaryHex: skin.secondaryHex,
            accentHex: skin.accentHex,
            capyFurHex: skin.capyFurHex,
            wheelStyle: this.customization.wheelStyle,
            spoilerStyle: this.customization.spoilerStyle,
            boostColor: this.customization.boostColor,
            metalness: skin.metalness,
            roughness: skin.roughness,
            clearcoat: skin.clearcoat,
            racerNumber: 1,
            isPlayer: true,
            showDollarHat: this.customization.capyHatEnabled,
            isRainbowSkin: skin.id === 'gradation_rainbow',
            maxAnisotropy: this.maxAnisotropy,
          })
        : buildRaceCar({
            chassis: prof.chassis,
            primaryHex: prof.primaryHex,
            secondaryHex: prof.secondaryHex,
            accentHex: '#fde047',
            capyFurHex: prof.capyFurHex,
            wheelStyle: 'gold_spoke',
            spoilerStyle: prof.spoilerStyle,
            boostColor: 'gold',
            metalness: 0.78,
            roughness: 0.22,
            clearcoat: 0.95,
            racerNumber: prof.number,
            isPlayer: false,
            showDollarHat: false,
            maxAnisotropy: this.maxAnisotropy,
          });

      this.scene.add(rig.group);
      this.racers.push({
        index: prof.index,
        name: prof.name,
        number: prof.number,
        isPlayer: prof.isPlayer,
        color: prof.isPlayer ? skin.primaryHex : prof.primaryHex,
        rig,
        pos: new THREE.Vector3(),
        yaw: 0,
        speed: 0,
        steerAngle: 0,
        sampleIndex: 0,
        t: 0,
        lap: 1,
        maxForwardProgress: 0,
        totalProgress: 0,
        nitro: 100,
        boosting: false,
        boostPadTimer: 0,
        finished: false,
        finishTime: null,
        aiLaneOffset: ((i % 5) - 2) * 3.4,
        aiLaneTimer: 1.5 + (i % 4) * 0.7,
        skillOffset: prof.skillOffset,
        wheelSpin: 0,
      });
    }

    this.resetGridPositions();
  }

  private rebuildPlayerCar(): void {
    const player = this.racers[0];
    if (!player) return;
    const skin =
      FREE_SKINS.find((s) => s.id === this.customization.skinId) ??
      FREE_SKINS[0];

    this.scene.remove(player.rig.group);
    player.rig.dispose();

    player.color = skin.primaryHex;
    player.rig = buildRaceCar({
      chassis: this.customization.chassis,
      primaryHex: skin.primaryHex,
      secondaryHex: skin.secondaryHex,
      accentHex: skin.accentHex,
      capyFurHex: skin.capyFurHex,
      wheelStyle: this.customization.wheelStyle,
      spoilerStyle: this.customization.spoilerStyle,
      boostColor: this.customization.boostColor,
      metalness: skin.metalness,
      roughness: skin.roughness,
      clearcoat: skin.clearcoat,
      racerNumber: 1,
      isPlayer: true,
      showDollarHat: this.customization.capyHatEnabled,
      isRainbowSkin: skin.id === 'gradation_rainbow',
      maxAnisotropy: this.maxAnisotropy,
    });
    player.rig.group.position.copy(player.pos);
    player.rig.group.rotation.y = player.yaw;
    this.scene.add(player.rig.group);
  }

  private resetGridPositions(): void {
    if (!this.track) return;
    const total = this.racers.length;
    for (let i = 0; i < total; i++) {
      const r = this.racers[i];
      // Player starts cleanly near front-back or pole? Let's start Mr. Superfactirialbara in P12 so overtaking the 20-capybara gradation pack is super fun!
      // Actually let's place Player at grid slot 10 (middle of 20-car pack) so you immediately see colorful capybara gradation cars ahead and behind!
      const gridSlot = r.isPlayer ? 10 : i < 10 ? i - 1 : i;
      const row = Math.floor(gridSlot / 2);
      const col = gridSlot % 2 === 0 ? -1 : 1;
      const tStart = (1 - ((row * 8.5 + 8) / this.track.totalLength)) % 1;
      const sample = this.track.sampleAtT(tStart);
      const lane = col * 3.8;

      r.pos.copy(sample.point).addScaledVector(sample.right, lane);
      r.yaw = Math.atan2(-sample.tangent.x, -sample.tangent.z);
      r.speed = 0;
      r.steerAngle = 0;
      r.sampleIndex = Math.floor(tStart * this.track.samples.length);
      r.t = tStart;
      // Starting just behind start line means crossing t=0 enters lap 1 cleanly!
      r.lap = 0;
      r.maxForwardProgress = tStart - 1; // negative until crossing start line
      r.totalProgress = tStart - 1;
      r.nitro = 100;
      r.boosting = false;
      r.boostPadTimer = 0;
      r.finished = false;
      r.finishTime = null;

      r.rig.group.position.copy(r.pos);
      r.rig.group.rotation.set(0, r.yaw, 0);
      r.rig.flameMeshes.forEach((f) => {
        f.visible = false;
      });
    }

    // Snap camera behind player immediately
    const player = this.racers[0];
    if (player) {
      _forwardVec.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
      this.camera.position
        .copy(player.pos)
        .addScaledVector(_forwardVec, -10)
        .add(new THREE.Vector3(0, 4.5, 0));
      this.camera.lookAt(player.pos.x, player.pos.y + 1.2, player.pos.z);
    }
  }

  private tick = () => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    this.elapsedTotal += dt;

    if (!this.contextLost) {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      } else {
        this.stepSimulation(dt);
      }
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepSimulation(dt: number): void {
    if (!this.track || !this.collectibles) return;
    const player = this.racers[0];
    if (!player) return;

    const trkCfg = this.getTrackConfig();

    // Title & Garage Showcase: Turntable camera around Mr. Superfactirialbara's car + falling gold rain
    if (this.screen === 'title' || this.screen === 'garage') {
      this.showcaseAngle += dt * (this.screen === 'garage' ? 0.55 : 0.25);
      const dist = this.screen === 'garage' ? 7.6 : 9.2;
      const camH = this.screen === 'garage' ? 2.6 : 3.2;
      _camTargetPos.set(
        player.pos.x + Math.cos(this.showcaseAngle) * dist,
        player.pos.y + camH,
        player.pos.z + Math.sin(this.showcaseAngle) * dist,
      );
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        _camTargetPos.x,
        5,
        dt,
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        _camTargetPos.y,
        5,
        dt,
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        _camTargetPos.z,
        5,
        dt,
      );
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 54, 6, dt);
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(player.pos.x, player.pos.y + 0.9, player.pos.z);

      this.collectibles.update(
        dt,
        this.elapsedTotal,
        player.pos,
        false,
        () => {},
        () => {},
        () => {},
      );
      this.updateSunFollow(player.pos);
      return;
    }

    if (this.screen === 'paused') {
      return;
    }

    // Countdown Phase
    if (this.screen === 'countdown') {
      this.countdownTimer -= dt;
      const ceilVal = Math.ceil(this.countdownTimer);
      if (ceilVal < this.lastCountdownBeep && ceilVal >= 1 && ceilVal <= 3) {
        this.lastCountdownBeep = ceilVal;
        soundEngine.playCountdown(false);
      }
      if (this.countdownTimer <= 0) {
        soundEngine.playCountdown(true);
        this.screen = 'racing';
      }
      this.updateCamera(dt, player);
      this.collectibles.update(
        dt,
        this.elapsedTotal,
        player.pos,
        false,
        () => {},
        () => {},
        () => {},
      );
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.08) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    // Active Racing (or Finished Victory Coast)
    const isActiveRace = this.screen === 'racing';
    if (isActiveRace) {
      this.elapsedRaceSeconds += dt;
      this.timeRemainingSeconds -= dt;

      if (this.timeRemainingSeconds <= 0) {
        this.timeRemainingSeconds = 0;
        this.finishReason = 'time_up';
        this.screen = 'finished';
        soundEngine.stopEngine();
        soundEngine.playTimeUp();
        this.emitHud();
        return;
      }
    }

    // Compute player stats from chassis + tuning sliders
    const chassisSpec =
      CHASSIS_OPTIONS.find((c) => c.id === this.customization.chassis) ??
      CHASSIS_OPTIONS[0];
    const baseMaxSpeed =
      58 + (chassisSpec.speedBonus + this.customization.topSpeedTune) * 2.4;
    const baseAccel =
      36 + (chassisSpec.accelBonus - this.customization.topSpeedTune * 0.5) * 3.0;
    const gripFactor =
      1.0 + (chassisSpec.gripBonus + this.customization.gripTune) * 0.08;

    const diff = DIFFICULTY_MAP[this.difficultyId];

    // Step all 20 Racers
    for (let i = 0; i < this.racers.length; i++) {
      const r = this.racers[i];
      if (r.isPlayer && isActiveRace && !r.finished) {
        this.stepPlayerRacer(
          r,
          dt,
          baseMaxSpeed,
          baseAccel,
          gripFactor,
        );
      } else {
        this.stepAiRacer(r, dt, diff, player.totalProgress);
      }

      // Check Boost Pads & Track Containment
      this.applyTrackContainmentAndProgress(r, dt, trkCfg.laps);
      this.animateCarVisuals(r, dt);
    }

    // Car-to-Car Soft Collisions (20-car pack physics!)
    this.resolveCarCollisions();

    // Update Collectibles, Money Gold, & Falling Gold Rain
    this.collectibles.update(
      dt,
      this.elapsedTotal,
      player.pos,
      isActiveRace,
      () => {
        this.raceCoins += Math.round(1 * diff.goldMultiplier);
        player.nitro = Math.min(100, player.nitro + 12);
        soundEngine.playCoin();
      },
      () => {
        this.raceMoneyGold += Math.round(5 * diff.goldMultiplier);
        player.nitro = Math.min(100, player.nitro + 35);
        soundEngine.playMoneyGold();
      },
      () => {
        this.goldRainCaught += Math.round(2 * diff.goldMultiplier);
        player.nitro = Math.min(100, player.nitro + 8);
        soundEngine.playGoldRainCatch();
      },
    );

    // Update Engine Audio
    if (isActiveRace) {
      soundEngine.updateEngine(
        Math.min(1, Math.abs(player.speed) / baseMaxSpeed),
        player.boosting,
      );
    }

    // Check Player Finish
    if (isActiveRace && player.finished) {
      this.finishReason = 'completed';
      this.screen = 'finished';
      this.collectibles.triggerGoldShower(20);
      soundEngine.stopEngine();
      soundEngine.playVictory();
      this.emitHud();
    }

    this.updateCamera(dt, player);
    this.updateSunFollow(player.pos);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private stepPlayerRacer(
    r: RacerEntity,
    dt: number,
    baseMaxSpeed: number,
    baseAccel: number,
    gripFactor: number,
  ): void {
    const wantsBoost =
      this.input.boost && r.nitro > 4 && (this.input.up || r.speed > 12);
    if (wantsBoost && !r.boosting) {
      soundEngine.playBoost();
    }
    r.boosting = wantsBoost || r.boostPadTimer > 0;

    if (wantsBoost) {
      r.nitro = Math.max(0, r.nitro - 28 * dt);
    } else {
      r.nitro = Math.min(100, r.nitro + 5.5 * dt);
    }
    if (r.boostPadTimer > 0) {
      r.boostPadTimer = Math.max(0, r.boostPadTimer - dt);
    }

    const maxSpd = r.boosting ? baseMaxSpeed * 1.32 : baseMaxSpeed;
    const accel = r.boosting ? baseAccel * 1.55 : baseAccel;

    if (this.input.up) {
      r.speed += accel * dt;
    } else if (this.input.down) {
      r.speed -= accel * 1.25 * dt;
    } else {
      r.speed = THREE.MathUtils.damp(r.speed, 0, 1.8, dt);
    }

    r.speed = THREE.MathUtils.clamp(r.speed, -18, maxSpd);

    // Responsive Speed-Sensitive Steering
    const steerTarget =
      (this.input.left ? 1 : 0) - (this.input.right ? 1 : 0);
    r.steerAngle = THREE.MathUtils.damp(r.steerAngle, steerTarget, 11, dt);

    const speedRatio = Math.min(1, Math.abs(r.speed) / 22);
    const turnRate =
      2.15 *
      gripFactor *
      speedRatio *
      (r.speed >= 0 ? 1 : -1) *
      (1 - Math.min(0.28, (Math.abs(r.speed) / baseMaxSpeed) * 0.25));

    r.yaw += r.steerAngle * turnRate * dt;

    // Move along forward direction (-sin(yaw), -cos(yaw))
    r.pos.x += -Math.sin(r.yaw) * r.speed * dt;
    r.pos.z += -Math.cos(r.yaw) * r.speed * dt;

    // Slight brake light brightness
    const brakeMat = r.rig.brakeLightMesh
      .material as THREE.MeshStandardMaterial;
    brakeMat.emissiveIntensity = this.input.down ? 3.2 : 1.0;
  }

  private stepAiRacer(
    r: RacerEntity,
    dt: number,
    diff: (typeof DIFFICULTY_MAP)[DifficultyId],
    playerProgress: number,
  ): void {
    if (!this.track) return;

    r.aiLaneTimer -= dt;
    if (r.aiLaneTimer <= 0) {
      r.aiLaneTimer = 2.0 + Math.random() * 2.5;
      r.aiLaneOffset = (Math.random() - 0.5) * (this.track.trackWidth * 0.62);
    }

    // Look ahead along track spline
    const lookAheadT = (r.t + 0.032) % 1;
    const targetSample = this.track.sampleAtT(lookAheadT);
    _targetVec
      .copy(targetSample.point)
      .addScaledVector(targetSample.right, r.aiLaneOffset);

    const desiredYaw = Math.atan2(
      -(_targetVec.x - r.pos.x),
      -(_targetVec.z - r.pos.z),
    );
    let angleDiff = desiredYaw - r.yaw;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

    r.steerAngle = THREE.MathUtils.clamp(angleDiff * 1.8, -1, 1);
    r.yaw += r.steerAngle * 2.6 * dt;

    // Rubber-banding + Difficulty Pace + AI Skill spread
    const gap = playerProgress - r.totalProgress;
    const rubberAdj = THREE.MathUtils.clamp(
      gap * diff.aiRubberBand,
      -0.08,
      0.14,
    );
    const cornerSlow = 1 - Math.min(0.24, Math.abs(angleDiff) * 0.35);

    if (r.boostPadTimer > 0) {
      r.boostPadTimer = Math.max(0, r.boostPadTimer - dt);
    }
    const randomBoost =
      Math.abs(angleDiff) < 0.2 && Math.random() < diff.aiBoostChance * dt
        ? 0.22
        : 0;
    if (randomBoost > 0 && r.boostPadTimer <= 0) {
      r.boostPadTimer = 1.1;
    }

    r.boosting = r.boostPadTimer > 0;
    const targetSpeed =
      58 *
      (diff.aiSpeedMultiplier + r.skillOffset + rubberAdj) *
      cornerSlow *
      (r.boosting ? 1.18 : 1.0);

    r.speed = THREE.MathUtils.damp(r.speed, targetSpeed, 2.8, dt);
    r.pos.x += -Math.sin(r.yaw) * r.speed * dt;
    r.pos.z += -Math.cos(r.yaw) * r.speed * dt;
  }

  private applyTrackContainmentAndProgress(
    r: RacerEntity,
    _dt: number,
    totalLaps: number,
  ): void {
    if (!this.track) return;
    const info = this.track.findClosestSample(r.pos.x, r.pos.z, r.sampleIndex);

    // Wrap-around lap tracking
    const prevT = r.t;
    const currT = info.t;
    let deltaT = currT - prevT;
    if (deltaT < -0.5) {
      // Crossed finish line forward!
      deltaT += 1;
      r.lap += 1;
      if (r.isPlayer && r.lap > 1 && r.lap <= totalLaps) {
        this.collectibles?.triggerGoldShower(10);
      }
      if (r.lap > totalLaps && !r.finished) {
        r.finished = true;
        r.finishTime = this.elapsedRaceSeconds;
      }
    } else if (deltaT > 0.5) {
      // Crossed finish line backward
      deltaT -= 1;
      r.lap -= 1;
    }

    r.sampleIndex = info.sampleIndex;
    r.t = currT;
    r.totalProgress = r.lap - 1 + currT;
    if (r.totalProgress > r.maxForwardProgress) {
      r.maxForwardProgress = r.totalProgress;
    }

    // Track surface grounding
    r.pos.y = info.surfaceY;

    // Keep car smoothly inside road boundaries
    const maxLat = this.track.trackWidth * 0.5 - 1.15;
    if (Math.abs(info.lateralOffset) > maxLat) {
      const clampedLat = Math.sign(info.lateralOffset) * maxLat;
      r.pos.x = info.point.x + info.right.x * clampedLat;
      r.pos.z = info.point.z + info.right.z * clampedLat;
      r.speed *= 0.92;
      if (r.isPlayer && Math.abs(r.speed) > 25) {
        this.cameraShake = Math.max(this.cameraShake, 0.25);
      }
    }

    // Check Boost Pads
    for (let b = 0; b < this.track.boostPads.length; b++) {
      const pad = this.track.boostPads[b];
      const dx = r.pos.x - pad.position.x;
      const dz = r.pos.z - pad.position.z;
      if (dx * dx + dz * dz < pad.radius * pad.radius) {
        if (r.boostPadTimer <= 0.1 && r.isPlayer) {
          soundEngine.playBoost();
        }
        r.boostPadTimer = 1.6;
        r.nitro = Math.min(100, r.nitro + 25);
      }
    }
  }

  private resolveCarCollisions(): void {
    const minDist = 2.45;
    const minDistSq = minDist * minDist;
    const count = this.racers.length;

    for (let i = 0; i < count; i++) {
      const a = this.racers[i];
      for (let j = i + 1; j < count; j++) {
        const b = this.racers[j];
        _diffVec.set(b.pos.x - a.pos.x, 0, b.pos.z - a.pos.z);
        const dSq = _diffVec.lengthSq();
        if (dSq > 0.0001 && dSq < minDistSq) {
          const dist = Math.sqrt(dSq);
          const overlap = (minDist - dist) * 0.5;
          _diffVec.divideScalar(dist);

          a.pos.x -= _diffVec.x * overlap;
          a.pos.z -= _diffVec.z * overlap;
          b.pos.x += _diffVec.x * overlap;
          b.pos.z += _diffVec.z * overlap;

          if (a.isPlayer || b.isPlayer) {
            const impactSpeed = Math.abs(a.speed - b.speed);
            if (impactSpeed > 6) {
              this.cameraShake = Math.max(this.cameraShake, 0.32);
              this.hitstopTimer = 0.032; // crisp 32ms impact feel
              soundEngine.playBump();
            }
          }
        }
      }
    }
  }

  private animateCarVisuals(r: RacerEntity, dt: number): void {
    r.rig.group.position.copy(r.pos);
    r.rig.group.rotation.y = r.yaw;
    // Subtle chassis lean into turns
    const targetRoll = -r.steerAngle * Math.min(1, r.speed / 45) * 0.065;
    r.rig.group.rotation.z = THREE.MathUtils.damp(
      r.rig.group.rotation.z,
      targetRoll,
      10,
      dt,
    );

    r.wheelSpin -= r.speed * dt * 2.1;
    for (let w = 0; w < r.rig.wheelMeshes.length; w++) {
      r.rig.wheelMeshes[w].rotation.x = r.wheelSpin;
    }
    for (let p = 0; p < r.rig.frontWheelPivots.length; p++) {
      r.rig.frontWheelPivots[p].rotation.y = r.steerAngle * 0.42;
    }

    for (let f = 0; f < r.rig.flameMeshes.length; f++) {
      const fm = r.rig.flameMeshes[f];
      fm.visible = r.boosting;
      if (r.boosting) {
        const pulse = 0.85 + Math.sin(this.elapsedTotal * 35 + f) * 0.3;
        fm.scale.set(1, 1, pulse);
      }
    }
  }

  private updateCamera(dt: number, player: RacerEntity): void {
    _forwardVec.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));

    if (this.cameraMode === 'hood') {
      _camTargetPos
        .copy(player.pos)
        .addScaledVector(_forwardVec, 0.55)
        .add(new THREE.Vector3(0, 1.85, 0));
      _camLookAt
        .copy(player.pos)
        .addScaledVector(_forwardVec, 18)
        .add(new THREE.Vector3(0, 1.3, 0));
      this.camera.position.copy(_camTargetPos);
    } else {
      const backDist = this.cameraMode === 'far' ? 13.2 : 8.6;
      const height = this.cameraMode === 'far' ? 5.2 : 3.6;

      _camTargetPos
        .copy(player.pos)
        .addScaledVector(_forwardVec, -backDist)
        .add(new THREE.Vector3(0, height, 0));
      _camLookAt
        .copy(player.pos)
        .addScaledVector(_forwardVec, 10)
        .add(new THREE.Vector3(0, 1.25, 0));

      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        _camTargetPos.x,
        8.5,
        dt,
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        _camTargetPos.y,
        7.5,
        dt,
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        _camTargetPos.z,
        8.5,
        dt,
      );
    }

    if (this.cameraShake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.6;
      this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 12, dt);
      if (this.cameraShake < 0.01) this.cameraShake = 0;
    }

    // Dynamic FOV widening with speed & boost
    const targetFov =
      (this.cameraMode === 'hood' ? 74 : 64) +
      Math.min(14, Math.abs(player.speed) * 0.16) +
      (player.boosting ? 6 : 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
    this.camera.updateProjectionMatrix();

    this.camera.lookAt(_camLookAt);
  }

  private updateSunFollow(focus: THREE.Vector3): void {
    this.sunLight.position.set(focus.x + 80, focus.y + 130, focus.z + 60);
    this.sunLight.target.position.copy(focus);
  }

  private emitHud(): void {
    if (!this.track || this.racers.length === 0) return;
    const player = this.racers[0];
    const trkCfg = this.getTrackConfig();

    const sorted = [...this.racers].sort((a, b) => {
      if (a.finished && b.finished) {
        return (a.finishTime ?? 9999) - (b.finishTime ?? 9999);
      }
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });

    const playerPosition =
      sorted.findIndex((r) => r.isPlayer) + 1 || this.racers.length;

    // Check wrong-way indicator
    const sample = this.track.sampleAtT(player.t);
    _forwardVec.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    const wrongWay =
      this.screen === 'racing' &&
      player.speed > 5 &&
      _forwardVec.dot(sample.tangent) < -0.35;

    this.onHudUpdate({
      screen: this.screen,
      countdownValue: Math.max(0, Math.ceil(this.countdownTimer)),
      position: playerPosition,
      totalRacers: this.racers.length,
      lap: Math.max(1, Math.min(trkCfg.laps, player.lap)),
      totalLaps: trkCfg.laps,
      timeRemainingSeconds: this.timeRemainingSeconds,
      elapsedRaceSeconds: this.elapsedRaceSeconds,
      speedKmh: Math.round(Math.abs(player.speed) * 3.15),
      nitroCharge: Math.round(player.nitro),
      isBoosting: player.boosting,
      raceCoins: this.raceCoins,
      raceMoneyGold: this.raceMoneyGold,
      goldRainCaught: this.goldRainCaught,
      goldRainActive: this.collectibles?.rainShowerActive ?? false,
      goldRainCountdown: Math.max(
        0,
        Math.ceil(this.collectibles?.rainShowerTimer ?? 0),
      ),
      cameraMode: this.cameraMode,
      wrongWay,
      finishReason: this.finishReason,
      minimapTrackPath: this.track.minimapPath,
      minimapDots: this.racers.map((r) => ({
        index: r.index,
        x: r.pos.x,
        z: r.pos.z,
        color: r.color,
        isPlayer: r.isPlayer,
      })),
      standings: sorted.map((r) => ({
        index: r.index,
        name: r.name,
        number: r.number,
        isPlayer: r.isPlayer,
        color: r.color,
        finished: r.finished,
        finishTime: r.finishTime,
        progress: r.totalProgress,
      })),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    soundEngine.stopEngine();

    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener(
      'webglcontextlost',
      this.handleContextLost,
    );
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.handleContextRestored,
    );

    this.track?.dispose();
    this.collectibles?.dispose();
    this.racers.forEach((r) => r.rig.dispose());
    this.envRT?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
