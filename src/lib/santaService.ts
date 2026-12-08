import { supabase, isSupabaseConfigured } from './supabase';
import { generateSecretSantaAssignments } from './matching';
import type {
  AdminAddParticipantInput,
  AdminDashboardData,
  CreatedParticipantKey,
  CreateListInput,
  DessertProfile,
  EmergencyAuditLog,
  EmergencyRevealResult,
  GiftProfile,
  ParticipantSelfData,
  RevealResult,
  SantaExclusion,
  SantaListSummary,
  ThemeColor,
} from '../types/santa';

// ============================================================================
// LOCAL DEMO PERSISTENCE (used only when Supabase is not configured)
// ============================================================================

const LOCAL_STORAGE_KEY = 'secret_santa_navidad_v3';

interface LocalAdminConfig {
  admin_name: string;
  password: string;
  created_at: string;
}

interface LocalListRecord
  extends Omit<SantaListSummary, 'participant_count' | 'emergency_count'> {}

interface LocalParticipantRecord {
  id: string;
  list_id: string;
  full_name: string;
  household: string;
  contact: string;
  access_token: string;
  pin_code: string;
  gift_profile: GiftProfile | Record<string, never>;
  dessert_profile: DessertProfile | Record<string, never>;
  has_revealed: boolean;
  created_at: string;
  updated_at: string;
}

interface LocalAssignmentRecord {
  id: string;
  list_id: string;
  giver_id: string;
  receiver_id: string;
}

interface LocalAuditRecord extends EmergencyAuditLog {
  list_id: string;
}

interface LocalDB {
  admin: LocalAdminConfig | null;
  lists: LocalListRecord[];
  participants: LocalParticipantRecord[];
  exclusions: Array<SantaExclusion & { list_id: string }>;
  assignments: LocalAssignmentRecord[];
  emergency_logs: LocalAuditRecord[];
}

