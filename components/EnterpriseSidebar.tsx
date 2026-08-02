import React, { useState } from 'react';
import { 
  Factory, Download, Printer, Settings2, ChevronDown, ChevronUp, Cpu, Sliders, 
  FileCode, Target, Layers, RotateCcw, CheckCircle2, Search, Filter, Sparkles, Zap, ChevronRight, ChevronLeft, Eye,
  ArrowUp, ArrowDown, ArrowLeft, ArrowRight, RotateCw
} from 'lucide-react';
import { CardData, PrintSettings } from '../types';
import { DuplexCalibrationModal } from './DuplexCalibrationModal';
import { 
  formatDimension, 
  exportVectorDieCutSvg, 
  exportDigitalCutterDxf, 
  exportEskoIcut, 
  exportRolandContourCut, 
  exportHpglPlotterFile, 
  exportMimakiFineCut, 
  exportMultigrafTemplate, 
  exportSpotUvLayer, 
  exportCip4JdfXml, 
  exportDeckCsv
} from '../utils';
import {
  LASERJET_TARGET_RULER_MINOR_STEP_MM,
  loadLaserJetProfiles,
  resetLaserJetCalibration,
  resolveLaserJetCalibrationForContext,
} from '../duplexCalibration';

interface EnterpriseSidebarProps {
  settings: PrintSettings;
  setSettings: React.Dispatch<React.SetStateAction<PrintSettings>>;
  cards: CardData[];
  numPages: number;
  layoutSpecs: {
    columns: number;
    rows: number;
    cardWidth: number;
    cardHeight: number;
    pageWidth: number;
    pageHeight: number;
    slotsPerPage: number;
  };
  handleGenerateCalibrationSheet: () => void;
}

