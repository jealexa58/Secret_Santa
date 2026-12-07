import { CheckCircle2, Cloud, Copy, Database, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import { getPersistenceMode } from '../lib/santaService';

interface SupabaseSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SupabaseSetupModal({ isOpen, onClose }: SupabaseSetupModalProps) {
  const [copiedEnv, setCopiedEnv] = useState(false);
  const mode = getPersistenceMode();

  if (!isOpen) return null;

  const envSnippet = `VITE_SUPABASE_URL=https://tu-proyecto.supabase.co\nVITE_SUPABASE_ANON_KEY=tu-clave-anon-publica`;

  const copyEnv = async () => {
    await navigator.clipboard.writeText(envSnippet);
    setCopiedEnv(true);
    setTimeout(() => setCopiedEnv(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#0F3D2E]/15 bg-[#FAF6F0] p-6 shadow-2xl sm:p-7">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 rounded-full p-2 text-[#54635B] transition hover:bg-black/5"
          aria-label="Cerrar"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3">
          <div
            className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
              mode === 'supabase'
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {mode === 'supabase' ? (
              <Cloud className="h-5 w-5" />
            ) : (
              <Database className="h-5 w-5" />
            )}
          </div>
          <div>
            <h2 className="font-display text-xl font-semibold text-[#0F3D2E]">
              Persistencia en Supabase
            </h2>
            <p className="text-xs text-[#54635B]">
              {mode === 'supabase'
                ? 'Conectado actualmente a tu proyecto de Supabase.'
                : 'Actualmente usando almacenamiento local del navegador para pruebas rápidas.'}
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-4 text-sm text-[#2A3530]">
          <div className="rounded-2xl border border-[#0F3D2E]/10 bg-white p-4">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#0F3D2E]" />
              <div>
                <p className="font-semibold text-[#0F3D2E]">
                  Privacidad garantizada con RLS + RPC
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#54635B]">
                  El esquema SQL incluido en <code className="rounded bg-[#0F3D2E]/8 px-1.5 py-0.5 font-mono text-[11px]">supabase/schema.sql</code> bloquea el acceso directo a las tablas y valida cada PIN o enlace personal dentro de PostgreSQL. Nadie puede ver el Amigo Secreto de los demás ni siquiera inspeccionando el navegador.
                </p>
              </div>
            </div>
          </div>

          <ol className="space-y-3">
            <li className="rounded-2xl border border-[#0F3D2E]/10 bg-white p-4">
              <p className="font-semibold text-[#0F3D2E]">
                1. Crea un proyecto gratuito en Supabase
              </p>
              <p className="mt-1 text-xs text-[#54635B]">
                Abre el <strong>SQL Editor</strong> de tu proyecto en Supabase, pega todo el contenido de{' '}
                <code className="rounded bg-[#0F3D2E]/8 px-1.5 py-0.5 font-mono text-[11px]">supabase/schema.sql</code> y ejecútalo.
              </p>
            </li>

            <li className="rounded-2xl border border-[#0F3D2E]/10 bg-white p-4">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-[#0F3D2E]">
                  2. Configura tu archivo <code className="font-mono text-xs">.env</code>
                </p>
                <button
                  type="button"
                  onClick={copyEnv}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0F3D2E]/8 px-2.5 py-1 text-xs font-semibold text-[#0F3D2E] hover:bg-[#0F3D2E]/15"
                >
                  {copiedEnv ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copiar
                    </>
                  )}
                </button>
              </div>
              <pre className="mt-2 overflow-x-auto rounded-xl bg-[#16221D] p-3 font-mono text-xs text-[#E8F3EC]">
                {envSnippet}
              </pre>
              <p className="mt-2 text-xs text-[#54635B]">
                Encuentra estos valores en <strong>Project Settings → API</strong> de Supabase.
              </p>
            </li>

            <li className="rounded-2xl border border-[#0F3D2E]/10 bg-white p-4">
              <p className="font-semibold text-[#0F3D2E]">
                3. Reinicia la app o despliega en Vercel / Netlify
              </p>
              <p className="mt-1 text-xs text-[#54635B]">
                Al reiniciar (<code className="rounded bg-[#0F3D2E]/8 px-1.5 py-0.5 font-mono text-[11px]">npm run dev</code>), la aplicación cambiará automáticamente al modo <strong>Supabase activo</strong> para que toda tu familia acceda desde cualquier celular.
              </p>
            </li>
          </ol>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#0F3D2E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#15523E]"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
