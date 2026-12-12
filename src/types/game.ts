export type GameScreen =
  | 'title'
  | 'garage'
  | 'countdown'
  | 'racing'
  | 'paused'
  | 'finished';

export type DifficultyId =
  | 'very_easy'
  | 'easy'
  | 'medium'
  | 'hard'
  | 'very_hard'
  | 'impossible';

export type ChassisId =
  | 'super_gt'
  | 'formula_bara'
  | 'hyper_wedge'
  | 'baja_bara'
  | 'muscle_gold';

export type WheelStyleId =
  | 'gold_spoke'
  | 'turbo_aero'
  | 'chrome_dish'
  | 'rally_gold';

export type SpoilerStyleId =
  | 'gt_wing'
  | 'dollar_crown'
  | 'twin_fin'
  | 'street_lip'
  | 'none';

export type BoostColorId =
  | 'gold'
  | 'cyan'
  | 'crimson'
  | 'emerald'
  | 'rainbow';

export type CameraMode = 'chase' | 'hood' | 'far';

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  tagline: string;
  aiSpeedMultiplier: number;
  aiRubberBand: number;
  aiBoostChance: number;
  timeBonusSeconds: number;
  goldMultiplier: number;
  accentHex: string;
}

export interface CarSkin {
  id: string;
  name: string;
  subtitle: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  capyFurHex: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  isGradation: boolean;
  free: true;
}

export interface CarCustomization {
  chassis: ChassisId;
  skinId: string;
  wheelStyle: WheelStyleId;
  spoilerStyle: SpoilerStyleId;
  boostColor: BoostColorId;
  topSpeedTune: number; // -2 to +2 (trades acceleration for top speed)
  gripTune: number; // -2 to +2 (trades drift slide for corner grip)
  capyHatEnabled: boolean;
}

export interface TrackConfig {
  id: string;
  name: string;
  subtitle: string;
  laps: number;
  minuteLimitSeconds: number;
  trackWidth: number;
  skyHex: string;
  fogHex: string;
  groundHex: string;
  asphaltHex: string;
  curbColorA: string;
  curbColorB: string;
  accentHex: string;
  sceneryType: 'coastal' | 'canyon' | 'alpine' | 'night_gp';
  controlPoints: Array<[number, number, number]>;
}

export interface CapyRacerProfile {
  index: number; // 0..19 (0 = Mr. Superfactirialbara)
  name: string;
  number: number;
  isPlayer: boolean;
  primaryHex: string;
  secondaryHex: string;
  capyFurHex: string;
  chassis: ChassisId;
  spoilerStyle: SpoilerStyleId;
  skillOffset: number;
}

export interface RacerHudDot {
  index: number;
  x: number;
  z: number;
  color: string;
  isPlayer: boolean;
}

export interface HudSnapshot {
  screen: GameScreen;
  countdownValue: number; // 3, 2, 1, 0 (GO)
  position: number; // 1..20
  totalRacers: number; // 20
  lap: number;
  totalLaps: number;
  timeRemainingSeconds: number;
  elapsedRaceSeconds: number;
  speedKmh: number;
  nitroCharge: number; // 0..100
  isBoosting: boolean;
  raceCoins: number;
  raceMoneyGold: number;
  goldRainCaught: number;
  goldRainActive: boolean;
  goldRainCountdown: number;
  cameraMode: CameraMode;
  wrongWay: boolean;
  finishReason: 'completed' | 'time_up' | null;
  minimapDots: RacerHudDot[];
  minimapTrackPath: Array<[number, number]>;
  standings: Array<{
    index: number;
    name: string;
    number: number;
    isPlayer: boolean;
    color: string;
    finished: boolean;
    finishTime: number | null;
    progress: number;
  }>;
}

export interface SavedProgress {
  totalGoldCoins: number;
  totalMoneyGold: number;
  racesWon: number;
  racesCompleted: number;
  bestPositions: Record<string, number>;
  bestTimes: Record<string, number>;
  customization: CarCustomization;
}