function randomId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function randomToken(length = 28): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function randomPin(prefix = 'NOEL'): string {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${code}`;
}

function generateSlug(base: string, existingSlugs: Set<string>): string {
  let clean = base
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (clean.length < 3) clean = 'navidad';
  clean = clean.slice(0, 28);
  let candidate = '';
  do {
    const suffix = Math.random().toString(36).slice(2, 6);
    candidate = `${clean}-${suffix}`;
  } while (existingSlugs.has(candidate));
  return candidate;
}

function isProfileDone(gift: unknown, dessert: unknown): boolean {
  return (
    Boolean(gift && typeof gift === 'object' && Object.keys(gift as object).length > 0) &&
    Boolean(dessert && typeof dessert === 'object' && Object.keys(dessert as object).length > 0)
  );
}

function loadLocalDB(): LocalDB {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      return {
        admin: null,
        lists: [],
        participants: [],
        exclusions: [],
        assignments: [],
        emergency_logs: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<LocalDB>;
    return {
      admin: parsed.admin ?? null,
      lists: parsed.lists ?? [],
      participants: parsed.participants ?? [],
      exclusions: parsed.exclusions ?? [],
      assignments: parsed.assignments ?? [],
      emergency_logs: parsed.emergency_logs ?? [],
    };
  } catch {
    return {
      admin: null,
      lists: [],
      participants: [],
      exclusions: [],
      assignments: [],
      emergency_logs: [],
    };
  }
}

function saveLocalDB(db: LocalDB): void {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(db));
}

function assertLocalMasterAdmin(db: LocalDB, password: string): LocalAdminConfig {
  if (!db.admin) {
    throw new Error('El perfil administrador aún no ha sido configurado.');
  }
  if (db.admin.password !== password) {
    throw new Error('Contraseña de administrador incorrecta.');
  }
  return db.admin;
}

function toSummary(list: LocalListRecord, db: LocalDB): SantaListSummary {
  return {
    ...list,
    participant_count: db.participants.filter((p) => p.list_id === list.id).length,
    emergency_count: db.emergency_logs.filter((a) => a.list_id === list.id).length,
  };
}

function buildLocalAdminDashboard(list: LocalListRecord, db: LocalDB): AdminDashboardData {
  const participants = db.participants
    .filter((p) => p.list_id === list.id)
    .map((p) => {
      const giftCompleted = Boolean(p.gift_profile && Object.keys(p.gift_profile).length > 0);
      const dessertCompleted = Boolean(
        p.dessert_profile && Object.keys(p.dessert_profile).length > 0
      );
      return {
        id: p.id,
        full_name: p.full_name,
        household: p.household,
        contact: p.contact,
        pin_code: p.pin_code,
        access_token: p.access_token,
        has_revealed: p.has_revealed,
        gift_completed: giftCompleted,
        dessert_completed: dessertCompleted,
        profile_completed: giftCompleted && dessertCompleted,
        created_at: p.created_at,
      };
    });

  const exclusions = db.exclusions
    .filter((e) => e.list_id === list.id)
    .map(({ id, giver_id, excluded_receiver_id }) => ({
      id,
      giver_id,
      excluded_receiver_id,
    }));

  const emergency_logs = db.emergency_logs
    .filter((a) => a.list_id === list.id)
    .sort((a, b) => b.activated_at.localeCompare(a.activated_at))
    .map(({ id, admin_name, reason, scope, target_participant_name, activated_at }) => ({
      id,
      admin_name,
      reason,
      scope,
      target_participant_name,
      activated_at,
    }));

  return {
    list: toSummary(list, db),
    participants,
    exclusions,
    emergency_logs,
  };
}

// ============================================================================
// PUBLIC SERVICE API (Supabase first, Local Demo fallback)
// ============================================================================

export function getPersistenceMode(): 'supabase' | 'local-demo' {
  return isSupabaseConfigured && supabase ? 'supabase' : 'local-demo';
}

function unwrapRpcError(error: { message?: string } | null): never {
  throw new Error(error?.message || 'Error de comunicación con Supabase.');
}

export const santaService = {
  // ---------------- MASTER ADMIN AUTH ----------------

  async isAdminConfigured(): Promise<boolean> {
    if (supabase) {
      const { data, error } = await supabase.rpc('admin_is_configured');
      if (error) unwrapRpcError(error);
      return Boolean(data);
    }
    const db = loadLocalDB();
    return Boolean(db.admin);
  },

  async setupAdminProfile(
    adminName: string,
    password: string
  ): Promise<{ ok: boolean; admin_name: string }> {
    if (supabase) {
      const { data, error } = await supabase.rpc('admin_setup_profile', {
        p_admin_name: adminName,
        p_password: password,
      });
      if (error) unwrapRpcError(error);
      return data as { ok: boolean; admin_name: string };
    }

    const db = loadLocalDB();
    if (db.admin) {
      throw new Error('El perfil administrador ya fue configurado previamente.');
    }
    if (password.trim().length < 6) {
      throw new Error('La contraseña de administrador debe tener al menos 6 caracteres.');
    }
    const cleanName = adminName.trim() || 'Administrador';
    db.admin = {
      admin_name: cleanName,
      password,
      created_at: new Date().toISOString(),
    };
    saveLocalDB(db);
    return { ok: true, admin_name: cleanName };
  },

  async loginAdmin(password: string): Promise<{ ok: boolean; admin_name: string }> {
    if (supabase) {
      const { data, error } = await supabase.rpc('admin_login', {
        p_password: password,
      });
      if (error) unwrapRpcError(error);
      return data as { ok: boolean; admin_name: string };
    }

    const db = loadLocalDB();
    const cfg = assertLocalMasterAdmin(db, password);
    return { ok: true, admin_name: cfg.admin_name };
  },

  // ---------------- DIRECT PARTICIPANT ACCESS (BY KEY / PERSONAL LINK) ----------------

  async accessParticipantByCode(accessCode: string): Promise<ParticipantSelfData> {
    if (supabase) {
      const { data, error } = await supabase.rpc('access_participant_by_code', {
        p_access_code: accessCode,
      });
      if (error) unwrapRpcError(error);
      return data as ParticipantSelfData;
    }

    const db = loadLocalDB();
    const code = accessCode.trim();
    const p = db.participants.find(
      (item) =>
        item.access_token === code || item.pin_code.toUpperCase() === code.toUpperCase()
    );
    if (!p) {
      throw new Error(
        'Clave o enlace personal no válido. Verifica los datos que te envió el organizador.'
      );
    }

    const list = db.lists.find((l) => l.id === p.list_id);
    if (!list) throw new Error('Lista no encontrada.');

    return {
      list: {
        id: list.id,
        slug: list.slug,
        name: list.name,
        family_name: list.family_name,
        description: list.description,
        event_date: list.event_date,
        budget_min: list.budget_min ?? null,
        budget_amount: list.budget_amount,
        budget_currency: list.budget_currency,
        theme_color: list.theme_color,
        status: list.status,
        drawn_at: list.drawn_at,
      },
      participant: {
        id: p.id,
        full_name: p.full_name,
        household: p.household,
        contact: p.contact,
        pin_code: p.pin_code,
        access_token: p.access_token,
        gift_profile: p.gift_profile as GiftProfile,
        dessert_profile: p.dessert_profile as DessertProfile,
        profile_completed: isProfileDone(p.gift_profile, p.dessert_profile),
        has_revealed: p.has_revealed,
      },
    };
  },

  async saveParticipantPreferences(
    accessCode: string,
    giftProfile: GiftProfile,
    dessertProfile: DessertProfile
  ): Promise<ParticipantSelfData> {
    if (supabase) {
      const { data, error } = await supabase.rpc('save_participant_preferences', {
        p_access_code: accessCode,
        p_gift_profile: giftProfile,
        p_dessert_profile: dessertProfile,
      });
      if (error) unwrapRpcError(error);
      return data as ParticipantSelfData;
    }

    const db = loadLocalDB();
    const code = accessCode.trim();
    const p = db.participants.find(
      (item) =>
        item.access_token === code || item.pin_code.toUpperCase() === code.toUpperCase()
    );
    if (!p) throw new Error('Clave o enlace personal no válido.');

    p.gift_profile = giftProfile;
    p.dessert_profile = dessertProfile;
    p.updated_at = new Date().toISOString();
    saveLocalDB(db);

    return this.accessParticipantByCode(p.access_token);
  },

  async revealSecretSantaByCode(accessCode: string): Promise<RevealResult> {
    if (supabase) {
      const { data, error } = await supabase.rpc('reveal_secret_santa_by_code', {
        p_access_code: accessCode,
      });
      if (error) unwrapRpcError(error);
      return data as RevealResult;
    }

    const db = loadLocalDB();
    const code = accessCode.trim();
    const giver = db.participants.find(
      (item) =>
        item.access_token === code || item.pin_code.toUpperCase() === code.toUpperCase()
    );
    if (!giver) throw new Error('Clave o enlace personal incorrecto.');

    const list = db.lists.find((l) => l.id === giver.list_id);
    if (!list) throw new Error('Lista no encontrada.');

    if (!isProfileDone(giver.gift_profile, giver.dessert_profile)) {
      throw new Error(
        'Primero debes completar tus gustos de regalo y postre antes de descubrir a tu Amigo Secreto.'
      );
    }

    if (list.status !== 'drawn') {
      return {
        drawn: false,
        giver: {
          id: giver.id,
          full_name: giver.full_name,
          pin_code: giver.pin_code,
          access_token: giver.access_token,
        },
        receiver: null,
      };
    }

    const assignment = db.assignments.find(
      (a) => a.list_id === list.id && a.giver_id === giver.id
    );
    const receiver = assignment
      ? db.participants.find((p) => p.id === assignment.receiver_id)
      : null;

    if (!receiver) {
      throw new Error('Aún no tienes asignación en este sorteo. Avisa al administrador.');
    }

    giver.has_revealed = true;
    saveLocalDB(db);

    return {
      drawn: true,
      list: {
        slug: list.slug,
        name: list.name,
        family_name: list.family_name,
        event_date: list.event_date,
        budget_min: list.budget_min ?? null,
        budget_amount: list.budget_amount,
        budget_currency: list.budget_currency,
        theme_color: list.theme_color,
      },
      giver: {
        id: giver.id,
        full_name: giver.full_name,
        pin_code: giver.pin_code,
        access_token: giver.access_token,
      },
      receiver: {
        id: receiver.id,
        full_name: receiver.full_name,
        household: receiver.household,
        gift_profile: receiver.gift_profile as GiftProfile,
        dessert_profile: receiver.dessert_profile as DessertProfile,
        profile_completed: isProfileDone(receiver.gift_profile, receiver.dessert_profile),
      },
    };
  },

  // ---------------- MASTER ADMIN LIST & MEMBER MANAGEMENT ----------------

  async masterGetAllLists(password: string): Promise<SantaListSummary[]> {
    if (supabase) {
      const { data, error } = await supabase.rpc('master_get_all_lists', {
        p_password: password,
      });
      if (error) unwrapRpcError(error);
      return (data as SantaListSummary[]) || [];
    }

    const db = loadLocalDB();
    assertLocalMasterAdmin(db, password);
    return [...db.lists]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((l) => toSummary(l, db));
  },

  async masterCreateList(password: string, input: CreateListInput): Promise<SantaListSummary> {
    if (
      input.budget_min != null &&
      input.budget_amount != null &&
      input.budget_min > input.budget_amount
    ) {
      throw new Error('El presupuesto mínimo no puede ser mayor que el presupuesto máximo.');
    }

    if (supabase) {
      const { data, error } = await supabase.rpc('master_create_list', {
        p_password: password,
        p_name: input.name,
        p_family_name: input.family_name,
        p_description: input.description,
        p_event_date: input.event_date || null,
        p_budget_min: input.budget_min,
        p_budget_amount: input.budget_amount,
        p_budget_currency: input.budget_currency,
        p_prevent_same_household: input.prevent_same_household,
        p_theme_color: input.theme_color,
      });
      if (error) unwrapRpcError(error);
      return data as SantaListSummary;
    }

    const db = loadLocalDB();
    assertLocalMasterAdmin(db, password);
    const existingSlugs = new Set(db.lists.map((l) => l.slug));
    const slug = generateSlug(`${input.family_name}-${input.name}`, existingSlugs);

    const newList: LocalListRecord = {
      id: randomId(),
      slug,
      name: input.name.trim(),
      family_name: input.family_name.trim(),
      description: input.description.trim(),
      event_date: input.event_date || null,
      budget_min: input.budget_min,
      budget_amount: input.budget_amount,
      budget_currency: input.budget_currency || 'COP',
      prevent_same_household: input.prevent_same_household,
      theme_color: input.theme_color,
      status: 'open',
      drawn_at: null,
      created_at: new Date().toISOString(),
    };

    db.lists.push(newList);
    saveLocalDB(db);
    return toSummary(newList, db);
  },

  async masterGetListDashboard(password: string, slug: string): Promise<AdminDashboardData> {
    if (supabase) {
      const { data, error } = await supabase.rpc('master_get_list_dashboard', {
        p_password: password,
        p_slug: slug,
      });
      if (error) unwrapRpcError(error);
      return data as AdminDashboardData;
    }

    const db = loadLocalDB();
    assertLocalMasterAdmin(db, password);
    const list = db.lists.find((l) => l.slug.toLowerCase() === slug.trim().toLowerCase());
    if (!list) throw new Error('Lista no encontrada.');
    return buildLocalAdminDashboard(list, db);
  },

  async masterAddParticipant(
    password: string,
    slug: string,
    input: AdminAddParticipantInput
  ): Promise<{ created: CreatedParticipantKey; dashboard: AdminDashboardData }> {
    if (supabase) {
      const { data, error } = await supabase.rpc('master_add_participant', {
        p_password: password,
        p_slug: slug,
        p_full_name: input.full_name,
        p_household: input.household,
        p_contact: input.contact,
        p_same_household_as_id: input.same_household_as_id || null,
      });
      if (error) unwrapRpcError(error);
      return data as { created: CreatedParticipantKey; dashboard: AdminDashboardData };
    }

    const db = loadLocalDB();
    assertLocalMasterAdmin(db, password);
    const list = db.lists.find((l) => l.slug.toLowerCase() === slug.trim().toLowerCase());
    if (!list) throw new Error('Lista no encontrada.');
    if (list.status !== 'open') {
      throw new Error('Reinicia el sorteo antes de agregar nuevas personas a la lista.');
    }
    if (!input.full_name.trim()) {
      throw new Error('Debes escribir el nombre de la persona.');
    }

    let resolvedHousehold = input.household.trim();
    if (input.same_household_as_id) {
      const partner = db.participants.find(
        (p) => p.id === input.same_household_as_id && p.list_id === list.id
      );
      if (partner) {
        if (partner.household.trim()) {
          resolvedHousehold = partner.household.trim();
        } else {
          const shared = resolvedHousehold || `Hogar de ${partner.full_name}`;
          partner.household = shared;
          resolvedHousehold = shared;
        }
      }
    }

    const existingPins = new Set(db.participants.map((p) => p.pin_code.toUpperCase()));
    let pin = '';
    do {
      pin = randomPin('NOEL');
    } while (existingPins.has(pin));

    const now = new Date().toISOString();
    const record: LocalParticipantRecord = {
      id: randomId(),
      list_id: list.id,
      full_name: input.full_name.trim(),
      household: resolvedHousehold,
      contact: input.contact.trim(),
      access_token: randomToken(32),
      pin_code: pin,
      gift_profile: {},
      dessert_profile: {},
      has_revealed: false,
      created_at: now,
      updated_at: now,
    };

    db.participants.push(record);
    saveLocalDB(db);

    return {
      created: {
        id: record.id,
        full_name: record.full_name,
        household: record.household,
        contact: record.contact,
        pin_code: record.pin_code,
        access_token: record.access_token,
      },
      dashboard: buildLocalAdminDashboard(list, db),
    };
  },

  async masterUpdateList(
    password: string,
    slug: string,
    updates: {
      name: string;
      family_name: string;
      description: string;
      event_date: string | null;
      budget_min: number | null;
      budget_amount: number | null;
      budget_currency: string;
      prevent_same_household: boolean;
      theme_color: ThemeColor;
    }
  ): Promise<AdminDashboardData> {
    if (
      updates.budget_min != null &&
      updates.budget_amount != null &&
      updates.budget_min > updates.budget_amount
    ) {
      throw new Error('El presupuesto mínimo no puede ser mayor que el presupuesto máximo.');
    }

    if (supabase) {
      const { data, error } = await supabase.rpc('master_update_list', {
        p_password: password,
        p_slug: slug,
        p_name: updates.name,
        p_family_name: updates.family_name,
        p_description: updates.description,
        p_event_date: updates.event_date || null,
        p_budget_min: updates.budget_min,
        p_budget_amount: updates.budget_amount,
        p_budget_currency: updates.budget_currency,
        p_prevent_same_household: updates.prevent_same_household,
        p_theme_color: updates.theme_color,
      });
      if (error) unwrapRpcError(error);
      return data as AdminDashboardData;
    }

    const db = loadLocalDB();
    assertLocalMasterAdmin(db, password);
    const list = db.lists.find((l) => l.slug.toLowerCase() === slug.trim().toLowerCase());
    if (!list) throw new Error('Lista no encontrada.');

    list.name = updates.name.trim() || list.name;
    list.family_name = updates.family_name.trim() || list.family_name;
    list.description = updates.description.trim();
    list.event_date = updates.event_date || null;
    list.budget_min = updates.budget_min;
    list.budget_amount = updates.budget_amount;
    list.budget_currency = updates.budget_currency || list.budget_currency;
    list.prevent_same_household = updates.prevent_same_household;
    list.theme_color = updates.theme_color;
    saveLocalDB(db);
    return buildLocalAdminDashboard(list, db);
  },

  async masterAddExclusion(
    password: string,
    slug: string,
    giverId: string,
    excludedReceiverId: string,
    bidirectional = true
  ): Promise<AdminDashboardData> {
    if (supabase) {
      const { data, error } = await supabase.rpc('master_add_exclusion', {
        p_password: password,
        p_slug: slug,
        p_giver_id: giverId,
        p_excluded_receiver_id: excludedReceiverId,
        p_bidirectional: bidirectional,
      });
      if (error) unwrapRpcError(error);
      return data as AdminDashboardData;
    }

    const db = loadLocalDB();
    assertLocalMasterAdmin(db, password);
    const list = db.lists.find((l) => l.slug.toLowerCase() === slug.trim().toLowerCase());
    if (!list) throw new Error('Lista no encontrada.');
    if (giverId === excludedReceiverId) {
      throw new Error('Una persona ya está excluida de sacarse a sí misma automáticamente.');
    }

    const addPair = (g: string, r: string) => {
      const exists = db.exclusions.some(
        (e) => e.list_id === list.id && e.giver_id === g && e.excluded_receiver_id === r
      );
      if (!exists) {
        db.exclusions.push({
          id: randomId(),
          list_id: list.id,
          giver_id: g,
          excluded_receiver_id: r,
        });
      }
    };

    addPair(giverId, excludedReceiverId);
    if (bidirectional) addPair(excludedReceiverId, giverId);

    saveLocalDB(db);
    return buildLocalAdminDashboard(list, db);
  },

  async masterRemoveExclusion(
    password: string,
    slug: string,
    exclusionId: string
  ): Promise<AdminDashboardData> {
    if (supabase) {
      const { data, error } = await supabase.rpc('master_remove_exclusion', {
        p_password: password,
        p_slug: slug,
        p_exclusion_id: exclusionId,
      });
      if (error) unwrapRpcError(error);
      return data as AdminDashboardData;
    }

    const db = loadLocalDB();
    assertLocalMasterAdmin(db, password);
    const list = db.lists.find((l) => l.slug.toLowerCase() === slug.trim().toLowerCase());
    if (!list) throw new Error('Lista no encontrada.');
    db.exclusions = db.exclusions.filter(
      (e) => !(e.id === exclusionId && e.list_id === list.id)
    );
    saveLocalDB(db);
    return buildLocalAdminDashboard(list, db);
  },

  async masterDeleteParticipant(
    password: string,
    slug: string,
    participantId: string
  ): Promise<AdminDashboardData> {
    if (supabase) {
      const { data, error } = await supabase.rpc('master_delete_participant', {
        p_password: password,
        p_slug: slug,
        p_participant_id: participantId,
      });
      if (error) unwrapRpcError(error);
      return data as AdminDashboardData;
    }

    const db = loadLocalDB();
    assertLocalMasterAdmin(db, password);
    const list = db.lists.find((l) => l.slug.toLowerCase() === slug.trim().toLowerCase());
    if (!list) throw new Error('Lista no encontrada.');
    if (list.status === 'drawn') {
      throw new Error('Reinicia el sorteo antes de eliminar participantes.');
    }

    db.participants = db.participants.filter(
      (p) => !(p.id === participantId && p.list_id === list.id)
    );
    db.exclusions = db.exclusions.filter(
      (e) =>
        !(
          e.list_id === list.id &&
          (e.giver_id === participantId || e.excluded_receiver_id === participantId)
        )
    );
    saveLocalDB(db);
    return buildLocalAdminDashboard(list, db);
  },

  async masterRunDraw(password: string, slug: string): Promise<AdminDashboardData> {
    if (supabase) {
      const { data, error } = await supabase.rpc('master_run_draw', {
        p_password: password,
        p_slug: slug,
      });
      if (error) unwrapRpcError(error);
      return data as AdminDashboardData;
    }

    const db = loadLocalDB();
    assertLocalMasterAdmin(db, password);
    const list = db.lists.find((l) => l.slug.toLowerCase() === slug.trim().toLowerCase());
    if (!list) throw new Error('Lista no encontrada.');

    const listParticipants = db.participants.filter((p) => p.list_id === list.id);
    const listExclusions = db.exclusions.filter((e) => e.list_id === list.id);

    const assignments = generateSecretSantaAssignments(
      listParticipants.map((p) => ({ id: p.id, household: p.household })),
      listExclusions,
      list.prevent_same_household
    );

    db.assignments = db.assignments.filter((a) => a.list_id !== list.id);
    for (const pair of assignments) {
      db.assignments.push({
        id: randomId(),
        list_id: list.id,
        giver_id: pair.giver_id,
        receiver_id: pair.receiver_id,
      });
    }

    for (const p of listParticipants) {
      p.has_revealed = false;
    }
    list.status = 'drawn';
    list.drawn_at = new Date().toISOString();

    saveLocalDB(db);
    return buildLocalAdminDashboard(list, db);
  },

  async masterResetDraw(password: string, slug: string): Promise<AdminDashboardData> {
    if (supabase) {
      const { data, error } = await supabase.rpc('master_reset_draw', {
        p_password: password,
        p_slug: slug,
      });
      if (error) unwrapRpcError(error);
      return data as AdminDashboardData;
    }

    const db = loadLocalDB();
    assertLocalMasterAdmin(db, password);
    const list = db.lists.find((l) => l.slug.toLowerCase() === slug.trim().toLowerCase());
    if (!list) throw new Error('Lista no encontrada.');

    db.assignments = db.assignments.filter((a) => a.list_id !== list.id);
    for (const p of db.participants.filter((item) => item.list_id === list.id)) {
      p.has_revealed = false;
    }
    list.status = 'open';
    list.drawn_at = null;
    saveLocalDB(db);
    return buildLocalAdminDashboard(list, db);
  },

  async masterDeleteList(password: string, slug: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase.rpc('master_delete_list', {
        p_password: password,
        p_slug: slug,
      });
      if (error) unwrapRpcError(error);
      return;
    }

    const db = loadLocalDB();
    assertLocalMasterAdmin(db, password);
    const list = db.lists.find((l) => l.slug.toLowerCase() === slug.trim().toLowerCase());
    if (!list) throw new Error('Lista no encontrada.');

    db.lists = db.lists.filter((l) => l.id !== list.id);
    db.participants = db.participants.filter((p) => p.list_id !== list.id);
    db.exclusions = db.exclusions.filter((e) => e.list_id !== list.id);
    db.assignments = db.assignments.filter((a) => a.list_id !== list.id);
    db.emergency_logs = db.emergency_logs.filter((a) => a.list_id !== list.id);
    saveLocalDB(db);
  },

  // ---------------- PROTOCOLO DE EMERGENCIA / RIESGO DEL EVENTO ----------------

  async masterActivateEmergencyReveal(
    password: string,
    slug: string,
    reason: string,
    targetGiverId: string | null = null
  ): Promise<EmergencyRevealResult> {
    if (supabase) {
      const { data, error } = await supabase.rpc('master_activate_emergency_reveal', {
        p_password: password,
        p_slug: slug,
        p_reason: reason,
        p_target_giver_id: targetGiverId,
      });
      if (error) unwrapRpcError(error);
      return data as EmergencyRevealResult;
    }

    const db = loadLocalDB();
    const cfg = assertLocalMasterAdmin(db, password);
    if (reason.trim().length < 10) {
      throw new Error('Debes explicar el motivo de riesgo para el evento (mínimo 10 caracteres).');
    }

    const list = db.lists.find((l) => l.slug.toLowerCase() === slug.trim().toLowerCase());
    if (!list) throw new Error('Lista no encontrada.');
    if (list.status !== 'drawn') {
      throw new Error('Esta lista aún no ha realizado el sorteo.');
    }

    let targetName: string | null = null;
    if (targetGiverId) {
      const target = db.participants.find(
        (p) => p.id === targetGiverId && p.list_id === list.id
      );
      if (!target) throw new Error('Participante no encontrado en esta lista.');
      targetName = target.full_name;
    }

    const now = new Date().toISOString();
    const scope: 'single' | 'all' = targetGiverId ? 'single' : 'all';

    db.emergency_logs.push({
      id: randomId(),
      list_id: list.id,
      admin_name: cfg.admin_name,
      reason: reason.trim(),
      scope,
      target_participant_name: targetName,
      activated_at: now,
    });
    saveLocalDB(db);

    const byId = new Map(
      db.participants.filter((p) => p.list_id === list.id).map((p) => [p.id, p])
    );

    const assignments = db.assignments
      .filter((a) => a.list_id === list.id && (!targetGiverId || a.giver_id === targetGiverId))
      .map((a) => {
        const g = byId.get(a.giver_id)!;
        const r = byId.get(a.receiver_id)!;
        return {
          giver_id: g.id,
          giver_name: g.full_name,
          giver_household: g.household,
          receiver_id: r.id,
          receiver_name: r.full_name,
          receiver_household: r.household,
        };
      })
      .sort((a, b) => a.giver_name.localeCompare(b.giver_name));

    return {
      scope,
      reason: reason.trim(),
      activated_at: now,
      assignments,
    };
  },
};