export const EnterpriseSidebar: React.FC<EnterpriseSidebarProps> = ({
  settings,
  setSettings,
  cards,
  numPages,
  layoutSpecs,
  handleGenerateCalibrationSheet,
}) => {
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [showCalibrationModal, setShowCalibrationModal] = useState<boolean>(false);
  const [nudgeStep, setNudgeStep] = useState<number>(0.05);
  type TabType = 'prepress' | 'calibration' | 'exports';
  const [activeTab, setActiveTab] = useState<TabType>('prepress');

  const { columns, rows, cardWidth, cardHeight, pageWidth, pageHeight } = layoutSpecs;
  const bleed = settings.bleed !== undefined ? settings.bleed : 0.2;
  const gap = settings.gap || 0;

  if (isCollapsed) {
    return (
      <aside className="w-12 bg-[#121418] border-l border-stone-800 flex flex-col items-center py-4 space-y-4 no-print z-10 transition-all flex-shrink-0">
        <button
          type="button"
          onClick={() => setIsCollapsed(false)}
          className="w-8 h-8 rounded bg-stone-800 hover:bg-stone-700 text-amber-400 border border-stone-700 flex items-center justify-center transition-transform"
          title="Expand Prepress & Export Panel"
        >
          <ChevronLeft size={16} />
        </button>

        <div className="w-8 h-px bg-stone-800" />

        {[
          { id: 'prepress', icon: Settings2, title: 'Prepress' },
          { id: 'calibration', icon: Target, title: 'Calibration' },
          { id: 'exports', icon: Download, title: 'Exports' },
        ].map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTab(t.id as any);
                setIsCollapsed(false);
              }}
              className={`w-8 h-8 rounded flex items-center justify-center transition-all ${
                activeTab === t.id ? 'bg-amber-950/60 text-amber-400 border border-amber-800/60' : 'text-stone-400 hover:text-stone-100 hover:bg-stone-800'
              }`}
              title={t.title}
            >
              <Icon size={16} />
            </button>
          );
        })}
      </aside>
    );
  }

  return (
    <aside className="w-76 bg-[#121418] text-stone-100 border-l border-stone-800 flex flex-col no-print z-10 font-sans shadow-md flex-shrink-0 transition-all">
      {/* Sidebar Header */}
      <div className="p-3 border-b border-stone-800 flex items-center justify-between bg-stone-950">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-red-700 rounded flex items-center justify-center text-white font-mono font-bold">
            <Cpu size={14} />
          </div>
          <div>
            <h2 className="text-xs font-bold font-display uppercase tracking-wider text-stone-100">
              Prepress Tools
            </h2>
            <p className="text-[9px] text-stone-400 font-mono">LaserJet &amp; Prepress Tools</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsCollapsed(true)}
          className="p-1 rounded text-stone-400 hover:text-white hover:bg-stone-800 transition-colors"
          title="Collapse Panel"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {/* Compact 3-Tab Navigation Strip */}
      <div className="bg-stone-950 p-1 border-b border-stone-800 grid grid-cols-3 gap-1 text-[10px] font-mono">
        {[
          { id: 'prepress', label: 'Marks', icon: Settings2 },
          { id: 'calibration', label: 'Align', icon: Target },
          { id: 'exports', label: 'Export', icon: Download },
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-1.5 px-1 rounded transition-all flex flex-col items-center gap-0.5 text-center ${
                isActive
                  ? 'bg-stone-800 text-amber-400 font-bold border border-stone-700'
                  : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800/40'
              }`}
            >
              <Icon size={13} className={isActive ? 'text-amber-400' : 'text-stone-400'} />
              <span className="truncate w-full">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Tab Content */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
        
        {/* ========================================================================= */}
        {/* TAB 1: PREPRESS MARKS & GUIDES */}
        {/* ========================================================================= */}
        {activeTab === 'prepress' && (
          <div className="space-y-3 animate-fade-in font-mono">
            <div className="flex justify-between items-center text-[11px] font-bold text-stone-300 font-sans">
              <span className="uppercase tracking-wider">Crop & Trim Marks</span>
              <button 
                type="button"
                onClick={() => setSettings(s => ({ ...s, showCutLines: true, showCropMarks: true, showRegistrationMarks: true, showPrepressSlug: true }))}
                className="text-[9.5px] text-amber-400 hover:underline font-mono"
              >
                Enable All
              </button>
            </div>

            <div className="space-y-2 bg-stone-950 p-3 rounded border border-stone-800">
              {[
                { label: 'Crop Cutting Marks', key: 'showCropMarks' },
                { label: 'Card Corner Cut Lines', key: 'showCutLines' },
                { label: 'Registration Targets', key: 'showRegistrationMarks' },
                { label: 'Prepress Slug Header', key: 'showPrepressSlug' },
                { label: 'Color Control Bar', key: 'showColorBar' },
                { label: 'Inner Safe Zone (0.125")', key: 'showSafeZone' },
              ].map(item => (
                <div key={item.key} className="flex items-center justify-between text-[11px]">
                  <span className="text-stone-300 font-sans">{item.label}</span>
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, [item.key]: !s[item.key as keyof PrintSettings] }))}
                    className={`relative inline-flex h-4 w-8 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${settings[item.key as keyof PrintSettings] ? 'bg-amber-500' : 'bg-stone-800'}`}
                  >
                    <span className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-stone-950 shadow transition duration-200 ease-in-out ${settings[item.key as keyof PrintSettings] ? 'translate-x-4' : 'translate-x-0'}`} />
                  </button>
                </div>
              ))}
            </div>

            {/* Optical Camera Fiducials */}
            <div className="space-y-2 bg-stone-950 p-3 rounded border border-stone-800">
              <div className="flex justify-between items-center">
                <span className="text-[11px] font-bold text-stone-300 font-sans">Camera Optical Dots (Zünd/Summa)</span>
                <button 
                  type="button"
                  onClick={() => setSettings(s => ({ ...s, showOpticalFiducials: !s.showOpticalFiducials }))}
                  className={`relative inline-flex h-4 w-8 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${settings.showOpticalFiducials ? 'bg-amber-500' : 'bg-stone-800'}`}
                >
                  <span className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-stone-950 shadow transition duration-200 ease-in-out ${settings.showOpticalFiducials ? 'translate-x-4' : 'translate-x-0'}`} />
                </button>
              </div>

              {settings.showOpticalFiducials && (
                <div className="pt-2 space-y-2 text-[10.5px]">
                  <div className="flex justify-between items-center">
                    <span className="text-stone-400">Dot Size (mm):</span>
                    <span className="font-mono text-amber-400">{settings.fiducialSize || 6}mm</span>
                  </div>
                  <input 
                    type="range"
                    min="3"
                    max="10"
                    value={settings.fiducialSize || 6}
                    onChange={(e) => setSettings(s => ({ ...s, fiducialSize: parseInt(e.target.value) }))}
                    className="w-full h-1.5 bg-stone-800 rounded appearance-none cursor-pointer accent-amber-400"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: DUPLEX ALIGNMENT & CALIBRATION */}
        {/* ========================================================================= */}
        {activeTab === 'calibration' && (
          <div className="space-y-3 animate-fade-in font-sans">
            {/* Header */}
            <div className="flex justify-between items-center text-[11px] font-bold text-stone-300">
              <span className="uppercase tracking-wider font-mono">DUPLEX ALIGNMENT SYSTEM</span>
              <button 
                type="button"
                onClick={() => setSettings(current => resetLaserJetCalibration(current))}
                className="text-[9.5px] text-red-400 hover:underline font-mono"
              >
                Reset (0,0)
              </button>
            </div>

            {/* Current Registration Badge */}
            <div className="bg-stone-950 p-2.5 rounded-lg border border-amber-500/30 text-stone-300 space-y-1">
              <div className="flex justify-between items-center text-[10px] font-mono">
                <span className="text-stone-400 font-bold uppercase">Backside Shift:</span>
                <span className="text-amber-400 font-bold">
                  X: {settings.duplexOffsetX || 0}mm | Y: {settings.duplexOffsetY || 0}mm | Skew: {settings.duplexSkewAngle || 0}°
                </span>
              </div>
              <p className="text-[9.5px] text-stone-400 font-sans leading-tight">
                {(() => {
                  const x = settings.duplexOffsetX || 0;
                  const y = settings.duplexOffsetY || 0;
                  if (x === 0 && y === 0) return "Centered (Default 0,0 alignment)";
                  const xDir = x < 0 ? `Pushed ${Math.abs(x)}mm Left ◄` : x > 0 ? `Pushed ${x}mm Right ►` : '';
                  const yDir = y < 0 ? `Pushed ${Math.abs(y)}mm Up ▲` : y > 0 ? `Pushed ${y}mm Down ▼` : '';
                  return `Back page artwork is ${[xDir, yDir].filter(Boolean).join(' and ')}.`;
                })()}
              </p>
            </div>

            {/* Quick Auto-Calibration & Guided Assistant */}
            <div className="grid grid-cols-2 gap-1.5 font-mono text-xs">
              <button
                type="button"
                onClick={() => {
                  setSettings(current => resolveLaserJetCalibrationForContext(current, loadLaserJetProfiles()));
                }}
                className="py-2 bg-gradient-to-r from-emerald-600/30 to-teal-600/30 hover:from-emerald-600/40 hover:to-teal-600/40 text-emerald-300 border border-emerald-500/50 rounded-lg text-[10.5px] font-bold shadow-xs transition-all flex items-center justify-center gap-1 active:scale-95"
                title="Restore a measured profile for this exact LaserJet, tray, paper, sheet, and flip edge"
              >
                <Sparkles size={13} className="text-emerald-400" /> Restore Profile
              </button>

              <button
                type="button"
                onClick={() => setShowCalibrationModal(true)}
                className="py-2 bg-gradient-to-r from-amber-500/20 to-amber-600/10 hover:from-amber-500/30 hover:to-amber-600/20 text-amber-300 border border-amber-500/40 rounded-lg text-[10.5px] font-bold shadow-xs transition-all flex items-center justify-center gap-1 active:scale-95"
              >
                <Sliders size={13} /> LaserJet Calibration
              </button>
            </div>

            {/* STEP 1: TEST & INSPECT */}
            <div className="space-y-2 bg-stone-950 p-2.5 rounded-lg border border-stone-800">
              <div className="flex justify-between items-center text-[10px] font-mono">
                <span className="font-bold text-amber-400 uppercase tracking-wider">Step 1: Test &amp; Inspect</span>
                <span className="text-[9px] text-amber-300 bg-stone-900 px-1.5 py-0.5 rounded border border-stone-800">Hotkey: L</span>
              </div>

              <div className="grid grid-cols-1 gap-1.5">
                <button
                  type="button"
                  onClick={handleGenerateCalibrationSheet}
                  className="w-full py-1.5 bg-stone-900 hover:bg-stone-800 text-stone-200 border border-stone-700 rounded text-xs font-bold shadow-xs transition-all flex items-center justify-center gap-1.5 font-sans"
                >
                  <Target size={13} className="text-amber-400" /> 1. Generate &amp; Print Target Sheet
                </button>
                <button
                  type="button"
                  onClick={() => setSettings(s => ({ ...s, showLightTable: !s.showLightTable }))}
                  className={`w-full py-1.5 px-2 rounded text-xs font-bold font-mono transition-all flex items-center justify-center gap-1.5 border ${
                    settings.showLightTable 
                      ? 'bg-purple-600/40 text-purple-100 border-purple-500/80 shadow-xs' 
                      : 'bg-stone-900 text-stone-300 border-stone-800 hover:bg-stone-800'
                  }`}
                >
                  <Eye size={13} className={settings.showLightTable ? 'text-purple-300' : 'text-stone-400'} />
                  2. Light-Table Overlay: <span className="uppercase font-black">{settings.showLightTable ? 'ACTIVE' : 'OFF'}</span>
                </button>
              </div>

              {/* Light Table Blend & Intensity Controls */}
              {settings.showLightTable && (
                <div className="pt-2 border-t border-stone-800/80 space-y-1.5 font-mono text-[10px]">
                  <div className="flex justify-between items-center">
                    <span className="text-stone-400 font-sans">Blend Mode:</span>
                    <div className="flex bg-stone-900 p-0.5 rounded border border-stone-800 text-[9px]">
                      <button
                        type="button"
                        onClick={() => setSettings(s => ({ ...s, lightTableMode: 'multiply' }))}
                        className={`px-1.5 py-0.5 rounded ${(!settings.lightTableMode || settings.lightTableMode === 'multiply') ? 'bg-purple-600 text-white font-bold' : 'text-stone-400'}`}
                      >
                        Multiply
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings(s => ({ ...s, lightTableMode: 'difference' }))}
                        className={`px-1.5 py-0.5 rounded ${settings.lightTableMode === 'difference' ? 'bg-purple-600 text-white font-bold' : 'text-stone-400'}`}
                        title="Misaligned edges glow!"
                      >
                        Glow
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings(s => ({ ...s, lightTableMode: 'xray' }))}
                        className={`px-1.5 py-0.5 rounded ${settings.lightTableMode === 'xray' ? 'bg-purple-600 text-white font-bold' : 'text-stone-400'}`}
                      >
                        X-Ray
                      </button>
                    </div>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-stone-400 font-sans">Intensity:</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="range"
                        min="20"
                        max="90"
                        step="5"
                        value={settings.lightTableOpacity !== undefined ? settings.lightTableOpacity : 50}
                        onChange={(e) => setSettings(s => ({ ...s, lightTableOpacity: parseInt(e.target.value) }))}
                        className="w-20 h-1.5 bg-stone-800 rounded appearance-none cursor-pointer accent-purple-400"
                      />
                      <span className="text-purple-300 font-bold min-w-[28px] text-right">{settings.lightTableOpacity !== undefined ? settings.lightTableOpacity : 50}%</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* STEP 2: NUDGE & CALIBRATE */}
            <div className="space-y-2 bg-stone-950 p-3 rounded-lg border border-stone-800">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider font-mono">
                  Step 2: Shift Calibration
                </span>
                <div className="flex items-center gap-1 bg-stone-900 p-0.5 rounded border border-stone-800 text-[9.5px] font-mono">
                  <button
                    type="button"
                    onClick={() => setNudgeStep(0.01)}
                    className={`px-1.5 py-0.5 rounded ${nudgeStep === 0.01 ? 'bg-amber-400 text-stone-950 font-bold' : 'text-stone-400'}`}
                  >
                    0.01mm
                  </button>
                  <button
                    type="button"
                    onClick={() => setNudgeStep(0.05)}
                    className={`px-1.5 py-0.5 rounded ${nudgeStep === 0.05 ? 'bg-amber-400 text-stone-950 font-bold' : 'text-stone-400'}`}
                  >
                    0.05mm
                  </button>
                </div>
              </div>

              {/* Nudge Methods Help Box */}
              <div className="bg-purple-950/30 border border-purple-800/40 p-2 rounded text-[9.5px] font-sans text-purple-200 space-y-0.5">
                <div className="font-bold font-mono text-purple-300">⚡ 3 Ways to Nudge Backside:</div>
                <div>1. <strong>🖱️ Drag Overlay</strong>: Click &amp; drag purple sheet on screen</div>
                <div>2. <strong>⌨️ Keyboard</strong>: Press <kbd className="bg-stone-800 px-1 rounded text-amber-300 font-mono">← ↑ ↓ →</kbd> Arrow keys</div>
                <div>3. <strong>🕹️ D-Pad</strong>: Click directional buttons below</div>
              </div>

              {/* D-Pad Buttons with Direction Hints */}
              <div className="flex flex-col items-center gap-1 py-1">
                <button
                  type="button"
                  onClick={() => setSettings(s => ({ ...s, duplexOffsetY: Math.round(((s.duplexOffsetY || 0) - nudgeStep) * 100) / 100 }))}
                  className="w-10 h-7 bg-stone-800 hover:bg-stone-700 active:bg-amber-400 active:text-stone-950 text-stone-200 border border-stone-700 rounded flex items-center justify-center font-bold transition-all shadow-xs"
                  title={`Pull Backside UP by ${nudgeStep}mm`}
                >
                  <ArrowUp size={14} />
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, duplexOffsetX: Math.round(((s.duplexOffsetX || 0) - nudgeStep) * 100) / 100 }))}
                    className="w-10 h-7 bg-stone-800 hover:bg-stone-700 active:bg-amber-400 active:text-stone-950 text-stone-200 border border-stone-700 rounded flex items-center justify-center font-bold transition-all shadow-xs"
                    title={`Pull Backside LEFT by ${nudgeStep}mm`}
                  >
                    <ArrowLeft size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, duplexOffsetX: 0, duplexOffsetY: 0 }))}
                    className="px-2 h-7 bg-red-950/40 hover:bg-red-900/60 text-red-300 border border-red-900/60 rounded text-[9px] font-mono font-bold"
                    title="Reset Shift to 0,0"
                  >
                    0,0
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, duplexOffsetX: Math.round(((s.duplexOffsetX || 0) + nudgeStep) * 100) / 100 }))}
                    className="w-10 h-7 bg-stone-800 hover:bg-stone-700 active:bg-amber-400 active:text-stone-950 text-stone-200 border border-stone-700 rounded flex items-center justify-center font-bold transition-all shadow-xs"
                    title={`Pull Backside RIGHT by ${nudgeStep}mm`}
                  >
                    <ArrowRight size={14} />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setSettings(s => ({ ...s, duplexOffsetY: Math.round(((s.duplexOffsetY || 0) + nudgeStep) * 100) / 100 }))}
                  className="w-10 h-7 bg-stone-800 hover:bg-stone-700 active:bg-amber-400 active:text-stone-950 text-stone-200 border border-stone-700 rounded flex items-center justify-center font-bold transition-all shadow-xs"
                  title={`Pull Backside DOWN by ${nudgeStep}mm`}
                >
                  <ArrowDown size={14} />
                </button>
              </div>

              {/* Direct Readout Steppers & Vernier Mark Selector */}
              <div className="space-y-1.5 pt-2 border-t border-stone-800/80 font-mono text-[10.5px]">
                <div className="flex justify-between items-center">
                  <span className="text-stone-400 font-sans">Shift X (Horizontal):</span>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => setSettings(s => ({ ...s, duplexOffsetX: Math.round(((s.duplexOffsetX || 0) - 0.05) * 100) / 100 }))} className="w-5 h-5 bg-stone-800 rounded flex items-center justify-center text-stone-300 font-bold hover:bg-stone-700 text-xs">-</button>
                    <span className="text-amber-400 font-bold min-w-[50px] text-center">{settings.duplexOffsetX || 0} mm</span>
                    <button type="button" onClick={() => setSettings(s => ({ ...s, duplexOffsetX: Math.round(((s.duplexOffsetX || 0) + 0.05) * 100) / 100 }))} className="w-5 h-5 bg-stone-800 rounded flex items-center justify-center text-stone-300 font-bold hover:bg-stone-700 text-xs">+</button>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-stone-400 font-sans">Shift Y (Vertical):</span>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => setSettings(s => ({ ...s, duplexOffsetY: Math.round(((s.duplexOffsetY || 0) - 0.05) * 100) / 100 }))} className="w-5 h-5 bg-stone-800 rounded flex items-center justify-center text-stone-300 font-bold hover:bg-stone-700 text-xs">-</button>
                    <span className="text-amber-400 font-bold min-w-[50px] text-center">{settings.duplexOffsetY || 0} mm</span>
                    <button type="button" onClick={() => setSettings(s => ({ ...s, duplexOffsetY: Math.round(((s.duplexOffsetY || 0) + 0.05) * 100) / 100 }))} className="w-5 h-5 bg-stone-800 rounded flex items-center justify-center text-stone-300 font-bold hover:bg-stone-700 text-xs">+</button>
                  </div>
                </div>
              </div>

              <div className="rounded border border-amber-700/50 bg-amber-950/20 p-2 text-[9.5px] leading-tight text-stone-300">
                <div className="flex items-center justify-between gap-2 font-mono font-black text-amber-300">
                  <span>PRINTED 1:1 RULER RULE</span>
                  <span>{LASERJET_TARGET_RULER_MINOR_STEP_MM} mm/tick</span>
                </div>
                <div className="mt-1 rounded bg-stone-950 px-2 py-1 text-center font-mono font-bold text-emerald-300">NEW SHIFT = CURRENT SHIFT − SIGNED READ</div>
                <div className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-1">
                  <span>BACK right (+X): <strong>subtract X</strong></span>
                  <span>BACK left (−X): <strong>add X</strong></span>
                  <span>BACK down (+Y): <strong>subtract Y</strong></span>
                  <span>BACK up (−Y): <strong>add Y</strong></span>
                </div>
                <div className="mt-1.5 border-t border-amber-900/60 pt-1.5">
                  Example: X pointer +0.75, Y pointer −0.50 → subtract 0.75 from Shift X; add 0.50 to Shift Y.
                </div>
                <button type="button" onClick={() => setShowCalibrationModal(true)} className="mt-2 w-full rounded border border-amber-600/50 bg-amber-500/15 py-1.5 font-mono font-bold text-amber-300 hover:bg-amber-500/25">Enter ruler readings in Fine Tune</button>
              </div>
            </div>

            {/* STEP 3: SKEW & BINDING */}
            <div className="space-y-2 bg-stone-950 p-2.5 rounded-lg border border-stone-800">
              <div className="text-[10px] font-bold text-amber-400 uppercase tracking-wider font-mono">
                Step 3: Skew &amp; Fuser Heat Shrinkage
              </div>
              <div className="space-y-1.5 font-mono text-[10.5px]">
                <div className="flex justify-between items-center">
                  <span className="text-stone-400 font-sans">Rotation Skew:</span>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => setSettings(s => ({ ...s, duplexSkewAngle: Math.round(((s.duplexSkewAngle || 0) - 0.01) * 100) / 100 }))} className="w-5 h-5 bg-stone-800 rounded flex items-center justify-center text-stone-300 font-bold hover:bg-stone-700 text-xs">-</button>
                    <span className="text-amber-400 font-bold min-w-[50px] text-center">{settings.duplexSkewAngle || 0}°</span>
                    <button type="button" onClick={() => setSettings(s => ({ ...s, duplexSkewAngle: Math.round(((s.duplexSkewAngle || 0) + 0.01) * 100) / 100 }))} className="w-5 h-5 bg-stone-800 rounded flex items-center justify-center text-stone-300 font-bold hover:bg-stone-700 text-xs">+</button>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-1 border-t border-stone-800/80">
                  <span className="text-stone-400 font-sans">Scale Y (Fuser Shrink):</span>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => setSettings(s => ({ ...s, duplexScaleY: Math.round(((s.duplexScaleY || 100) - 0.01) * 100) / 100 }))} className="w-5 h-5 bg-stone-800 rounded flex items-center justify-center text-stone-300 font-bold hover:bg-stone-700 text-xs">-</button>
                    <span className="text-amber-400 font-bold min-w-[50px] text-center">{settings.duplexScaleY || 100}%</span>
                    <button type="button" onClick={() => setSettings(s => ({ ...s, duplexScaleY: Math.round(((s.duplexScaleY || 100) + 0.01) * 100) / 100 }))} className="w-5 h-5 bg-stone-800 rounded flex items-center justify-center text-stone-300 font-bold hover:bg-stone-700 text-xs">+</button>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-1 border-t border-stone-800/80">
                  <span className="text-stone-400 font-sans">Duplex Flip Edge:</span>
                  <div className="flex bg-stone-900 p-0.5 rounded border border-stone-800 text-[9.5px]">
                    <button
                      type="button"
                      onClick={() => setSettings(s => ({ ...s, duplexBinding: 'long-edge' }))}
                      className={`px-1.5 py-0.5 rounded font-mono ${settings.duplexBinding === 'long-edge' ? 'bg-amber-400 text-stone-950 font-bold' : 'text-stone-400'}`}
                    >
                      Long Edge
                    </button>
                    <button
                      type="button"
                      onClick={() => setSettings(s => ({ ...s, duplexBinding: 'short-edge' }))}
                      className={`px-1.5 py-0.5 rounded font-mono ${settings.duplexBinding === 'short-edge' ? 'bg-amber-400 text-stone-950 font-bold' : 'text-stone-400'}`}
                    >
                      Short Edge
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: INDUSTRIAL CUTTER EXPORTS */}
        {/* ========================================================================= */}
        {activeTab === 'exports' && (
          <div className="space-y-3 animate-fade-in">
            <h3 className="text-xs font-bold font-display uppercase text-stone-300 tracking-wider">
              Cutter & CNC Die Exports
            </h3>

            <div className="grid grid-cols-1 gap-2 text-xs font-mono">
              <button 
                type="button"
                onClick={() => exportVectorDieCutSvg(columns, rows, cardWidth, cardHeight, bleed, gap, pageWidth, pageHeight)}
                className="w-full flex items-center justify-between p-2.5 bg-stone-950 hover:bg-stone-900 border border-stone-800 rounded transition-all text-left"
              >
                <div className="flex items-center gap-2">
                  <FileCode size={14} className="text-amber-400" />
                  <span className="font-bold text-stone-200 text-[11px]">Vector Cut Lines (SVG)</span>
                </div>
                <Download size={13} className="text-stone-400" />
              </button>

              <button 
                type="button"
                onClick={() => exportDigitalCutterDxf(columns, rows, cardWidth, cardHeight, bleed, gap, pageWidth, pageHeight)}
                className="w-full flex items-center justify-between p-2.5 bg-stone-950 hover:bg-stone-900 border border-stone-800 rounded transition-all text-left"
              >
                <div className="flex items-center gap-2">
                  <FileCode size={14} className="text-emerald-400" />
                  <span className="font-bold text-stone-200 text-[11px]">CAD Cutter File (DXF)</span>
                </div>
                <Download size={13} className="text-stone-400" />
              </button>

              <button 
                type="button"
                onClick={() => exportEskoIcut(columns, rows, cardWidth, cardHeight, bleed, gap, pageWidth, pageHeight, settings.jobName || 'card-job')}
                className="w-full flex items-center justify-between p-2.5 bg-stone-950 hover:bg-stone-900 border border-stone-800 rounded transition-all text-left"
              >
                <div className="flex items-center gap-2">
                  <FileCode size={14} className="text-sky-400" />
                  <span className="font-bold text-stone-200 text-[11px]">Esko i-cut (XML)</span>
                </div>
                <Download size={13} className="text-stone-400" />
              </button>

              <button 
                type="button"
                onClick={() => exportCip4JdfXml(columns, rows, cardWidth, cardHeight, bleed, gap, pageWidth, pageHeight, cards, numPages)}
                className="w-full flex items-center justify-between p-2.5 bg-stone-950 hover:bg-stone-900 border border-stone-800 rounded transition-all text-left"
              >
                <div className="flex items-center gap-2">
                  <FileCode size={14} className="text-amber-400" />
                  <span className="font-bold text-stone-200 text-[11px]">CIP4 Press Ticket (JDF)</span>
                </div>
                <Download size={13} className="text-stone-400" />
              </button>

              <button 
                type="button"
                onClick={() => exportDeckCsv(cards, settings)}
                className="w-full flex items-center justify-between p-2.5 bg-stone-950 hover:bg-stone-900 border border-stone-800 rounded transition-all text-left"
              >
                <div className="flex items-center gap-2">
                  <FileCode size={14} className="text-teal-400" />
                  <span className="font-bold text-stone-200 text-[11px]">Deck Manifest (CSV)</span>
                </div>
                <Download size={13} className="text-stone-400" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Guided Duplex Calibration Assistant Modal */}
      <DuplexCalibrationModal
        isOpen={showCalibrationModal}
        onClose={() => setShowCalibrationModal(false)}
        settings={settings}
        setSettings={setSettings}
        handleGenerateCalibrationSheet={handleGenerateCalibrationSheet}
      />
    </aside>
  );
};
