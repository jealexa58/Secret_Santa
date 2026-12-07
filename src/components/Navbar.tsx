import { Cloud, Database, Gift, Shield, Snowflake, Sparkles, Type } from 'lucide-react';
import { useState } from 'react';
import { getPersistenceMode } from '../lib/santaService';
import { FairyLights } from './FairyLights';

export type ChristmasFontId = 'elsie' | 'milonga' | 'cinzel' | 'corben' | 'glass';

export const CHRISTMAS_FONTS: Array<{
  id: ChristmasFontId;
  label: string;
  sample: string;
  cssFamily: string;
}> = [
  { id: 'elsie', label: 'Elsie Swash Caps', sample: 'La Cabalgata', cssFamily: "'Elsie Swash Caps', serif" },
  { id: 'milonga', label: 'Milonga', sample: 'Santa Lucía', cssFamily: "'Milonga', serif" },
  { id: 'cinzel', label: 'Cinzel Decorative', sample: 'AÑO NUEVO', cssFamily: "'Cinzel Decorative', serif" },
  { id: 'corben', label: 'Corben Bold', sample: 'Copos de Nieve', cssFamily: "'Corben', serif" },
  { id: 'glass', label: 'Glass Antiqua', sample: 'Roscón de Reyes', cssFamily: "'Glass Antiqua', serif" },
];

interface NavbarProps {
  onGoHome: () => void;
  onOpenAdmin: () => void;
  onOpenSetupModal: () => void;
  snowEnabled: boolean;
  onToggleSnow: () => void;
  christmasFont: ChristmasFontId;
  onChangeFont: (font: ChristmasFontId) => void;
  isAdminRoute?: boolean;
  adminName?: string | null;
}

export function Navbar({
  onGoHome,
  onOpenAdmin,
  onOpenSetupModal,
  snowEnabled,
  onToggleSnow,
  christmasFont,
  onChangeFont,
  isAdminRoute = false,
  adminName = null,
}: NavbarProps) {
  const [fontMenuOpen, setFontMenuOpen] = useState(false);
  const mode = getPersistenceMode();

  return (
    <header className="sticky top-0 z-30 border-b border-[#E8B85A]/20 bg-[#081F17]/90 text-white backdrop-blur-md shadow-lg">
      <FairyLights />
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 pt-1 pb-3 sm:px-6">
        <button
          type="button"
          onClick={onGoHome}
          className="group flex items-center gap-3 text-left focus:outline-none"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#F5D799]/40 bg-gradient-to-br from-[#9B2335] to-[#6E1221] text-[#F5D799] shadow-md transition-transform group-hover:scale-105">
            <Gift className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-display text-xl font-bold tracking-wide text-[#FFF8EA]">
                Amigo Secreto
              </span>
              <Sparkles className="h-3.5 w-3.5 text-[#E8B85A]" />
            </div>
            <p className="text-[11px] text-[#C5D6CD]">Navidad Familiar · Regalos & Postres</p>
          </div>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Christmas Font Picker */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setFontMenuOpen((v) => !v)}
              title="Cambiar tipografía navideña"
              className="inline-flex items-center gap-1 rounded-full border border-[#F5D799]/30 bg-white/8 px-2.5 py-1.5 text-xs font-semibold text-[#F5D799] transition hover:bg-white/15"
            >
              <Type className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Tipografía</span>
            </button>

            {fontMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setFontMenuOpen(false)}
                />
                <div className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-[#E8B85A]/35 bg-[#FAF6F0] p-2 text-[#1C2420] shadow-2xl">
                  <p className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#54635B]">
                    🎄 Tipografías Navideñas
                  </p>
                  <div className="space-y-1">
                    {CHRISTMAS_FONTS.map((f) => {
                      const active = christmasFont === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            onChangeFont(f.id);
                            setFontMenuOpen(false);
                          }}
                          className={`flex w-full flex-col rounded-xl px-3 py-2 text-left transition ${
                            active
                              ? 'bg-[#0F3D2E] text-white shadow-xs'
                              : 'hover:bg-[#0F3D2E]/8'
                          }`}
                        >
                          <span
                            className="text-base leading-tight"
                            style={{ fontFamily: f.cssFamily }}
                          >
                            {f.sample}
                          </span>
                          <span
                            className={`text-[10px] ${
                              active ? 'text-[#F5D799]' : 'text-[#63726A]'
                            }`}
                          >
                            {f.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleSnow}
            title={snowEnabled ? 'Pausar nieve' : 'Activar nieve'}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-semibold transition ${
              snowEnabled
                ? 'border-sky-300/35 bg-sky-400/15 text-sky-100 hover:bg-sky-400/25'
                : 'border-white/15 bg-white/5 text-white/60 hover:bg-white/10'
            }`}
          >
            <Snowflake
              className={`h-3.5 w-3.5 ${snowEnabled ? 'animate-spin' : ''}`}
              style={{ animationDuration: '9s' }}
            />
            <span className="hidden md:inline">{snowEnabled ? 'Nieve' : 'Sin nieve'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenAdmin}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              isAdminRoute || adminName
                ? 'border-[#E8B85A]/60 bg-[#E8B85A] text-[#14261E] shadow-sm'
                : 'border-[#E8B85A]/30 bg-white/8 text-[#F5D799] hover:bg-white/15'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            <span>{adminName ? `Admin · ${adminName}` : 'Administrador'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSetupModal}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-semibold transition ${
              mode === 'supabase'
                ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                : 'border-amber-300/35 bg-amber-400/15 text-amber-100 hover:bg-amber-400/25'
            }`}
            title="Configuración de persistencia en Supabase"
          >
            {mode === 'supabase' ? (
              <>
                <Cloud className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Supabase</span>
              </>
            ) : (
              <>
                <Database className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Demo Local</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
