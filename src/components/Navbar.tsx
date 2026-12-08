import { Cloud, Database, Gift, Shield, Snowflake, Sparkles } from 'lucide-react';
import { getPersistenceMode } from '../lib/santaService';
import { FairyLights } from './FairyLights';

interface NavbarProps {
  onGoHome: () => void;
  onOpenAdmin: () => void;
  onOpenSetupModal: () => void;
  snowEnabled: boolean;
  onToggleSnow: () => void;
  isAdminRoute?: boolean;
  adminName?: string | null;
}

export function Navbar({
  onGoHome,
  onOpenAdmin,
  onOpenSetupModal,
  snowEnabled,
  onToggleSnow,
  isAdminRoute = false,
  adminName = null,
}: NavbarProps) {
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
              <span className="font-display text-xl tracking-wide text-[#FFF8EA]">
                Amigo Secreto
              </span>
              <Sparkles className="h-3.5 w-3.5 text-[#E8B85A]" />
            </div>
            <p className="text-[11px] text-[#C5D6CD]">Navidad Familiar · Regalos & Postres</p>
          </div>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2.5">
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
