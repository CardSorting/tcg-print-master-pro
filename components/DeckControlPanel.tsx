import React, { useState } from 'react';
import { 
  Plus, Trash2, Wand2, Upload, Sparkles, RefreshCw, 
  Sliders, Layers, FileText, ChevronLeft, ChevronRight, Eye, EyeOff, LayoutGrid, CheckCircle2, Box, Tag, Grid, ArrowLeft, Settings2
} from 'lucide-react';
import { PrintSettings, PageSize, TemplateType, CardFormat, CardData } from '../types';
import { generateProceduralCardBackSvg, autoApplyFargoDtc4500Settings, clearAllOverlaysAndGuides, restoreStandardOverlays, generateNativeMirroredBleedImage } from '../utils';

interface DeckControlPanelProps {
  templateType: TemplateType;
  settings: PrintSettings;
  setSettings: React.Dispatch<React.SetStateAction<PrintSettings>>;
  cards?: CardData[];
  setCards?: React.Dispatch<React.SetStateAction<CardData[]>>;
  numPages: number;
  handleAddPage: () => void;
  handleRemovePage: () => void;
  handlePairDuplexPages: () => void;
  handleGeneratePokerDeck: () => void;
  handleOptimizeLayout: () => void;
  addNewCard: () => void;
  clearAll: () => void;
  bulkUploadRef: React.RefObject<HTMLInputElement>;
  cardBackUploadRef: React.RefObject<HTMLInputElement>;
  onChangeProductFormat: () => void;
  handleGenerateCalibrationSheet?: () => void;
}

