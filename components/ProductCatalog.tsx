import React, { useState } from 'react';
import { 
  RectangleVertical, Circle, Disc, Tag, LayoutGrid, Image, Bookmark, 
  Search, CheckCircle2, ArrowRight, Sparkles, Printer, Layers, Sliders, Box, Wand2, Info, X, Check
} from 'lucide-react';
import { TemplateType, CardFormat } from '../types';

interface ProductCatalogProps {
  onSelectProduct: (templateType: TemplateType, cardFormat: CardFormat) => void;
  onOpenBlankWorkspace: () => void;
  onLaunchSampleDeck?: (type: 'poker' | 'tarot' | 'business') => void;
}

export interface CatalogProduct {
  id: CardFormat;
  name: string;
  dims: string;
  desc: string;
  category: 'cards' | 'business' | 'prints' | 'merch';
  templateType: TemplateType;
  badge?: string;
  badgeColor?: string;
  imageBg: string;
  icon: React.ElementType;
  specs?: {
    dpiPixels: string;
    letterYield: string;
    superBYield: string;
    bleedRec: string;
  };
}

const CATALOG_PRODUCTS: CatalogProduct[] = [
  {
    id: 'standard',
    name: 'Standard TCG Card',
    dims: '2.8" × 3.8" (71.1 × 96.5 mm)',
    desc: 'Perfect for Magic: The Gathering, Pokémon, Lorcana & Custom TCG Decks (+0.3" extended canvas).',
    category: 'cards',
    templateType: 'trading-card',
    badge: 'POPULAR',
    badgeColor: 'bg-red-800 text-stone-100 border border-red-700',
    imageBg: 'bg-stone-900',
    icon: RectangleVertical,
    specs: {
      dpiPixels: '840 × 1140 px @ 300 DPI',
      letterYield: '9 cards / sheet (3×3)',
      superBYield: '24 cards / sheet (4×6)',
      bleedRec: '0.35" (0.35" duplex bleed allowance)'
    }
  },
  {
    id: 'japanese-mini',
    name: 'Japanese Mini TCG',
    dims: '2.25" × 3.25" (59 × 86 mm)',
    desc: 'Sized for Yu-Gi-Oh!, Cardfight!! Vanguard & Japanese Mini card formats.',
    category: 'cards',
    templateType: 'trading-card',
    badge: 'BESTSELLER',
    badgeColor: 'bg-amber-900 text-amber-200 border border-amber-700',
    imageBg: 'bg-stone-900',
    icon: RectangleVertical,
    specs: {
      dpiPixels: '675 × 975 px @ 300 DPI',
      letterYield: '9 cards / sheet (3×3)',
      superBYield: '28 cards / sheet',
      bleedRec: '0.2" (0.2" duplex bleed allowance)'
    }
  },
  {
    id: 'bridge-card',
    name: 'Bridge Playing Card',
    dims: '2.25" × 3.5" (57 × 89 mm)',
    desc: 'Standard Bridge, Poker & Casino playing card decks.',
    category: 'cards',
    templateType: 'trading-card',
    badge: 'CASINO GRADE',
    badgeColor: 'bg-blue-950 text-blue-200 border border-blue-800',
    imageBg: 'bg-stone-900',
    icon: RectangleVertical,
    specs: {
      dpiPixels: '675 × 1050 px @ 300 DPI',
      letterYield: '9 cards / sheet (3×3)',
      superBYield: '24 cards / sheet',
      bleedRec: '0.2" (0.2" duplex bleed allowance)'
    }
  },
  {
    id: 'tarot',
    name: 'Tarot & Oracle Card',
    dims: '2.75" × 4.75" (70 × 120 mm)',
    desc: 'Mystical Tarot, Oracle decks & large artwork cards.',
    category: 'cards',
    templateType: 'trading-card',
    badge: 'MYSTICAL',
    badgeColor: 'bg-stone-800 text-amber-300 border border-amber-600/40',
    imageBg: 'bg-stone-900',
    icon: RectangleVertical,
    specs: {
      dpiPixels: '825 × 1425 px @ 300 DPI',
      letterYield: '4 cards / sheet (2×2)',
      superBYield: '12 cards / sheet',
      bleedRec: '0.2" (0.2" duplex bleed allowance)'
    }
  },
  {
    id: 'jumbo',
    name: 'Jumbo Commander Card',
    dims: '3.5" × 5.5" (89 × 140 mm)',
    desc: 'Oversized MTG Commander, Boss Encounter & Monster cards.',
    category: 'cards',
    templateType: 'trading-card',
    badge: 'OVERSIZED',
    badgeColor: 'bg-red-950 text-red-200 border border-red-800',
    imageBg: 'bg-stone-900',
    icon: RectangleVertical,
    specs: {
      dpiPixels: '1050 × 1650 px @ 300 DPI',
      letterYield: '2 cards / sheet',
      superBYield: '8 cards / sheet',
      bleedRec: '0.2" (0.2" duplex bleed allowance)'
    }
  },
  {
    id: 'business-card',
    name: 'Standard Business Card',
    dims: '3.5" × 2.0" (89 × 51 mm)',
    desc: 'US Standard Business Cards for networking & brand promotion.',
    category: 'business',
    templateType: 'trading-card',
    badge: 'PRO PRESS',
    badgeColor: 'bg-emerald-950 text-emerald-300 border border-emerald-800',
    imageBg: 'bg-stone-900',
    icon: Tag,
    specs: {
      dpiPixels: '1050 × 600 px @ 300 DPI',
      letterYield: '10 cards / sheet (2×5)',
      superBYield: '30 cards / sheet',
      bleedRec: '0.2" (0.2" duplex bleed allowance)'
    }
  },
  {
    id: 'id-card',
    name: 'CR80 Standard ID Card',
    dims: '3.375" × 2.125" (85.6 × 54 mm)',
    desc: 'Standard CR80 size for Employee Badges, Student IDs, Driver Licenses & Membership Cards.',
    category: 'business',
    templateType: 'trading-card',
    badge: 'ID BADGE',
    badgeColor: 'bg-blue-950 text-blue-300 border border-blue-800',
    imageBg: 'bg-stone-900',
    icon: Tag,
    specs: {
      dpiPixels: '1013 × 638 px @ 300 DPI',
      letterYield: '8 cards / sheet (2×4)',
      superBYield: '24 cards / sheet',
      bleedRec: '0.2" (0.2" duplex bleed allowance)'
    }
  },
  {
    id: 'cr79-id',
    name: 'CR79 Adhesive Proximity ID',
    dims: '3.303" × 2.051" (83.9 × 52.1 mm)',
    desc: 'Slightly smaller CR79 size designed for adhesive-backed proximity RFID cards & access badges.',
    category: 'business',
    templateType: 'trading-card',
    badge: 'RFID BADGE',
    badgeColor: 'bg-indigo-950 text-indigo-300 border border-indigo-800',
    imageBg: 'bg-stone-900',
    icon: Tag,
    specs: {
      dpiPixels: '991 × 615 px @ 300 DPI',
      letterYield: '8 cards / sheet (2×4)',
      superBYield: '24 cards / sheet',
      bleedRec: '0.2" bleed'
    }
  },
  {
    id: 'cr100-badge',
    name: 'CR100 VIP Convention Pass',
    dims: '3.88" × 2.63" (98.5 × 67 mm)',
    desc: 'Oversized CR100 format for Trade Show Passes, VIP Convention Badges & Event Lanyards.',
    category: 'business',
    templateType: 'trading-card',
    badge: 'OVERSIZED BADGE',
    badgeColor: 'bg-purple-950 text-purple-300 border border-purple-800',
    imageBg: 'bg-stone-900',
    icon: Tag,
    specs: {
      dpiPixels: '1164 × 789 px @ 300 DPI',
      letterYield: '6 badges / sheet (2×3)',
      superBYield: '18 badges / sheet',
      bleedRec: '0.2" bleed'
    }
  },
  {
    id: 'square',
    name: 'Square Tile & Token',
    dims: '2.5" × 2.5" (63.5 × 63.5 mm)',
    desc: 'Board game tiles, square tokens & mini coasters.',
    category: 'business',
    templateType: 'trading-card',
    imageBg: 'bg-stone-900',
    icon: LayoutGrid,
    specs: {
      dpiPixels: '750 × 750 px @ 300 DPI',
      letterYield: '12 tiles / sheet (3×4)',
      superBYield: '30 tiles / sheet',
      bleedRec: '0.2" (0.2" duplex bleed allowance)'
    }
  },
  {
    id: 'postcard-4x6',
    name: 'Postcard & Mini Print',
    dims: '4.0" × 6.0" (101.6 × 152.4 mm)',
    desc: 'Promo postcards, mini art prints & invitation cards.',
    category: 'prints',
    templateType: 'trading-card',
    badge: 'ART PRINT',
    badgeColor: 'bg-teal-950 text-teal-300 border border-teal-800',
    imageBg: 'bg-stone-900',
    icon: Image,
    specs: {
      dpiPixels: '1200 × 1800 px @ 300 DPI',
      letterYield: '2 postcards / sheet',
      superBYield: '8 postcards / sheet',
      bleedRec: '0.2" (0.2" duplex bleed allowance)'
    }
  },
  {
    id: 'bookmark-2x6',
    name: 'Bookmark Strip',
    dims: '2.0" × 6.0" (50.8 × 152.4 mm)',
    desc: 'Reading bookmarks & event tickets.',
    category: 'prints',
    templateType: 'trading-card',
    imageBg: 'bg-stone-900',
    icon: Bookmark,
    specs: {
      dpiPixels: '600 × 1800 px @ 300 DPI',
      letterYield: '4 bookmarks / sheet',
      superBYield: '16 bookmarks / sheet',
      bleedRec: '0.2" (0.2" duplex bleed allowance)'
    }
  },
  {
    id: 'pinback-button',
    name: 'Pinback Button 2.5"',
    dims: '2.5" Circle (63.5 mm)',
    desc: 'Standard 2.5" circular pin badges & buttons with bleed ring.',
    category: 'merch',
    templateType: 'pinback-button',
    badge: 'MERCH',
    badgeColor: 'bg-amber-950 text-amber-300 border border-amber-800',
    imageBg: 'bg-stone-900',
    icon: Circle,
    specs: {
      dpiPixels: '750 × 750 px @ 300 DPI',
      letterYield: '9 buttons / sheet',
      superBYield: '24 buttons / sheet',
      bleedRec: '0.2" bleed ring'
    }
  },
  {
    id: 'large-button',
    name: 'Large Display Button 3.5"',
    dims: '3.5" Circle (88.9 mm)',
    desc: 'Oversized 3.5" display pin buttons.',
    category: 'merch',
    templateType: 'large-button',
    badge: 'LARGE BADGE',
    badgeColor: 'bg-stone-800 text-stone-200 border border-stone-700',
    imageBg: 'bg-stone-900',
    icon: Disc,
    specs: {
      dpiPixels: '1050 × 1050 px @ 300 DPI',
      letterYield: '4 buttons / sheet',
      superBYield: '12 buttons / sheet',
      bleedRec: '0.2" bleed ring'
    }
  }
];

