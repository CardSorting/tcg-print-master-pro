import React, { useRef } from 'react';
import { Upload, X, Wand2, Image as ImageIcon, Copy, ArrowLeft, ArrowRight, Download, RotateCw, ShieldAlert, Sparkles, Layers } from 'lucide-react';
import { CardData, TemplateType } from '../types';
import { compressImage, getFargoDtc4500CssFilter, processFargoDtc4500Image, autoCalibrateImageQuality, applyVonKriesAutoColorCorrection, apply3DColorLUT, generateNativeMirroredBleedImage } from '../utils';

interface CardSlotProps {
  card: CardData;
  width: string;  // CSS value e.g. "2.5in"
  height: string; // CSS value e.g. "3.5in"
  showCutLines: boolean;
  showCropMarks: boolean;
  showSafeZone?: boolean;
  showCornerRadius?: boolean;
  showCardTitles?: boolean;
  idBadgeHole?: 'none' | 'lanyard-slot' | 'round-hole';
  showMagstripeZone?: boolean;
  magstripePosition?: 'top' | 'bottom';
  showSmartChipZone?: boolean;
  showResinKPanelMask?: boolean;
  fargoColorProfile?: string;
  showFargoUvInspector?: boolean;
  fargoDyeSubDensity?: number;
  fargoChromaSaturation?: number;
  fargoDyeSubIntensity?: number;
  fargoResinKHeat?: number;
  fargoChromaBoost?: number;
  fargoGammaCorrection?: number;
  autoQualityCalibration?: boolean;
  colorCorrectionMode?: 'none' | 'von-kries-auto' | 'fogra39-cmyk' | 'kodak-dye-sub' | 'prophoto-vivid';
  lutBlendIntensity?: number;
  foilEffect?: 'none' | 'rainbow-holo' | 'gold-foil' | 'linen-texture' | 'matte';
  autoBleedMirror?: boolean;
  bleed?: number;
  bleedColor?: string;
  bleedStyle?: 'solid' | 'mirror';
  variant: TemplateType;
  imageFit?: 'cover' | 'contain';
  onUpdate: (id: string, updates: Partial<CardData>) => void;
  onRemove: (id: string) => void;
  rotate?: number; // degrees
  onDuplicate?: (id: string) => void;
  onFillEmptySlots?: (id: string) => void;
  onMoveLeft?: (id: string) => void;
  onMoveRight?: (id: string) => void;
}

