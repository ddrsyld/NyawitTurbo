import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Droplets,
  Pause,
  Play,
  RotateCcw,
  Square,
  StepForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ApiGuidePanel } from './components/ApiGuidePanel';
import { CodeEditorPanel } from './components/CodeEditorPanel';
import { Plantation3DCanvas } from './components/Plantation3DCanvas';
import { ResourceIcon } from './components/ResourceIcons';
import { UpgradesPanel } from './components/UpgradesPanel';
import { SawitVM, ScriptError } from './game/interpreter';
import { SawitSimulation } from './game/simulation';
import { soundEngine } from './game/sound';
import {
  CODE_TEMPLATES,
  CROP_SPECS,
  CameraPreset,
  ConsoleEntry,
  EntityType,
  FarmSnapshot,
  GAME_LEVELS,
  GroundType,
  ITEM_LABELS,
  ItemType,
  RunStatus,
} from './game/types';

type ActiveTab = 'workspace' | 'upgrades' | 'guide';

export default function App() {
  const logIdRef = useRef(1);
  const [logs, setLogs] = useState<ConsoleEntry[]>([]);

  const pushLog = useCallback(
    (type: ConsoleEntry['type'], text: string, line?: number) => {
      setLogs((prev) => {
        const next = [...prev, { id: logIdRef.current++, type, text, line }];
        return next.length > 100 ? next.slice(next.length - 100) : next;
      });
    },
    []
  );

  const simRef = useRef<SawitSimulation | null>(null);
  if (!simRef.current) {
    simRef.current = new SawitSimulation((msg) => {
      pushLog('warn', msg);
    });
  }

  const [code, setCode] = useState<string>(() => {
    const savedCode = simRef.current?.loadFromStorage();
    return savedCode ?? CODE_TEMPLATES[0].code;
  });

  const snapshotRef = useRef<FarmSnapshot>(simRef.current.getSnapshot());
  const [snapshot, setSnapshot] = useState<FarmSnapshot>(() => simRef.current!.getSnapshot());

  const [activeTab, setActiveTab] = useState<ActiveTab>('workspace');
  const [status, setStatus] = useState<RunStatus>('idle');
  const statusRef = useRef<RunStatus>('idle');
  statusRef.current = status;

  const [activeLine, setActiveLine] = useState<number | null>(null);
  const [errorLine, setErrorLine] = useState<number | null>(null);
  const [speedMult, setSpeedMult] = useState<number>(1);
  const speedMultRef = useRef<number>(1);
  speedMultRef.current = speedMult;

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('isometric');
  const [selectedTile, setSelectedTile] = useState<{ x: number; y: number } | null>(null);
  const [muted, setMuted] = useState<boolean>(false);
  const [levelBannerMsg, setLevelBannerMsg] = useState<string | null>(null);

  const vmRef = useRef<SawitVM | null>(null);
  const actionWaitRef = useRef<number>(0);

  const syncSnapshotNow = useCallback(() => {
    if (!simRef.current) return;
    const snap = simRef.current.getSnapshot();
    snapshotRef.current = snap;
    setSnapshot(snap);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      simRef.current?.saveToStorage(code);
    }, 2500);
    return () => {
      window.clearInterval(timer);
      simRef.current?.saveToStorage(code);
    };
  }, [code]);

  // Main 60fps simulation & VM loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let lastUiSync = 0;

    const tickLoop = (now: number) => {
      const dt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;

      const sim = simRef.current;
      if (sim) {
        const mult = speedMultRef.current;
        sim.tick(dt * mult);

        if (statusRef.current === 'running' && vmRef.current) {
          actionWaitRef.current -= dt * sim.getEffectiveDroneSpeed() * mult;

          let safetyIter = 0;
          while (actionWaitRef.current <= 0 && statusRef.current === 'running' && safetyIter < 30) {
            safetyIter++;
            try {
              const stepRes = vmRef.current.step();
              if (!stepRes) {
                vmRef.current = null;
                setStatus('idle');
                statusRef.current = 'idle';
                setActiveLine(null);
                pushLog('info', 'Eksekusi skrip selesai.');
                break;
              }
              setActiveLine(stepRes.line);
              actionWaitRef.current += stepRes.costTicks;
            } catch (err) {
              vmRef.current = null;
              setStatus('error');
              statusRef.current = 'error';
              soundEngine.playError();
              if (err instanceof ScriptError) {
                setErrorLine(err.line);
                pushLog('error', err.message, err.line);
              } else {
                const msg = err instanceof Error ? err.message : 'Kesalahan eksekusi skrip';
                pushLog('error', msg);
              }
              break;
            }
          }
        }

        snapshotRef.current = sim.getSnapshot();
        if (now - lastUiSync >= 85) {
          lastUiSync = now;
          setSnapshot(snapshotRef.current);
        }
      }

      rafId = requestAnimationFrame(tickLoop);
    };

    rafId = requestAnimationFrame(tickLoop);
    return () => cancelAnimationFrame(rafId);
  }, [pushLog]);

  const startScript = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    setErrorLine(null);
    setActiveLine(null);
    actionWaitRef.current = 0;

    try {
      const vm = new SawitVM(code, sim, (text, line) => {
        pushLog('print', text, line);
      });
      vmRef.current = vm;
      setStatus('running');
      statusRef.current = 'running';
      setActiveTab('workspace');
      pushLog('info', 'Drone mulai bekerja di kebun!');
    } catch (err) {
      vmRef.current = null;
      setStatus('error');
      statusRef.current = 'error';
      soundEngine.playError();
      if (err instanceof ScriptError) {
        setErrorLine(err.line);
        pushLog('error', err.message, err.line);
      } else {
        pushLog('error', err instanceof Error ? err.message : 'Kesalahan sintaks');
      }
    }
  }, [code, pushLog]);

  const stopScript = useCallback(() => {
    vmRef.current = null;
    actionWaitRef.current = 0;
    setStatus('idle');
    statusRef.current = 'idle';
    setActiveLine(null);
    pushLog('info', 'Drone berhenti.');
  }, [pushLog]);

  const togglePause = useCallback(() => {
    if (status === 'running') {
      setStatus('paused');
      statusRef.current = 'paused';
    } else if (status === 'paused') {
      setStatus('running');
      statusRef.current = 'running';
    } else {
      startScript();
    }
  }, [status, startScript]);

  const stepOnce = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    setErrorLine(null);

    if (!vmRef.current) {
      try {
        vmRef.current = new SawitVM(code, sim, (text, line) => {
          pushLog('print', text, line);
        });
      } catch (err) {
        soundEngine.playError();
        setStatus('error');
        if (err instanceof ScriptError) {
          setErrorLine(err.line);
          pushLog('error', err.message, err.line);
        }
        return;
      }
    }

    setStatus('paused');
    statusRef.current = 'paused';
    try {
      const stepRes = vmRef.current.step();
      if (!stepRes) {
        vmRef.current = null;
        setStatus('idle');
        statusRef.current = 'idle';
        setActiveLine(null);
        pushLog('info', 'Eksekusi skrip selesai.');
      } else {
        setActiveLine(stepRes.line);
      }
      syncSnapshotNow();
    } catch (err) {
      vmRef.current = null;
      setStatus('error');
      statusRef.current = 'error';
      soundEngine.playError();
      if (err instanceof ScriptError) {
        setErrorLine(err.line);
        pushLog('error', err.message, err.line);
      }
    }
  }, [code, pushLog, syncSnapshotNow]);

  const handleResetDrone = useCallback(() => {
    stopScript();
    simRef.current?.resetDronePositionOnly();
    syncSnapshotNow();
  }, [stopScript, syncSnapshotNow]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.muted = next;
  };

  const handleInsertSnippet = (snippet: string) => {
    setCode((prev) => `${prev.trimEnd()}\n\n${snippet}\n`);
    setActiveTab('workspace');
  };

  const handleClaimLevelUp = useCallback(() => {
    const res = simRef.current?.claimLevelUp();
    if (!res) return;
    syncSnapshotNow();
    simRef.current?.saveToStorage(code);
    pushLog('info', `Naik ke Level ${res.newLevel}! Hadiah: ${res.rewardMessage}`);
    setLevelBannerMsg(`Selamat! Naik ke Level ${res.newLevel} · ${res.rewardMessage}`);
    window.setTimeout(() => setLevelBannerMsg(null), 5000);
  }, [code, pushLog, syncSnapshotNow]);

  const currentLevelSpec =
    GAME_LEVELS.find((l) => l.level === snapshot.level) ?? null;
  const currentLevelProgress = currentLevelSpec
    ? currentLevelSpec.getProgress(
        snapshot.inventory,
        snapshot.worldSize,
        snapshot.totalHarvested
      )
    : null;

  const inspectCoords = selectedTile ?? { x: snapshot.droneX, y: snapshot.droneY };
  const inspectedTile =
    snapshot.tiles[inspectCoords.x]?.[inspectCoords.y] ?? snapshot.tiles[0]?.[0];

  const itemsOrder: ItemType[] = [
    ItemType.Biomassa,
    ItemType.Pupuk,
    ItemType.TBS,
    ItemType.CPO,
    ItemType.Energi,
  ];

  return (
    <div className="flex flex-col h-screen w-screen bg-[#dce8dc] text-[#2c251d] overflow-hidden">
      {/* Cozy Game Top Bar: Clean 3-Zone Contract */}
      <header className="h-16 shrink-0 px-5 flex items-center justify-between gap-8">
        <div className="flex items-center gap-3 shrink-0">
          <span className="font-display text-xl font-bold tracking-tight text-[#253624] whitespace-nowrap shrink-0">
            Kebun Sawit
          </span>
          <span className="text-xs font-display font-semibold text-[#7d5519] bg-[#fef3c7] border-2 border-[#e5c171] px-2.5 py-0.5 rounded-lg whitespace-nowrap shrink-0 tabular-nums">
            {snapshot.level > GAME_LEVELS.length
              ? 'Mandor Ahli'
              : `Level ${snapshot.level}`}
          </span>
        </div>

        {/* Cozy Wooden Segmented Navigation */}
        <nav className="flex items-center gap-1.5 p-1 bg-[#ede4cf] border-2 border-[#cbbba0] rounded-2xl">
          {(
            [
              { id: 'workspace', label: 'Kebun' },
              { id: 'upgrades', label: 'Level & Riset' },
              { id: 'guide', label: 'Buku Panduan' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-1.5 rounded-xl font-display text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-[#fbf7ee] text-[#2c251d] shadow-[0_2px_0_#cbbba0]'
                  : 'text-[#6d5d4b] hover:text-[#2c251d]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {/* Primary Play / Stop Action */}
        <div className="shrink-0">
          {status === 'running' ? (
            <button
              type="button"
              onClick={stopScript}
              className="px-5 py-2 rounded-xl font-display text-sm font-semibold bg-[#ef4444] hover:bg-[#f87171] text-white border-2 border-[#b91c1c] border-b-4 active:border-b-2 active:translate-y-[2px] transition-all inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Berhenti</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={startScript}
              className="px-5 py-2 rounded-xl font-display text-sm font-semibold bg-[#f59e0b] hover:bg-[#fbbf24] text-[#2c1a05] border-2 border-[#b45309] border-b-4 active:border-b-2 active:translate-y-[2px] transition-all inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Jalankan</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-h-0 overflow-hidden">
        {activeTab === 'workspace' && (
          <div className="flex flex-col lg:flex-row h-full min-h-0 px-4 pb-4 gap-3.5">
            {/* Left: Cozy 3D Plantation Frame */}
            <div className="flex flex-col lg:w-[57%] h-[48%] lg:h-full min-h-0 gap-2.5">
              {/* Resource Tray */}
              <div className="px-4 py-2 bg-[#fbf7ee] border-2 border-[#cbbba0] rounded-2xl shadow-[0_3px_0_#c6b497] flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 shrink-0">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  {itemsOrder.map((item) => (
                    <div
                      key={item}
                      className="flex items-center gap-1.5 text-xs tabular-nums"
                      title={ITEM_LABELS[item].name}
                    >
                      <ResourceIcon item={item} className="w-4 h-4 shrink-0" />
                      <span className="text-[#6d5d4b] font-medium">{ITEM_LABELS[item].name}</span>
                      <span className="font-display font-bold text-[#2c251d]">
                        {snapshot.inventory[item]}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-3 text-xs tabular-nums shrink-0">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#0369a1]">
                    <Droplets className="w-3.5 h-3.5" />
                    <span>
                      Air {Math.floor(snapshot.waterTank)}/{snapshot.maxWaterTank}
                    </span>
                  </span>
                  {snapshot.turboActive && (
                    <span className="text-[#a16207] font-bold">· Turbo Aktif</span>
                  )}
                </div>
              </div>

              {/* 3D Viewport Container with Floating Mission Card */}
              <div className="relative flex-1 min-h-0 rounded-2xl border-2 border-[#adc2ae] overflow-hidden bg-[#dbe9dc]">
                <Plantation3DCanvas
                  snapshotRef={snapshotRef}
                  cameraPreset={cameraPreset}
                  selectedTile={selectedTile}
                  onSelectTile={setSelectedTile}
                />

                {/* Top-Left Cozy Level Objective Card */}
                {currentLevelSpec && currentLevelProgress ? (
                  <div className="absolute top-3 left-3 z-10 w-[268px] bg-[#fbf7ee]/96 border-2 border-[#cbbba0] rounded-xl p-3 shadow-[0_3px_0_#c6b497] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-xs font-bold text-[#b45309]">
                        Level {currentLevelSpec.level} · {currentLevelSpec.title}
                      </span>
                      <span className="text-[11px] font-bold text-[#2c251d] tabular-nums">
                        {currentLevelProgress.current}/{currentLevelProgress.target}
                      </span>
                    </div>

                    <p className="text-xs font-medium text-[#2c251d] leading-snug">
                      {currentLevelSpec.goalLabel}
                    </p>

                    <div className="w-full h-2 bg-[#e5dac4] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#22c55e] transition-all"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              (currentLevelProgress.current / currentLevelProgress.target) * 100
                            )
                          )}%`,
                        }}
                      />
                    </div>

                    <p className="text-[11px] text-[#6d5d4b] leading-snug">
                      {currentLevelSpec.hint}
                    </p>

                    <div className="flex items-center gap-2 pt-0.5">
                      {currentLevelProgress.completed ? (
                        <button
                          type="button"
                          onClick={handleClaimLevelUp}
                          className="flex-1 py-1.5 px-3 rounded-xl font-display text-xs font-semibold bg-[#22c55e] hover:bg-[#4ade80] text-[#052e16] border-2 border-[#15803d] border-b-4 active:border-b-2 active:translate-y-[2px] transition-all whitespace-nowrap"
                        >
                          Naik ke Level {currentLevelSpec.level + 1}!
                        </button>
                      ) : (
                        currentLevelSpec.suggestedTemplateId && (
                          <button
                            type="button"
                            onClick={() => {
                              const tpl = CODE_TEMPLATES.find(
                                (t) => t.id === currentLevelSpec.suggestedTemplateId
                              );
                              if (tpl) setCode(tpl.code);
                            }}
                            className="py-1 px-2.5 rounded-lg text-[11px] font-semibold bg-[#f3ebd8] hover:bg-[#e8dcc2] text-[#4a3e31] border border-[#cbbba0] transition-colors whitespace-nowrap"
                          >
                            Pakai Contoh Level Ini
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="absolute top-3 left-3 z-10 bg-[#fbf7ee]/96 border-2 border-[#86c993] rounded-xl px-3.5 py-2.5 shadow-[0_3px_0_#92b798] flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#15803d]" />
                    <span className="font-display text-xs font-bold text-[#15803d]">
                      Semua Level Selesai · Kebun Otomatis Penuh!
                    </span>
                  </div>
                )}

                {/* Temporary Level-Up Toast */}
                {levelBannerMsg && (
                  <div className="absolute top-3 right-3 z-20 max-w-xs bg-[#ecf7ed] border-2 border-[#15803d] rounded-xl px-3.5 py-2.5 shadow-[0_3px_0_#15803d] text-xs font-semibold text-[#14532d]">
                    {levelBannerMsg}
                  </div>
                )}
              </div>

              {/* Cozy Controls & Tile Inspector Strip */}
              <div className="px-3.5 py-2 bg-[#fbf7ee] border-2 border-[#cbbba0] rounded-2xl shadow-[0_3px_0_#c6b497] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={togglePause}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#f3ebd8] hover:bg-[#eae0c8] text-[#2c251d] border-2 border-[#cbbba0] border-b-[3px] active:border-b-2 active:translate-y-[1px] inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    {status === 'running' ? (
                      <>
                        <Pause className="w-3.5 h-3.5 text-[#b45309]" />
                        <span>Jeda</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 text-[#15803d]" />
                        <span>{status === 'paused' ? 'Lanjut' : 'Mulai'}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={stepOnce}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#f3ebd8] hover:bg-[#eae0c8] text-[#2c251d] border-2 border-[#cbbba0] border-b-[3px] active:border-b-2 active:translate-y-[1px] inline-flex items-center gap-1.5 whitespace-nowrap"
                    title="Jalankan 1 langkah kode"
                  >
                    <StepForward className="w-3.5 h-3.5 text-[#5c4d3c]" />
                    <span>Langkah</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleResetDrone}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-[#f3ebd8] hover:bg-[#eae0c8] text-[#2c251d] border-2 border-[#cbbba0] border-b-[3px] active:border-b-2 active:translate-y-[1px] inline-flex items-center gap-1 whitespace-nowrap"
                    title="Kembalikan drone ke (0, 0)"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[#5c4d3c]" />
                    <span>Reset</span>
                  </button>
                </div>

                {/* Tile Inspector summary */}
                <div className="text-xs text-[#5c4d3c] tabular-nums flex items-center gap-2">
                  <span className="font-semibold text-[#2c251d]">
                    ({inspectCoords.x}, {inspectCoords.y})
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {inspectedTile?.ground === GroundType.TanahGembur ? 'Gembur' : 'Semak'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#15803d]">
                    {inspectedTile?.entity
                      ? `${CROP_SPECS[inspectedTile.entity].shortName} ${Math.round(
                          inspectedTile.growth * 100
                        )}%`
                      : 'Kosong'}
                  </span>
                  {selectedTile && (
                    <button
                      type="button"
                      onClick={() => setSelectedTile(null)}
                      className="text-[#b45309] font-semibold hover:underline whitespace-nowrap"
                    >
                      Ikuti Drone
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-0.5 p-0.5 bg-[#ede4cf] border border-[#cbbba0] rounded-xl">
                    {[1, 2, 4].map((mult) => (
                      <button
                        key={mult}
                        type="button"
                        onClick={() => setSpeedMult(mult)}
                        className={`px-2 py-1 text-xs font-bold rounded-lg transition-colors tabular-nums whitespace-nowrap ${
                          speedMult === mult
                            ? 'bg-[#f59e0b] text-[#2c1a05]'
                            : 'text-[#6d5d4b] hover:text-[#2c251d]'
                        }`}
                      >
                        {mult}x
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-0.5 p-0.5 bg-[#ede4cf] border border-[#cbbba0] rounded-xl">
                    {(
                      [
                        { id: 'isometric', label: 'Iso' },
                        { id: 'top', label: 'Atas' },
                        { id: 'follow', label: 'Ikuti' },
                      ] as const
                    ).map((cam) => (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => setCameraPreset(cam.id)}
                        className={`px-2 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                          cameraPreset === cam.id
                            ? 'bg-[#22c55e] text-[#052e16]'
                            : 'text-[#6d5d4b] hover:text-[#2c251d]'
                        }`}
                      >
                        {cam.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-label={muted ? 'Aktifkan suara' : 'Bisukan suara'}
                    className="p-1.5 rounded-xl bg-[#f3ebd8] hover:bg-[#eae0c8] text-[#4a3e31] border-2 border-[#cbbba0]"
                  >
                    {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Right: Cozy Notebook Code Editor */}
            <div className="lg:w-[43%] h-[52%] lg:h-full min-h-0">
              <CodeEditorPanel
                code={code}
                onChangeCode={(next) => {
                  setCode(next);
                  if (status === 'error') {
                    setErrorLine(null);
                    setStatus('idle');
                  }
                }}
                activeLine={activeLine}
                errorLine={errorLine}
                status={status}
                logs={logs}
                onClearLogs={() => setLogs([])}
              />
            </div>
          </div>
        )}

        {activeTab === 'upgrades' && (
          <UpgradesPanel
            snapshot={snapshot}
            onClaimLevelUp={handleClaimLevelUp}
            onUpgradeGrid={() => {
              if (simRef.current?.upgradeGrid()) {
                syncSnapshotNow();
                simRef.current.saveToStorage(code);
              }
            }}
            onUpgradeSpeed={() => {
              if (simRef.current?.upgradeSpeed()) {
                syncSnapshotNow();
                simRef.current.saveToStorage(code);
              }
            }}
            onUpgradeWater={() => {
              if (simRef.current?.upgradeWater()) {
                syncSnapshotNow();
                simRef.current.saveToStorage(code);
              }
            }}
            onUnlockCrop={(entity: EntityType) => {
              if (simRef.current?.unlockCrop(entity)) {
                syncSnapshotNow();
                simRef.current.saveToStorage(code);
              }
            }}
            onResetProgress={() => {
              stopScript();
              simRef.current?.resetProgress();
              setSelectedTile(null);
              setCode(CODE_TEMPLATES[0].code);
              syncSnapshotNow();
              pushLog('info', 'Kebun direset kembali ke Level 1.');
            }}
          />
        )}

        {activeTab === 'guide' && <ApiGuidePanel onInsertSnippet={handleInsertSnippet} />}
      </main>
    </div>
  );
}
