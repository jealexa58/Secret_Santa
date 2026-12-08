import { useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CakeSlice,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Gift,
  KeyRound,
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
  Sparkles,
  Trash2,
  UserPlus,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { CURRENCIES, THEME_STYLES } from '../data/questionnaireOptions';
import { santaService } from '../lib/santaService';
import { buildPersonalAccessUrl, buildWhatsAppShareUrl } from '../lib/urlHelpers';
import type {
  AdminDashboardData,
  AdminParticipant,
  CreatedParticipantKey,
  EmergencyRevealResult,
  ThemeColor,
} from '../types/santa';
import { DeleteListModal } from './DeleteListModal';

interface AdminPanelProps {
  slug: string;
  adminPassword: string;
  dashboard: AdminDashboardData;
  onUpdated: (data: AdminDashboardData) => void;
  onListDeleted: () => void;
}

export function AdminPanel({
  slug,
  adminPassword,
  dashboard,
  onUpdated,
  onListDeleted,
}: AdminPanelProps) {
  const { list, participants, exclusions, emergency_logs } = dashboard;

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add participant form state
  const [newFullName, setNewFullName] = useState('');
  const [newHousehold, setNewHousehold] = useState('');
  const [newContact, setNewContact] = useState('');
  const [selectedPartnerId, setSelectedPartnerId] = useState<string | null>(null);
  const [partnerDropdownOpen, setPartnerDropdownOpen] = useState(false);
  const [addingMember, setAddingMember] = useState(false);
  const [lastCreatedKey, setLastCreatedKey] = useState<CreatedParticipantKey | null>(null);

  // Exclusion form state
  const [giverId, setGiverId] = useState('');
  const [receiverId, setReceiverId] = useState('');
  const [bidirectional, setBidirectional] = useState(true);

  // Settings form state
  const [showSettings, setShowSettings] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [editName, setEditName] = useState(list.name);
  const [editFamily, setEditFamily] = useState(list.family_name);
  const [editDesc, setEditDesc] = useState(list.description);
  const [editDate, setEditDate] = useState(list.event_date || '');
  const [editBudgetMin, setEditBudgetMin] = useState(
    list.budget_min != null ? String(list.budget_min) : ''
  );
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

  const selectedPartner = participants.find((p) => p.id === selectedPartnerId) || null;
  const completedCount = participants.filter((p) => p.profile_completed).length;
  const revealedCount = participants.filter((p) => p.has_revealed).length;

  const handleSelectPartner = (person: AdminParticipant | null) => {
    setPartnerDropdownOpen(false);
    if (!person) {
      setSelectedPartnerId(null);
      return;
    }
    setSelectedPartnerId(person.id);
    if (person.household.trim()) {
      setNewHousehold(person.household.trim());
    } else {
      setNewHousehold(`Hogar de ${person.full_name}`);
    }
  };

  const handleAddMember = async (e: FormEvent) => {
    e.preventDefault();
    if (!newFullName.trim()) return;
    setError('');
    setNotice('');
    setAddingMember(true);
    try {
      const res = await santaService.masterAddParticipant(adminPassword, slug, {
        full_name: newFullName.trim(),
        household: newHousehold.trim(),
        contact: newContact.trim(),
        same_household_as_id: selectedPartnerId,
      });
      onUpdated(res.dashboard);
      setLastCreatedKey(res.created);
      setNewFullName('');
      setNewHousehold('');
      setNewContact('');
      setSelectedPartnerId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar a la persona.');
    } finally {
      setAddingMember(false);
    }
  };

  const handleRunDraw = async () => {
    setError('');
    setNotice('');
    setEmergencyResult(null);
    setBusy(true);
    try {
      const updated = await santaService.masterRunDraw(adminPassword, slug);
      onUpdated(updated);
      setNotice(
        '¡Sorteo realizado en secreto! Ahora envía a cada persona su enlace o clave personal: al ingresar registrarán sus gustos de regalo y postre y descubrirán de inmediato a su Amigo Secreto.'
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
        '¿Seguro que deseas reiniciar el sorteo? Se borrarán las asignaciones actuales y podrás volver a agregar o quitar familiares.'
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
      setNotice('Sorteo reiniciado. Ya puedes agregar/editar familiares o exclusiones.');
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
      if (lastCreatedKey?.id === id) setLastCreatedKey(null);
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
    const parsedMin = editBudgetMin.trim() ? Number(editBudgetMin) : null;
    const parsedMax = editBudget.trim() ? Number(editBudget) : null;
    if (
      parsedMin != null &&
      !Number.isNaN(parsedMin) &&
      parsedMax != null &&
      !Number.isNaN(parsedMax) &&
      parsedMin > parsedMax
    ) {
      setError('El presupuesto mínimo no puede ser mayor que el presupuesto máximo.');
      return;
    }

    setBusy(true);
    try {
      const updated = await santaService.masterUpdateList(adminPassword, slug, {
        name: editName,
        family_name: editFamily,
        description: editDesc,
        event_date: editDate || null,
        budget_min: parsedMin != null && !Number.isNaN(parsedMin) ? parsedMin : null,
        budget_amount: parsedMax != null && !Number.isNaN(parsedMax) ? parsedMax : null,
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

  const handleDeleteList = () => {
    setShowDeleteModal(true);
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
    const link = buildPersonalAccessUrl(token);
    return `✨ ¡Hola ${fullName}! Estás invitado/a al Amigo Secreto de *${list.family_name}* (${list.name}).\n\nIngresa con tu enlace o clave personal para llenar tus gustos de regalo y postre y descubrir de inmediato quién te salió:\n\n▸ *Enlace directo:* ${link}\n▸ *Clave personal:* *${pin}*\n\n★ ¡Guárdalo y no lo compartas con nadie!`;
  };

  return (
    <div className="space-y-6">
      {/* Header & Zero-spoiler Security Banner */}
      <div className="festive-card flex flex-col justify-between gap-4 rounded-3xl p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0F3D2E] text-[#F5D799]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#9B2335]">
              🎄 {list.family_name} · {list.name}
            </p>
            <p className="mt-0.5 text-sm font-bold text-[#0F3D2E]">
              Modo Seguro Activo · Cero Spoilers
            </p>
            <p className="mt-0.5 text-xs text-[#495B52]">
              Registra a tu familia, define quién no puede salirle a quién y lanza el sorteo. Ni siquiera tú verás los resultados salvo emergencia.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-[#0F3D2E]/15 bg-white px-4 py-2.5 text-xs font-semibold text-[#0F3D2E] hover:bg-[#FAF6F0]"
          >
            <Settings className="h-4 w-4" />
            {showSettings ? 'Ocultar ajustes' : 'Editar lista'}
          </button>

          <button
            type="button"
            onClick={handleDeleteList}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 transition hover:bg-red-600 hover:text-white"
          >
            <Trash2 className="h-4 w-4" />
            Eliminar lista
          </button>
        </div>
      </div>

      {/* Collapsible list settings */}
      {showSettings && (
        <form
          onSubmit={handleSaveSettings}
          className="festive-card space-y-4 rounded-3xl p-5 sm:p-6"
        >
          <h3 className="font-display text-lg font-semibold text-[#0F3D2E]">
            Configuración de {list.family_name}
          </h3>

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
            <label className="mb-1 block text-xs font-semibold text-[#2A3530]">Descripción</label>
            <textarea
              rows={2}
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              className="w-full rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
                Presupuesto mínimo
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={editBudgetMin}
                onChange={(e) => setEditBudgetMin(e.target.value)}
                placeholder="Ej. 50000"
                className="w-full rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                Presupuesto máximo
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={editBudget}
                onChange={(e) => setEditBudget(e.target.value)}
                placeholder="Ej. 100000"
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
              Evitar sorteos dentro del mismo hogar / pareja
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

      {/* STEP 1: ADMIN REGISTERS FAMILY MEMBERS */}
      <div className="festive-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0F3D2E]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#0F3D2E]">
              Paso 1 · Registro de la Familia
            </span>
            <h3 className="mt-1.5 flex items-center gap-2 font-display text-xl font-semibold text-[#0F3D2E]">
              <UserPlus className="h-5 w-5" />
              Agregar integrante a {list.family_name}
            </h3>
            <p className="mt-0.5 text-xs text-[#54635B]">
              Cada vez que creas una persona se genera al instante su <strong>clave (PIN)</strong> y <strong>enlace personal</strong> para enviárselo.
            </p>
          </div>
        </div>

        {list.status === 'drawn' ? (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            El sorteo ya está activo. Si necesitas agregar o eliminar integrantes, primero pulsa <strong>Reiniciar sorteo</strong> más abajo.
          </div>
        ) : (
          <form onSubmit={handleAddMember} className="mt-4 space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                  Nombre completo / Apodo *
                </label>
                <input
                  type="text"
                  required
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="Ej. Camila Morales o Tío Andrés"
                  className="w-full rounded-xl border border-[#0F3D2E]/18 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0F3D2E]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                  WhatsApp o nota de contacto (opcional)
                </label>
                <input
                  type="text"
                  value={newContact}
                  onChange={(e) => setNewContact(e.target.value)}
                  placeholder="Ej. +57 300..."
                  className="w-full rounded-xl border border-[#0F3D2E]/18 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0F3D2E]"
                />
              </div>
            </div>

            {/* Household / Partner dropdown of already registered members */}
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                Hogar / Sub-familia / Pareja (opcional — para evitar que se saquen entre sí)
              </label>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {participants.length > 0 && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setPartnerDropdownOpen((v) => !v)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                        selectedPartner
                          ? 'border-[#0F3D2E] bg-[#0F3D2E]/8 font-semibold text-[#0F3D2E]'
                          : 'border-[#0F3D2E]/18 bg-white text-[#4B5B53] hover:border-[#0F3D2E]/40'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <Users className="h-3.5 w-3.5 shrink-0 text-[#0F3D2E]" />
                        {selectedPartner
                          ? `Mismo hogar que: ${selectedPartner.full_name}`
                          : `Elegir persona registrada (${participants.length})`}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 transition-transform ${
                          partnerDropdownOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {partnerDropdownOpen && (
                      <>
                        <div
                          className="fixed inset-0 z-20"
                          onClick={() => setPartnerDropdownOpen(false)}
                        />
                        <div className="absolute left-0 right-0 z-30 mt-1.5 max-h-56 overflow-y-auto rounded-2xl border border-[#0F3D2E]/18 bg-white p-1.5 shadow-xl">
                          <button
                            type="button"
                            onClick={() => handleSelectPartner(null)}
                            className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs text-[#54635B] hover:bg-[#FAF6F0]"
                          >
                            <span>Ninguno / escribir nuevo hogar</span>
                            {!selectedPartner && <Check className="h-3.5 w-3.5 text-[#0F3D2E]" />}
                          </button>
                          <div className="my-1 border-t border-[#0F3D2E]/10" />
                          {participants.map((person) => {
                            const isSel = selectedPartnerId === person.id;
                            return (
                              <button
                                key={person.id}
                                type="button"
                                onClick={() => handleSelectPartner(person)}
                                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition ${
                                  isSel
                                    ? 'bg-[#0F3D2E] text-white'
                                    : 'text-[#18221D] hover:bg-[#FAF6F0]'
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-semibold">
                                    {person.full_name}
                                  </p>
                                  <p
                                    className={`truncate text-[10px] ${
                                      isSel ? 'text-[#F5D799]' : 'text-[#54635B]'
                                    }`}
                                  >
                                    {person.household
                                      ? `🏠 ${person.household}`
                                      : 'Se vincularán automáticamente'}
                                  </p>
                                </div>
                                {isSel && <Check className="h-3.5 w-3.5 shrink-0 text-[#F5D799]" />}
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                )}

                <input
                  type="text"
                  value={newHousehold}
                  onChange={(e) => {
                    setNewHousehold(e.target.value);
                    if (selectedPartnerId) setSelectedPartnerId(null);
                  }}
                  placeholder="O escribe hogar (ej. Casa Camila y Mateo)"
                  className={`w-full rounded-xl border border-[#0F3D2E]/18 bg-white px-3.5 py-2.5 text-xs outline-none focus:border-[#0F3D2E] ${
                    participants.length === 0 ? 'sm:col-span-2' : ''
                  }`}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={addingMember || !newFullName.trim()}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#0F3D2E] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#15523E] disabled:opacity-50"
              >
                {addingMember ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4 text-[#F5D799]" />
                )}
                Registrar y generar clave / enlace
              </button>
            </div>
          </form>
        )}

        {/* Instant Key / Link Card for the just-created person */}
        {lastCreatedKey && (
          <div className="mt-5 rounded-2xl border-2 border-[#D4A359]/60 bg-[#FFFBF2] p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#7A5415]">
                <Sparkles className="h-4 w-4" />
                ¡{lastCreatedKey.full_name} registrado/a! Aquí está su acceso personal:
              </div>
              <button
                type="button"
                onClick={() => setLastCreatedKey(null)}
                className="rounded-full p-1 text-[#7A5415] hover:bg-[#D4A359]/20"
                aria-label="Cerrar tarjeta"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <p className="font-mono text-lg font-bold tracking-wider text-[#0F3D2E]">
                  🔑 Clave: {lastCreatedKey.pin_code}
                </p>
                <p className="mt-0.5 break-all font-mono text-[11px] text-[#54635B]">
                  {buildPersonalAccessUrl(lastCreatedKey.access_token)}
                </p>
              </div>

              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => copyText('last-pin', lastCreatedKey.pin_code)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F3D2E]"
                >
                  {copiedId === 'last-pin' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                  ) : (
                    <KeyRound className="h-3.5 w-3.5" />
                  )}
                  {copiedId === 'last-pin' ? 'Copiada' : 'Copiar clave'}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    copyText('last-link', buildPersonalAccessUrl(lastCreatedKey.access_token))
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F3D2E]"
                >
                  {copiedId === 'last-link' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedId === 'last-link' ? 'Copiado' : 'Copiar enlace'}
                </button>

                <a
                  href={buildWhatsAppShareUrl(
                    getWhatsAppMessage(
                      lastCreatedKey.full_name,
                      lastCreatedKey.pin_code,
                      lastCreatedKey.access_token
                    )
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl bg-[#25D366]/20 px-3 py-1.5 text-xs font-bold text-[#126D34] hover:bg-[#25D366]/30"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Enviar WhatsApp
                </a>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* STEP 2: EXCLUSIONS ("Quiénes no deben salirle a quién") */}
      <div className="festive-card rounded-3xl p-5 sm:p-6">
        <span className="inline-flex items-center gap-1 rounded-full bg-[#9B2335]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#9B2335]">
          Paso 2 · Reglas del Sorteo
        </span>
        <h3 className="mt-1.5 flex items-center gap-2 font-display text-xl font-semibold text-[#0F3D2E]">
          <UserX className="h-5 w-5" />
          Quiénes NO deben salirle a quién
        </h3>
        <p className="mt-0.5 text-xs text-[#54635B]">
          Además de la regla automática de mismo hogar ({list.prevent_same_household ? 'activada' : 'desactivada'}), aquí puedes bloquear pares específicos (parejas, padres/hijos, etc.).
        </p>

        {participants.length < 2 ? (
          <p className="mt-3 rounded-2xl bg-[#FAF6F0] p-3.5 text-xs text-[#54635B]">
            Registra al menos 2 familiares arriba para configurar reglas de exclusión.
          </p>
        ) : (
          <form onSubmit={handleAddExclusion} className="mt-4 flex flex-wrap items-end gap-2.5">
            <div className="min-w-[160px] flex-1">
              <label className="mb-1 block text-[11px] font-semibold text-[#54635B]">
                Esta persona
              </label>
              <select
                value={giverId}
                onChange={(e) => setGiverId(e.target.value)}
                disabled={list.status === 'drawn'}
                className="w-full rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-2 text-xs disabled:opacity-50"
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
                NO puede sacar a
              </label>
              <select
                value={receiverId}
                onChange={(e) => setReceiverId(e.target.value)}
                disabled={list.status === 'drawn'}
                className="w-full rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-2 text-xs disabled:opacity-50"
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
                disabled={list.status === 'drawn'}
                onChange={(e) => setBidirectional(e.target.checked)}
                className="accent-[#0F3D2E]"
              />
              Mutua (A ↔ B)
            </label>

            <button
              type="submit"
              disabled={!giverId || !receiverId || busy || list.status === 'drawn'}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15523E] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Agregar regla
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
                {list.status === 'open' && (
                  <button
                    type="button"
                    onClick={() => handleRemoveExclusion(ex.id)}
                    className="rounded-full p-0.5 hover:bg-[#9B2335]/15"
                    aria-label="Quitar exclusión"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* STEP 3: RUN DRAW & DISTRIBUTE KEYS/LINKS */}
      <div className="festive-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#0F3D2E]/10 pb-5">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
              Paso 3 · Sorteo y Envío de Accesos
            </span>
            <h3 className="mt-1.5 font-display text-xl font-semibold text-[#0F3D2E]">
              {list.status === 'drawn'
                ? '¡Sorteo listo! Envía los enlaces o claves personales'
                : 'Lanza el sorteo antes de enviar los enlaces (recomendado)'}
            </h3>
            <p className="mt-1 text-xs text-[#54635B]">
              {list.status === 'drawn'
                ? `${completedCount}/${participants.length} ya llenaron sus gustos · ${revealedCount}/${participants.length} ya descubrieron a su Amigo Secreto.`
                : `Una vez hagas el sorteo, cuando cada persona entre con su clave o enlace llenará sus gustos de regalo y postre y verá de inmediato quién le salió.`}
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
          </div>
        </div>

        {/* Family members list with instant PIN / Link / WhatsApp */}
        <div className="mt-5">
          <h4 className="flex items-center gap-2 text-sm font-bold text-[#0F3D2E]">
            <Users className="h-4 w-4" />
            Integrantes de la lista ({participants.length})
          </h4>

          {participants.length === 0 ? (
            <p className="mt-3 rounded-2xl bg-[#FAF6F0] p-6 text-center text-xs text-[#54635B]">
              Aún no has registrado personas en esta familia. Usa el formulario del Paso 1 arriba para comenzar.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-[#0F3D2E]/8">
              {participants.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold text-[#18221D]">{p.full_name}</span>
                      {p.household && (
                        <span className="rounded-full bg-[#0F3D2E]/8 px-2 py-0.5 text-[11px] font-medium text-[#0F3D2E]">
                          🏠 {p.household}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          p.profile_completed
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {p.profile_completed ? (
                          <>
                            <Gift className="h-3 w-3" />
                            <CakeSlice className="h-3 w-3" />
                            Gustos listos
                          </>
                        ) : (
                          '📝 Pendiente gustos'
                        )}
                      </span>
                      {list.status === 'drawn' && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            p.has_revealed
                              ? 'bg-sky-100 text-sky-900'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {p.has_revealed ? (
                            <>
                              <Eye className="h-3 w-3" /> Ya descubrió
                            </>
                          ) : (
                            <>
                              <EyeOff className="h-3 w-3" /> Sin descubrir
                            </>
                          )}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 font-mono text-xs text-[#54635B]">
                      Clave: <strong className="text-[#0F3D2E]">{p.pin_code}</strong>
                      {p.contact ? ` · ${p.contact}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => copyText(`pin-${p.id}`, p.pin_code)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#0F3D2E]/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F3D2E] hover:bg-[#FAF6F0]"
                    >
                      {copiedId === `pin-${p.id}` ? (
                        <Check className="h-3.5 w-3.5 text-emerald-700" />
                      ) : (
                        <KeyRound className="h-3.5 w-3.5" />
                      )}
                      {copiedId === `pin-${p.id}` ? 'Copiada' : 'Clave'}
                    </button>

                    <button
                      type="button"
                      onClick={() => copyText(`link-${p.id}`, buildPersonalAccessUrl(p.access_token))}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#0F3D2E]/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F3D2E] hover:bg-[#FAF6F0]"
                    >
                      {copiedId === `link-${p.id}` ? (
                        <Check className="h-3.5 w-3.5 text-emerald-700" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedId === `link-${p.id}` ? 'Copiado' : 'Enlace'}
                    </button>

                    <a
                      href={buildWhatsAppShareUrl(
                        getWhatsAppMessage(p.full_name, p.pin_code, p.access_token)
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl bg-[#25D366]/15 px-3 py-1.5 text-xs font-semibold text-[#126D34] hover:bg-[#25D366]/25"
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
                  Por seguridad, los emparejamientos están ocultos incluso para ti. Activa este protocolo <strong>únicamente</strong> si ocurre un riesgo real para el evento. Cada activación queda grabada permanentemente en auditoría.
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
                    Revela únicamente a quién le regala la persona afectada.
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
                    Solo si el evento requiere reorganizar múltiples personas.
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
                  Motivo / Riesgo detectado para el evento * (quedará en auditoría)
                </label>
                <textarea
                  rows={2}
                  required
                  value={emergencyReason}
                  onChange={(e) => setEmergencyReason(e.target.value)}
                  placeholder="Ej. Un familiar canceló por viaje de urgencia y debemos cubrir su regalo."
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
                  Confirmo que existe un riesgo real para el evento y acepto que este desbloqueo quede registrado permanentemente en auditoría.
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
                    <span className="font-semibold text-[#18221D]">🎁 {pair.giver_name}</span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700">
                      le regala a
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                    <span className="font-bold text-[#0F3D2E]">🎄 {pair.receiver_name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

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
      <DeleteListModal
        target={
          showDeleteModal
            ? { slug: list.slug, name: list.name, family_name: list.family_name }
            : null
        }
        onClose={() => setShowDeleteModal(false)}
        onDeleted={() => {
          setShowDeleteModal(false);
          onListDeleted();
        }}
      />
    </div>
  );
}
