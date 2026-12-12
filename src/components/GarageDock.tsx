import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Play, ArrowLeft } from 'lucide-react';
import {
  BOOST_COLOR_OPTIONS,
  CAPY_GRADATION_ROSTER,
  CHASSIS_OPTIONS,
  FREE_SKINS,
  SPOILER_OPTIONS,
  WHEEL_OPTIONS,
} from '../data/gameData';
import { CarCustomization } from '../types/game';

interface GarageDockProps {
  customization: CarCustomization;
  onChange: (next: CarCustomization) => void;
  onBack: () => void;
  onStartRace: () => void;
}

type GarageTab = 'skins' | 'chassis' | 'parts' | 'tuning';

export const GarageDock: React.FC<GarageDockProps> = ({
  customization,
  onChange,
  onBack,
  onStartRace,
}) => {
  const [tab, setTab] = useState<GarageTab>('skins');
  const [collapsed, setCollapsed] = useState(false);

  const selectedChassis =
    CHASSIS_OPTIONS.find((c) => c.id === customization.chassis) ??
    CHASSIS_OPTIONS[0];

  return (
    <div className="fixed inset-x-0 bottom-4 z-20 flex flex-col items-center pointer-events-none px-4">
      {/* Top-Left Back + Title */}
      <div className="fixed top-4 left-4 right-4 flex items-center justify-between pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-3 bg-stone-950/90 border border-stone-800 rounded-lg px-4 py-2.5">
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 text-sm font-medium text-stone-300 hover:text-amber-400 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Title</span>
          </button>
          <span className="text-stone-600">·</span>
          <span className="font-display font-bold text-base tracking-wide text-amber-400">
            Mr. Superfactirialbara Garage
          </span>
          <span className="text-stone-600 hidden sm:inline">·</span>
          <span className="text-xs text-emerald-400 font-medium hidden sm:inline">
            All Skins Free
          </span>
        </div>

        <button
          onClick={onStartRace}
          className="pointer-events-auto flex items-center gap-2 bg-amber-400 hover:bg-amber-300 text-stone-950 font-display font-bold text-sm px-5 py-2.5 rounded-lg transition-colors cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Start Race</span>
        </button>
      </div>

      {/* Collapse Toggle Handle */}
      <button
        onClick={() => setCollapsed((c) => !c)}
        className="pointer-events-auto mb-1.5 flex items-center gap-1.5 bg-stone-950/90 border border-stone-700 hover:border-amber-400 text-stone-200 text-xs font-medium px-3.5 py-1.5 rounded-md transition-colors cursor-pointer"
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" />
            <span>Show Customizer</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" />
            <span>Hide Controls</span>
          </>
        )}
      </button>

      {/* Collapsible Unified Bottom Control Dock */}
      {!collapsed && (
        <div className="pointer-events-auto w-full max-w-[920px] bg-stone-950/92 border border-stone-800 rounded-xl p-4 shadow-2xl">
          {/* Tab Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-stone-800">
            <div className="flex items-center gap-1 bg-stone-900 p-1 rounded-lg">
              {(
                [
                  { id: 'skins', label: 'Free Skins' },
                  { id: 'chassis', label: 'Chassis' },
                  { id: 'parts', label: 'Wheels & Wing' },
                  { id: 'tuning', label: 'Boost & Tune' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tab === item.id
                      ? 'bg-amber-400 text-stone-950'
                      : 'text-stone-300 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="text-xs text-stone-400 flex items-center gap-2">
              <span>{selectedChassis.name}</span>
              <span>·</span>
              <span>20 Capybara Gradation Grid Ready</span>
            </div>
          </div>

          {/* Tab Body */}
          {tab === 'skins' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 max-h-40 overflow-y-auto custom-scroll pr-1">
                {FREE_SKINS.map((skin) => {
                  const active = customization.skinId === skin.id;
                  return (
                    <button
                      key={skin.id}
                      onClick={() =>
                        onChange({ ...customization, skinId: skin.id })
                      }
                      className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'border-amber-400 bg-stone-900'
                          : 'border-stone-800 bg-stone-900/50 hover:border-stone-600'
                      }`}
                    >
                      <div
                        className="h-4 w-full rounded mb-2"
                        style={{
                          background:
                            skin.id === 'gradation_rainbow'
                              ? 'linear-gradient(90deg, #f43f5e, #f97316, #facc15, #10b981, #06b6d4, #8b5cf6)'
                              : `linear-gradient(90deg, ${skin.primaryHex}, ${skin.secondaryHex})`,
                        }}
                      />
                      <div className="text-xs font-semibold text-stone-100 truncate">
                        {skin.name}
                      </div>
                      <div className="text-[11px] text-emerald-400 font-medium">
                        FREE · 0 Gold
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* 20-Player Capybara Gradation Preview Strip */}
              <div className="pt-2 border-t border-stone-800/80 flex items-center justify-between gap-3">
                <span className="text-xs text-stone-400 whitespace-nowrap">
                  20-Racer Capybara Gradation:
                </span>
                <div className="flex-1 flex items-center gap-1">
                  {CAPY_GRADATION_ROSTER.map((r) => (
                    <div
                      key={r.index}
                      title={`#${r.number} ${r.name}`}
                      className="h-3 flex-1 rounded-sm"
                      style={{
                        background: `linear-gradient(180deg, ${r.primaryHex}, ${r.secondaryHex})`,
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'chassis' && (
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
              {CHASSIS_OPTIONS.map((ch) => {
                const active = customization.chassis === ch.id;
                return (
                  <button
                    key={ch.id}
                    onClick={() =>
                      onChange({ ...customization, chassis: ch.id })
                    }
                    className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'border-amber-400 bg-stone-900'
                        : 'border-stone-800 bg-stone-900/50 hover:border-stone-600'
                    }`}
                  >
                    <div className="text-xs font-bold text-stone-100 mb-1">
                      {ch.name}
                    </div>
                    <div className="text-[11px] text-stone-400 line-clamp-2 mb-2">
                      {ch.desc}
                    </div>
                    <div className="text-[11px] font-mono-num text-amber-400">
                      SPD {ch.speedBonus >= 0 ? `+${ch.speedBonus}` : ch.speedBonus} · ACC{' '}
                      {ch.accelBonus >= 0 ? `+${ch.accelBonus}` : ch.accelBonus}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'parts' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <div className="text-xs font-semibold text-stone-300 mb-2">
                  Wheels & Rims
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {WHEEL_OPTIONS.map((w) => (
                    <button
                      key={w.id}
                      onClick={() =>
                        onChange({ ...customization, wheelStyle: w.id })
                      }
                      className={`px-2.5 py-2 text-xs rounded-md border text-left transition-colors cursor-pointer ${
                        customization.wheelStyle === w.id
                          ? 'border-amber-400 bg-stone-900 text-amber-300 font-semibold'
                          : 'border-stone-800 text-stone-300 hover:border-stone-600'
                      }`}
                    >
                      {w.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-stone-300 mb-2">
                  Rear Spoiler
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {SPOILER_OPTIONS.map((s) => (
                    <button
                      key={s.id}
                      onClick={() =>
                        onChange({ ...customization, spoilerStyle: s.id })
                      }
                      className={`px-2.5 py-2 text-xs rounded-md border text-left transition-colors cursor-pointer ${
                        customization.spoilerStyle === s.id
                          ? 'border-amber-400 bg-stone-900 text-amber-300 font-semibold'
                          : 'border-stone-800 text-stone-300 hover:border-stone-600'
                      }`}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-stone-300 mb-2">
                  Driver Headwear
                </div>
                <button
                  onClick={() =>
                    onChange({
                      ...customization,
                      capyHatEnabled: !customization.capyHatEnabled,
                    })
                  }
                  className={`w-full px-3 py-2.5 text-xs rounded-md border flex items-center justify-between transition-colors cursor-pointer ${
                    customization.capyHatEnabled
                      ? 'border-amber-400 bg-stone-900 text-amber-300 font-semibold'
                      : 'border-stone-800 text-stone-300'
                  }`}
                >
                  <span>Mr. Superfactirialbara $ Hat</span>
                  <span>{customization.capyHatEnabled ? 'ON' : 'OFF'}</span>
                </button>
                <p className="text-[11px] text-stone-400 mt-1.5">
                  Signature golden $ crown hat worn by Mr. Superfactirialbara.
                </p>
              </div>
            </div>
          )}

          {tab === 'tuning' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
              <div>
                <div className="text-xs font-semibold text-stone-300 mb-2">
                  Nitro Flame Color
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {BOOST_COLOR_OPTIONS.map((b) => (
                    <button
                      key={b.id}
                      onClick={() =>
                        onChange({ ...customization, boostColor: b.id })
                      }
                      className={`px-2.5 py-1.5 text-xs rounded-md border flex items-center gap-1.5 transition-colors cursor-pointer ${
                        customization.boostColor === b.id
                          ? 'border-amber-400 bg-stone-900 text-white font-semibold'
                          : 'border-stone-800 text-stone-300 hover:border-stone-600'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: b.hex }}
                      />
                      <span>{b.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-stone-300">
                    Gear Ratio (Accel vs Top Speed)
                  </span>
                  <span className="font-mono-num text-amber-400">
                    {customization.topSpeedTune > 0
                      ? `+${customization.topSpeedTune} Speed`
                      : customization.topSpeedTune < 0
                        ? `${Math.abs(customization.topSpeedTune)} Accel`
                        : 'Balanced'}
                  </span>
                </div>
                <input
                  type="range"
                  min={-2}
                  max={2}
                  step={1}
                  value={customization.topSpeedTune}
                  onChange={(e) =>
                    onChange({
                      ...customization,
                      topSpeedTune: Number(e.target.value),
                    })
                  }
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-stone-500 mt-0.5">
                  <span>Quick Launch</span>
                  <span>Max Top Speed</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-stone-300">
                    Suspension (Drift vs Corner Grip)
                  </span>
                  <span className="font-mono-num text-amber-400">
                    {customization.gripTune > 0
                      ? `+${customization.gripTune} Grip`
                      : customization.gripTune < 0
                        ? `${Math.abs(customization.gripTune)} Drift`
                        : 'Balanced'}
                  </span>
                </div>
                <input
                  type="range"
                  min={-2}
                  max={2}
                  step={1}
                  value={customization.gripTune}
                  onChange={(e) =>
                    onChange({
                      ...customization,
                      gripTune: Number(e.target.value),
                    })
                  }
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-stone-500 mt-0.5">
                  <span>Loose Drift</span>
                  <span>Razor Grip</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
