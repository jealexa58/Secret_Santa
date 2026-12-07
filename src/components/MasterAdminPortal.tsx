import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertOctagon,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Copy,
  KeyRound,
  Loader2,
  LogOut,
  Plus,
  Shield,
  ShieldCheck,
  Users,
  Wallet,
  Wand2,
} from 'lucide-react';
import { formatBudget, formatDate, THEME_STYLES } from '../data/questionnaireOptions';
import { getPersistenceMode, santaService } from '../lib/santaService';
import { buildListInviteUrl } from '../lib/urlHelpers';
import type { AdminDashboardData, SantaListSummary } from '../types/santa';
import { AdminPanel } from './AdminPanel';
import { CreateListModal } from './CreateListModal';

interface MasterAdminPortalProps {
  adminSession: { password: string; adminName: string } | null;
  onLoginSuccess: (password: string, adminName: string) => void;
  onLogout: () => void;
  onBackHome: () => void;
  onPreviewAsFamily: (slug: string) => void;
}

export function MasterAdminPortal({
  adminSession,
  onLoginSuccess,
  onLogout,
  onBackHome,
  onPreviewAsFamily,
}: MasterAdminPortalProps) {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [adminNameInput, setAdminNameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // Authenticated state
  const [lists, setLists] = useState<SantaListSummary[]>([]);
  const [loadingLists, setLoadingLists] = useState(false);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [selectedDashboard, setSelectedDashboard] = useState<AdminDashboardData | null>(null);
  const [loadingDash, setLoadingDash] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [demoNotice, setDemoNotice] = useState('');

  const mode = getPersistenceMode();

  useEffect(() => {
    santaService
      .isAdminConfigured()
      .then((res) => setConfigured(res))
      .catch(() => setConfigured(false));
  }, []);

  const loadAllLists = useCallback(async (password: string) => {
    setLoadingLists(true);
    try {
      const data = await santaService.masterGetAllLists(password);
      setLists(data);
    } catch {
      setLists([]);
    } finally {
      setLoadingLists(false);
    }
  }, []);

  useEffect(() => {
    if (adminSession) {
      loadAllLists(adminSession.password);
    }
  }, [adminSession, loadAllLists]);

  const openListDashboard = async (slug: string) => {
    if (!adminSession) return;
    setSelectedSlug(slug);
    setLoadingDash(true);
    try {
      const dash = await santaService.masterGetListDashboard(adminSession.password, slug);
      setSelectedDashboard(dash);
    } catch {
      setSelectedSlug(null);
      setSelectedDashboard(null);
    } finally {
      setLoadingDash(false);
    }
  };

  const handleSetupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (passwordInput.trim().length < 6) {
      setAuthError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setAuthError('Las contraseñas no coinciden.');
      return;
    }

    setAuthBusy(true);
    try {
      const res = await santaService.setupAdminProfile(
        adminNameInput.trim() || 'Administrador',
        passwordInput
      );
      setConfigured(true);
      onLoginSuccess(passwordInput, res.admin_name);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'No se pudo configurar el perfil.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await santaService.loginAdmin(passwordInput);
      onLoginSuccess(passwordInput, res.admin_name);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Contraseña incorrecta.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSeedDemo = async () => {
    if (!adminSession) return;
    santaService.seedDemoFamiliesInAdmin(adminSession.password);
    await loadAllLists(adminSession.password);
    setDemoNotice(
      '¡2 listas familiares de ejemplo creadas! Código de ejemplo: familia-morales-navidad (PINs de prueba: NOEL-CAM1, NOEL-MAT2, NOEL-ROS3, NOEL-AND4).'
    );
  };

  const copyInvite = async (slug: string) => {
    await navigator.clipboard.writeText(buildListInviteUrl(slug));
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
  };

  // 1. UNAUTHENTICATED VIEW (SETUP OR LOGIN)
  if (!adminSession) {
    return (
      <main className="relative z-10 mx-auto max-w-lg px-4 py-12 sm:py-16">
        <button
          type="button"
          onClick={onBackHome}
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#D6E5DD] hover:text-[#F5D799]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Volver al portal familiar
        </button>

        <div className="festive-card overflow-hidden rounded-[2rem]">
          <div className="candy-stripe-top h-2 w-full" />
          <div className="p-6 sm:p-8">
            <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-[#0F3D2E] text-[#F5D799] shadow-md">
              <Shield className="h-6 w-6" />
            </div>

            {configured === null ? (
              <div className="py-10 text-center">
                <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#0F3D2E]" />
              </div>
            ) : !configured ? (
              <form onSubmit={handleSetupSubmit} className="mt-4 space-y-4">
                <div>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                    Primera configuración
                  </span>
                  <h1 className="mt-2 font-display text-2xl font-semibold text-[#0F3D2E]">
                    Crear Perfil Administrador
                  </h1>
                  <p className="mt-1 text-xs leading-relaxed text-[#54635B]">
                    Desde este perfil gestionarás todas las listas navideñas de cada familia de forma privada. Las familias nunca verán que existen otras listas, y ni siquiera tú verás los emparejamientos salvo emergencia.
                  </p>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                    Nombre del administrador
                  </label>
                  <input
                    type="text"
                    required
                    value={adminNameInput}
                    onChange={(e) => setAdminNameInput(e.target.value)}
                    placeholder="Ej. Laura (Organizadora)"
                    className="w-full rounded-2xl border border-[#0F3D2E]/20 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#0F3D2E]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                    Contraseña maestra (mínimo 6 caracteres)
                  </label>
                  <input
                    type="password"
                    required
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-2xl border border-[#0F3D2E]/20 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#0F3D2E]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                    Confirmar contraseña maestra
                  </label>
                  <input
                    type="password"
                    required
                    value={confirmPasswordInput}
                    onChange={(e) => setConfirmPasswordInput(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-2xl border border-[#0F3D2E]/20 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#0F3D2E]"
                  />
                </div>

                {authError && (
                  <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0F3D2E] px-5 py-3 text-sm font-bold text-white shadow-md hover:bg-[#15523E] disabled:opacity-60"
                >
                  {authBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-4 w-4 text-[#F5D799]" />
                  )}
                  Activar Perfil Administrador
                </button>
              </form>
            ) : (
              <form onSubmit={handleLoginSubmit} className="mt-4 space-y-4">
                <div>
                  <h1 className="font-display text-2xl font-semibold text-[#0F3D2E]">
                    Acceso Perfil Administrador
                  </h1>
                  <p className="mt-1 text-xs leading-relaxed text-[#54635B]">
                    Ingresa tu contraseña maestra para crear y administrar las listas privadas de cada familia.
                  </p>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                    Contraseña de administrador
                  </label>
                  <input
                    type="password"
                    required
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Ingresa tu contraseña maestra"
                    className="w-full rounded-2xl border border-[#0F3D2E]/20 bg-white px-4 py-3 text-sm outline-none focus:border-[#0F3D2E]"
                  />
                </div>

                {authError && (
                  <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0F3D2E] px-5 py-3 text-sm font-bold text-white shadow-md hover:bg-[#15523E] disabled:opacity-60"
                >
                  {authBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4 text-[#F5D799]" />
                  )}
                  Entrar al Panel Administrador
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    );
  }

  // 2. AUTHENTICATED VIEW: SELECTED LIST MANAGEMENT
  if (selectedSlug) {
    return (
      <main className="relative z-10 mx-auto max-w-5xl px-4 py-7 sm:px-6 sm:py-10">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedSlug(null);
              setSelectedDashboard(null);
              loadAllLists(adminSession.password);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D6E5DD] hover:text-[#F5D799]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver a todas las familias (Panel Admin)
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
          >
            <LogOut className="h-3.5 w-3.5" />
            Cerrar sesión
          </button>
        </div>

        {loadingDash || !selectedDashboard ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-[#F5D799]" />
          </div>
        ) : (
          <AdminPanel
            slug={selectedSlug}
            adminPassword={adminSession.password}
            dashboard={selectedDashboard}
            onUpdated={(updated) => setSelectedDashboard(updated)}
            onListDeleted={() => {
              setSelectedSlug(null);
              setSelectedDashboard(null);
              loadAllLists(adminSession.password);
            }}
            onPreviewAsFamily={onPreviewAsFamily}
          />
        )}
      </main>
    );
  }

  // 3. AUTHENTICATED VIEW: MASTER MULTI-LIST DIRECTORY (PRIVATE TO ADMIN)
  return (
    <main className="relative z-10 mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <section className="rounded-[2rem] border border-[#E8B85A]/30 bg-gradient-to-br from-[#0E3527]/95 via-[#134232]/95 to-[#1F2C26]/95 p-6 text-white shadow-2xl backdrop-blur-md sm:p-8">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F5D799]/35 bg-white/10 px-3.5 py-1 text-xs font-semibold text-[#F5D799]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Perfil Administrador · {adminSession.adminName}
            </span>
            <h1 className="mt-3 font-display text-3xl font-semibold text-[#FFFBF2]">
              Gestión Privada de Listas Familiares
            </h1>
            <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[#CFE0D7] sm:text-sm">
              Solo tú ves este directorio de múltiples familias. Cada familia accede únicamente a su propia lista con su enlace o código, y los sorteos permanecen bloqueados contra spoilers salvo activación del Protocolo de Riesgo.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-2 rounded-2xl bg-[#E8B85A] px-5 py-3 text-sm font-bold text-[#14261E] shadow-md transition hover:bg-[#F3C872]"
            >
              <Plus className="h-4 w-4" />
              Crear lista familiar
            </button>

            {mode === 'local-demo' && (
              <button
                type="button"
                onClick={handleSeedDemo}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-xs font-semibold text-white hover:bg-white/20"
              >
                <Wand2 className="h-4 w-4 text-[#F5D799]" />
                Cargar 2 familias demo
              </button>
            )}

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-white/20 bg-black/20 px-4 py-3 text-xs font-semibold text-white/90 hover:bg-black/35"
            >
              <LogOut className="h-4 w-4" />
              Salir
            </button>
          </div>
        </div>
      </section>

      {demoNotice && (
        <div className="mt-5 rounded-2xl border border-[#E8B85A]/45 bg-[#FFFBF2] px-4 py-3 text-xs text-[#6E4D14] shadow-md">
          <strong>✨ Demo creada:</strong> {demoNotice}
        </div>
      )}

      <section className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold text-[#FFF8EA]">
            Listas activas ({lists.length})
          </h2>
        </div>

        {loadingLists ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-52 animate-pulse rounded-3xl bg-white/15" />
            ))}
          </div>
        ) : lists.length === 0 ? (
          <div className="festive-card mt-6 rounded-3xl px-6 py-14 text-center">
            <Shield className="mx-auto h-11 w-11 text-[#0F3D2E]/50" />
            <h3 className="mt-3 font-display text-xl font-semibold text-[#0F3D2E]">
              Aún no has creado listas familiares
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-xs text-[#54635B]">
              Crea una lista independiente por cada familia o grupo navideño y comparte a cada uno su enlace privado.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0F3D2E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#15523E]"
              >
                <Plus className="h-4 w-4" />
                Crear primera lista
              </button>
              {mode === 'local-demo' && (
                <button
                  type="button"
                  onClick={handleSeedDemo}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#0F3D2E]/20 bg-white px-4 py-2.5 text-sm font-semibold text-[#0F3D2E]"
                >
                  <Wand2 className="h-4 w-4" />
                  Cargar familias de ejemplo
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {lists.map((item) => {
              const theme = THEME_STYLES[item.theme_color] || THEME_STYLES.pine;
              return (
                <article
                  key={item.id}
                  className="festive-card group flex flex-col overflow-hidden rounded-3xl transition duration-200 hover:-translate-y-1"
                >
                  <div className={`h-2.5 w-full bg-gradient-to-r ${theme.banner}`} />

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${theme.badge}`}
                      >
                        {item.family_name}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          item.status === 'drawn'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {item.status === 'drawn' ? 'Sorteo listo' : 'Abierta'}
                      </span>
                    </div>

                    <h3 className="mt-3 font-display text-xl font-semibold text-[#18221D]">
                      {item.name}
                    </h3>
                    <p className="mt-1 font-mono text-[11px] text-[#5B6B63]">
                      Código: <strong>{item.slug}</strong>
                    </p>

                    {(item.emergency_count || 0) > 0 && (
                      <div className="mt-2 inline-flex items-center gap-1 self-start rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-800">
                        <AlertOctagon className="h-3 w-3" />
                        {item.emergency_count} emergencia registrada
                      </div>
                    )}

                    <div className="mt-auto space-y-2 pt-4 text-xs text-[#4C5C54]">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-[#0F3D2E]" />
                          {item.participant_count} inscritos
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Wallet className="h-3.5 w-3.5 text-[#C9963B]" />
                          {formatBudget(item.budget_amount, item.budget_currency)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-[#66756D]">
                        <Calendar className="h-3.5 w-3.5" />
                        {formatDate(item.event_date)}
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-[#0F3D2E]/10 pt-3">
                        <button
                          type="button"
                          onClick={() => copyInvite(item.slug)}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F3D2E] hover:bg-[#FAF6F0]"
                        >
                          {copiedSlug === item.slug ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-700" />
                              Copiado
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Invitar
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => openListDashboard(item.slug)}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#0F3D2E] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#15523E]"
                        >
                          Gestionar
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <CreateListModal
        isOpen={showCreateModal}
        adminPassword={adminSession.password}
        onClose={() => setShowCreateModal(false)}
        onCreated={(created) => {
          loadAllLists(adminSession.password);
          openListDashboard(created.slug);
        }}
      />
    </main>
  );
}