export const CardSlot: React.FC<CardSlotProps> = ({ 
  card, 
  width, 
  height, 
  showCutLines, 
  showCropMarks,
  showSafeZone = false,
  showCornerRadius = false,
  showCardTitles = false,
  idBadgeHole = 'none',
  showMagstripeZone = false,
  magstripePosition = 'top',
  showSmartChipZone = false,
  showResinKPanelMask = false,
  fargoColorProfile = 'none',
  showFargoUvInspector = false,
  fargoDyeSubDensity = 160,
  fargoChromaSaturation = 165,
  fargoDyeSubIntensity = 160,
  fargoResinKHeat = 150,
  fargoChromaBoost = 165,
  fargoGammaCorrection = 0.75,
  autoQualityCalibration = false,
  colorCorrectionMode = 'none',
  lutBlendIntensity = 100,
  foilEffect = 'none',
  autoBleedMirror = false,
  bleed = 0.2,
  bleedColor = '#000000',
  bleedStyle = 'solid',
  variant,
  imageFit = 'cover',
  onUpdate, 
  onRemove,
  rotate = 0,
  onDuplicate,
  onFillEmptySlots,
  onMoveLeft,
  onMoveRight
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const backFileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async (event) => {
        if (event.target?.result) {
          const rawUrl = event.target.result as string;
          let compressed = await compressImage(rawUrl);
          if (colorCorrectionMode && colorCorrectionMode !== 'none') {
            compressed = await apply3DColorLUT(compressed, colorCorrectionMode, lutBlendIntensity);
          } else if (autoQualityCalibration) {
            compressed = await autoCalibrateImageQuality(compressed);
          }
          if (fargoColorProfile && fargoColorProfile !== 'none') {
            compressed = await processFargoDtc4500Image(
              compressed, 
              1013, 
              638, 
              fargoDyeSubIntensity || fargoDyeSubDensity || 160, 
              fargoChromaBoost || fargoChromaSaturation || 165,
              fargoGammaCorrection || 0.75,
              fargoResinKHeat || 150
            );
          }
          onUpdate(card.id, { imageUrl: compressed });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleBackFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async (event) => {
        if (event.target?.result) {
          const rawUrl = event.target.result as string;
          let compressed = await compressImage(rawUrl);
          if (colorCorrectionMode && colorCorrectionMode !== 'none') {
            compressed = await apply3DColorLUT(compressed, colorCorrectionMode, lutBlendIntensity);
          } else if (autoQualityCalibration) {
            compressed = await autoCalibrateImageQuality(compressed);
          }
          if (fargoColorProfile && fargoColorProfile !== 'none') {
            compressed = await processFargoDtc4500Image(
              compressed, 
              1013, 
              638, 
              fargoDyeSubIntensity || fargoDyeSubDensity || 160, 
              fargoChromaBoost || fargoChromaSaturation || 165,
              fargoGammaCorrection || 0.75,
              fargoResinKHeat || 150
            );
          }
          onUpdate(card.id, { backImageUrl: compressed });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = async (event) => {
        if (event.target?.result) {
          const rawUrl = event.target.result as string;
          let compressed = await compressImage(rawUrl);
          if (colorCorrectionMode && colorCorrectionMode !== 'none') {
            compressed = await apply3DColorLUT(compressed, colorCorrectionMode, lutBlendIntensity);
          } else if (autoQualityCalibration) {
            compressed = await autoCalibrateImageQuality(compressed);
          }
          if (fargoColorProfile && fargoColorProfile !== 'none') {
            compressed = await processFargoDtc4500Image(
              compressed, 
              1013, 
              638, 
              fargoDyeSubIntensity || fargoDyeSubDensity || 160, 
              fargoChromaBoost || fargoChromaSaturation || 165,
              fargoGammaCorrection || 0.75,
              fargoResinKHeat || 150
            );
          }
          onUpdate(card.id, { imageUrl: compressed });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const isRound = variant === 'pinback-button' || variant === 'large-button';

  const fargoFilter = getFargoDtc4500CssFilter(
    fargoColorProfile, 
    fargoDyeSubIntensity || fargoDyeSubDensity || 160, 
    fargoChromaBoost || fargoChromaSaturation || 165,
    fargoGammaCorrection || 0.75
  );
  const combinedFilter = showResinKPanelMask
    ? 'grayscale(100%) contrast(300%)'
    : fargoFilter;

  const edgeBleed = bleed > 0 ? bleed / 2 : 0;

  return (
    <div 
      className={`card-slot-print relative group bg-white overflow-hidden ${showCutLines && isRound ? 'border border-stone-200' : 'border border-stone-300'}`}
      style={{ 
        width, 
        height,
        minWidth: width,
        maxWidth: width,
        minHeight: height,
        maxHeight: height,
        boxSizing: 'border-box',
        filter: combinedFilter,
        backgroundColor: (bleed && bleed > 0 && bleedColor) ? bleedColor : '#ffffff'
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
    >
      {/* Fargo DTC4500 YMCKFO Fluorescent UV Security Ribbon Inspector Overlay */}
      {(showFargoUvInspector || fargoColorProfile === 'fargo-dtc4500-uv') && !isRound && (
        <div 
          className="absolute inset-0 pointer-events-none z-20 mix-blend-screen opacity-90 flex flex-col items-center justify-between p-3 select-none bg-gradient-to-b from-indigo-900/60 via-purple-900/40 to-indigo-950/70"
          title="Fargo DTC4500 YMCKFO Fluorescent UV Ribbon Layer Inspector"
        >
          <div className="w-full flex items-center justify-between border-b border-purple-400/40 pb-1">
            <span className="text-[7.5px] font-mono font-black text-purple-300 tracking-widest uppercase">FARGO UV SECURE</span>
            <span className="text-[7px] font-mono text-purple-200 bg-purple-950/80 px-1 rounded border border-purple-400/50">300 DPI UV</span>
          </div>
          
          <div className="flex flex-col items-center gap-1 my-auto opacity-85">
            <ShieldAlert size={28} className="text-purple-300 animate-pulse" />
            <span className="text-[8.5px] font-mono font-bold text-purple-200 tracking-wider">FLUORESCENT WATERMARK</span>
            <span className="text-[6.5px] font-mono text-purple-300/80 uppercase">VERIFIED UNDER 365nm UV LIGHT</span>
          </div>

          <div className="w-full flex items-center justify-between border-t border-purple-400/40 pt-1">
            <span className="text-[6.5px] font-mono text-purple-300">TAG: SEC-PANEL-UV</span>
            <span className="text-[6.5px] font-mono text-purple-300 font-bold">OK</span>
          </div>
        </div>
      )}

      {/* Magstripe Track Inspector Overlay (CR80 Top or Bottom Track 1,2,3 visualizer) */}
      {showMagstripeZone && !isRound && (
        <div 
          className={`absolute left-0 right-0 h-8 bg-stone-900 border-y border-amber-500/80 z-20 pointer-events-none flex items-center justify-between px-3 ${magstripePosition === 'bottom' ? 'bottom-0' : 'top-0'}`}
          title="Magnetic Stripe Zone (HiCo/LoCo Tracks 1, 2 & 3 - 0.5in High)"
        >
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
            <span className="text-[7.5px] font-mono font-bold text-amber-300 uppercase tracking-wider">MAGSTRIPE ZONE</span>
          </div>
          <span className="text-[6.5px] font-mono text-amber-200/80 bg-stone-950 px-1.5 py-0.5 rounded border border-stone-700">HICO / LOCO</span>
        </div>
      )}

      {/* Smart Chip Contact Window Inspector (ISO 7816 Smart Card Chip Guide) */}
      {showSmartChipZone && !isRound && (
        <div 
          className="absolute left-4 top-8 w-7 h-6 bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500 rounded-sm border border-amber-600 shadow-xs z-20 pointer-events-none flex flex-col items-center justify-center p-0.5"
          title="ISO 7816 Contact Smart Chip Slot Guide (8-Pin Interface)"
        >
          <div className="grid grid-cols-2 grid-rows-4 gap-[0.5px] w-full h-full p-0.5 bg-amber-950/20 rounded-[1px]">
            <div className="bg-amber-400/80 rounded-[0.5px]" /><div className="bg-amber-400/80 rounded-[0.5px]" />
            <div className="bg-amber-400/80 rounded-[0.5px]" /><div className="bg-amber-400/80 rounded-[0.5px]" />
            <div className="bg-amber-400/80 rounded-[0.5px]" /><div className="bg-amber-400/80 rounded-[0.5px]" />
            <div className="bg-amber-400/80 rounded-[0.5px]" /><div className="bg-amber-400/80 rounded-[0.5px]" />
          </div>
          <span className="text-[5.5px] font-mono font-black text-amber-950 bg-amber-300 px-0.5 rounded -mt-2 z-10 shadow-2xs">CHIP</span>
        </div>
      )}

      {/* Rectangle Dashed Cut Lines Overlay (Sits perfectly on top of physical card image) */}
      {showCutLines && !isRound && (
        <div 
          className="absolute border-2 border-dashed border-stone-400/90 pointer-events-none z-10 mix-blend-multiply" 
          style={edgeBleed > 0 ? {
            top: `${edgeBleed}in`,
            left: `${edgeBleed}in`,
            right: `${edgeBleed}in`,
            bottom: `${edgeBleed}in`
          } : {
            top: 0,
            left: 0,
            right: 0,
            bottom: 0
          }}
        />
      )}

      {/* Round Cut Guide */}
      {isRound && showCutLines && (
        <div 
          className="absolute m-auto rounded-full border border-dashed border-stone-400 pointer-events-none z-10" 
          style={edgeBleed > 0 ? {
            top: `${edgeBleed}in`,
            left: `${edgeBleed}in`,
            right: `${edgeBleed}in`,
            bottom: `${edgeBleed}in`
          } : {
            top: 0,
            left: 0,
            right: 0,
            bottom: 0
          }}
        />
      )}

      {/* ID Badge Punch Hole Visualizer Guide (Lanyard Slot or Round Hole) */}
      {idBadgeHole !== 'none' && !isRound && (
        <div 
          className="absolute left-1/2 -translate-x-1/2 pointer-events-none z-25 flex flex-col items-center select-none"
          style={{ top: `${edgeBleed + 0.1}in` }}
          title={idBadgeHole === 'lanyard-slot' ? 'Lanyard Clip Slot Punch Guide (14 × 3.5 mm)' : 'Round Badge Punch Hole (5 mm)'}
        >
          {idBadgeHole === 'lanyard-slot' ? (
            <div className="w-9 h-2.5 rounded-full border-2 border-dashed border-red-600 bg-stone-950/20 backdrop-blur-[0.5px] relative flex items-center justify-center">
              <div className="w-2 h-[1px] bg-red-600" />
            </div>
          ) : (
            <div className="w-3.5 h-3.5 rounded-full border-2 border-dashed border-red-600 bg-stone-950/20 backdrop-blur-[0.5px] relative flex items-center justify-center">
              <div className="w-1.5 h-[1px] bg-red-600" />
            </div>
          )}
          <span className="text-[6.5px] font-mono font-black text-red-700 uppercase tracking-tighter bg-white/80 px-1 rounded border border-red-200 mt-0.5 shadow-2xs">PUNCH</span>
        </div>
      )}

      {/* Text Safe Zone Visualizer (0.125" inside trim) */}
      {showSafeZone && !isRound && (
        <div 
          className="absolute border border-dotted border-amber-600/80 pointer-events-none z-10 no-print select-none" 
          style={{
            top: `${edgeBleed + 0.125}in`,
            left: `${edgeBleed + 0.125}in`,
            right: `${edgeBleed + 0.125}in`,
            bottom: `${edgeBleed + 0.125}in`
          }}
          title="Safe Text Zone (0.125in inside trim line)"
        />
      )}

      {/* Visual Die-Cut Corner Radius Visualizer (3.5mm / 0.125" rounded playing card die-cut guide) */}
      {showCornerRadius && !isRound && (
        <div 
          className="absolute border border-amber-500 rounded-[0.125in] pointer-events-none z-15 no-print select-none shadow-[0_0_3px_rgba(200,155,60,0.4)]"
          style={{
            top: `${edgeBleed}in`,
            left: `${edgeBleed}in`,
            right: `${edgeBleed}in`,
            bottom: `${edgeBleed}in`
          }}
          title="3.5mm (0.125in) Playing Card Die-Cut Corner Radius Guide"
        />
      )}

      {/* Card Title Banner Overlay */}
      {showCardTitles && (
        <div 
          className="absolute left-2 right-2 bg-stone-950/90 border border-stone-700 px-2 py-1 rounded text-white z-25 text-center shadow-xs font-mono"
          style={{ top: `${edgeBleed + 0.1}in` }}
        >
          <input 
            type="text" 
            value={card.title || ''} 
            placeholder="Card Title..." 
            onChange={(e) => onUpdate(card.id, { title: e.target.value })}
            className="w-full bg-transparent text-[10px] font-mono font-bold text-center border-b border-amber-500/40 focus:border-amber-400 focus:outline-none text-amber-300 placeholder-stone-400"
          />
        </div>
      )}

      {/* Premium Finish Overlay Inspector (Holofoil, Gold Foil, Linen Texture) */}
      {foilEffect === 'rainbow-holo' && (
        <div 
          className="absolute inset-0 pointer-events-none z-18 opacity-45 mix-blend-color-dodge bg-gradient-to-tr from-rose-500 via-yellow-400 via-emerald-400 via-sky-400 to-purple-600 animate-pulse select-none"
          title="Rainbow Holofoil Finish Simulation"
        />
      )}
      {foilEffect === 'gold-foil' && (
        <div 
          className="absolute inset-[2px] pointer-events-none z-18 border-4 border-amber-400/80 rounded shadow-[inset_0_0_12px_rgba(251,191,36,0.6)] select-none"
          title="Gold Foil Stamping Simulation"
        />
      )}
      {foilEffect === 'linen-texture' && (
        <div 
          className="absolute inset-0 pointer-events-none z-18 opacity-25 mix-blend-overlay bg-[radial-gradient(#000_1px,transparent_1px)] [background-size:4px_4px] select-none"
          title="300gsm Linen Cardstock Texture"
        />
      )}

      {card.imageUrl ? (() => {
        const effectiveRotate = card.rotation !== undefined ? card.rotation : rotate;
        const isSwapped = effectiveRotate === 90 || effectiveRotate === 270;
        return (
          <div 
            className="absolute flex items-center justify-center overflow-hidden"
            style={edgeBleed > 0 ? {
              top: `${edgeBleed}in`,
              left: `${edgeBleed}in`,
              right: `${edgeBleed}in`,
              bottom: `${edgeBleed}in`,
            } : {
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
            }}
          >
            <img 
              src={card.imageUrl} 
              alt="Card" 
              className="transition-transform duration-300" 
              style={{ 
                objectFit: imageFit,
                transform: `rotate(${effectiveRotate}deg)`,
                width: isSwapped ? height : '100%',
                height: isSwapped ? width : '100%',
                minWidth: isSwapped ? height : '100%',
                minHeight: isSwapped ? width : '100%',
              }}
            />
            {/* Hover Actions (No Print) */}
            <div className="absolute inset-0 bg-stone-950/85 backdrop-blur-[1px] opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 no-print p-2 z-20 font-mono">
              <span className="text-[9.5px] text-stone-300 font-bold uppercase tracking-wider mb-0.5 font-mono">Slot Controls</span>
              
              <div className="flex items-center gap-1">
                <button 
                  onClick={async (e) => {
                    e.stopPropagation();
                    if (card.imageUrl) {
                      const calibrated = await applyVonKriesAutoColorCorrection(card.imageUrl);
                      onUpdate(card.id, { imageUrl: calibrated });
                    }
                  }}
                  className="px-2 py-1 bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-stone-950 font-bold border border-amber-600 rounded text-[9.5px] transition-all flex items-center gap-1 shadow-sm active:scale-95 cursor-pointer"
                  title="Industry-Standard Von Kries Chromatic Adaptation & White Balance Correction"
                >
                  <Sparkles size={11} />
                  <span>⚡ Industry Auto Color</span>
                </button>

                {onMoveLeft && (
                  <button 
                    onClick={() => onMoveLeft(card.id)}
                    className="p-1 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded border border-stone-700 transition-all"
                    title="Move Left"
                  >
                    <ArrowLeft size={12} />
                  </button>
                )}

                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    const current = card.rotation || 0;
                    const nextRot = (current + 90) % 360;
                    onUpdate(card.id, { rotation: nextRot });
                  }}
                  className="p-1 bg-stone-800 hover:bg-stone-700 text-amber-400 border border-stone-700 rounded transition-all flex items-center gap-0.5"
                  title="Rotate Card 90 Degrees"
                >
                  <RotateCw size={12} />
                  {(card.rotation || 0) > 0 && <span className="text-[8.5px] font-bold">{card.rotation}°</span>}
                </button>

                <button 
                  onClick={() => onUpdate(card.id, { imageUrl: null })}
                  className="p-1 bg-red-900 hover:bg-red-800 text-red-200 border border-red-700 rounded transition-all"
                  title="Remove Image"
                >
                  <X size={12} />
                </button>

              {onDuplicate && (
                <button 
                  onClick={() => onDuplicate(card.id)}
                  className="p-1 bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 rounded transition-all"
                  title="Duplicate Card"
                >
                  <Copy size={12} />
                </button>
              )}

              {onMoveRight && (
                <button 
                  onClick={() => onMoveRight(card.id)}
                  className="p-1 bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 rounded transition-all"
                  title="Move Right"
                >
                  <ArrowRight size={12} />
                </button>
              )}
            </div>

            {/* Rarity Selector */}
            <div className="flex items-center gap-0.5 bg-stone-900 p-0.5 rounded border border-stone-700 select-none">
              {(['common', 'uncommon', 'rare', 'secret-rare'] as const).map((r) => (
                <button
                  key={r}
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdate(card.id, { rarity: card.rarity === r ? undefined : r });
                  }}
                  className={`px-1 py-0.2 rounded text-[7.5px] font-mono font-bold uppercase transition-colors ${
                    card.rarity === r ? 'bg-amber-400 text-stone-950' : 'text-stone-400 hover:text-stone-200'
                  }`}
                  title={`Set Rarity: ${r}`}
                >
                  {r === 'common' ? 'C' : r === 'uncommon' ? 'U' : r === 'rare' ? 'R' : 'SR'}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-1 items-center mt-0.5">
              <div className="flex gap-1">
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2 py-0.5 bg-stone-100 hover:bg-white text-stone-900 rounded text-[9.5px] font-mono font-bold tracking-tight shadow-xs transition-colors"
                >
                  Replace
                </button>
                {card.imageUrl && (
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      const link = document.createElement('a');
                      link.download = `card-${card.id.slice(0, 8)}.png`;
                      link.href = card.imageUrl;
                      document.body.appendChild(link);
                      link.click();
                      document.body.removeChild(link);
                    }}
                    className="p-1 bg-stone-100 hover:bg-white text-stone-900 rounded text-[9.5px] font-bold shadow-xs transition-colors"
                    title="Download card image PNG"
                  >
                    <Download size={10} />
                  </button>
                )}
                {card.imageUrl && onFillEmptySlots && (
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      onFillEmptySlots(card.id);
                    }}
                    className="px-2 py-0.5 bg-emerald-900 hover:bg-emerald-800 text-emerald-200 border border-emerald-700 rounded text-[8.5px] font-mono font-bold shadow-xs transition-colors"
                    title="Fill all empty card slots with this artwork"
                  >
                    Fill Empty
                  </button>
                )}
              </div>

              {/* Quantity Selector Controls */}
              {card.imageUrl && (
                <div className="flex items-center gap-1.5 bg-stone-900 px-2 py-0.5 rounded border border-amber-500/40 text-amber-400 mt-0.5 select-none font-mono">
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      const current = card.quantity || 1;
                      if (current > 1) {
                        onUpdate(card.id, { quantity: current - 1 });
                      }
                    }}
                    className="px-0.5 text-[10px] font-bold hover:text-white transition-colors"
                    title="Decrease copy count"
                  >
                    -
                  </button>
                  <span className="text-[9.5px] font-bold font-mono px-0.5">{card.quantity || 1}x</span>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      const current = card.quantity || 1;
                      onUpdate(card.id, { quantity: current + 1 });
                    }}
                    className="px-0.5 text-[10px] font-bold hover:text-white transition-colors"
                    title="Increase copy count"
                  >
                    +
                  </button>
                </div>
              )}

              <button 
                onClick={() => backFileInputRef.current?.click()}
                className={`px-2 py-0.5 rounded text-[8.5px] font-mono font-bold tracking-tight shadow-xs transition-colors border ${
                  card.backImageUrl 
                    ? 'bg-emerald-950 text-emerald-300 border-emerald-700' 
                    : 'bg-stone-900 hover:bg-stone-800 text-stone-300 border-stone-700'
                }`}
                title={card.backImageUrl ? 'Custom Back Art Attached' : 'Set custom card back image for this card'}
              >
                {card.backImageUrl ? '✓ Custom Back' : '+ Card Back'}
              </button>
            </div>
          </div>

          {/* Custom Back Indicator Badge (Screen Only) */}
          {card.backImageUrl && (
            <div 
              className="absolute top-1 left-1 px-1.5 py-0.5 bg-emerald-600/90 text-white rounded text-[8px] font-extrabold uppercase tracking-wider no-print z-20 pointer-events-none shadow"
              title="Custom Back Art Attached"
            >
              Custom Back
            </div>
          )}

          {/* TCG Card Rarity Badge Overlay */}
          {card.rarity && (
            <div 
              className="absolute bottom-1 right-1 px-1.5 py-0.5 bg-black/90 text-amber-300 rounded border border-amber-400/50 text-[7.5px] font-mono font-extrabold uppercase z-20 pointer-events-none shadow"
              title={`Card Rarity Stamp: ${card.rarity}`}
            >
              {card.rarity === 'common' ? '◆ C' : card.rarity === 'uncommon' ? '◆ U' : card.rarity === 'rare' ? '★ R' : '★ SR'}
            </div>
          )}
        </div>
        );
      })() : (
        <div className="w-full h-full flex flex-col items-center justify-center bg-stone-100 text-stone-500 gap-2 p-2 text-center no-print border border-stone-300">
          <ImageIcon className="w-7 h-7 text-stone-400 opacity-60" />
          <div className="flex flex-col gap-1.5 w-full px-2">
            <button 
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-1.5 w-full py-1.5 px-3 bg-stone-900 text-amber-400 hover:bg-stone-800 rounded text-xs font-mono font-bold transition-all shadow-xs btn-tactile"
            >
              <Upload size={13} /> Upload Image
            </button>
          </div>
          <p className="text-[9.5px] text-stone-500 font-mono mt-0.5">Drag & Drop Image File</p>
        </div>
      )}

      {/* Improved Corner Crop Marks (Realistic crossover registration ticks styled with white shadows for maximum contrast) */}
      {!isRound && showCropMarks && (
        bleed > 0 ? (
          <div className="absolute inset-0 pointer-events-none z-30 select-none">
            {/* TOP LEFT */}
            <div 
              className="absolute bg-red-600 shadow-[0.5px_0_0_rgba(255,255,255,0.7)]" 
              style={{
                left: `${bleed}in`,
                top: 0,
                width: '1.5px',
                height: `${Math.max(0.01, bleed - 0.03)}in`,
              }}
            />
            <div 
              className="absolute bg-red-600 shadow-[0_0.5px_0_rgba(255,255,255,0.7)]" 
              style={{
                top: `${bleed}in`,
                left: 0,
                height: '1.5px',
                width: `${Math.max(0.01, bleed - 0.03)}in`,
              }}
            />

            {/* TOP RIGHT */}
            <div 
              className="absolute bg-red-600 shadow-[0.5px_0_0_rgba(255,255,255,0.7)]" 
              style={{
                right: `${bleed}in`,
                top: 0,
                width: '1.5px',
                height: `${Math.max(0.01, bleed - 0.03)}in`,
              }}
            />
            <div 
              className="absolute bg-red-600 shadow-[0_0.5px_0_rgba(255,255,255,0.7)]" 
              style={{
                top: `${bleed}in`,
                right: 0,
                height: '1.5px',
                width: `${Math.max(0.01, bleed - 0.03)}in`,
              }}
            />

            {/* BOTTOM LEFT */}
            <div 
              className="absolute bg-red-600 shadow-[0.5px_0_0_rgba(255,255,255,0.7)]" 
              style={{
                left: `${bleed}in`,
                bottom: 0,
                width: '1.5px',
                height: `${Math.max(0.01, bleed - 0.03)}in`,
              }}
            />
            <div 
              className="absolute bg-red-600 shadow-[0_0.5px_0_rgba(255,255,255,0.7)]" 
              style={{
                bottom: `${bleed}in`,
                left: 0,
                height: '1.5px',
                width: `${Math.max(0.01, bleed - 0.03)}in`,
              }}
            />

            {/* BOTTOM RIGHT */}
            <div 
              className="absolute bg-red-600 shadow-[0.5px_0_0_rgba(255,255,255,0.7)]" 
              style={{
                right: `${bleed}in`,
                bottom: 0,
                width: '1.5px',
                height: `${Math.max(0.01, bleed - 0.03)}in`,
              }}
            />
            <div 
              className="absolute bg-red-600 shadow-[0_0.5px_0_rgba(255,255,255,0.7)]" 
              style={{
                bottom: `${bleed}in`,
                right: 0,
                height: '1.5px',
                width: `${Math.max(0.01, bleed - 0.03)}in`,
              }}
            />
          </div>
        ) : (
          <div className="absolute inset-0 pointer-events-none z-30 select-none">
            {/* Top Left Bracket */}
            <div className="absolute top-0 left-0 w-4 h-4">
              <div className="absolute top-0 left-1.5 w-2.5 h-[1.5px] bg-red-600 shadow-[0_0.5px_0_rgba(255,255,255,0.7)]" />
              <div className="absolute top-1.5 left-0 w-[1.5px] h-2.5 bg-red-600 shadow-[0.5px_0_0_rgba(255,255,255,0.7)]" />
            </div>
            {/* Top Right Bracket */}
            <div className="absolute top-0 right-0 w-4 h-4">
              <div className="absolute top-0 right-1.5 w-2.5 h-[1.5px] bg-red-600 shadow-[0_0.5px_0_rgba(255,255,255,0.7)]" />
              <div className="absolute top-1.5 right-0 w-[1.5px] h-2.5 bg-red-600 shadow-[0.5px_0_0_rgba(255,255,255,0.7)]" />
            </div>
            {/* Bottom Left Bracket */}
            <div className="absolute bottom-0 left-0 w-4 h-4">
              <div className="absolute bottom-0 left-1.5 w-2.5 h-[1.5px] bg-red-600 shadow-[0_0.5px_0_rgba(255,255,255,0.7)]" />
              <div className="absolute bottom-1.5 left-0 w-[1.5px] h-2.5 bg-red-600 shadow-[0.5px_0_0_rgba(255,255,255,0.7)]" />
            </div>
            {/* Bottom Right Bracket */}
            <div className="absolute bottom-0 right-0 w-4 h-4">
              <div className="absolute bottom-0 right-1.5 w-2.5 h-[1.5px] bg-red-600 shadow-[0_0.5px_0_rgba(255,255,255,0.7)]" />
              <div className="absolute bottom-1.5 right-0 w-[1.5px] h-2.5 bg-red-600 shadow-[0.5px_0_0_rgba(255,255,255,0.7)]" />
            </div>
          </div>
        )
      )}

      <input 
        type="file" 
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        className="hidden"
      />
      <input 
        type="file" 
        ref={backFileInputRef}
        onChange={handleBackFileChange}
        accept="image/*"
        className="hidden"
      />
    </div>
  );
};
