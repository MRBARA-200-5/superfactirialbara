import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Wrench,
  Trophy,
  Clock,
  Coins,
  Banknote,
  CloudRain,
} from 'lucide-react';
import { soundEngine } from './audio/soundEngine';
import { GarageDock } from './components/GarageDock';
import { Minimap } from './components/Minimap';
import {
  DEFAULT_CUSTOMIZATION,
  DIFFICULTIES,
  DIFFICULTY_MAP,
  TRACKS,
  formatMinutesSeconds,
  formatRaceTime,
} from './data/gameData';
import { RaceEngine } from './three/RaceEngine';
import {
  CarCustomization,
  DifficultyId,
  HudSnapshot,
  SavedProgress,
} from './types/game';

const STORAGE_KEY = 'superfactirialbara_gp_save_v1';

function loadSavedProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedProgress>;
      return {
        totalGoldCoins: parsed.totalGoldCoins ?? 0,
        totalMoneyGold: parsed.totalMoneyGold ?? 0,
        racesWon: parsed.racesWon ?? 0,
        racesCompleted: parsed.racesCompleted ?? 0,
        bestPositions: parsed.bestPositions ?? {},
        bestTimes: parsed.bestTimes ?? {},
        customization: {
          ...DEFAULT_CUSTOMIZATION,
          ...(parsed.customization ?? {}),
        },
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    totalGoldCoins: 0,
    totalMoneyGold: 0,
    racesWon: 0,
    racesCompleted: 0,
    bestPositions: {},
    bestTimes: {},
    customization: { ...DEFAULT_CUSTOMIZATION },
  };
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RaceEngine | null>(null);

  const [save, setSave] = useState<SavedProgress>(() => loadSavedProgress());
  const [selectedTrackId, setSelectedTrackId] = useState<string>(TRACKS[0].id);
  const [selectedDifficulty, setSelectedDifficulty] =
    useState<DifficultyId>('medium');
  const [muted, setMuted] = useState<boolean>(false);
  const [contextLost, setContextLost] = useState<boolean>(false);

  const [hud, setHud] = useState<HudSnapshot>({
    screen: 'title',
    countdownValue: 3,
    position: 11,
    totalRacers: 20,
    lap: 1,
    totalLaps: 3,
    timeRemainingSeconds: TRACKS[0].minuteLimitSeconds,
    elapsedRaceSeconds: 0,
    speedKmh: 0,
    nitroCharge: 100,
    isBoosting: false,
    raceCoins: 0,
    raceMoneyGold: 0,
    goldRainCaught: 0,
    goldRainActive: true,
    goldRainCountdown: 14,
    cameraMode: 'chase',
    wrongWay: false,
    finishReason: null,
    minimapDots: [],
    minimapTrackPath: [],
    standings: [],
  });

  const awardedFinishRef = useRef<boolean>(false);

  // Persist save state
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch {
      // Ignore storage quota errors
    }
  }, [save]);

  // Mount Three.js engine once
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new RaceEngine(
      el,
      save.customization,
      (snapshot) => {
        setHud(snapshot);
      },
      (lost) => {
        setContextLost(lost);
      },
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // Mount once on init; customization updates flow via setCustomization
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Award race Gold Coins, Money Gold & Gold Rain when race finishes
  useEffect(() => {
    if (hud.screen === 'finished' && !awardedFinishRef.current) {
      awardedFinishRef.current = true;
      const diff = DIFFICULTY_MAP[selectedDifficulty];
      const placementBonus =
        hud.finishReason === 'completed'
          ? Math.max(5, Math.round((21 - hud.position) * 3 * diff.goldMultiplier))
          : 0;
      const earnedCoins = hud.raceCoins + hud.goldRainCaught + placementBonus;
      const earnedMoney = hud.raceMoneyGold;

      setSave((prev) => {
        const prevBestPos = prev.bestPositions[selectedTrackId];
        const prevBestTime = prev.bestTimes[selectedTrackId];
        const wonThis = hud.finishReason === 'completed' && hud.position === 1;
        return {
          ...prev,
          totalGoldCoins: prev.totalGoldCoins + earnedCoins,
          totalMoneyGold: prev.totalMoneyGold + earnedMoney,
          racesWon: prev.racesWon + (wonThis ? 1 : 0),
          racesCompleted:
            prev.racesCompleted + (hud.finishReason === 'completed' ? 1 : 0),
          bestPositions:
            hud.finishReason === 'completed' &&
            (prevBestPos === undefined || hud.position < prevBestPos)
              ? { ...prev.bestPositions, [selectedTrackId]: hud.position }
              : prev.bestPositions,
          bestTimes:
            hud.finishReason === 'completed' &&
            (prevBestTime === undefined || hud.elapsedRaceSeconds < prevBestTime)
              ? { ...prev.bestTimes, [selectedTrackId]: hud.elapsedRaceSeconds }
              : prev.bestTimes,
        };
      });
    } else if (hud.screen === 'racing' || hud.screen === 'countdown') {
      awardedFinishRef.current = false;
    }
  }, [
    hud.screen,
    hud.finishReason,
    hud.position,
    hud.raceCoins,
    hud.raceMoneyGold,
    hud.goldRainCaught,
    hud.elapsedRaceSeconds,
    selectedTrackId,
    selectedDifficulty,
  ]);

  const handleSelectTrack = useCallback((trackId: string) => {
    setSelectedTrackId(trackId);
    engineRef.current?.setTrack(trackId);
  }, []);

  const handleSelectDifficulty = useCallback((diffId: DifficultyId) => {
    setSelectedDifficulty(diffId);
    engineRef.current?.setDifficulty(diffId);
  }, []);

  const handleCustomizationChange = useCallback((next: CarCustomization) => {
    setSave((prev) => ({ ...prev, customization: next }));
    engineRef.current?.setCustomization(next);
  }, []);

  const handleStartRace = useCallback(() => {
    awardedFinishRef.current = false;
    engineRef.current?.startRace();
  }, []);

  const handleOpenGarage = useCallback(() => {
    engineRef.current?.setScreen('garage');
  }, []);

  const handleBackToTitle = useCallback(() => {
    engineRef.current?.setScreen('title');
  }, []);

  const handleTogglePause = useCallback(() => {
    if (hud.screen === 'racing') {
      engineRef.current?.setScreen('paused');
    } else if (hud.screen === 'paused') {
      engineRef.current?.setScreen('racing');
    }
  }, [hud.screen]);

  const handleToggleMute = useCallback(() => {
    const nextMuted = soundEngine.toggleMute();
    setMuted(nextMuted);
  }, []);

  // Keyboard controls + blur safety
  useEffect(() => {
    const clearHeldKeys = () => {
      if (!engineRef.current) return;
      engineRef.current.input.up = false;
      engineRef.current.input.down = false;
      engineRef.current.input.left = false;
      engineRef.current.input.right = false;
      engineRef.current.input.boost = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      const engine = engineRef.current;
      if (!engine) return;

      if (code === 'Escape') {
        if (hud.screen === 'racing') {
          engine.setScreen('paused');
        } else if (hud.screen === 'paused') {
          engine.setScreen('racing');
        }
        return;
      }

      if (hud.screen === 'title' && (code === 'Enter' || code === 'Space')) {
        e.preventDefault();
        handleStartRace();
        return;
      }

      if (code === 'KeyC' && (hud.screen === 'racing' || hud.screen === 'countdown')) {
        engine.cycleCameraMode();
        return;
      }

      if (code === 'KeyW' || code === 'ArrowUp') {
        e.preventDefault();
        engine.input.up = true;
      } else if (code === 'KeyS' || code === 'ArrowDown') {
        e.preventDefault();
        engine.input.down = true;
      } else if (code === 'KeyA' || code === 'ArrowLeft') {
        e.preventDefault();
        engine.input.left = true;
      } else if (code === 'KeyD' || code === 'ArrowRight') {
        e.preventDefault();
        engine.input.right = true;
      } else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
        if (hud.screen === 'racing' || hud.screen === 'countdown') {
          e.preventDefault();
        }
        engine.input.boost = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      const engine = engineRef.current;
      if (!engine) return;

      if (code === 'KeyW' || code === 'ArrowUp') {
        engine.input.up = false;
      } else if (code === 'KeyS' || code === 'ArrowDown') {
        engine.input.down = false;
      } else if (code === 'KeyA' || code === 'ArrowLeft') {
        engine.input.left = false;
      } else if (code === 'KeyD' || code === 'ArrowRight') {
        engine.input.right = false;
      } else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
        engine.input.boost = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHeldKeys);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHeldKeys);
    };
  }, [hud.screen, handleStartRace]);

  const activeTrack =
    TRACKS.find((t) => t.id === selectedTrackId) ?? TRACKS[0];
  const activeDiff = DIFFICULTY_MAP[selectedDifficulty];
  const effectiveMinuteLimit = Math.max(
    45,
    activeTrack.minuteLimitSeconds + activeDiff.timeBonusSeconds,
  );

  const setTouchInput = (
    key: 'up' | 'down' | 'left' | 'right' | 'boost',
    active: boolean,
  ) => {
    if (engineRef.current) {
      engineRef.current.input[key] = active;
    }
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-stone-950 text-stone-100">
      {/* Dedicated WebGL Mount Container (never unmounted on HUD state updates) */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full z-0" />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/95 p-6 text-center">
          <div className="max-w-md border border-stone-800 bg-stone-900 rounded-xl p-6">
            <h2 className="font-display text-xl font-bold text-amber-400 mb-2">
              3D Graphics Context Interrupted
            </h2>
            <p className="text-sm text-stone-300 mb-4">
              Your browser paused WebGL rendering. Reload the page if the track does not resume automatically.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="bg-amber-400 text-stone-950 font-semibold px-4 py-2 rounded-lg cursor-pointer"
            >
              Reload Race
            </button>
          </div>
        </div>
      )}

      {/* TITLE SCREEN */}
      {hud.screen === 'title' && (
        <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-7">
          {/* Top Bar: Mascot Identity + Bank Balance + Mute */}
          <div className="flex items-start justify-between gap-4">
            <div className="pointer-events-auto bg-stone-950/88 border border-stone-800 rounded-xl p-3.5 sm:p-4 max-w-xl">
              <div className="flex items-center gap-3.5">
                <img
                  src="/assets/aistudio/download_a1b54a0c.png"
                  alt="Mr. Superfactirialbara mascot wearing yellow dollar hat"
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg object-cover bg-stone-900 border border-amber-400/50 shrink-0"
                />
                <div>
                  {/* Bespoke inline SVG emblem + Title lockup */}
                  <div className="flex items-center gap-2 mb-1">
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      aria-hidden="true"
                      className="text-amber-400 shrink-0"
                    >
                      <path
                        d="M3 16L6 6L12 11L18 6L21 16H3Z"
                        fill="currentColor"
                      />
                      <rect x="4" y="18" width="16" height="2.5" rx="1" fill="#fb923c" />
                    </svg>
                    <span className="text-xs font-semibold text-amber-400 tracking-wide">
                      20 Capybara Gradation Grand Prix
                    </span>
                  </div>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight text-balance">
                    Mr. Superfactirialbara 3D Race
                  </h1>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-stone-300">
                    <span className="font-mono-num text-amber-300 font-semibold">
                      {save.totalGoldCoins.toLocaleString()} Gold Coins
                    </span>
                    <span className="text-stone-600">·</span>
                    <span className="font-mono-num text-emerald-400 font-semibold">
                      ${save.totalMoneyGold.toLocaleString()} Money Gold
                    </span>
                    <span className="text-stone-600">·</span>
                    <span>{save.racesWon} Wins</span>
                    <span className="text-stone-600">·</span>
                    <span className="text-emerald-300">All Skins Free</span>
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="pointer-events-auto bg-stone-950/88 border border-stone-800 hover:border-amber-400 text-stone-200 p-3 rounded-lg transition-colors cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-5 h-5" />
              ) : (
                <Volume2 className="w-5 h-5" />
              )}
            </button>
          </div>

          {/* Bottom-Left Command Deck leaving center/right 3D showcase clear */}
          <div className="pointer-events-auto w-full max-w-[660px] bg-stone-950/90 border border-stone-800 rounded-xl p-4 sm:p-5 space-y-4">
            {/* Track Selection with Explicit Minute Limits */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-stone-300">
                  Select Race Track & Minute Limit
                </span>
                <span className="text-xs font-mono-num text-amber-400">
                  Active Limit: {formatMinutesSeconds(effectiveMinuteLimit)} · {activeTrack.laps} Laps
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {TRACKS.map((trk) => {
                  const selected = trk.id === selectedTrackId;
                  const limit = Math.max(
                    45,
                    trk.minuteLimitSeconds + activeDiff.timeBonusSeconds,
                  );
                  return (
                    <button
                      key={trk.id}
                      onClick={() => handleSelectTrack(trk.id)}
                      className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                        selected
                          ? 'border-amber-400 bg-stone-900'
                          : 'border-stone-800 bg-stone-900/50 hover:border-stone-600'
                      }`}
                    >
                      <div className="text-xs font-bold text-white truncate">
                        {trk.name}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-[11px] font-mono-num text-amber-300">
                        <Clock className="w-3 h-3 shrink-0" />
                        <span>{formatMinutesSeconds(limit)}</span>
                        <span className="text-stone-500">·</span>
                        <span className="text-stone-300">{trk.laps}L</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 6 Difficulty Tiers */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-stone-300">
                  Difficulty Tier
                </span>
                <span className="text-xs text-stone-400 truncate max-w-xs">
                  {activeDiff.tagline}
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {DIFFICULTIES.map((diff) => {
                  const active = diff.id === selectedDifficulty;
                  return (
                    <button
                      key={diff.id}
                      onClick={() => handleSelectDifficulty(diff.id)}
                      className={`px-2 py-2 rounded-lg border text-xs font-semibold text-center transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'border-amber-400 bg-stone-900 text-white'
                          : 'border-stone-800 bg-stone-900/40 text-stone-400 hover:text-stone-200 hover:border-stone-600'
                      }`}
                    >
                      <span
                        className="block w-full h-0.5 rounded mb-1"
                        style={{ backgroundColor: diff.accentHex }}
                      />
                      {diff.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary Actions & Control Hint */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2.5">
                <button
                  onClick={handleStartRace}
                  className="flex items-center gap-2 bg-amber-400 hover:bg-amber-300 text-stone-950 font-display font-bold text-sm sm:text-base px-6 py-3 rounded-lg transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Start Race</span>
                </button>

                <button
                  onClick={handleOpenGarage}
                  className="flex items-center gap-2 bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-100 font-semibold text-sm px-4 py-3 rounded-lg transition-colors cursor-pointer"
                >
                  <Wrench className="w-4 h-4 text-amber-400" />
                  <span>Customize Car (Free Skins)</span>
                </button>
              </div>

              <div className="text-[11px] text-stone-400 font-mono-num">
                WASD / Arrows Drive · Space Boost · C Camera · Esc Pause
              </div>
            </div>
          </div>
        </div>
      )}

      {/* GARAGE / CAR CUSTOMIZER */}
      {hud.screen === 'garage' && (
        <GarageDock
          customization={save.customization}
          onChange={handleCustomizationChange}
          onBack={handleBackToTitle}
          onStartRace={handleStartRace}
        />
      )}

      {/* IN-RACE HUD (Countdown + Racing) */}
      {(hud.screen === 'countdown' || hud.screen === 'racing') && (
        <div className="fixed inset-0 z-10 pointer-events-none p-4 flex flex-col justify-between">
          {/* Top Row: Left Position/Lap/Timer + Right Gold/Rain/Controls */}
          <div className="flex items-start justify-between gap-3">
            {/* Top-Left Race Telemetry */}
            <div className="bg-stone-950/86 border border-stone-800 rounded-xl px-4 py-3 flex items-center gap-4">
              <div>
                <div className="text-[11px] text-stone-400 font-medium">
                  Position
                </div>
                <div className="font-display font-bold text-2xl sm:text-3xl leading-none font-mono-num text-amber-400">
                  {hud.position}
                  <span className="text-sm text-stone-400 font-normal">
                    /{hud.totalRacers}
                  </span>
                </div>
              </div>

              <div className="h-9 w-px bg-stone-800" />

              <div>
                <div className="text-[11px] text-stone-400 font-medium">
                  Lap
                </div>
                <div className="font-display font-bold text-2xl sm:text-3xl leading-none font-mono-num text-white">
                  {hud.lap}
                  <span className="text-sm text-stone-400 font-normal">
                    /{hud.totalLaps}
                  </span>
                </div>
              </div>

              <div className="h-9 w-px bg-stone-800" />

              <div>
                <div className="text-[11px] text-stone-400 font-medium">
                  Time Limit
                </div>
                <div
                  className={`font-display font-bold text-2xl sm:text-3xl leading-none font-mono-num ${
                    hud.timeRemainingSeconds <= 20
                      ? 'text-red-400'
                      : hud.timeRemainingSeconds <= 45
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                  }`}
                >
                  {formatMinutesSeconds(hud.timeRemainingSeconds)}
                </div>
              </div>
            </div>

            {/* Top-Right Gold Coins, Money Gold, Falling Gold Rain & Actions */}
            <div className="flex items-start gap-2">
              <div className="bg-stone-950/86 border border-stone-800 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center gap-3.5">
                <div className="flex items-center gap-1.5">
                  <Coins className="w-4 h-4 text-amber-400" />
                  <div>
                    <div className="text-[10px] text-stone-400 leading-none">
                      Gold Coins
                    </div>
                    <div className="font-mono-num font-bold text-sm text-amber-300">
                      {hud.raceCoins}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <Banknote className="w-4 h-4 text-emerald-400" />
                  <div>
                    <div className="text-[10px] text-stone-400 leading-none">
                      Money Gold
                    </div>
                    <div className="font-mono-num font-bold text-sm text-emerald-300">
                      ${hud.raceMoneyGold}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <CloudRain
                    className={`w-4 h-4 ${
                      hud.goldRainActive ? 'text-yellow-300' : 'text-stone-400'
                    }`}
                  />
                  <div>
                    <div className="text-[10px] text-stone-400 leading-none">
                      {hud.goldRainActive ? 'Gold Rain Active' : 'Rain Caught'}
                    </div>
                    <div className="font-mono-num font-bold text-sm text-yellow-200">
                      +{hud.goldRainCaught}
                    </div>
                  </div>
                </div>
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5">
                <button
                  onClick={() => engineRef.current?.cycleCameraMode()}
                  title="Switch Camera (C)"
                  className="bg-stone-950/86 border border-stone-800 hover:border-amber-400 text-stone-200 p-2.5 rounded-lg cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                </button>
                <button
                  onClick={handleToggleMute}
                  title="Mute / Unmute"
                  className="bg-stone-950/86 border border-stone-800 hover:border-amber-400 text-stone-200 p-2.5 rounded-lg cursor-pointer"
                >
                  {muted ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <button
                  onClick={handleTogglePause}
                  title="Pause (Esc)"
                  className="bg-stone-950/86 border border-stone-800 hover:border-amber-400 text-stone-200 p-2.5 rounded-lg cursor-pointer"
                >
                  <Pause className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Center Countdown or Wrong Way Notice */}
          <div className="flex flex-col items-center justify-center">
            {hud.screen === 'countdown' && (
              <div className="bg-stone-950/85 border border-amber-400/60 rounded-2xl px-10 py-5 text-center">
                <div className="text-xs font-semibold text-stone-300 mb-1">
                  {activeTrack.name} · {activeDiff.label}
                </div>
                <div className="font-display font-bold text-6xl sm:text-7xl text-amber-400 font-mono-num">
                  {hud.countdownValue > 0 ? hud.countdownValue : 'GO!'}
                </div>
              </div>
            )}

            {hud.wrongWay && (
              <div className="bg-red-950/90 border border-red-500 text-red-100 font-display font-bold text-lg px-5 py-2 rounded-lg">
                Wrong Way — Turn Around
              </div>
            )}
          </div>

          {/* Bottom Row: Left Touch / Control Hint + Right Speedometer & 20-Car Minimap */}
          <div className="flex items-end justify-between gap-4">
            {/* Touch Controls on mobile / hint on desktop */}
            <div className="flex flex-col gap-2">
              <div className="pointer-events-auto flex sm:hidden items-center gap-2">
                <button
                  onPointerDown={() => setTouchInput('left', true)}
                  onPointerUp={() => setTouchInput('left', false)}
                  onPointerLeave={() => setTouchInput('left', false)}
                  className="w-12 h-12 rounded-lg bg-stone-950/85 border border-stone-700 text-white font-bold"
                >
                  ◀
                </button>
                <button
                  onPointerDown={() => setTouchInput('right', true)}
                  onPointerUp={() => setTouchInput('right', false)}
                  onPointerLeave={() => setTouchInput('right', false)}
                  className="w-12 h-12 rounded-lg bg-stone-950/85 border border-stone-700 text-white font-bold"
                >
                  ▶
                </button>
                <button
                  onPointerDown={() => setTouchInput('down', true)}
                  onPointerUp={() => setTouchInput('down', false)}
                  onPointerLeave={() => setTouchInput('down', false)}
                  className="px-3 h-12 rounded-lg bg-stone-950/85 border border-stone-700 text-red-300 text-xs font-bold"
                >
                  BRK
                </button>
                <button
                  onPointerDown={() => setTouchInput('up', true)}
                  onPointerUp={() => setTouchInput('up', false)}
                  onPointerLeave={() => setTouchInput('up', false)}
                  className="px-4 h-12 rounded-lg bg-amber-400 text-stone-950 text-xs font-bold"
                >
                  GAS
                </button>
                <button
                  onPointerDown={() => setTouchInput('boost', true)}
                  onPointerUp={() => setTouchInput('boost', false)}
                  onPointerLeave={() => setTouchInput('boost', false)}
                  className="px-3 h-12 rounded-lg bg-cyan-400 text-stone-950 text-xs font-bold"
                >
                  BOOST
                </button>
              </div>
              <div className="hidden sm:block bg-stone-950/80 border border-stone-800/80 rounded-lg px-3 py-1.5 text-[11px] text-stone-400 font-mono-num">
                WASD / Arrows Drive · Space Nitro · C Camera ({hud.cameraMode}) · Esc Pause
              </div>
            </div>

            {/* Bottom-Right Speedometer + Nitro + Minimap */}
            <div className="flex items-end gap-2.5">
              <div className="bg-stone-950/86 border border-stone-800 rounded-xl px-4 py-3 min-w-[148px]">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display font-bold text-3xl sm:text-4xl leading-none font-mono-num text-white">
                    {hud.speedKmh}
                  </span>
                  <span className="text-xs font-semibold text-stone-400">
                    KM/H
                  </span>
                </div>

                <div className="mt-2.5">
                  <div className="flex items-center justify-between text-[10px] text-stone-400 mb-1">
                    <span>Nitro Boost</span>
                    <span className="font-mono-num text-amber-300">
                      {hud.nitroCharge}%
                    </span>
                  </div>
                  <div className="h-2 w-full bg-stone-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-75 ${
                        hud.isBoosting ? 'bg-cyan-400' : 'bg-amber-400'
                      }`}
                      style={{ width: `${hud.nitroCharge}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="hidden sm:block">
                <Minimap
                  trackPath={hud.minimapTrackPath}
                  dots={hud.minimapDots}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {hud.screen === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-stone-950/80 p-4">
          <div className="w-full max-w-sm bg-stone-900 border border-stone-700 rounded-xl p-6 space-y-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                Race Paused
              </h2>
              <p className="text-xs text-stone-400 mt-1">
                {activeTrack.name} · {activeDiff.label} · Lap {hud.lap}/{hud.totalLaps}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <button
                onClick={handleTogglePause}
                className="w-full flex items-center justify-center gap-2 bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold py-2.5 rounded-lg cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Resume Race</span>
              </button>
              <button
                onClick={handleStartRace}
                className="w-full flex items-center justify-center gap-2 bg-stone-800 hover:bg-stone-700 text-white font-semibold py-2.5 rounded-lg cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restart Race</span>
              </button>
              <button
                onClick={handleOpenGarage}
                className="w-full flex items-center justify-center gap-2 bg-stone-800 hover:bg-stone-700 text-white font-semibold py-2.5 rounded-lg cursor-pointer"
              >
                <Wrench className="w-4 h-4 text-amber-400" />
                <span>Customize Car (Free Skins)</span>
              </button>
              <button
                onClick={handleBackToTitle}
                className="w-full text-stone-300 hover:text-white text-sm font-medium py-2 cursor-pointer"
              >
                Back to Title Screen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RACE COMPLETE / TIME UP MODAL */}
      {hud.screen === 'finished' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-stone-950/85 p-4">
          <div className="w-full max-w-2xl bg-stone-900 border border-stone-700 rounded-xl p-5 sm:p-6 space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between gap-4 border-b border-stone-800 pb-4">
              <div className="flex items-center gap-3.5">
                <img
                  src="/assets/aistudio/download_a1b54a0c.png"
                  alt="Mr. Superfactirialbara"
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-lg object-cover border border-amber-400/60"
                />
                <div>
                  <div className="text-xs font-semibold text-amber-400">
                    {activeTrack.name} · {activeDiff.label}
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                    {hud.finishReason === 'time_up'
                      ? 'Minute Limit Expired'
                      : hud.position === 1
                        ? '1st Place Victory!'
                        : `Finished #${hud.position} of 20`}
                  </h2>
                </div>
              </div>

              <div className="text-right">
                <div className="text-xs text-stone-400">Race Time</div>
                <div className="font-mono-num font-bold text-xl text-white">
                  {formatRaceTime(hud.elapsedRaceSeconds)}
                </div>
              </div>
            </div>

            {/* Gold Summary */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="bg-stone-950/70 border border-stone-800 rounded-lg p-3">
                <div className="text-xs text-stone-400">Gold Coins</div>
                <div className="font-mono-num font-bold text-lg text-amber-400">
                  +{hud.raceCoins}
                </div>
              </div>
              <div className="bg-stone-950/70 border border-stone-800 rounded-lg p-3">
                <div className="text-xs text-stone-400">Money Gold</div>
                <div className="font-mono-num font-bold text-lg text-emerald-400">
                  +${hud.raceMoneyGold}
                </div>
              </div>
              <div className="bg-stone-950/70 border border-stone-800 rounded-lg p-3">
                <div className="text-xs text-stone-400">Gold Rain Caught</div>
                <div className="font-mono-num font-bold text-lg text-yellow-300">
                  +{hud.goldRainCaught}
                </div>
              </div>
            </div>

            {/* 20 Capybara Gradation Standings */}
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="flex items-center justify-between text-xs font-semibold text-stone-300 mb-2">
                <span className="flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  <span>20 Capybara Gradation Standings</span>
                </span>
                <span className="text-stone-400">
                  Bank: {save.totalGoldCoins.toLocaleString()} Coins · $
                  {save.totalMoneyGold.toLocaleString()}
                </span>
              </div>

              <div className="overflow-y-auto custom-scroll border border-stone-800 rounded-lg divide-y divide-stone-800/80 max-h-56">
                {hud.standings.map((row, idx) => (
                  <div
                    key={row.index}
                    className={`flex items-center justify-between px-3 py-2 text-xs ${
                      row.isPlayer
                        ? 'bg-amber-400/15 text-amber-200 font-bold'
                        : 'bg-stone-950/40 text-stone-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono-num w-6 text-stone-400">
                        {idx + 1}.
                      </span>
                      <span
                        className="w-3 h-3 rounded-sm shrink-0"
                        style={{ backgroundColor: row.color }}
                      />
                      <span>
                        #{row.number} {row.name}
                      </span>
                    </div>
                    <span className="font-mono-num text-stone-400">
                      {row.finishTime !== null
                        ? formatRaceTime(row.finishTime)
                        : 'Racing'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              <button
                onClick={handleBackToTitle}
                className="px-4 py-2.5 rounded-lg border border-stone-700 text-stone-200 hover:bg-stone-800 text-sm font-semibold cursor-pointer"
              >
                Title Screen
              </button>
              <button
                onClick={handleOpenGarage}
                className="px-4 py-2.5 rounded-lg border border-stone-700 text-stone-200 hover:bg-stone-800 text-sm font-semibold cursor-pointer"
              >
                Customize Car
              </button>
              <button
                onClick={handleStartRace}
                className="flex items-center gap-2 bg-amber-400 hover:bg-amber-300 text-stone-950 font-display font-bold text-sm px-5 py-2.5 rounded-lg cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Race Again</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
