import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  Plus, Trash2, Wand2, Upload, Sparkles, RefreshCw, 
  RectangleVertical, Circle, Disc, Sliders, Layers, FileText, ChevronLeft, ChevronRight, Eye, LayoutGrid, CheckCircle2, Box, Tag, Search, Flame, Star, Image, Bookmark, Grid, Settings2, ArrowRight
} from 'lucide-react';
import { PrintSettings, PageSize, TemplateType, CardFormat } from '../types';
import { generateProceduralCardBackSvg, formatDimension } from '../utils';

interface StepWizardProps {
  templateType: TemplateType;
  setTemplateType: (t: TemplateType) => void;
  settings: PrintSettings;
  setSettings: React.Dispatch<React.SetStateAction<PrintSettings>>;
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
  isFullPage?: boolean;
  onFinishWizard?: () => void;
}

export const StepWizard: React.FC<StepWizardProps> = ({
  templateType,
  setTemplateType,
  settings,
  setSettings,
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
  isFullPage = false,
  onFinishWizard,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStepParam = parseInt(searchParams.get('step') || '1', 10);
  const [activeStep, setActiveStepState] = useState<1 | 2 | 3 | 4 | 5>(
    initialStepParam >= 1 && initialStepParam <= 5 ? (initialStepParam as any) : 1
  );

  const [productCategory, setProductCategory] = useState<'all' | 'cards' | 'stationery' | 'buttons'>('all');
  const [productSearch, setProductSearch] = useState<string>('');

  const setActiveStep = (step: 1 | 2 | 3 | 4 | 5 | ((prev: 1 | 2 | 3 | 4 | 5) => 1 | 2 | 3 | 4 | 5)) => {
    setActiveStepState(prev => {
      const next = typeof step === 'function' ? step(prev) : step;
      setSearchParams({ step: next.toString() }, { replace: true });
      return next;
    });
  };

  useEffect(() => {
    const stepParam = parseInt(searchParams.get('step') || '1', 10);
    if (stepParam >= 1 && stepParam <= 5 && stepParam !== activeStep) {
      setActiveStepState(stepParam as any);
    }
  }, [searchParams]);

  const steps = [
    { id: 1, name: '1. Product Type', shortName: 'Product', icon: Box, desc: 'Choose what you want to create' },
    { id: 2, name: '2. Paper Sheet', shortName: 'Sheet', icon: Sliders, desc: 'Set paper size & margins' },
    { id: 3, name: '3. Imposition', shortName: 'Presets', icon: Grid, desc: 'Set grid layout & spacing' },
    { id: 4, name: '4. Pages & Backs', shortName: 'Pages', icon: Layers, desc: 'Set pages & card backs' },
    { id: 5, name: '5. Deck Content', shortName: 'Content', icon: FileText, desc: 'Upload artwork & finishes' },
  ];

  interface ProductOption {
    id: CardFormat;
    name: string;
    dims: string;
    desc: string;
    category: 'cards' | 'stationery' | 'buttons';
    icon: React.ElementType;
    templateType: TemplateType;
    badge?: string;
    badgeColor?: string;
    aspectRatioRatio?: string;
    cornerRadiusRec?: string;
  }

  const productOptions: ProductOption[] = [
    {
      id: 'standard',
      name: 'Standard TCG',
      dims: '2.8" × 3.8"',
      desc: 'Magic: The Gathering, Pokémon, Lorcana (+0.3" extended canvas)',
      category: 'cards',
      icon: RectangleVertical,
      templateType: 'trading-card',
      badge: 'POPULAR',
      badgeColor: 'bg-red-800 text-stone-100 border border-red-700',
      aspectRatioRatio: 'aspect-[2.8/3.8]',
      cornerRadiusRec: '3.5mm Die-Cut'
    },
    {
      id: 'japanese-mini',
      name: 'Japanese Mini TCG',
      dims: '2.25" × 3.25"',
      desc: 'Yu-Gi-Oh!, Cardfight!! Vanguard',
      category: 'cards',
      icon: RectangleVertical,
      templateType: 'trading-card',
      badge: 'BESTSELLER',
      badgeColor: 'bg-amber-900 text-amber-200 border border-amber-700',
      aspectRatioRatio: 'aspect-[2.25/3.25]',
      cornerRadiusRec: '3.0mm Die-Cut'
    },
    {
      id: 'bridge-card',
      name: 'Bridge Playing Card',
      dims: '2.25" × 3.5"',
      desc: 'Standard Bridge & Casino Decks',
      category: 'cards',
      icon: RectangleVertical,
      templateType: 'trading-card',
      badge: 'PRO',
      badgeColor: 'bg-blue-950 text-blue-200 border border-blue-800',
      aspectRatioRatio: 'aspect-[2.25/3.5]',
      cornerRadiusRec: '3.5mm Die-Cut'
    },
    {
      id: 'tarot',
      name: 'Tarot & Oracle Card',
      dims: '2.75" × 4.75"',
      desc: 'Mystical Tarot & Oracle Decks',
      category: 'cards',
      icon: RectangleVertical,
      templateType: 'trading-card',
      badge: 'MYSTICAL',
      badgeColor: 'bg-stone-800 text-amber-300 border border-amber-600/40',
      aspectRatioRatio: 'aspect-[2.75/4.75]',
      cornerRadiusRec: '4.0mm Die-Cut'
    },
    {
      id: 'mini-card',
      name: 'Micro Card',
      dims: '1.75" × 2.5"',
      desc: 'Board Game Tokens & Tickets',
      category: 'cards',
      icon: RectangleVertical,
      templateType: 'trading-card',
      aspectRatioRatio: 'aspect-[1.75/2.5]',
      cornerRadiusRec: '2.5mm Die-Cut'
    },
    {
      id: 'jumbo',
      name: 'Jumbo Commander',
      dims: '3.5" × 5.5"',
      desc: 'Oversized Commander & Boss Cards',
      category: 'cards',
      icon: RectangleVertical,
      templateType: 'trading-card',
      badge: 'OVERSIZED',
      badgeColor: 'bg-red-950 text-red-200 border border-red-800',
      aspectRatioRatio: 'aspect-[3.5/5.5]',
      cornerRadiusRec: '5.0mm Die-Cut'
    },
    {
      id: 'business-card',
      name: 'Standard Business Card',
      dims: '3.5" × 2.0"',
      desc: 'US Networking & Contact Cards',
      category: 'stationery',
      icon: Tag,
      templateType: 'trading-card',
      badge: 'COMMERCIAL',
      badgeColor: 'bg-emerald-950 text-emerald-300 border border-emerald-800',
      aspectRatioRatio: 'aspect-[3.5/2]',
      cornerRadiusRec: 'Square / 2.0mm'
    },
    {
      id: 'square',
      name: 'Square Tile & Token',
      dims: '2.5" × 2.5"',
      desc: 'Board Game Tiles & Coasters',
      category: 'stationery',
      icon: LayoutGrid,
      templateType: 'trading-card',
      aspectRatioRatio: 'aspect-square',
      cornerRadiusRec: 'Square / 3.0mm'
    },
    {
      id: 'postcard-4x6',
      name: 'Postcard & Art Print',
      dims: '4.0" × 6.0"',
      desc: 'Promo Postcards & Mini Art Prints',
      category: 'stationery',
      icon: Image,
      templateType: 'trading-card',
      badge: 'ART PRINT',
      badgeColor: 'bg-teal-950 text-teal-300 border border-teal-800',
      aspectRatioRatio: 'aspect-[4/6]',
      cornerRadiusRec: 'Square 90°'
    },
    {
      id: 'bookmark-2x6',
      name: 'Bookmark Strip',
      dims: '2.0" × 6.0"',
      desc: 'Custom Reading Bookmarks',
      category: 'stationery',
      icon: Bookmark,
      templateType: 'trading-card',
      badge: 'NOVELTY',
      badgeColor: 'bg-stone-800 text-stone-200 border border-stone-700',
      aspectRatioRatio: 'aspect-[2/6]',
      cornerRadiusRec: 'Round Corners'
    },
    {
      id: 'pinback-button',
      name: 'Pinback Button 2.5"',
      dims: '2.5" Circle',
      desc: 'Standard 2.5" Pin Badges & Buttons',
      category: 'buttons',
      icon: Circle,
      templateType: 'pinback-button',
      badge: 'BADGE',
      badgeColor: 'bg-amber-950 text-amber-300 border border-amber-800',
      aspectRatioRatio: 'aspect-square rounded-full',
      cornerRadiusRec: 'Circular Die Cut'
    },
    {
      id: 'large-button',
      name: 'Large Button 3.5"',
      dims: '3.5" Circle',
      desc: 'Oversized 3.5" Display Badges',
      category: 'buttons',
      icon: Disc,
      templateType: 'large-button',
      badge: 'BADGE',
      badgeColor: 'bg-stone-800 text-stone-200 border border-stone-700',
      aspectRatioRatio: 'aspect-square rounded-full',
      cornerRadiusRec: 'Circular Die Cut'
    }
  ];

  const handleSelectProduct = (option: ProductOption) => {
    setTemplateType(option.templateType);
    setSettings(s => ({ ...s, cardFormat: option.id }));
  };

  const filteredProducts = productOptions.filter(p => {
    const categoryMatch = productCategory === 'all' || p.category === productCategory;
    const query = productSearch.toLowerCase().trim();
    const searchMatch = !query || p.name.toLowerCase().includes(query) || p.desc.toLowerCase().includes(query) || p.dims.toLowerCase().includes(query);
    return categoryMatch && searchMatch;
  });

  const currentProduct = productOptions.find(p => (settings.cardFormat || 'standard') === p.id) || productOptions[0];

  const getStepButtonLabel = () => {
    switch(activeStep) {
      case 1: return 'Next: Paper Sheet →';
      case 2: return 'Next: Imposition →';
      case 3: return 'Next: Pages & Duplex →';
      case 4: return 'Next: Deck Content →';
      case 5: return 'Finish & Open Live Workspace →';
    }
  };

  const containerClasses = isFullPage
    ? "flex-1 overflow-y-auto bg-[#f6f5f1] p-6 flex flex-col items-center min-h-full font-sans"
    : "w-84 bg-[#fbfaf6] border-r border-stone-300 flex flex-col no-print z-10 overflow-hidden font-sans shadow-md";

  const cardClasses = isFullPage
    ? "w-full max-w-5xl bg-[#fbfaf6] rounded-lg shadow-paper border border-stone-300 overflow-hidden flex flex-col"
    : "flex-1 flex flex-col overflow-hidden";

  return (
    <div className={containerClasses}>
      <div className={cardClasses}>
        
        {/* Step Wizard Header */}
        <div className="bg-[#121418] text-white p-4 border-b border-stone-800">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-red-700 rounded flex items-center justify-center text-white font-mono font-bold shadow-xs">
                <Box size={18} />
              </div>
              <div>
                <h2 className="text-sm font-bold font-display uppercase tracking-wider text-stone-100 flex items-center gap-2">
                  Setup Wizard — Step {activeStep} of 5
                  <span className="stamp-badge text-[9px] text-amber-400 border-amber-500/40 bg-amber-950/40">
                    {steps[activeStep - 1].shortName}
                  </span>
                </h2>
                <p className="text-xs text-stone-400 font-sans">{steps[activeStep - 1].desc}</p>
              </div>
            </div>

            {isFullPage && onFinishWizard && (
              <button
                type="button"
                onClick={onFinishWizard}
                className="flex items-center gap-2 px-4 py-2 bg-red-700 hover:bg-red-600 text-white rounded text-xs font-bold font-sans shadow-sm transition-all active:scale-95 btn-tactile"
              >
                <span>Live Print Sheet Workspace</span>
                <ArrowRight size={14} />
              </button>
            )}
          </div>
        </div>

        {/* 5-Step Progress Header Tabs */}
        <div className="bg-stone-900 border-b border-stone-800 p-1.5 overflow-x-auto">
          <div className="flex gap-1.5 min-w-max justify-around">
            {steps.map((step) => {
              const Icon = step.icon;
              const isActive = activeStep === step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setActiveStep(step.id as any)}
                  className={`flex items-center gap-2 py-1.5 px-3 rounded text-xs font-mono transition-all border ${
                    isActive
                      ? 'bg-stone-800 text-amber-400 border-stone-700 font-bold shadow-xs'
                      : 'text-stone-400 hover:text-stone-100 hover:bg-stone-800/40 border-transparent'
                  }`}
                >
                  <Icon size={14} className={isActive ? 'text-amber-400' : 'text-stone-400'} />
                  <span>{step.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Step Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          
          {/* ========================================================================= */}
          {/* STEP 1: Product Format Array (SHOWN FIRST) */}
          {/* ========================================================================= */}
          {activeStep === 1 && (
            <div className="space-y-4 animate-fade-in">
              <div>
                <h2 className="text-xs font-bold font-display uppercase text-stone-900 tracking-wider mb-1 flex items-center gap-2 border-b border-stone-200 pb-1.5">
                  <Box size={15} className="text-red-700" /> Step 1: Choose Product Format
                </h2>
                <p className="text-xs text-stone-600 mb-3">Select what you want to create (cards, business cards, badges, tiles, bookmarks).</p>

                {/* Instant Search Bar */}
                <div className="relative mb-3">
                  <Search size={14} className="absolute left-3 top-2.5 text-stone-400" />
                  <input 
                    type="text"
                    placeholder="Search formats (Tarot, Business, Yu-Gi-Oh, Bookmark, Button...)"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    className="w-full pl-9 pr-8 py-2 rounded border border-stone-300 text-xs bg-white text-stone-900 placeholder-stone-400 focus:border-amber-400 focus:outline-none transition-all font-mono"
                  />
                  {productSearch && (
                    <button 
                      type="button" 
                      onClick={() => setProductSearch('')}
                      className="absolute right-3 top-2 text-xs text-stone-400 hover:text-stone-700 font-bold"
                    >
                      ×
                    </button>
                  )}
                </div>

                {/* Category Pills */}
                <div className="space-y-3">
                  <div className="bg-stone-200 p-1 rounded flex gap-1 text-xs font-mono">
                    {[
                      { id: 'all', label: 'All Formats' },
                      { id: 'cards', label: '🎴 Playing Cards' },
                      { id: 'stationery', label: '💼 Business & Prints' },
                      { id: 'buttons', label: '🔘 Buttons & Badges' }
                    ].map(cat => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setProductCategory(cat.id as any)}
                        className={`flex-1 py-1.5 px-2 rounded transition-all text-center truncate ${
                          productCategory === cat.id 
                            ? 'bg-stone-900 text-amber-400 font-bold border border-stone-800 shadow-xs' 
                            : 'text-stone-700 hover:text-stone-900 hover:bg-stone-300/60'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  {/* Product Options Array Grid (Spacious in Full Mode) */}
                  <div className={`grid gap-3 ${isFullPage ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3' : 'grid-cols-1'} max-h-96 overflow-y-auto pr-1`}>
                    {filteredProducts.map(opt => {
                      const Icon = opt.icon;
                      const isSelected = (settings.cardFormat || 'standard') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectProduct(opt)}
                          className={`flex items-start gap-3 p-3 rounded border text-left transition-all relative overflow-hidden group ${
                            isSelected
                              ? 'bg-stone-900 text-white border-stone-900 shadow-md'
                              : 'bg-white border-stone-300 hover:border-stone-400 hover:bg-stone-100 text-stone-800'
                          }`}
                        >
                          <div className="w-7 flex-shrink-0 flex items-center justify-center pt-0.5">
                            <div className={`w-7 h-9 rounded border flex items-center justify-center transition-transform ${
                              isSelected ? 'border-amber-400 bg-stone-800 text-amber-400' : 'border-stone-300 bg-stone-100 text-stone-600'
                            }`}>
                              <Icon size={15} />
                            </div>
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <span className={`text-xs font-bold font-display truncate ${isSelected ? 'text-white' : 'text-stone-900'}`}>{opt.name}</span>
                              {opt.badge && (
                                <span className={`text-[8.5px] font-mono font-bold px-1.5 py-0.2 rounded uppercase tracking-tight ml-1 ${opt.badgeColor}`}>
                                  {opt.badge}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 mt-1">
                              <span className={`text-[9.5px] font-mono font-bold px-1.5 py-0.2 rounded border ${
                                isSelected ? 'bg-amber-950/60 text-amber-300 border-amber-700/60' : 'bg-stone-100 text-stone-800 border-stone-300'
                              }`}>
                                {opt.dims}
                              </span>
                              <span className={`text-[9px] font-mono ${isSelected ? 'text-stone-400' : 'text-stone-500'}`}>
                                • {opt.cornerRadiusRec}
                              </span>
                            </div>
                            <p className={`text-[10.5px] truncate mt-1 ${isSelected ? 'text-stone-300' : 'text-stone-600'}`}>{opt.desc}</p>
                          </div>

                          {isSelected && (
                            <CheckCircle2 size={16} className="text-amber-400 flex-shrink-0 mt-0.5" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Active Product Summary Box */}
                <div className="mt-4 bg-stone-900 text-white p-3.5 rounded space-y-1.5 border border-stone-800 shadow-sm font-mono">
                  <div className="flex justify-between items-center text-[10px] font-bold text-amber-400 uppercase tracking-wider">
                    <span>Selected Profile Summary</span>
                    <span className="text-emerald-400">READY</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold font-display text-white">{currentProduct.name}</span>
                    <span className="text-xs font-mono font-bold text-amber-300">{currentProduct.dims}</span>
                  </div>
                  <p className="text-xs text-stone-400 font-sans">{currentProduct.desc}</p>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* STEP 2: Paper Sheet Size & Orientation */}
          {/* ========================================================================= */}
          {activeStep === 2 && (
            <div className="space-y-4 animate-fade-in">
              <div>
                <h2 className="text-xs font-bold font-display uppercase text-stone-900 tracking-wider mb-1 flex items-center gap-2 border-b border-stone-200 pb-1.5">
                  <Sliders size={15} className="text-red-700" /> Step 2: Paper Sheet & Margins
                </h2>
                <p className="text-xs text-stone-600 mb-4 font-sans">Set target paper sheet dimensions, orientation, and safety margins.</p>

                <div className={`grid gap-4 ${isFullPage ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
                  {/* Paper Size */}
                  <div className="bg-stone-100 border border-stone-300 rounded p-3.5 space-y-2 font-mono">
                    <label className="block text-xs font-bold text-stone-900 font-sans">Sheet Paper Size</label>
                    <select 
                      value={settings.pageSize}
                      onChange={(e) => setSettings(s => ({ ...s, pageSize: e.target.value as PageSize }))}
                      className="w-full rounded border-stone-300 focus:border-red-700 text-xs p-2 border text-stone-900 bg-white font-mono"
                    >
                      <option value={PageSize.Letter}>US Letter (8.5" x 11")</option>
                      <option value={PageSize.A4}>A4 (210mm x 297mm)</option>
                      <option value={PageSize.Photo4x6}>Photo (4" x 6")</option>
                      <option value={PageSize.Legal}>US Legal (8.5" x 14")</option>
                      <option value={PageSize.Tabloid}>Tabloid / Ledger (11" x 17")</option>
                      <option value={PageSize.SuperB}>Super B / A3+ (13" x 19")</option>
                    </select>
                  </div>

                  {/* Cards Per Page (N-Up Grid) */}
                  <div className="bg-stone-100 border border-stone-300 rounded p-3.5 space-y-2 font-mono">
                    <label className="block text-xs font-bold text-stone-900 font-sans flex items-center justify-between">
                      <span>Cards Per Page (N-Up Imposition)</span>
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
                      <option value="1">1-Up (1 Card / Page)</option>
                      <option value="2">2-Up (2 Cards / Page)</option>
                      <option value="3">3-Up (3 Across x 2 Down - 6 Cards)</option>
                    </select>
                  </div>

                  {/* Product Orientation */}
                  {templateType === 'trading-card' && (
                    <div className="bg-stone-100 border border-stone-300 rounded p-3.5 space-y-2 font-mono">
                      <label className="block text-xs font-bold text-stone-900 font-sans">Item Rotation / Orientation</label>
                      <div className="grid grid-cols-2 gap-1 bg-stone-200 p-1 rounded text-xs">
                        <button 
                          type="button"
                          onClick={() => setSettings(s => ({ ...s, orientation: 'portrait' }))}
                          className={`py-1.5 rounded transition-all ${settings.orientation === 'portrait' ? 'bg-stone-900 text-amber-400 font-bold' : 'text-stone-700 hover:text-stone-900'}`}
                        >
                          Portrait
                        </button>
                        <button 
                          type="button"
                          onClick={() => setSettings(s => ({ ...s, orientation: 'landscape' }))}
                          className={`py-1.5 rounded transition-all ${settings.orientation === 'landscape' ? 'bg-stone-900 text-amber-400 font-bold' : 'text-stone-700 hover:text-stone-900'}`}
                        >
                          Landscape
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Sheet Orientation */}
                  <div className="bg-stone-100 border border-stone-300 rounded p-3.5 space-y-2 font-mono">
                    <label className="block text-xs font-bold text-stone-900 font-sans">Sheet Feed Direction</label>
                    <div className="grid grid-cols-2 gap-1 bg-stone-200 p-1 rounded text-xs">
                      <button 
                        type="button"
                        onClick={() => setSettings(s => ({ ...s, sheetOrientation: 'portrait' }))}
                        className={`py-1.5 rounded transition-all ${settings.sheetOrientation === 'portrait' ? 'bg-stone-900 text-amber-400 font-bold' : 'text-stone-700 hover:text-stone-900'}`}
                      >
                        Portrait Sheet
                      </button>
                      <button 
                        type="button"
                        onClick={() => setSettings(s => ({ ...s, sheetOrientation: 'landscape' }))}
                        className={`py-1.5 rounded transition-all ${settings.sheetOrientation === 'landscape' ? 'bg-stone-900 text-amber-400 font-bold' : 'text-stone-700 hover:text-stone-900'}`}
                      >
                        Landscape Sheet
                      </button>
                    </div>
                  </div>

                  {/* Safe Printer Margins */}
                  <div className="bg-stone-100 border border-stone-300 rounded p-3.5 space-y-2 font-mono">
                    <label className="block text-xs font-bold text-stone-900 font-sans">Printer Safety Margins</label>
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

                  {/* Bleed Margin Size */}
                  <div className="bg-stone-100 border border-stone-300 rounded p-3.5 space-y-2 md:col-span-2 font-mono">
                    <label className="block text-xs font-bold text-stone-900 font-sans">Bleed Cutting Margin & Padding</label>
                    <select 
                      value={settings.bleed !== undefined ? settings.bleed : 0.35}
                      onChange={(e) => setSettings(s => ({ ...s, bleed: parseFloat(e.target.value) }))}
                      className="w-full rounded border-stone-300 focus:border-red-700 text-xs p-2 border text-stone-900 bg-white font-mono font-bold"
                    >
                      <option value={0}>0.0" (No Bleed)</option>
                      <option value={0.0625}>0.0625" Total Bleed (0.03125" / 1/32" edge margin)</option>
                      <option value={0.125}>0.125" Total Bleed (0.0625" / 1/16" edge margin)</option>
                      <option value={0.2}>0.20" Total Bleed (0.10" edge margin)</option>
                      <option value={0.25}>0.25" Total Bleed (0.125" / 1/4" edge margin)</option>
                      <option value={0.3}>0.30" Total Bleed (0.15" edge padding)</option>
                      <option value={0.35}>0.35" Total Bleed (0.175" edge padding - Recommended)</option>
                      <option value={0.4}>0.40" Total Bleed (0.20" wide edge padding)</option>
                      <option value={0.5}>0.50" Total Bleed (0.25" extra wide edge padding)</option>
                      <option value={0.6}>0.60" Total Bleed (0.30" ultra wide edge padding)</option>
                      <option value={0.118}>3mm / 0.118" Total Bleed (1.5mm EU edge margin)</option>
                      <option value={0.236}>6mm / 0.236" Total Bleed (3mm EU edge margin)</option>
                    </select>

                    {/* Solid Bleed Color Fill */}
                    <div className="mt-2">
                      <label className="block text-[11px] font-bold text-stone-700 mb-1 font-sans">Bleed Solid Color Fill</label>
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
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* STEP 3: Imposition & Presets */}
          {/* ========================================================================= */}
          {activeStep === 3 && (
            <div className="space-y-4 animate-fade-in">
              <div>
                <h2 className="text-xs font-bold font-display uppercase text-stone-900 tracking-wider mb-1 flex items-center gap-2 border-b border-stone-200 pb-1.5">
                  <Grid size={15} className="text-red-700" /> Step 3: Imposition & Spacing Presets
                </h2>
                <p className="text-xs text-stone-600 mb-4 font-sans">Choose grid imposition templates, item gap spacing, and unit preferences.</p>

                <div className="space-y-4">
                  {/* Popular Imposition Presets Bar */}
                  <div className="bg-stone-100 p-3.5 rounded border border-stone-300 space-y-2.5 font-mono">
                    <label className="block text-xs font-bold text-stone-900 font-sans uppercase tracking-wider">⚡ 1-Click Imposition Presets</label>
                    <div className={`grid gap-2 ${isFullPage ? 'grid-cols-2 md:grid-cols-3' : 'grid-cols-2'}`}>
                      <button 
                        type="button"
                        onClick={() => setSettings(s => ({ ...s, pageSize: PageSize.Letter, cardFormat: 'standard' }))}
                        className="py-2 px-2.5 bg-white hover:bg-stone-200 rounded text-xs font-bold text-stone-800 border border-stone-300 transition-all text-left shadow-2xs"
                      >
                        9-Up (Letter 3x3)
                      </button>
                      <button 
                        type="button"
                        onClick={() => setSettings(s => ({ ...s, pageSize: PageSize.Letter, cardFormat: 'business-card' }))}
                        className="py-2 px-2.5 bg-white hover:bg-stone-200 rounded text-xs font-bold text-stone-800 border border-stone-300 transition-all text-left shadow-2xs"
                      >
                        10-Up (Business)
                      </button>
                      <button 
                        type="button"
                        onClick={() => setSettings(s => ({ ...s, pageSize: PageSize.Legal, cardFormat: 'standard' }))}
                        className="py-2 px-2.5 bg-white hover:bg-stone-200 rounded text-xs font-bold text-stone-800 border border-stone-300 transition-all text-left shadow-2xs"
                      >
                        12-Up (Legal 3x4)
                      </button>
                      <button 
                        type="button"
                        onClick={() => setSettings(s => ({ ...s, pageSize: PageSize.Tabloid, cardFormat: 'standard' }))}
                        className="py-2 px-2.5 bg-white hover:bg-stone-200 rounded text-xs font-bold text-stone-800 border border-stone-300 transition-all text-left shadow-2xs"
                      >
                        18-Up (Tabloid)
                      </button>
                      <button 
                        type="button"
                        onClick={() => setSettings(s => ({ ...s, pageSize: PageSize.SuperB, cardFormat: 'standard' }))}
                        className="col-span-2 md:col-span-2 py-2 px-2.5 bg-red-700 hover:bg-red-600 text-white rounded text-xs font-bold transition-all text-center btn-tactile font-sans"
                      >
                        24-Up Commercial Press (Super B 4x6)
                      </button>
                    </div>
                  </div>

                  {/* Item Spacing Gap */}
                  <div className="bg-stone-100 border border-stone-300 rounded p-3.5 space-y-2 font-mono">
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-xs font-bold text-stone-900 font-sans">Item Spacing Gap</label>
                      <span className="text-xs font-mono font-bold text-red-700">{settings.gap}"</span>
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
                  <div className="bg-stone-100 border border-stone-300 rounded p-3.5 space-y-2 font-mono">
                    <label className="block text-xs font-bold text-stone-900 mb-1 font-sans">Card Artwork Scaling Mode</label>
                    <div className="grid grid-cols-2 gap-1 bg-stone-200 p-1 rounded text-xs">
                      <button 
                        type="button"
                        onClick={() => setSettings(s => ({ ...s, imageFit: 'cover' }))}
                        className={`py-1.5 rounded transition-all ${settings.imageFit !== 'contain' ? 'bg-stone-900 text-amber-400 font-bold' : 'text-stone-700 hover:text-stone-900'}`}
                      >
                        Crop & Fill (Cover)
                      </button>
                      <button 
                        type="button"
                        onClick={() => setSettings(s => ({ ...s, imageFit: 'contain' }))}
                        className={`py-1.5 rounded transition-all ${settings.imageFit === 'contain' ? 'bg-stone-900 text-amber-400 font-bold' : 'text-stone-700 hover:text-stone-900'}`}
                      >
                        Fit Entire (Contain)
                      </button>
                    </div>
                  </div>

                  {/* Workspace Rulers */}
                  <div className="flex items-center justify-between p-3.5 bg-stone-100 border border-stone-300 rounded font-mono">
                    <div className="flex flex-col">
                      <label className="text-xs font-bold text-stone-900 font-sans">Workspace On-Screen Rulers</label>
                      <p className="text-[10px] text-stone-500 font-mono">Visual rulers along canvas edges</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex rounded border border-stone-300 bg-white p-0.5 text-[9px]">
                        {(['mm', 'in'] as const).map(unit => (
                          <button
                            key={unit}
                            type="button"
                            onClick={() => setSettings(s => ({ ...s, units: unit }))}
                            className={`rounded px-1.5 py-0.5 uppercase ${(settings.units || 'in') === unit ? 'bg-stone-900 font-black text-amber-300' : 'text-stone-500'}`}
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
            </div>
          )}

          {/* ========================================================================= */}
          {/* STEP 4: Pages, Master Backs & Duplex */}
          {/* ========================================================================= */}
          {activeStep === 4 && (
            <div className="space-y-4 animate-fade-in font-mono">
              <div>
                <h2 className="text-xs font-bold font-display uppercase text-stone-900 tracking-wider mb-1 flex items-center gap-2 border-b border-stone-200 pb-1.5">
                  <Layers size={15} className="text-red-700" /> Step 4: Pages & Card Backs
                </h2>
                <p className="text-xs text-stone-600 mb-4 font-sans">Manage pages, master card backs, duplex alignment, and overlays.</p>

                <div className={`grid gap-4 ${isFullPage ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
                  {/* Page Controls */}
                  <div className="bg-stone-100 border border-stone-300 rounded p-3.5 space-y-2.5">
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-bold text-stone-900 font-sans">Page Count & Pairing</label>
                      <span className="text-[10px] font-bold bg-stone-900 text-amber-400 px-2 py-0.5 rounded">
                        {numPages} {numPages === 1 ? 'PAGE' : 'PAGES'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 font-sans">
                      <button 
                        type="button"
                        onClick={handleAddPage}
                        className="flex items-center justify-center gap-1.5 bg-white hover:bg-stone-200 text-stone-800 border border-stone-300 px-3 py-1.5 rounded text-xs font-bold transition-all shadow-2xs"
                      >
                        <Plus size={14} /> Add Page
                      </button>
                      <button 
                        type="button"
                        onClick={handleRemovePage}
                        disabled={numPages <= 1}
                        className="flex items-center justify-center gap-1.5 bg-white hover:bg-stone-200 text-stone-600 border border-stone-300 px-3 py-1.5 rounded text-xs font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-2xs"
                      >
                        <Trash2 size={14} /> Remove Page
                      </button>
                    </div>

                    <button 
                      type="button"
                      onClick={handlePairDuplexPages}
                      className="w-full flex items-center justify-center gap-2 border border-stone-800 bg-stone-900 hover:bg-stone-800 text-amber-400 px-3 py-2 rounded transition-colors text-xs font-mono font-bold shadow-2xs"
                    >
                      <RefreshCw size={13} /> Pair & Generate Back Pages
                    </button>
                  </div>

                  {/* Master Card Back Filler */}
                  <div className="bg-stone-100 border border-stone-300 rounded p-3.5 space-y-2.5">
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-bold text-stone-900 font-sans">Master Card Back Art</label>
                      {settings.globalCardBackUrl && (
                        <button 
                          type="button" 
                          onClick={() => setSettings(s => ({ ...s, globalCardBackUrl: null }))}
                          className="text-[10px] text-red-700 hover:underline font-bold"
                        >
                          Clear Back
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-stone-600 leading-tight font-sans">Auto-fills card back image on all even pages for duplex printing.</p>

                    {settings.globalCardBackUrl ? (
                      <div className="flex items-center gap-3">
                        <img src={settings.globalCardBackUrl} alt="Master Card Back" className="w-8 h-11 object-cover rounded border border-stone-400 shadow-2xs" />
                        <button 
                          type="button"
                          onClick={() => cardBackUploadRef.current?.click()}
                          className="text-xs font-bold text-stone-900 hover:underline font-mono"
                        >
                          Change Card Back
                        </button>
                      </div>
                    ) : (
                      <button 
                        type="button"
                        onClick={() => cardBackUploadRef.current?.click()}
                        className="w-full py-2 bg-white border border-stone-300 hover:bg-stone-200 text-stone-800 rounded text-xs font-bold shadow-2xs transition-all flex items-center justify-center gap-2 font-sans"
                      >
                        <Upload size={14} /> Upload Custom Card Back
                      </button>
                    )}

                    {/* 1-Click Procedural Card Back Presets */}
                    <div className="pt-2 border-t border-stone-300 flex flex-col gap-1.5">
                      <span className="text-[10px] font-bold text-stone-700">Procedural Back Patterns:</span>
                      <div className="grid grid-cols-2 gap-1.5 text-[9.5px]">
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

                  {/* Duplex Mirror Alignment */}
                  <div className="flex items-center justify-between p-3.5 bg-stone-100 border border-stone-300 rounded md:col-span-2">
                    <div className="flex flex-col">
                      <label className="text-xs font-bold text-stone-900 font-sans">Duplex Mirror Alignment (Card Backs)</label>
                      <p className="text-[10px] text-stone-500 font-mono">Flips columns/rows on even pages for exact back-to-front registration</p>
                    </div>
                    <button 
                      type="button"
                      onClick={() => setSettings(s => ({ ...s, duplexMirror: !s.duplexMirror }))}
                      className={`relative inline-flex h-5 w-10 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${settings.duplexMirror ? 'bg-stone-900' : 'bg-stone-300'}`}
                    >
                      <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-amber-400 shadow transition duration-200 ease-in-out ${settings.duplexMirror ? 'translate-x-5' : 'translate-x-0'}`} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* STEP 5: Deck Content & Finishes */}
          {/* ========================================================================= */}
          {activeStep === 5 && (
            <div className="space-y-4 animate-fade-in font-sans">
              <div>
                <h2 className="text-xs font-bold font-display uppercase text-stone-900 tracking-wider mb-1 flex items-center gap-2 border-b border-stone-200 pb-1.5">
                  <FileText size={15} className="text-red-700" /> Step 5: Deck Content & Finishes
                </h2>
                <p className="text-xs text-stone-600 mb-4">Populate cards, bulk upload images, optimize layout, and set paper finishes.</p>

                <div className={`grid gap-3 ${isFullPage ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3' : 'grid-cols-1'}`}>
                  {/* 52 Card Deck Generator */}
                  <button 
                    type="button"
                    onClick={handleGeneratePokerDeck}
                    className="flex items-center justify-center gap-2 border border-amber-600/40 bg-amber-950/20 hover:bg-amber-950/40 text-amber-900 p-3.5 rounded transition-all text-xs font-mono font-bold shadow-2xs"
                  >
                    <Sparkles size={16} className="text-amber-700" /> 1-Click 52-Card Poker Deck
                  </button>

                  {/* Bulk Upload */}
                  <button 
                    type="button"
                    onClick={() => bulkUploadRef.current?.click()}
                    className="flex items-center justify-center gap-2 bg-red-700 hover:bg-red-600 text-white p-3.5 rounded transition-all text-xs font-bold shadow-2xs btn-tactile"
                  >
                    <Upload size={16} /> Bulk Upload Artwork Images
                  </button>

                  {/* Add Empty Slot */}
                  <button 
                    type="button"
                    onClick={addNewCard}
                    className="flex items-center justify-center gap-2 border border-stone-300 bg-white text-stone-800 p-3.5 rounded hover:bg-stone-200 transition-all text-xs font-bold shadow-2xs"
                  >
                    <Plus size={15} /> Add Empty Card Slot
                  </button>

                  {/* Optimize Layout */}
                  <button 
                    type="button"
                    onClick={handleOptimizeLayout}
                    className="flex items-center justify-center gap-2 border border-stone-400 bg-stone-200 hover:bg-stone-300 text-stone-900 p-3.5 rounded transition-all text-xs font-bold shadow-2xs"
                  >
                    <Wand2 size={15} className="text-red-700" /> Optimize Sheet Layout
                  </button>

                  {/* Clear All */}
                  <button 
                    type="button"
                    onClick={clearAll}
                    className="flex items-center justify-center gap-2 border border-red-300 bg-red-50 text-red-700 p-3.5 rounded hover:bg-red-100 transition-all text-xs font-bold shadow-2xs"
                  >
                    <Trash2 size={15} /> Clear All Images
                  </button>

                  {/* Card Finish Overlay */}
                  <div className="bg-stone-100 border border-stone-300 rounded p-3 space-y-1 font-mono">
                    <label className="block text-xs font-bold text-stone-900 mb-1 font-sans">Paper Finish Overlay</label>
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
            </div>
          )}
        </div>

        {/* Step Wizard Footer Navigation Controls */}
        <div className="p-3.5 bg-stone-100 border-t border-stone-300 flex justify-between items-center">
          <button
            type="button"
            onClick={() => setActiveStep(s => Math.max(1, s - 1) as any)}
            disabled={activeStep === 1}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs font-bold bg-white text-stone-800 border border-stone-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-stone-200 transition-all font-sans"
          >
            <ChevronLeft size={15} /> Back
          </button>
          
          <span className="text-xs font-bold text-stone-800 font-mono">STEP {activeStep} OF 5</span>

          {activeStep === 5 && isFullPage && onFinishWizard ? (
            <button
              type="button"
              onClick={onFinishWizard}
              className="flex items-center gap-2 px-4 py-2 rounded text-xs font-bold bg-red-700 hover:bg-red-600 text-white shadow-sm transition-all active:scale-95 btn-tactile font-sans"
            >
              <span>View Sheet Workspace</span>
              <ArrowRight size={15} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveStep(s => Math.min(5, s + 1) as any)}
              disabled={activeStep === 5}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded text-xs font-bold bg-stone-900 text-amber-400 border border-stone-800 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-stone-800 transition-all font-mono"
            >
              {getStepButtonLabel()} <ChevronRight size={15} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