export const ProductCatalog: React.FC<ProductCatalogProps> = ({
  onSelectProduct,
  onOpenBlankWorkspace,
  onLaunchSampleDeck,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'cards' | 'business' | 'prints' | 'merch'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewProduct, setPreviewProduct] = useState<CatalogProduct | null>(null);

  const filteredProducts = CATALOG_PRODUCTS.filter(p => {
    const matchCategory = selectedCategory === 'all' || p.category === selectedCategory;
    const query = searchQuery.toLowerCase().trim();
    const matchSearch = !query || p.name.toLowerCase().includes(query) || p.desc.toLowerCase().includes(query) || p.dims.toLowerCase().includes(query);
    return matchCategory && matchSearch;
  });

  return (
    <div className="flex-1 bg-[#f6f5f1] flex flex-col font-sans overflow-y-auto min-h-0 pb-16">
      {/* Editorial Press Hero Banner Section */}
      <div className="bg-[#121418] text-white py-10 px-6 border-b border-stone-800 shadow-md">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-stone-800 text-amber-400 rounded text-xs font-mono font-bold border border-stone-700">
                <Sparkles size={14} className="text-amber-400" /> PRINT-ON-DEMAND CATALOG
              </div>
              <h1 className="text-3xl md:text-4xl font-bold font-display tracking-tight text-white">
                Select Your Print Format
              </h1>
              <p className="text-xs md:text-sm text-stone-300 max-w-2xl font-normal leading-relaxed">
                Choose a product spec to initialize your deck studio with instant 300 DPI imposition grids, auto-bleed margins, and press crop guides.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 self-start md:self-center">
              {onLaunchSampleDeck && (
                <button
                  onClick={() => onLaunchSampleDeck('poker')}
                  className="flex items-center gap-2 px-4 py-2.5 bg-stone-800 hover:bg-stone-700 text-amber-300 rounded font-bold text-xs border border-stone-700 transition-all active:scale-95 whitespace-nowrap btn-tactile font-mono"
                >
                  <Wand2 size={15} />
                  <span>♠️ Demo 52 Poker Deck</span>
                </button>
              )}

              <button
                onClick={onOpenBlankWorkspace}
                className="flex items-center gap-2 px-4 py-2.5 bg-red-700 hover:bg-red-600 text-white rounded font-bold text-xs transition-all active:scale-95 whitespace-nowrap btn-tactile font-sans"
              >
                <Printer size={15} />
                <span>Blank Studio Workspace</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>

          {/* Search Bar */}
          <div className="relative max-w-xl">
            <Search size={16} className="absolute left-3.5 top-3 text-stone-400" />
            <input
              type="text"
              placeholder="Filter by format or dimension (e.g., Standard TCG, Tarot, Yu-Gi-Oh, Business Card...)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-10 py-2.5 rounded bg-stone-900 border border-stone-700 text-stone-100 placeholder-stone-400 text-xs font-mono focus:border-amber-400 focus:outline-none transition-all"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-3.5 top-2.5 text-xs text-stone-400 hover:text-white font-bold"
              >
                ×
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Catalog Content */}
      <div className="max-w-6xl mx-auto px-6 py-8 flex-1 w-full space-y-6">
        
        {/* Category Navigation Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-2 border-b border-stone-300 text-xs font-medium">
          {[
            { id: 'all', label: 'All Formats' },
            { id: 'cards', label: '🎴 Playing & Gaming Cards' },
            { id: 'business', label: '💼 Business & Tokens' },
            { id: 'prints', label: '🖼️ Art Prints & Postcards' },
            { id: 'merch', label: '🔘 Buttons & Badges' }
          ].map(cat => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id as any)}
              className={`px-3.5 py-1.5 rounded text-xs font-sans transition-all whitespace-nowrap border ${
                selectedCategory === cat.id
                  ? 'bg-stone-900 text-amber-400 border-stone-900 font-bold shadow-xs'
                  : 'bg-[#fbfaf6] text-stone-700 hover:text-stone-900 hover:bg-stone-200/80 border-stone-300'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Catalog Products Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map(product => {
            const Icon = product.icon;
            return (
              <div
                key={product.id}
                className="bg-[#fbfaf6] rounded border border-stone-300/80 shadow-paper shadow-paper-hover flex flex-col overflow-hidden group cursor-pointer"
                onClick={() => onSelectProduct(product.templateType, product.id)}
              >
                {/* Visual Thumbnail Header */}
                <div className={`h-32 ${product.imageBg} p-4 flex flex-col justify-between relative overflow-hidden border-b border-stone-800`}>
                  <div className="flex justify-between items-start z-10">
                    <span className="text-[10px] font-mono font-bold text-stone-200 bg-black/40 px-2 py-0.5 rounded border border-stone-700">
                      {product.dims}
                    </span>
                    {product.badge && (
                      <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded uppercase tracking-wider ${product.badgeColor}`}>
                        {product.badge}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 z-10">
                    <div className="w-9 h-9 rounded bg-stone-800 border border-stone-700 flex items-center justify-center text-amber-400 group-hover:border-amber-400 transition-colors">
                      <Icon size={18} />
                    </div>
                    <h3 className="text-base font-bold font-display text-white tracking-tight">
                      {product.name}
                    </h3>
                  </div>

                  {/* Decorative Background Icon Pattern */}
                  <div className="absolute -right-3 -bottom-3 text-stone-800/60 pointer-events-none">
                    <Icon size={100} />
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-4 flex-1 flex flex-col justify-between space-y-4">
                  <p className="text-xs text-stone-600 leading-relaxed font-normal">
                    {product.desc}
                  </p>

                  <div className="pt-3 border-t border-stone-200 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewProduct(product);
                      }}
                      className="text-[11px] font-mono font-bold text-stone-500 hover:text-stone-900 flex items-center gap-1"
                    >
                      <Info size={13} /> Specs
                    </button>

                    <span className="text-xs font-bold text-red-700 group-hover:text-red-800 font-display flex items-center gap-1">
                      Start Design <ArrowRight size={13} className="group-hover:translate-x-1 transition-transform" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {filteredProducts.length === 0 && (
          <div className="text-center py-12 bg-[#fbfaf6] rounded border border-stone-300 space-y-3">
            <Search size={28} className="mx-auto text-stone-400" />
            <h3 className="text-sm font-bold font-display text-stone-800">No formats match "{searchQuery}"</h3>
            <p className="text-xs text-stone-500 font-mono">Try searching for 2.5x3.5, Tarot, or Poker.</p>
            <button 
              onClick={() => setSearchQuery('')}
              className="px-4 py-1.5 bg-stone-900 text-stone-200 rounded text-xs font-mono font-bold hover:bg-stone-800"
            >
              Clear Search Filter
            </button>
          </div>
        )}
      </div>

      {/* Product Quick Specs Modal */}
      {previewProduct && (
        <div className="fixed inset-0 bg-stone-950/70 z-50 flex items-center justify-center p-4 no-print backdrop-blur-xs">
          <div className="bg-[#fbfaf6] rounded-lg shadow-2xl w-full max-w-md overflow-hidden border border-stone-300 animate-fade-in-up">
            <div className={`p-4 bg-stone-900 text-white flex justify-between items-start border-b border-stone-800`}>
              <div>
                <span className="text-[9px] font-mono font-bold bg-amber-950/60 text-amber-300 px-2 py-0.5 rounded border border-amber-800/60 uppercase">Print Specifications</span>
                <h3 className="text-lg font-bold font-display mt-1">{previewProduct.name}</h3>
                <p className="text-xs text-stone-400 font-mono mt-0.5">{previewProduct.dims}</p>
              </div>
              <button 
                onClick={() => setPreviewProduct(null)}
                className="p-1 text-stone-400 hover:text-white rounded transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs font-sans">
              <p className="text-stone-700 leading-relaxed">{previewProduct.desc}</p>

              {previewProduct.specs && (
                <div className="bg-stone-100 p-3.5 rounded border border-stone-300 space-y-2 font-mono text-[11px]">
                  <div className="flex justify-between border-b border-stone-200 pb-1.5">
                    <span className="text-stone-500 font-sans">Artwork Canvas Resolution:</span>
                    <strong className="text-stone-900">{previewProduct.specs.dpiPixels}</strong>
                  </div>
                  <div className="flex justify-between border-b border-stone-200 pb-1.5">
                    <span className="text-stone-500 font-sans">US Letter Sheet Yield:</span>
                    <strong className="text-emerald-700">{previewProduct.specs.letterYield}</strong>
                  </div>
                  <div className="flex justify-between border-b border-stone-200 pb-1.5">
                    <span className="text-stone-500 font-sans">Commercial Super B Yield:</span>
                    <strong className="text-stone-800">{previewProduct.specs.superBYield}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-500 font-sans">Recommended Bleed:</span>
                    <strong className="text-amber-800">{previewProduct.specs.bleedRec}</strong>
                  </div>
                </div>
              )}

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const prod = previewProduct;
                    setPreviewProduct(null);
                    onSelectProduct(prod.templateType, prod.id);
                  }}
                  className="flex-1 py-2.5 bg-red-700 hover:bg-red-600 text-white font-bold rounded text-xs shadow-sm transition-all flex items-center justify-center gap-2 font-sans btn-tactile"
                >
                  <span>Launch Format in Studio</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