export const DeckControlPanel: React.FC<DeckControlPanelProps> = ({
  templateType,
  settings,
  setSettings,
  cards,
  setCards,
  numPages,
  handleAddPage,
  handleRemovePage,
  handlePairDuplexPages,
  handleGeneratePokerDeck,
  handleOptimizeLayout,
  addNewCard,
  clearAll,
  bulkUploadRef,
  cardBackUploadRef,
  onChangeProductFormat,
  handleGenerateCalibrationSheet
}) => {
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'sheet' | 'imposition' | 'pages' | 'content'>('sheet');

  const tabs = [
    { id: 'sheet', label: 'Paper & Margins', icon: Sliders, short: 'Paper' },
    { id: 'imposition', label: 'Imposition', icon: Grid, short: 'Grid' },
    { id: 'pages', label: 'Pages & Backs', icon: Layers, short: 'Pages' },
    { id: 'content', label: 'Deck Content', icon: FileText, short: 'Deck' },
  ];

  if (isCollapsed) {
    return (
      <aside className="w-12 bg-[#121418] border-r border-stone-800 flex flex-col items-center py-4 space-y-4 no-print z-10 transition-all flex-shrink-0">
        <button
          type="button"
          onClick={() => setIsCollapsed(false)}
          className="w-8 h-8 rounded bg-stone-800 hover:bg-stone-700 text-amber-400 border border-stone-700 flex items-center justify-center transition-transform"
          title="Expand Deck Controls Panel"
        >
          <ChevronRight size={16} />
        </button>

        <div className="w-8 h-px bg-stone-800" />

        {tabs.map(t => {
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
              title={t.label}
            >
              <Icon size={16} />
            </button>
          );
        })}
      </aside>
    );
  }

  return (
    <aside className="w-76 bg-[#fbfaf6] border-r border-stone-300 flex flex-col no-print z-10 overflow-hidden font-sans shadow-md flex-shrink-0 transition-all">
      {/* Header */}
      <div className="bg-[#121418] text-white p-3 border-b border-stone-800 flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 bg-red-700 rounded flex items-center justify-center text-white font-bold flex-shrink-0">
            <Box size={13} />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs font-bold font-display uppercase tracking-wider text-stone-100 truncate">
              {settings.cardFormat ? settings.cardFormat.replace('-', ' ').toUpperCase() : 'STANDARD TCG'}
            </h2>
            <p className="text-[9px] text-stone-400 font-mono">Print Format Active</p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onChangeProductFormat}
            className="text-[9.5px] font-mono font-bold text-amber-300 hover:text-amber-200 bg-stone-800 hover:bg-stone-700 px-2 py-0.5 rounded border border-stone-700 transition-all flex items-center gap-0.5"
            title="Return to Product Picker Catalog"
          >
            <ArrowLeft size={10} /> Change
          </button>

          <button
            type="button"
            onClick={() => setIsCollapsed(true)}
            className="p-1 rounded text-stone-400 hover:text-white hover:bg-stone-800 transition-colors"
            title="Collapse Control Panel"
          >
            <ChevronLeft size={15} />
          </button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="bg-stone-900 p-1 border-b border-stone-800 grid grid-cols-4 gap-1 text-[10px] font-mono">
        {tabs.map(tab => {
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
              <span className="truncate w-full text-[9px]">{tab.short}</span>
            </button>
          );
        })}
      </div>

      {/* Panel Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
        
        {/* ========================================================================= */}
        {/* TAB 1: PAPER SHEET & MARGINS */}
        {/* ========================================================================= */}
        {activeTab === 'sheet' && (
          <div className="space-y-4 animate-fade-in">
            <h3 className="text-xs font-bold font-display uppercase text-stone-900 tracking-wider flex items-center gap-1.5 border-b border-stone-200 pb-1.5">
              <Sliders size={14} className="text-red-700" /> Paper Sheet & Margins
            </h3>

            <div className="space-y-3">
              {/* Print Layout Mode Toggle */}
              <div className="bg-amber-950/10 p-2.5 rounded border border-amber-800/30">
                <label className="block text-xs font-bold text-stone-900 mb-1 font-sans flex items-center justify-between">
                  <span>Print &amp; Layout Mode</span>
                  <span className="text-[9.5px] font-mono text-amber-800 font-bold uppercase">{settings.printLayoutMode === 'single' ? '1-UP SOLO' : 'FULL SHEET GRID'}</span>
                </label>
                <div className="grid grid-cols-2 gap-1 bg-stone-200 p-1 rounded font-mono text-[11px]">
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, printLayoutMode: 'sheet' }))}
                    className={`py-1.5 rounded text-xs transition-all ${settings.printLayoutMode !== 'single' ? 'bg-stone-900 text-amber-400 font-bold' : 'text-stone-700 hover:text-stone-900'}`}
                  >
                    Sheet Grid
                  </button>
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, printLayoutMode: 'single' }))}
                    className={`py-1.5 rounded text-xs transition-all ${settings.printLayoutMode === 'single' ? 'bg-stone-900 text-amber-400 font-bold' : 'text-stone-700 hover:text-stone-900'}`}
                    title="Singular Item Mode: Print or export 1 solo card centered per page"
                  >
                    Singular (1-Up)
                  </button>
                </div>
                {settings.printLayoutMode === 'single' && (
                  <p className="text-[10px] text-amber-900 bg-amber-100/80 border border-amber-300 rounded p-1.5 mt-1.5 font-sans leading-tight">
                    ⚡ <strong>Singular Mode Active:</strong> 1 solo card is centered cleanly per page without multi-card sheet grid clutter.
                  </p>
                )}
              </div>

              {/* N-Up Cards Per Page Customizer */}
              <div>
                <label className="block text-xs font-bold text-stone-800 mb-1 font-sans flex items-center justify-between">
                  <span>Cards Per Page (N-Up)</span>
                  <span className="text-[10px] font-mono text-stone-500 font-bold">
                    {settings.cardsPerPage ? (settings.cardsPerPage === 'auto' ? 'MAX FIT' : `${settings.cardsPerPage}-UP`) : 'MAX FIT'}
                  </span>
                </label>
                <select
                  value={settings.cardsPerPage || 'auto'}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSettings(s => ({
                      ...s,
                      cardsPerPage: val === 'auto' ? 'auto' : (parseInt(val, 10) as any),
                      printLayoutMode: val === '1' ? 'single' : 'sheet'
                    }));
                  }}
                  className="w-full rounded border-stone-300 focus:border-stone-700 text-xs p-2 border text-stone-900 bg-white font-mono"
                >
                  <option value="auto">⚡ Auto (Max Fit Capacity)</option>
                  <option value="1">1-Up (1 Card / Page - Solo)</option>
                  <option value="2">2-Up (2 Cards / Page)</option>
                  <option value="3">3-Up (3 Across x 2 Down - 6 Cards)</option>
                </select>
                <div className="grid grid-cols-4 gap-1 mt-1.5 font-mono text-[10px]">
                  {[
                    { label: 'Auto', val: 'auto' },
                    { label: '1-Up', val: 1 },
                    { label: '2-Up', val: 2 },
                    { label: '3-Up', val: 3 },
                  ].map((item) => {
                    const isActive = (settings.cardsPerPage || 'auto') === item.val;
                    return (
                      <button
                        key={`nup-${item.label}`}
                        type="button"
                        onClick={() => setSettings(s => ({
                          ...s,
                          cardsPerPage: item.val as any,
                          printLayoutMode: item.val === 1 ? 'single' : 'sheet'
                        }))}
                        className={`py-1 text-center rounded transition-all border ${
                          isActive 
                            ? 'bg-stone-900 text-amber-400 font-bold border-stone-900 shadow-xs' 
                            : 'bg-stone-100 text-stone-700 hover:bg-stone-200 border-stone-300'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Paper Size */}
              <div>
                <label className="block text-xs font-bold text-stone-800 mb-1 font-sans">Sheet Paper Size</label>
                <select 
                  value={settings.pageSize}
                  onChange={(e) => setSettings(s => ({ ...s, pageSize: e.target.value as PageSize }))}
                  className="w-full rounded border-stone-300 focus:border-red-700 text-xs p-2 border text-stone-900 bg-white font-mono"
                >
                  <option value={PageSize.Letter}>US Letter (8.5" x 11")</option>
                  <option value={PageSize.A4}>A4 (210mm x 297mm)</option>
                  <option value={PageSize.CR80}>CR80 Direct PVC Card (3.375" x 2.125")</option>
                  <option value={PageSize.Photo4x6}>Photo (4" x 6")</option>
                  <option value={PageSize.Legal}>US Legal (8.5" x 14")</option>
                  <option value={PageSize.Tabloid}>Tabloid / Ledger (11" x 17")</option>
                  <option value={PageSize.SuperB}>Super B / A3+ (13" x 19")</option>
                </select>
              </div>

              {/* Card Canvas Sizing Customizer */}
              <div className="bg-stone-100 p-2.5 rounded border border-stone-300 space-y-2">
                <label className="block text-xs font-bold text-stone-900 font-sans flex items-center justify-between">
                  <span>Card Canvas Dimensions</span>
                  <span className="text-[10px] font-mono text-amber-800 font-bold bg-amber-100 px-1.5 py-0.5 rounded border border-amber-300">+0.3" EXTENDED</span>
                </label>
                <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                  <div>
                    <label className="block text-[10px] text-stone-600 mb-0.5 font-sans">Width (in):</label>
                    <input 
                      type="number"
                      step="0.05"
                      min="1.0"
                      max="10.0"
                      value={settings.customCardWidth !== undefined ? settings.customCardWidth : 2.8}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!isNaN(val)) {
                          setSettings(s => ({ ...s, customCardWidth: Math.max(0.5, val) }));
                        }
                      }}
                      className="w-full px-2 py-1 border border-stone-300 rounded font-bold text-stone-900 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-stone-600 mb-0.5 font-sans">Height (in):</label>
                    <input 
                      type="number"
                      step="0.05"
                      min="1.0"
                      max="10.0"
                      value={settings.customCardHeight !== undefined ? settings.customCardHeight : 3.8}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!isNaN(val)) {
                          setSettings(s => ({ ...s, customCardHeight: Math.max(0.5, val) }));
                        }
                      }}
                      className="w-full px-2 py-1 border border-stone-300 rounded font-bold text-stone-900 bg-white"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-1.5 pt-1">
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, customCardWidth: 2.8, customCardHeight: 3.8 }))}
                    className="flex-1 py-1 text-[10px] font-mono font-bold bg-stone-900 text-amber-300 rounded border border-amber-600/40 hover:bg-stone-800 transition-all text-center"
                  >
                    2.8" × 3.8" (+0.3")
                  </button>
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, customCardWidth: 2.5, customCardHeight: 3.5 }))}
                    className="py-1 px-2 text-[10px] font-mono font-bold bg-white text-stone-700 rounded border border-stone-300 hover:bg-stone-50 transition-all text-center"
                  >
                    2.5" × 3.5" (Classic)
                  </button>
                </div>
              </div>

              {/* Product Orientation */}
              {templateType === 'trading-card' && (
                <div>
                  <label className="block text-xs font-bold text-stone-800 mb-1 font-sans">Item Rotation / Orientation</label>
                  <div className="grid grid-cols-2 gap-1 bg-stone-200 p-1 rounded font-mono text-[11px]">
                    <button 
                      type="button"
                      onClick={() => setSettings(s => ({ ...s, orientation: 'portrait' }))}
                      className={`py-1 rounded text-xs transition-all ${settings.orientation === 'portrait' ? 'bg-stone-900 text-amber-400 font-bold' : 'text-stone-700 hover:text-stone-900'}`}
                    >
                      Portrait
                    </button>
                    <button 
                      type="button"
                      onClick={() => setSettings(s => ({ ...s, orientation: 'landscape' }))}
                      className={`py-1 rounded text-xs transition-all ${settings.orientation === 'landscape' ? 'bg-stone-900 text-amber-400 font-bold' : 'text-stone-700 hover:text-stone-900'}`}
                    >
                      Landscape
                    </button>
                  </div>
                </div>
              )}

              {/* Sheet Orientation */}
              <div>
                <label className="block text-xs font-bold text-stone-800 mb-1 font-sans">Sheet Feed Direction</label>
                <div className="grid grid-cols-2 gap-1 bg-stone-200 p-1 rounded font-mono text-[11px]">
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, sheetOrientation: 'portrait' }))}
                    className={`py-1 rounded text-xs transition-all ${settings.sheetOrientation === 'portrait' ? 'bg-stone-900 text-amber-400 font-bold' : 'text-stone-700 hover:text-stone-900'}`}
                  >
                    Portrait Sheet
                  </button>
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, sheetOrientation: 'landscape' }))}
                    className={`py-1 rounded text-xs transition-all ${settings.sheetOrientation === 'landscape' ? 'bg-stone-900 text-amber-400 font-bold' : 'text-stone-700 hover:text-stone-900'}`}
                  >
                    Landscape Sheet
                  </button>
                </div>
              </div>

              {/* ID Printer ISO Security Hardware Clearance */}
              <div className="bg-stone-900 text-stone-200 p-2.5 rounded border border-stone-800 space-y-2 font-mono text-[11px]">
                <label className="block text-[10px] font-bold text-amber-400 uppercase tracking-wider font-sans">💳 ID Printer ISO Hardware Zones</label>

                {/* Magstripe Zone */}
                <div className="flex items-center justify-between">
                  <span>ISO Magstripe Zone (0.5"):</span>
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, showMagstripeZone: !s.showMagstripeZone }))}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${settings.showMagstripeZone ? 'bg-amber-400 text-stone-950' : 'bg-stone-800 text-stone-400'}`}
                  >
                    {settings.showMagstripeZone ? 'ACTIVE' : 'OFF'}
                  </button>
                </div>

                {/* Contact Smart Chip Zone */}
                <div className="flex items-center justify-between">
                  <span>ISO 7816 Smart Chip Zone:</span>
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, showSmartChipZone: !s.showSmartChipZone }))}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${settings.showSmartChipZone ? 'bg-amber-400 text-stone-950' : 'bg-stone-800 text-stone-400'}`}
                  >
                    {settings.showSmartChipZone ? 'ACTIVE' : 'OFF'}
                  </button>
                </div>

                {/* Thermal YMCKO K-Resin Ribbon Mask */}
                <div className="flex items-center justify-between">
                  <span>Pure K-Resin Ribbon Mask:</span>
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, showResinKPanelMask: !s.showResinKPanelMask }))}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${settings.showResinKPanelMask ? 'bg-amber-400 text-stone-950' : 'bg-stone-800 text-stone-400'}`}
                    title="Inspect barcodes & text in pure monochrome K-resin overlay mode"
                  >
                    {settings.showResinKPanelMask ? 'ACTIVE' : 'OFF'}
                  </button>
                </div>
              </div>

              {/* 1-Click Auto Adjust & Calibrate Print Quality */}
              <div className="bg-gradient-to-r from-amber-500/10 via-yellow-500/10 to-amber-500/10 border border-amber-500/40 p-3 rounded-lg space-y-2 font-mono text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-950 font-sans text-xs">Print Quality Calibration</span>
                  <span className="text-[9px] bg-amber-200 text-amber-950 px-1.5 py-0.5 rounded font-bold">AUTOMATIC</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSettings(s => ({
                    ...s,
                    colorCorrectionMode: 'von-kries-auto',
                    lutBlendIntensity: 100
                  }))}
                  className="w-full py-2.5 px-3 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 hover:from-amber-400 hover:to-yellow-300 text-stone-950 rounded-lg text-xs font-bold font-sans transition-all text-center shadow-md flex items-center justify-center gap-2 active:scale-95 border border-amber-600 cursor-pointer"
                >
                  <Sparkles size={16} className="text-stone-950" />
                  <span>✨ 1-Click Auto Adjust &amp; Calibrate Print Quality</span>
                </button>
                <p className="text-[9.5px] text-stone-600 font-sans leading-tight text-center">
                  Automatically optimizes contrast, white balance &amp; dye density across all card artwork.
                </p>
              </div>

              {/* Safety Margins */}
              <div>
                <label className="block text-xs font-bold text-stone-800 mb-1 font-sans">Printer Safety Margins</label>
                <select 
                  value={settings.marginProfile}
                  onChange={(e) => setSettings(s => ({ ...s, marginProfile: e.target.value as any }))}
                  className="w-full rounded border-stone-300 focus:border-red-700 text-xs p-2 border text-stone-900 bg-white font-mono"
                >
                  <option value="none">Borderless (0.1" Margins)</option>
                  <option value="standard">Standard Safety (0.25" Margins)</option>
                  <option value="wide">Wide Margins (0.5" Margins)</option>
                </select>
              </div>

              {/* ID Badge Punch Hole Visualizer Guide */}
              <div>
                <label className="block text-xs font-bold text-stone-800 mb-1 font-sans">ID Badge Punch Hole Guide</label>
                <select 
                  value={settings.idBadgeHole || 'none'}
                  onChange={(e) => setSettings(s => ({ ...s, idBadgeHole: e.target.value as any }))}
                  className="w-full rounded border-stone-300 focus:border-red-700 text-xs p-2 border text-stone-900 bg-white font-mono"
                >
                  <option value="none">No Punch Hole Guide</option>
                  <option value="lanyard-slot">Lanyard Clip Slot (14 × 3.5mm)</option>
                  <option value="round-hole">Round Badge Hole (5mm Circle)</option>
                </select>
              </div>

              {/* Bleed Margin */}
              <div>
                <label className="block text-xs font-bold text-stone-800 mb-1 font-sans">Bleed Cutting Margin & Padding</label>
                <select 
                  value={settings.bleed !== undefined ? settings.bleed : 0.35}
                  onChange={(e) => setSettings(s => ({ ...s, bleed: parseFloat(e.target.value) }))}
                  className="w-full rounded border-stone-300 focus:border-red-700 text-xs p-2 border text-stone-900 bg-white font-mono font-bold"
                >
                  <option value={0}>0.0" (No Bleed)</option>
                  <option value={0.0625}>0.0625" Total Bleed (0.03125" / 1/32" edge margin)</option>
                  <option value={0.125}>0.125" Total Bleed (0.0625" / 1/16" edge margin)</option>
                  <option value={0.2}>0.20" Total Bleed (0.10" edge duplex & alignment allowance)</option>
                  <option value={0.25}>0.25" Total Bleed (0.125" / 1/4" edge margin)</option>
                  <option value={0.3}>0.30" Total Bleed (0.15" edge padding)</option>
                  <option value={0.35}>0.35" Total Bleed (0.175" edge padding - Recommended)</option>
                  <option value={0.4}>0.40" Total Bleed (0.20" wide edge padding)</option>
                  <option value={0.5}>0.50" Total Bleed (0.25" extra wide edge padding)</option>
                  <option value={0.6}>0.60" Total Bleed (0.30" ultra wide edge padding)</option>
                  <option value={0.118}>3mm / 0.118" Total Bleed (1.5mm EU edge margin)</option>
                  <option value={0.236}>6mm / 0.236" Total Bleed (3mm EU edge margin)</option>
                </select>

                {/* Custom Bleed Padding Numeric Input */}
                <div className="mt-2 flex items-center justify-between bg-stone-50 p-2 rounded border border-stone-200">
                  <span className="text-[11px] font-bold text-stone-700 font-mono">Custom Bleed Padding:</span>
                  <div className="flex items-center gap-1.5">
                    <input 
                      type="number"
                      step="0.05"
                      min="0"
                      max="1.5"
                      value={settings.bleed !== undefined ? settings.bleed : 0.35}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!isNaN(val)) {
                          setSettings(s => ({ ...s, bleed: Math.max(0, val) }));
                        }
                      }}
                      className="w-18 px-2 py-1 border border-stone-300 rounded text-xs font-mono font-bold text-stone-900 bg-white shadow-2xs"
                    />
                    <span className="text-[10px] font-mono font-semibold text-stone-600">in ({( (settings.bleed ?? 0.35) / 2 ).toFixed(3)}" / edge)</span>
                  </div>
                </div>

                {/* Solid Bleed Background Color */}
                <div className="mt-2">
                  <label className="block text-[11px] font-bold text-stone-700 mb-1 font-sans">Bleed Solid Color Fill</label>
                  <div className="flex items-center gap-2">
                    <select 
                      value={settings.bleedColor || '#000000'}
                      onChange={(e) => setSettings(s => ({ ...s, bleedColor: e.target.value }))}
                      className="w-full rounded border-stone-300 focus:border-red-700 text-xs p-1.5 border text-stone-900 bg-white font-mono"
                    >
                      <option value="#000000">Solid Black (#000000 - TCG Standard)</option>
                      <option value="#ffffff">Solid White (#FFFFFF - Print Standard)</option>
                      <option value="#1e1b4b">Deep Navy (#1E1B4B)</option>
                      <option value="#1c1917">Stone Dark (#1C1917)</option>
                      <option value="#450a0a">Crimson Red (#450A0A)</option>
                    </select>
                    <input 
                      type="color" 
                      value={settings.bleedColor || '#000000'} 
                      onChange={(e) => setSettings(s => ({ ...s, bleedColor: e.target.value }))}
                      className="w-7 h-7 rounded border border-stone-300 cursor-pointer p-0.5"
                      title="Custom Bleed Fill Color"
                    />
                  </div>
                </div>

                {/* 1-Click Solid Bleed Fill Apply Button */}
                <button
                  type="button"
                  onClick={() => {
                    const bleedAmt = settings.bleed !== undefined ? settings.bleed : 0.35;
                    setSettings(s => ({ ...s, bleed: bleedAmt, bleedStyle: 'solid' }));
                  }}
                  className="w-full mt-2 py-1.5 px-2 bg-stone-900 hover:bg-stone-800 text-amber-300 font-mono font-bold text-[10.5px] border border-amber-600/50 rounded transition-all flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer active:scale-95"
                  title="Apply solid color bleed fill to all cards (100% original artwork un-cloned & un-stretched)"
                >
                  <Sparkles size={12} />
                  <span>⚡ Apply Solid Bleed Fill</span>
                </button>
              </div>

              {/* 1-Click Toggle All Overlays & Guides Button */}
              <div className="pt-2 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => {
                    const areAllHidden = !settings.showCutLines && !settings.showCropMarks && !settings.showSafeZone && settings.idBadgeHole === 'none';
                    if (areAllHidden) {
                      setSettings(s => restoreStandardOverlays(s));
                    } else {
                      setSettings(s => clearAllOverlaysAndGuides(s));
                    }
                  }}
                  className={`w-full py-2 px-3 rounded text-xs font-bold font-mono transition-all border shadow-2xs flex items-center justify-center gap-2 active:scale-95 ${
                    !settings.showCutLines && !settings.showCropMarks && !settings.showSafeZone && settings.idBadgeHole === 'none'
                      ? 'bg-amber-400 text-stone-950 border-amber-500 hover:bg-amber-300'
                      : 'bg-stone-900 text-amber-400 border-stone-800 hover:bg-stone-800'
                  }`}
                  title="1-Click toggle to turn off all visual overlays, cut lines, crop marks, and guides"
                >
                  {!settings.showCutLines && !settings.showCropMarks && !settings.showSafeZone && settings.idBadgeHole === 'none' ? (
                    <>
                      <Eye size={14} />
                      <span>Restore Prepress Guides</span>
                    </>
                  ) : (
                    <>
                      <EyeOff size={14} />
                      <span>Hide All Guides &amp; Overlays (Clean View)</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: IMPOSITION & SPACING PRESETS */}
        {/* ========================================================================= */}
        {activeTab === 'imposition' && (
          <div className="space-y-4 animate-fade-in">
            <h3 className="text-xs font-bold font-display uppercase text-stone-900 tracking-wider flex items-center gap-1.5 border-b border-stone-200 pb-1.5">
              <Grid size={14} className="text-red-700" /> Imposition &amp; Spacing Presets
            </h3>

            <div className="space-y-3">
              {/* Presets */}
              <div className="bg-stone-100 p-3 rounded border border-stone-300 space-y-2 font-mono">
                <label className="block text-[10px] font-bold text-stone-900 uppercase tracking-wider">⚡ 1-Click Imposition Presets</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, pageSize: PageSize.Letter, cardFormat: 'standard', printLayoutMode: 'sheet' }))}
                    className="py-1.5 px-2 bg-white hover:bg-stone-200 rounded text-[10.5px] font-bold text-stone-800 border border-stone-300 transition-all text-left shadow-2xs"
                  >
                    9-Up (Letter 3x3)
                  </button>
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, pageSize: PageSize.Letter, cardFormat: 'business-card', printLayoutMode: 'sheet' }))}
                    className="py-1.5 px-2 bg-white hover:bg-stone-200 rounded text-[10.5px] font-bold text-stone-800 border border-stone-300 transition-all text-left shadow-2xs"
                  >
                    10-Up (Business)
                  </button>
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, pageSize: PageSize.Letter, cardFormat: 'id-card', printLayoutMode: 'sheet', idBadgeHole: 'lanyard-slot' }))}
                    className="py-1.5 px-2 bg-white hover:bg-stone-200 rounded text-[10.5px] font-bold text-stone-800 border border-stone-300 transition-all text-left shadow-2xs"
                  >
                    8-Up (ID Badge CR80)
                  </button>
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, pageSize: PageSize.Letter, cardFormat: 'cr100-badge', printLayoutMode: 'sheet', idBadgeHole: 'lanyard-slot' }))}
                    className="py-1.5 px-2 bg-white hover:bg-stone-200 rounded text-[10.5px] font-bold text-stone-800 border border-stone-300 transition-all text-left shadow-2xs"
                  >
                    6-Up (VIP Badge CR100)
                  </button>
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, pageSize: PageSize.CR80, cardFormat: 'id-card', printLayoutMode: 'single', fargoColorProfile: 'fargo-dtc4500-ymcko', idBadgeHole: 'lanyard-slot', marginProfile: 'none' }))}
                    className="col-span-2 py-1.5 px-2 bg-amber-950 hover:bg-amber-900 text-amber-300 rounded text-[10.5px] font-bold transition-all text-center shadow-2xs border border-amber-700 font-mono"
                  >
                    🖨️ HID Fargo DTC4500 (Direct CR80 PVC + YMCKO)
                  </button>
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, pageSize: PageSize.CR80, cardFormat: 'id-card', printLayoutMode: 'single', fargoColorProfile: 'fargo-dtc4500-uv', showFargoUvInspector: true, idBadgeHole: 'lanyard-slot', marginProfile: 'none' }))}
                    className="col-span-2 py-1.5 px-2 bg-purple-950 hover:bg-purple-900 text-purple-200 rounded text-[10.5px] font-bold transition-all text-center shadow-2xs border border-purple-700 font-mono"
                  >
                    🛡️ HID Fargo DTC4500 UV Security Watermark
                  </button>
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, pageSize: PageSize.Letter, cardFormat: 'id-card', printLayoutMode: 'single', idBadgeHole: 'lanyard-slot' }))}
                    className="col-span-2 py-1.5 px-2 bg-amber-900 hover:bg-amber-800 text-amber-200 rounded text-[10.5px] font-bold transition-all text-center shadow-2xs border border-amber-700 font-sans"
                  >
                    🪪 Singular ID Badge (1-Up Solo + Punch Guide)
                  </button>
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, pageSize: PageSize.Legal, cardFormat: 'standard', printLayoutMode: 'sheet' }))}
                    className="py-1.5 px-2 bg-white hover:bg-stone-200 rounded text-[10.5px] font-bold text-stone-800 border border-stone-300 transition-all text-left shadow-2xs"
                  >
                    12-Up (Legal 3x4)
                  </button>
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, pageSize: PageSize.Tabloid, cardFormat: 'standard', printLayoutMode: 'sheet' }))}
                    className="py-1.5 px-2 bg-white hover:bg-stone-200 rounded text-[10.5px] font-bold text-stone-800 border border-stone-300 transition-all text-left shadow-2xs"
                  >
                    18-Up (Tabloid)
                  </button>
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, pageSize: PageSize.SuperB, cardFormat: 'standard', printLayoutMode: 'sheet' }))}
                    className="col-span-2 py-1.5 px-2 bg-red-700 hover:bg-red-600 text-white rounded text-[11px] font-bold transition-all text-center btn-tactile font-sans"
                  >
                    24-Up Press (Super B)
                  </button>
                </div>
              </div>

              {/* Item Spacing Gap */}
              <div>
                <div className="flex justify-between items-center mb-1 font-mono">
                  <label className="text-xs font-bold text-stone-800 font-sans">Item Spacing Gap</label>
                  <span className="text-[11px] font-bold text-red-700">{settings.gap}"</span>
                </div>
                <input 
                  type="range" 
                  min="0" 
                  max="0.5" 
                  step="0.05"
                  value={settings.gap}
                  onChange={(e) => setSettings(s => ({ ...s, gap: parseFloat(e.target.value) }))}
                  className="w-full h-1.5 bg-stone-300 rounded appearance-none cursor-pointer accent-red-700"
                />
              </div>

              {/* Card Artwork Scaling */}
              <div>
                <label className="block text-xs font-bold text-stone-800 mb-1 font-sans">Card Artwork Scaling Mode</label>
                <div className="grid grid-cols-2 gap-1 bg-stone-200 p-1 rounded font-mono text-[11px]">
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, imageFit: 'cover' }))}
                    className={`py-1.5 rounded text-xs transition-all ${settings.imageFit !== 'contain' ? 'bg-stone-900 text-amber-400 font-bold' : 'text-stone-700 hover:text-stone-900'}`}
                  >
                    Crop & Fill
                  </button>
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, imageFit: 'contain' }))}
                    className={`py-1.5 rounded text-xs transition-all ${settings.imageFit === 'contain' ? 'bg-stone-900 text-amber-400 font-bold' : 'text-stone-700 hover:text-stone-900'}`}
                  >
                    Fit Entire
                  </button>
                </div>
              </div>

              {/* Workspace Rulers */}
              <div className="flex items-center justify-between pt-2 border-t border-stone-300">
                <div className="flex flex-col">
                  <label className="text-xs font-bold text-stone-800">On-Screen Canvas Rulers</label>
                  <p className="text-[10px] text-stone-500 font-mono">Rulers along canvas edges</p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex rounded border border-stone-300 bg-stone-200 p-0.5 font-mono text-[9px]">
                    {(['mm', 'in'] as const).map(unit => (
                      <button
                        key={unit}
                        type="button"
                        onClick={() => setSettings(s => ({ ...s, units: unit }))}
                        className={`rounded px-1.5 py-0.5 uppercase ${(settings.units || 'in') === unit ? 'bg-white font-black text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-800'}`}
                        title={`Measure the workspace ruler in ${unit === 'mm' ? 'millimeters' : 'inches'}`}
                      >
                        {unit}
                      </button>
                    ))}
                  </div>
                  <button 
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, showRulers: !s.showRulers }))}
                    className={`relative inline-flex h-5 w-10 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${settings.showRulers ? 'bg-stone-900' : 'bg-stone-300'}`}
                  >
                    <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-amber-400 shadow transition duration-200 ease-in-out ${settings.showRulers ? 'translate-x-5' : 'translate-x-0'}`} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: PAGES & DUPLEX CARD BACKS */}
        {/* ========================================================================= */}
        {activeTab === 'pages' && (
          <div className="space-y-4 animate-fade-in">
            <h3 className="text-xs font-bold font-display uppercase text-stone-900 tracking-wider flex items-center gap-1.5 border-b border-stone-200 pb-1.5">
              <Layers size={14} className="text-red-700" /> Pages & Master Card Backs
            </h3>

            <div className="space-y-3">
              {/* Page Controls */}
              <div className="bg-stone-100 border border-stone-300 rounded p-3 space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-stone-900 font-sans">Page Count</label>
                  <span className="text-[10px] font-bold bg-stone-900 text-amber-400 px-2 py-0.5 rounded font-mono">
                    {numPages} {numPages === 1 ? 'PAGE' : 'PAGES'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 font-sans">
                  <button 
                    type="button"
                    onClick={handleAddPage}
                    className="flex items-center justify-center gap-1 bg-white hover:bg-stone-200 text-stone-800 border border-stone-300 px-2.5 py-1.5 rounded text-xs font-bold transition-all shadow-2xs"
                  >
                    <Plus size={13} /> Add Page
                  </button>
                  <button 
                    type="button"
                    onClick={handleRemovePage}
                    disabled={numPages <= 1}
                    className="flex items-center justify-center gap-1 bg-white hover:bg-stone-200 text-stone-600 border border-stone-300 px-2.5 py-1.5 rounded text-xs font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-2xs"
                  >
                    <Trash2 size={13} /> Remove Page
                  </button>
                </div>

                <button 
                  type="button"
                  onClick={handlePairDuplexPages}
                  className="w-full flex items-center justify-center gap-1.5 border border-stone-800 bg-stone-900 hover:bg-stone-800 text-amber-400 px-3 py-1.5 rounded transition-colors text-xs font-mono font-bold shadow-2xs"
                >
                  <RefreshCw size={12} /> Pair Duplex Back Pages
                </button>
              </div>

              {/* Quick Duplex Alignment Assistant Box */}
              <div className="bg-purple-950/20 border border-purple-800/40 rounded p-3 space-y-2 font-mono">
                <div className="flex justify-between items-center text-[10.5px]">
                  <span className="font-bold text-purple-300 flex items-center gap-1">
                    <Eye size={12} className="text-purple-400" /> Duplex Calibration
                  </span>
                  <span className="text-[9.5px] text-amber-400 font-bold bg-stone-900 px-1.5 py-0.5 rounded border border-stone-800">
                    X: {settings.duplexOffsetX || 0}mm | Y: {settings.duplexOffsetY || 0}mm
                  </span>
                </div>

                <div className={`text-[9.5px] px-2 py-1 rounded border ${
                  settings.duplexCalibrationLocked
                    ? 'bg-emerald-950/35 border-emerald-700/50 text-emerald-300'
                    : 'bg-amber-950/25 border-amber-700/40 text-amber-300'
                }`}>
                  {settings.duplexCalibrationLocked
                    ? 'Auto-restore locked: this measured printer alignment survives restarts.'
                    : 'Neutral LaserJet baseline: measure three sheets, then Save & Lock in the suite.'}
                </div>

                <div className="grid grid-cols-1 gap-1.5 font-sans">
                  <button
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, showLightTable: !s.showLightTable }))}
                    className={`py-1.5 px-2 rounded text-xs font-bold font-mono transition-all flex items-center justify-center gap-1.5 border ${
                      settings.showLightTable 
                        ? 'bg-purple-600/40 text-purple-100 border-purple-500 shadow-xs' 
                        : 'bg-stone-900 text-stone-200 border-stone-700 hover:bg-stone-800'
                    }`}
                  >
                    <Eye size={13} className={settings.showLightTable ? 'text-purple-300' : 'text-stone-400'} />
                    Light-Table Backlight: <span className="uppercase font-black">{settings.showLightTable ? 'ACTIVE' : 'OFF'}</span>
                  </button>

                  {handleGenerateCalibrationSheet && (
                    <button
                      type="button"
                      onClick={handleGenerateCalibrationSheet}
                      className="py-1.5 px-2 bg-stone-900 hover:bg-stone-800 text-amber-300 border border-stone-700 rounded text-xs font-bold font-mono transition-all flex items-center justify-center gap-1.5"
                    >
                      <Sparkles size={12} className="text-amber-400" /> Print Alignment Target Sheet
                    </button>
                  )}
                </div>
              </div>

              {/* Master Card Back Filler */}
              <div className="bg-stone-100 border border-stone-300 rounded p-3 space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-stone-900 font-sans">Master Card Back Art</label>
                  {settings.globalCardBackUrl && (
                    <button 
                      type="button" 
                      onClick={() => setSettings(s => ({ ...s, globalCardBackUrl: null }))}
                      className="text-[10px] text-red-700 hover:underline font-mono font-bold"
                    >
                      Clear Back
                    </button>
                  )}
                </div>

                {settings.globalCardBackUrl ? (
                  <div className="flex items-center gap-2">
                    <img src={settings.globalCardBackUrl} alt="Master Card Back" className="w-8 h-11 object-cover rounded border border-stone-400 shadow-2xs" />
                    <button 
                      type="button"
                      onClick={() => cardBackUploadRef.current?.click()}
                      className="text-xs font-bold text-stone-900 hover:underline font-mono"
                    >
                      Change Back
                    </button>
                  </div>
                ) : (
                  <button 
                    type="button"
                    onClick={() => cardBackUploadRef.current?.click()}
                    className="w-full py-1.5 bg-white border border-stone-300 hover:bg-stone-200 text-stone-800 rounded text-xs font-bold shadow-2xs transition-all flex items-center justify-center gap-1.5 font-sans"
                  >
                    <Upload size={13} /> Upload Custom Back
                  </button>
                )}

                {/* Procedural Card Back Presets */}
                <div className="pt-2 border-t border-stone-300 flex flex-col gap-1.5">
                  <span className="text-[10px] font-bold text-stone-700 font-mono">Procedural Back Patterns:</span>
                  <div className="grid grid-cols-2 gap-1.5 font-mono text-[9.5px]">
                    <button 
                      type="button"
                      onClick={() => setSettings(s => ({ ...s, globalCardBackUrl: generateProceduralCardBackSvg('lattice', '#1e1b4b', '#fbbf24') }))}
                      className="py-1 px-2 bg-stone-900 text-amber-300 rounded font-bold hover:brightness-125 shadow-2xs border border-stone-800"
                    >
                      Lattice Gold
                    </button>
                    <button 
                      type="button"
                      onClick={() => setSettings(s => ({ ...s, globalCardBackUrl: generateProceduralCardBackSvg('mandala', '#4c0519', '#f43f5e') }))}
                      className="py-1 px-2 bg-stone-900 text-red-300 rounded font-bold hover:brightness-125 shadow-2xs border border-stone-800"
                    >
                      Rose Mandala
                    </button>
                    <button 
                      type="button"
                      onClick={() => setSettings(s => ({ ...s, globalCardBackUrl: generateProceduralCardBackSvg('geometric', '#064e3b', '#34d399') }))}
                      className="py-1 px-2 bg-stone-900 text-emerald-300 rounded font-bold hover:brightness-125 shadow-2xs border border-stone-800"
                    >
                      Emerald Hex
                    </button>
                    <button 
                      type="button"
                      onClick={() => setSettings(s => ({ ...s, globalCardBackUrl: generateProceduralCardBackSvg('sunburst', '#172554', '#38bdf8') }))}
                      className="py-1 px-2 bg-stone-900 text-sky-300 rounded font-bold hover:brightness-125 shadow-2xs border border-stone-800"
                    >
                      Celestial Sun
                    </button>
                  </div>
                </div>
              </div>

              {/* Duplex Binding Mode Segmented Control (Long Edge vs Short Edge) */}
              <div className="pt-2 border-t border-stone-300 space-y-1.5 font-sans">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-stone-900">Duplex Binding / Flip Axis Mode</label>
                  <span className="text-[9.5px] font-mono font-bold bg-stone-200 text-stone-800 px-1.5 py-0.5 rounded">
                    {(!settings.duplexBinding || settings.duplexBinding === 'long-edge') ? 'Long-Edge ↔' : 'Short-Edge ↕'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, duplexBinding: 'long-edge' }))}
                    className={`py-1.5 px-2 rounded font-bold border transition-all text-left flex flex-col gap-0.5 ${
                      (!settings.duplexBinding || settings.duplexBinding === 'long-edge')
                        ? 'bg-stone-900 text-amber-400 border-stone-800 shadow-xs'
                        : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
                    }`}
                  >
                    <span>↔ Long Edge</span>
                    <span className="text-[8.5px] font-normal text-stone-400 font-sans">Book page flip (Left ↔ Right)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSettings(s => ({ ...s, duplexBinding: 'short-edge' }))}
                    className={`py-1.5 px-2 rounded font-bold border transition-all text-left flex flex-col gap-0.5 ${
                      settings.duplexBinding === 'short-edge'
                        ? 'bg-stone-900 text-amber-400 border-stone-800 shadow-xs'
                        : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
                    }`}
                  >
                    <span>↕ Short Edge</span>
                    <span className="text-[8.5px] font-normal text-stone-400 font-sans">Notepad flip (Head ↕ Foot)</span>
                  </button>
                </div>
                <p className="text-[10px] text-stone-500 font-mono italic">
                  * Match this setting with your printer driver's "{(!settings.duplexBinding || settings.duplexBinding === 'long-edge') ? 'Flip on Long Edge' : 'Flip on Short Edge'}" option.
                </p>
              </div>

              {/* Duplex Preflight Safety Diagnostic Checklist */}
              <div className="pt-2 border-t border-stone-300 space-y-1.5 font-mono">
                <span className="text-[10.5px] font-bold text-stone-800 font-sans">Duplex Preflight Checklist:</span>
                <div className="bg-stone-100 border border-stone-300 rounded p-2 text-[10.5px] space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-stone-600 font-sans">Page Parity:</span>
                    <span className={`font-bold px-1.5 py-0.2 rounded text-[9.5px] ${
                      numPages % 2 === 0 
                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-300' 
                        : 'bg-amber-100 text-amber-900 border border-amber-300'
                    }`}>
                      {numPages % 2 === 0 ? `✓ Even (${numPages} Pages)` : `⚠️ Odd (${numPages} Pages)`}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-stone-600 font-sans">Column Mirror:</span>
                    <span className={`font-bold px-1.5 py-0.2 rounded text-[9.5px] ${
                      settings.duplexMirror 
                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-300' 
                        : 'bg-stone-200 text-stone-700 border border-stone-300'
                    }`}>
                      {settings.duplexMirror ? '✓ Active' : 'Off'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-stone-600 font-sans">Master Back Art:</span>
                    <span className={`font-bold px-1.5 py-0.2 rounded text-[9.5px] ${
                      settings.globalCardBackUrl 
                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-300' 
                        : 'bg-stone-200 text-stone-700 border border-stone-300'
                    }`}>
                      {settings.globalCardBackUrl ? '✓ Assigned' : 'Individual'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Duplex Mirror Alignment */}
              <div className="flex items-center justify-between pt-1 border-t border-stone-300">
                <div className="flex flex-col">
                  <label className="text-xs font-bold text-stone-800">Duplex Mirror (Back Alignment)</label>
                  <p className="text-[10px] text-stone-500 font-mono">Flips columns/rows on even pages</p>
                </div>
                <button 
                  type="button"
                  onClick={() => setSettings(s => ({ ...s, duplexMirror: !s.duplexMirror }))}
                  className={`relative inline-flex h-5 w-10 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${settings.duplexMirror ? 'bg-stone-900' : 'bg-stone-300'}`}
                >
                  <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-amber-400 shadow transition duration-200 ease-in-out ${settings.duplexMirror ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>

              {/* Top & Bottom Duplex Banners Toggle */}
              <div className="flex items-center justify-between pt-2 border-t border-stone-300">
                <div className="flex flex-col">
                  <label className="text-xs font-bold text-stone-800">Top &amp; Bottom Edge Indicators</label>
                  <p className="text-[10px] text-stone-500 font-mono">Lead (Top) &amp; Trail (Bottom) edge flip banners</p>
                </div>
                <button 
                  type="button"
                  onClick={() => setSettings(s => ({ ...s, showTopBottomIndicators: s.showTopBottomIndicators === false ? true : false }))}
                  className={`relative inline-flex h-5 w-10 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${settings.showTopBottomIndicators !== false ? 'bg-stone-900' : 'bg-stone-300'}`}
                >
                  <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-amber-400 shadow transition duration-200 ease-in-out ${settings.showTopBottomIndicators !== false ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>

              {/* Duplex Flip Axis Guide Lines Toggle */}
              <div className="flex items-center justify-between pt-2 border-t border-stone-300">
                <div className="flex flex-col">
                  <label className="text-xs font-bold text-stone-800">Duplex Flip Axis &amp; Crosshairs</label>
                  <p className="text-[10px] text-stone-500 font-mono">Center flip axis lines &amp; target crosshairs</p>
                </div>
                <button 
                  type="button"
                  onClick={() => setSettings(s => ({ ...s, showDuplexFlipGuides: s.showDuplexFlipGuides === false ? true : false, showDuplexCrosshairs: s.showDuplexCrosshairs === false ? true : false }))}
                  className={`relative inline-flex h-5 w-10 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${settings.showDuplexFlipGuides !== false ? 'bg-stone-900' : 'bg-stone-300'}`}
                >
                  <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-amber-400 shadow transition duration-200 ease-in-out ${settings.showDuplexFlipGuides !== false ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>

              {/* Corner Location Badges Toggle */}
              <div className="flex items-center justify-between pt-2 border-t border-stone-300">
                <div className="flex flex-col">
                  <label className="text-xs font-bold text-stone-800">4-Corner Tracking Badges</label>
                  <p className="text-[10px] text-stone-500 font-mono">Corner location stamps (C1/C2/C3/C4)</p>
                </div>
                <button 
                  type="button"
                  onClick={() => setSettings(s => ({ ...s, showCornerTrackingBadges: s.showCornerTrackingBadges === false ? true : false }))}
                  className={`relative inline-flex h-5 w-10 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${settings.showCornerTrackingBadges !== false ? 'bg-stone-900' : 'bg-stone-300'}`}
                >
                  <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-amber-400 shadow transition duration-200 ease-in-out ${settings.showCornerTrackingBadges !== false ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 4: DECK CONTENT & FINISHES */}
        {/* ========================================================================= */}
        {activeTab === 'content' && (
          <div className="space-y-4 animate-fade-in">
            <h3 className="text-xs font-bold font-display uppercase text-stone-900 tracking-wider flex items-center gap-1.5 border-b border-stone-200 pb-1.5">
              <FileText size={14} className="text-red-700" /> Deck Content & Finishes
            </h3>

            <div className="space-y-2">
              {/* 52 Card Deck Generator */}
              <button 
                type="button"
                onClick={handleGeneratePokerDeck}
                className="w-full flex items-center justify-center gap-2 border border-amber-600/40 bg-amber-950/20 hover:bg-amber-950/40 text-amber-900 px-3 py-2 rounded text-xs font-mono font-bold transition-all shadow-2xs"
              >
                <Sparkles size={14} className="text-amber-700" /> 1-Click 52-Card Poker Deck
              </button>

              {/* Bulk Upload */}
              <button 
                type="button"
                onClick={() => bulkUploadRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 bg-red-700 hover:bg-red-600 text-white px-3 py-2 rounded transition-all text-xs font-bold shadow-2xs font-sans btn-tactile"
              >
                <Upload size={15} /> Bulk Upload Artwork Images
              </button>

              {/* Add Empty Slot */}
              <button 
                type="button"
                onClick={addNewCard}
                className="w-full flex items-center justify-center gap-2 border border-stone-300 bg-white text-stone-800 px-3 py-1.5 rounded hover:bg-stone-200 transition-all text-xs font-bold shadow-2xs font-sans"
              >
                <Plus size={14} /> Add Empty Card Slot
              </button>

              {/* Optimize Layout */}
              <button 
                type="button"
                onClick={handleOptimizeLayout}
                className="w-full flex items-center justify-center gap-2 border border-stone-400 bg-stone-200 hover:bg-stone-300 text-stone-900 px-3 py-1.5 rounded transition-all text-xs font-bold shadow-2xs font-sans"
              >
                <Wand2 size={14} className="text-red-700" /> Optimize Sheet Layout
              </button>

              {/* Clear All */}
              <button 
                type="button"
                onClick={clearAll}
                className="w-full flex items-center justify-center gap-2 border border-red-300 bg-red-50 text-red-700 px-3 py-1.5 rounded hover:bg-red-100 transition-all text-xs font-bold shadow-2xs font-sans"
              >
                <Trash2 size={14} /> Clear All Images
              </button>

              {/* Card Finish Overlay */}
              <div className="pt-2 border-t border-stone-300">
                <label className="block text-xs font-bold text-stone-800 mb-1 font-sans">Paper Finish Overlay</label>
                <select 
                  value={settings.foilEffect || 'none'}
                  onChange={(e) => setSettings(s => ({ ...s, foilEffect: e.target.value as any }))}
                  className="w-full rounded border-stone-300 focus:border-red-700 text-xs p-2 border text-stone-900 bg-white font-mono"
                >
                  <option value="none">Standard Gloss Paper</option>
                  <option value="rainbow-holo">Rainbow Holofoil Spectrum</option>
                  <option value="gold-foil">Gold Foil Stamping</option>
                  <option value="linen-texture">300gsm Linen Cardstock Texture</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
