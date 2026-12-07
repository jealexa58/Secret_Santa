import { useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  MessageCircle,
  Plus,
  RotateCcw,
  Save,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Shuffle,
  Trash2,
  UserX,
  Users,
} from 'lucide-react';
import { CURRENCIES, THEME_STYLES } from '../data/questionnaireOptions';
import { santaService } from '../lib/santaService';
import {
  buildListInviteUrl,
  buildPersonalAccessUrl,
  buildWhatsAppShareUrl,
} from '../lib/urlHelpers';
import type {
  AdminDashboardData,
  EmergencyRevealResult,
  ThemeColor,
} from '../types/santa';

interface AdminPanelProps {
  slug: string;
  adminPassword: string;
  dashboard: AdminDashboardData;
  onUpdated: (data: AdminDashboardData) => void;
  onListDeleted: () => void;
  onPreviewAsFamily: (slug: string) => void;
}

export function AdminPanel({
  slug,
  adminPassword,
  dashboard,
  onUpdated,
  onListDeleted,
  onPreviewAsFamily,
}: AdminPanelProps) {
  const { list, participants, exclusions, emergency_logs } = dashboard;

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Exclusion form state
  const [giverId, setGiverId] = useState('');
  const [receiverId, setReceiverId] = useState('');
  const [bidirectional, setBidirectional] = useState(true);

  // Settings form state
  const [showSettings, setShowSettings] = useState(false);
  const [editName, setEditName] = useState(list.name);
  const [editFamily, setEditFamily] = useState(list.family_name);
  const [editDesc, setEditDesc] = useState(list.description);
  const [editDate, setEditDate] = useState(list.event_date || '');
  const [editBudget, setEditBudget] = useState(
    list.budget_amount != null ? String(list.budget_amount) : ''
  );
  const [editCurrency, setEditCurrency] = useState(list.budget_currency);
  const [editHouseholdRule, setEditHouseholdRule] = useState(list.prevent_same_household);
  const [editTheme, setEditTheme] = useState<ThemeColor>(list.theme_color);

  // Emergency Risk Protocol (Break-Glass) state
  const [showEmergencyForm, setShowEmergencyForm] = useState(false);
  const [emergencyScope, setEmergencyScope] = useState<'single' | 'all'>('single');
  const [emergencyTargetId, setEmergencyTargetId] = useState('');
  const [emergencyReason, setEmergencyReason] = useState('');
  const [emergencyConfirmChecked, setEmergencyConfirmChecked] = useState(false);
  const [emergencyPasswordConfirm, setEmergencyPasswordConfirm] = useState('');
  const [emergencyResult, setEmergencyResult] = useState<EmergencyRevealResult | null>(null);
  const [emergencyBusy, setEmergencyBusy] = useState(false);
  const [emergencyError, setEmergencyError] = useState('');

  const participantName = (id: string) =>
    participants.find((p) => p.id === id)?.full_name || 'Participante';

  const revealedCount = participants.filter((p) => p.has_revealed).length;

  const handleRunDraw = async () => {
    setError('');
    setNotice('');
    setEmergencyResult(null);
    setBusy(true);
    try {
      const updated = await santaService.masterRunDraw(adminPassword, slug);
      onUpdated(updated);
      setNotice(
        '¡Sorteo realizado en secreto! Los emparejamientos quedaron protegidos en el servidor. Comparte los enlaces/PINs a cada participante.'
      );
      confetti({
        particleCount: 90,
        spread: 75,
        origin: { y: 0.6 },
        colors: ['#0F3D2E', '#9B2335', '#D4A359', '#FAF6F0'],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo realizar el sorteo.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetDraw = async () => {
    if (
      !window.confirm(
        '¿Seguro que deseas reiniciar el sorteo? Se borrarán las asignaciones actuales y la lista volverá a aceptar inscripciones.'
      )
    ) {
      return;
    }
    setError('');
    setNotice('');
    setEmergencyResult(null);
    setShowEmergencyForm(false);
    setBusy(true);
    try {
      const updated = await santaService.masterResetDraw(adminPassword, slug);
      onUpdated(updated);
      setNotice('Sorteo reiniciado. La lista vuelve a estar abierta.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al reiniciar.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddExclusion = async (e: FormEvent) => {
    e.preventDefault();
    if (!giverId || !receiverId) return;
    setError('');
    setBusy(true);
    try {
      const updated = await santaService.masterAddExclusion(
        adminPassword,
        slug,
        giverId,
        receiverId,
        bidirectional
      );
      onUpdated(updated);
      setGiverId('');
      setReceiverId('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al agregar exclusión.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveExclusion = async (id: string) => {
    setError('');
    setBusy(true);
    try {
      const updated = await santaService.masterRemoveExclusion(adminPassword, slug, id);
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar exclusión.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteParticipant = async (id: string, fullName: string) => {
    if (!window.confirm(`¿Eliminar a ${fullName} de esta lista?`)) return;
    setError('');
    setBusy(true);
    try {
      const updated = await santaService.masterDeleteParticipant(adminPassword, slug, id);
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar participante.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const parsedBudget = editBudget.trim() ? Number(editBudget) : null;
      const updated = await santaService.masterUpdateList(adminPassword, slug, {
        name: editName,
        family_name: editFamily,
        description: editDesc,
        event_date: editDate || null,
        budget_amount: parsedBudget && !Number.isNaN(parsedBudget) ? parsedBudget : null,
        budget_currency: editCurrency,
        prevent_same_household: editHouseholdRule,
        theme_color: editTheme,
      });
      onUpdated(updated);
      setNotice('Configuración de la lista actualizada.');
      setShowSettings(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteList = async () => {
    if (
      !window.confirm(
        `¿Eliminar permanentemente la lista "${list.name}" y todos sus participantes? Esta acción no se puede deshacer.`
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      await santaService.masterDeleteList(adminPassword, slug);
      onListDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar la lista.');
      setBusy(false);
    }
  };

  const handleActivateEmergency = async (e: FormEvent) => {
    e.preventDefault();
    setEmergencyError('');

    if (emergencyScope === 'single' && !emergencyTargetId) {
      setEmergencyError('Selecciona el participante afectado por el riesgo.');
      return;
    }
    if (emergencyReason.trim().length < 10) {
      setEmergencyError(
        'Describe con claridad el riesgo para el evento (mínimo 10 caracteres).'
      );
      return;
    }
    if (!emergencyConfirmChecked) {
      setEmergencyError('Debes confirmar la casilla de responsabilidad y auditoría.');
      return;
    }

    setEmergencyBusy(true);
    try {
      const result = await santaService.masterActivateEmergencyReveal(
        emergencyPasswordConfirm,
        slug,
        emergencyReason.trim(),
        emergencyScope === 'single' ? emergencyTargetId : null
      );
      setEmergencyResult(result);
      setShowEmergencyForm(false);
      setEmergencyReason('');
      setEmergencyConfirmChecked(false);
      setEmergencyPasswordConfirm('');
      // Refresh dashboard so new audit log entry appears immediately
      const refreshed = await santaService.masterGetListDashboard(adminPassword, slug);
      onUpdated(refreshed);
    } catch (err) {
      setEmergencyError(
        err instanceof Error ? err.message : 'No se pudo activar el protocolo de emergencia.'
      );
    } finally {
      setEmergencyBusy(false);
    }
  };

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getWhatsAppMessage = (fullName: string, pin: string, token: string) => {
    const link = buildPersonalAccessUrl(slug, token);
    return `🎄 ¡Hola ${fullName}! Aquí tienes tu acceso secreto para *${list.name}* (${list.family_name}):\n\n🔗 Enlace personal: ${link}\n🔑 Tu PIN personal: *${pin}*\n\n¡No lo compartas con nadie! Ahí podrás ver a tu Amigo Secreto y su cuestionario de regalo y postre 🎁🍰`;
  };

  const familyInviteUrl = buildListInviteUrl(slug);

  return (
    <div className="space-y-6">
      {/* Zero-spoiler Security Banner */}
      <div className="festive-card flex flex-col justify-between gap-4 rounded-3xl p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0F3D2E] text-[#F5D799]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#0F3D2E]">
              Protección de Secreto Activa · Cero Spoilers
            </p>
            <p className="mt-0.5 text-xs text-[#495B52]">
              Ni siquiera como administrador puedes ver quién le tocó a cada persona. Los resultados permanecen bloqueados y solo pueden desbloquearse bajo el <strong>Protocolo de Emergencia por Riesgo del Evento</strong>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => copyText('invite', familyInviteUrl)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-2 text-xs font-semibold text-[#0F3D2E] hover:bg-[#FAF6F0]"
          >
            {copiedId === 'invite' ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedId === 'invite' ? 'Invitación copiada' : 'Copiar invitación'}
          </button>
          <button
            type="button"
            onClick={() => onPreviewAsFamily(slug)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D2E]/10 px-3 py-2 text-xs font-semibold text-[#0F3D2E] hover:bg-[#0F3D2E]/15"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Vista familiar
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-900">
          {notice}
        </div>
      )}

      {/* Draw control card */}
      <div className="festive-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#54635B]">
              Control del Sorteo · {list.family_name}
            </span>
            <h3 className="mt-1 font-display text-xl font-semibold text-[#0F3D2E]">
              {list.status === 'drawn'
                ? '¡Sorteo navideño activo y encriptado!'
                : 'Listo para sortear cuando la familia esté inscrita'}
            </h3>
            <p className="mt-1 text-xs text-[#54635B]">
              {list.status === 'drawn'
                ? `${revealedCount} de ${participants.length} participantes ya descubrieron a su Amigo Secreto.`
                : `${participants.length} inscritos · ${
                    list.prevent_same_household
                      ? 'Evitando sorteos del mismo hogar'
                      : 'Sin restricción de hogar'
                  } · ${exclusions.length} exclusiones manuales.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {list.status === 'open' ? (
              <button
                type="button"
                disabled={busy || participants.length < 2}
                onClick={handleRunDraw}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#9B2335] px-5 py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#821B2B] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shuffle className="h-4 w-4" />}
                Lanzar Sorteo Ahora
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleResetDraw}
                className="inline-flex items-center gap-2 rounded-2xl border border-[#9B2335]/30 bg-[#9B2335]/5 px-4 py-2.5 text-xs font-bold text-[#9B2335] transition hover:bg-[#9B2335]/10"
              >
                <RotateCcw className="h-4 w-4" />
                Reiniciar sorteo
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-[#0F3D2E]/15 bg-white px-4 py-2.5 text-xs font-semibold text-[#0F3D2E] hover:bg-[#FAF6F0]"
            >
              <Settings className="h-4 w-4" />
              {showSettings ? 'Ocultar ajustes' : 'Editar lista'}
            </button>
          </div>
        </div>

        {/* Settings collapsible */}
        {showSettings && (
          <form
            onSubmit={handleSaveSettings}
            className="mt-5 space-y-4 border-t border-[#0F3D2E]/10 pt-5"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                  Familia / Grupo
                </label>
                <input
                  type="text"
                  value={editFamily}
                  onChange={(e) => setEditFamily(e.target.value)}
                  className="w-full rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                  Nombre del intercambio
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                Descripción
              </label>
              <textarea
                rows={2}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2A3530]">Fecha</label>
                <input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                  Presupuesto
                </label>
                <input
                  type="number"
                  value={editBudget}
                  onChange={(e) => setEditBudget(e.target.value)}
                  className="w-full rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2A3530]">Moneda</label>
                <select
                  value={editCurrency}
                  onChange={(e) => setEditCurrency(e.target.value)}
                  className="w-full rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-2 text-sm"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#0F3D2E]">
                <input
                  type="checkbox"
                  checked={editHouseholdRule}
                  onChange={(e) => setEditHouseholdRule(e.target.checked)}
                  className="h-4 w-4 accent-[#0F3D2E]"
                />
                Evitar sorteos dentro del mismo hogar / sub-familia
              </label>

              <div className="flex items-center gap-1.5">
                {(Object.keys(THEME_STYLES) as ThemeColor[]).map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setEditTheme(color)}
                    title={THEME_STYLES[color].name}
                    className={`h-6 w-6 rounded-full ${THEME_STYLES[color].dot} transition ${
                      editTheme === color ? 'scale-110 ring-2 ring-[#0F3D2E] ring-offset-2' : 'opacity-70'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={handleDeleteList}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Eliminar lista completa
              </button>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15523E]"
              >
                <Save className="h-3.5 w-3.5" />
                Guardar cambios
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Participants & personal link distribution */}
      <div className="festive-card rounded-3xl p-5 sm:p-6">
        <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-[#0F3D2E]">
          <Users className="h-5 w-5" />
          Participantes y distribución de PINs ({participants.length})
        </h3>
        <p className="mt-0.5 text-xs text-[#54635B]">
          Comparte a cada familiar su enlace o PIN único por WhatsApp (sin ver a quién le tocó regalar).
        </p>

        {participants.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-[#FAF6F0] p-4 text-center text-xs text-[#54635B]">
            Todavía no hay participantes inscritos. Comparte el enlace de invitación privado de esta familia.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-[#0F3D2E]/8">
            {participants.map((p) => (
              <div
                key={p.id}
                className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#18221D]">{p.full_name}</span>
                    {p.household && (
                      <span className="rounded-full bg-[#0F3D2E]/8 px-2 py-0.5 text-[11px] font-medium text-[#0F3D2E]">
                        🏠 {p.household}
                      </span>
                    )}
                    {list.status === 'drawn' && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          p.has_revealed
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {p.has_revealed ? (
                          <>
                            <Eye className="h-3 w-3" /> Ya reveló
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3 w-3" /> Sin abrir
                          </>
                        )}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 font-mono text-xs text-[#54635B]">
                    PIN: <strong className="text-[#0F3D2E]">{p.pin_code}</strong>
                    {p.contact ? ` · ${p.contact}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(p.id, buildPersonalAccessUrl(slug, p.access_token))}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F3D2E] hover:bg-[#FAF6F0]"
                  >
                    {copiedId === p.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-700" />
                        ¡Copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copiar enlace
                      </>
                    )}
                  </button>

                  <a
                    href={buildWhatsAppShareUrl(
                      getWhatsAppMessage(p.full_name, p.pin_code, p.access_token)
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366]/15 px-3 py-1.5 text-xs font-semibold text-[#126D34] hover:bg-[#25D366]/25"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>

                  {list.status === 'open' && (
                    <button
                      type="button"
                      onClick={() => handleDeleteParticipant(p.id, p.full_name)}
                      className="rounded-xl p-1.5 text-[#7A8881] hover:bg-red-50 hover:text-red-700"
                      title="Eliminar participante"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Exclusions card */}
      <div className="festive-card rounded-3xl p-5 sm:p-6">
        <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-[#0F3D2E]">
          <UserX className="h-5 w-5" />
          Exclusiones personalizadas (opcional)
        </h3>
        <p className="mt-0.5 text-xs text-[#54635B]">
          Evita que dos personas específicas (ej. parejas o hermanos) se saquen entre sí en el sorteo.
        </p>

        {participants.length >= 2 && (
          <form onSubmit={handleAddExclusion} className="mt-4 flex flex-wrap items-end gap-2.5">
            <div className="min-w-[160px] flex-1">
              <label className="mb-1 block text-[11px] font-semibold text-[#54635B]">
                Persona A
              </label>
              <select
                value={giverId}
                onChange={(e) => setGiverId(e.target.value)}
                className="w-full rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-2 text-xs"
              >
                <option value="">Seleccionar...</option>
                {participants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-[160px] flex-1">
              <label className="mb-1 block text-[11px] font-semibold text-[#54635B]">
                No puede sacar a Persona B
              </label>
              <select
                value={receiverId}
                onChange={(e) => setReceiverId(e.target.value)}
                className="w-full rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-2 text-xs"
              >
                <option value="">Seleccionar...</option>
                {participants
                  .filter((p) => p.id !== giverId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name}
                    </option>
                  ))}
              </select>
            </div>

            <label className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#0F3D2E]/10 bg-white px-3 py-2 text-xs font-medium text-[#2A3530]">
              <input
                type="checkbox"
                checked={bidirectional}
                onChange={(e) => setBidirectional(e.target.checked)}
                className="accent-[#0F3D2E]"
              />
              Mutua (A ↔ B)
            </label>

            <button
              type="submit"
              disabled={!giverId || !receiverId || busy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15523E] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Agregar
            </button>
          </form>
        )}

        {exclusions.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {exclusions.map((ex) => (
              <span
                key={ex.id}
                className="inline-flex items-center gap-2 rounded-full border border-[#9B2335]/20 bg-[#9B2335]/8 px-3 py-1 text-xs font-medium text-[#7D1A29]"
              >
                {participantName(ex.giver_id)} ✕→ {participantName(ex.excluded_receiver_id)}
                <button
                  type="button"
                  onClick={() => handleRemoveExclusion(ex.id)}
                  className="rounded-full p-0.5 hover:bg-[#9B2335]/15"
                  aria-label="Quitar exclusión"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* EMERGENCY BREAK-GLASS PROTOCOL (ONLY WHEN DRAWN) */}
      {list.status === 'drawn' && (
        <div className="overflow-hidden rounded-3xl border-2 border-red-300/80 bg-[#FFF8F8] p-5 shadow-md sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-red-600 text-white shadow-xs">
                <AlertOctagon className="h-5 w-5" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-red-800">
                  Acceso restringido · Solo emergencias
                </span>
                <h3 className="mt-1 font-display text-lg font-semibold text-red-950">
                  Protocolo de Riesgo para el Evento
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-red-900/80">
                  Por seguridad, los emparejamientos están ocultos incluso para ti. Activa este protocolo <strong>únicamente</strong> si ocurre un riesgo real (por ejemplo, alguien cancela a última hora, se enferma o queda sin regalo) para consultar a quién le corresponde. Cada activación queda grabada en auditoría.
                </p>
              </div>
            </div>

            {!showEmergencyForm && !emergencyResult && (
              <button
                type="button"
                onClick={() => {
                  setEmergencyError('');
                  setShowEmergencyForm(true);
                }}
                className="inline-flex shrink-0 items-center gap-2 rounded-2xl border border-red-600/35 bg-white px-4 py-2.5 text-xs font-bold text-red-700 shadow-2xs transition hover:bg-red-600 hover:text-white"
              >
                <ShieldAlert className="h-4 w-4" />
                Activar protocolo de riesgo
              </button>
            )}
          </div>

          {/* Break-glass activation form */}
          {showEmergencyForm && (
            <form
              onSubmit={handleActivateEmergency}
              className="mt-5 space-y-4 rounded-2xl border border-red-200 bg-white p-4 sm:p-5"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setEmergencyScope('single')}
                  className={`rounded-2xl border p-3.5 text-left transition ${
                    emergencyScope === 'single'
                      ? 'border-red-600 bg-red-50/70 ring-2 ring-red-200'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <p className="text-xs font-bold text-red-950">
                    🎯 Consultar SOLO 1 participante (Recomendado)
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    Revela únicamente a quién le regala la persona afectada sin exponerte a los demás resultados.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setEmergencyScope('all')}
                  className={`rounded-2xl border p-3.5 text-left transition ${
                    emergencyScope === 'all'
                      ? 'border-red-600 bg-red-50/70 ring-2 ring-red-200'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <p className="text-xs font-bold text-red-950">
                    🚨 Consultar lista completa (Riesgo crítico)
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    Solo si el evento requiere reorganizar múltiples personas de urgencia.
                  </p>
                </button>
              </div>

              {emergencyScope === 'single' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-red-950">
                    Participante afectado por el imprevisto *
                  </label>
                  <select
                    value={emergencyTargetId}
                    onChange={(e) => setEmergencyTargetId(e.target.value)}
                    className="w-full rounded-xl border border-red-200 bg-[#FFFDFD] px-3 py-2.5 text-sm"
                  >
                    <option value="">Selecciona al participante...</option>
                    {participants.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name} {p.household ? `(${p.household})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-red-950">
                  Motivo / Riesgo detectado para el evento * (quedará registrado en auditoría)
                </label>
                <textarea
                  rows={2}
                  required
                  value={emergencyReason}
                  onChange={(e) => setEmergencyReason(e.target.value)}
                  placeholder="Ej. Tío Andrés tuvo un viaje de urgencia y debemos cubrir el regalo y postre de su Amigo Secreto."
                  className="w-full rounded-xl border border-red-200 bg-[#FFFDFD] px-3.5 py-2 text-sm outline-none focus:border-red-600"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-red-950">
                  Re-ingresa tu contraseña de administrador para confirmar *
                </label>
                <input
                  type="password"
                  required
                  value={emergencyPasswordConfirm}
                  onChange={(e) => setEmergencyPasswordConfirm(e.target.value)}
                  placeholder="Contraseña de administrador"
                  className="w-full rounded-xl border border-red-200 bg-[#FFFDFD] px-3.5 py-2.5 text-sm outline-none focus:border-red-600"
                />
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 text-xs text-red-950">
                <input
                  type="checkbox"
                  checked={emergencyConfirmChecked}
                  onChange={(e) => setEmergencyConfirmChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-red-600"
                />
                <span>
                  Confirmo que existe un riesgo real para el evento y acepto que este desbloqueo quede registrado permanentemente en el historial de auditoría.
                </span>
              </label>

              {emergencyError && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {emergencyError}
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowEmergencyForm(false);
                    setEmergencyError('');
                  }}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={emergencyBusy}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-red-700 disabled:opacity-60"
                >
                  {emergencyBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Lock className="h-3.5 w-3.5" />
                  )}
                  Desbloquear solo para esta emergencia
                </button>
              </div>
            </form>
          )}

          {/* Active Temporary Emergency Reveal */}
          {emergencyResult && (
            <div className="mt-5 rounded-2xl border-2 border-red-400 bg-white p-5 shadow-inner">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-red-100 pb-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-red-700">
                    🔓 Consulta de Emergencia Activa (Temporal)
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Motivo registrado: <strong>{emergencyResult.reason}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEmergencyResult(null)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-700"
                >
                  <EyeOff className="h-3.5 w-3.5" />
                  Ocultar inmediatamente
                </button>
              </div>

              <div className="mt-4 space-y-2">
                {emergencyResult.assignments.map((pair) => (
                  <div
                    key={pair.giver_id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-100 bg-red-50/40 px-4 py-3 text-sm"
                  >
                    <span className="font-semibold text-[#18221D]">
                      🎁 {pair.giver_name}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700">
                      le regala a
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                    <span className="font-bold text-[#0F3D2E]">
                      🎄 {pair.receiver_name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Audit Log History */}
          {emergency_logs.length > 0 && (
            <div className="mt-5 border-t border-red-200/80 pt-4">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-red-900">
                <Clock className="h-3.5 w-3.5" />
                Historial de Auditoría de Emergencias ({emergency_logs.length})
              </p>
              <div className="mt-2.5 space-y-2">
                {emergency_logs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-red-200/60 bg-white/90 px-3.5 py-2.5 text-xs text-red-950"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="font-bold">
                        {log.admin_name} ·{' '}
                        {log.scope === 'single'
                          ? `Consulta individual (${log.target_participant_name || 'participante'})`
                          : 'Consulta completa'}
                      </span>
                      <span className="text-[11px] text-red-700/80">
                        {new Date(log.activated_at).toLocaleString('es-ES')}
                      </span>
                    </div>
                    <p className="mt-1 text-red-900/85">Motivo: {log.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
