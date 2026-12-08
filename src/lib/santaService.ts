import { supabase, isSupabaseConfigured } from './supabase';
import { generateSecretSantaAssignments } from './matching';
import type {
  AdminDashboardData,
  CreateListInput,
  DessertProfile,
  EmergencyAuditLog,
  EmergencyRevealResult,
  GiftProfile,
  ParticipantSelfData,
  PublicListDetail,
  RegisterParticipantInput,
  RegistrationResult,
  RevealResult,
  SantaExclusion,
  SantaListSummary,
  ThemeColor,
} from '../types/santa';

// ============================================================================
// LOCAL DEMO PERSISTENCE (used automatically when Supabase .env is not set)
// ============================================================================

const LOCAL_STORAGE_KEY = 'secret_santa_navidad_v2';

interface LocalAdminConfig {
  admin_name: string;
  password: string;
  created_at: string;
}

interface LocalListRecord extends Omit<SantaListSummary, 'participant_count' | 'emergency_count'> {}

interface LocalParticipantRecord {
  id: string;
  list_id: string;
  full_name: string;
  household: string;
  contact: string;
  access_token: string;
  pin_code: string;
  gift_profile: GiftProfile;
  dessert_profile: DessertProfile;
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
    .map((p) => ({
      id: p.id,
      full_name: p.full_name,
      household: p.household,
      contact: p.contact,
      pin_code: p.pin_code,
      access_token: p.access_token,
      has_revealed: p.has_revealed,
      gift_completed: Boolean(p.gift_profile && Object.keys(p.gift_profile).length > 0),
      dessert_completed: Boolean(p.dessert_profile && Object.keys(p.dessert_profile).length > 0),
      created_at: p.created_at,
    }));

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

  // ---------------- FAMILY / PARTICIPANT ACCESS (SCOPED TO 1 LIST) ----------------

  async getListPublic(slug: string): Promise<PublicListDetail> {
    if (supabase) {
      const { data, error } = await supabase.rpc('get_santa_list_public', {
        p_slug: slug,
      });
      if (error) unwrapRpcError(error);
      return data as PublicListDetail;
    }

    const db = loadLocalDB();
    const list = db.lists.find((l) => l.slug.toLowerCase() === slug.trim().toLowerCase());
    if (!list) {
      throw new Error('No encontramos ninguna lista familiar con ese código.');
    }

    const participants = db.participants
      .filter((p) => p.list_id === list.id)
      .map((p) => ({
        id: p.id,
        full_name: p.full_name,
        household: p.household,
        has_revealed: p.has_revealed,
        gift_completed: Boolean(p.gift_profile && Object.keys(p.gift_profile).length > 0),
        dessert_completed: Boolean(p.dessert_profile && Object.keys(p.dessert_profile).length > 0),
        created_at: p.created_at,
      }));

    return {
      list: toSummary(list, db),
      participants,
    };
  },

  async registerParticipant(input: RegisterParticipantInput): Promise<RegistrationResult> {
    if (supabase) {
      const baseParams = {
        p_slug: input.slug,
        p_full_name: input.full_name,
        p_household: input.household,
        p_contact: input.contact,
        p_gift_profile: input.gift_profile,
        p_dessert_profile: input.dessert_profile,
      };

      if (input.same_household_as_id) {
        const { data, error } = await supabase.rpc('register_participant', {
          ...baseParams,
          p_same_household_as_id: input.same_household_as_id,
        });
        if (!error) return data as RegistrationResult;
        // Fallback to 6-param RPC if schema hasn't been updated with p_same_household_as_id yet
        if (!error.message?.includes('register_participant')) {
          unwrapRpcError(error);
        }
      }

      const { data, error } = await supabase.rpc('register_participant', baseParams);
      if (error) unwrapRpcError(error);
      return data as RegistrationResult;
    }

    const db = loadLocalDB();
    const list = db.lists.find(
      (l) => l.slug.toLowerCase() === input.slug.trim().toLowerCase()
    );
    if (!list) throw new Error('Lista familiar no encontrada.');
    if (list.status !== 'open') {
      throw new Error(
        'Esta lista ya realizó el sorteo. Contacta al administrador si necesitas unirte.'
      );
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

    const existingPins = new Set(
      db.participants.filter((p) => p.list_id === list.id).map((p) => p.pin_code)
    );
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
      gift_profile: input.gift_profile,
      dessert_profile: input.dessert_profile,
      has_revealed: false,
      created_at: now,
      updated_at: now,
    };

    db.participants.push(record);
    saveLocalDB(db);

    return {
      id: record.id,
      slug: list.slug,
      full_name: record.full_name,
      household: record.household,
      pin_code: record.pin_code,
      access_token: record.access_token,
    };
  },

  async getParticipantByAccess(slug: string, accessCode: string): Promise<ParticipantSelfData> {
    if (supabase) {
      const { data, error } = await supabase.rpc('get_participant_by_access', {
        p_slug: slug,
        p_access_code: accessCode,
      });
      if (error) unwrapRpcError(error);
      return data as ParticipantSelfData;
    }

    const db = loadLocalDB();
    const list = db.lists.find((l) => l.slug.toLowerCase() === slug.trim().toLowerCase());
    if (!list) throw new Error('Lista familiar no encontrada.');

    const code = accessCode.trim();
    const p = db.participants.find(
      (item) =>
        item.list_id === list.id &&
        (item.access_token === code || item.pin_code.toUpperCase() === code.toUpperCase())
    );
    if (!p) throw new Error('Código PIN o enlace personal inválido para esta lista.');

    return {
      list: {
        id: list.id,
        slug: list.slug,
        name: list.name,
        family_name: list.family_name,
        event_date: list.event_date,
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
        gift_profile: p.gift_profile,
        dessert_profile: p.dessert_profile,
        has_revealed: p.has_revealed,
      },
    };
  },

  async updateParticipantProfile(
    slug: string,
    accessCode: string,
    updates: {
      full_name: string;
      household: string;
      contact: string;
      gift_profile: GiftProfile;
      dessert_profile: DessertProfile;
    }
  ): Promise<void> {
    if (supabase) {
      const { error } = await supabase.rpc('update_participant_profile', {
        p_slug: slug,
        p_access_code: accessCode,
        p_full_name: updates.full_name,
        p_household: updates.household,
        p_contact: updates.contact,
        p_gift_profile: updates.gift_profile,
        p_dessert_profile: updates.dessert_profile,
      });
      if (error) unwrapRpcError(error);
      return;
    }

    const db = loadLocalDB();
    const list = db.lists.find((l) => l.slug.toLowerCase() === slug.trim().toLowerCase());
    if (!list) throw new Error('Lista no encontrada.');

    const code = accessCode.trim();
    const p = db.participants.find(
      (item) =>
        item.list_id === list.id &&
        (item.access_token === code || item.pin_code.toUpperCase() === code.toUpperCase())
    );
    if (!p) throw new Error('Código PIN o enlace inválido.');

    p.full_name = updates.full_name.trim() || p.full_name;
    p.household = updates.household.trim();
    p.contact = updates.contact.trim();
    p.gift_profile = updates.gift_profile;
    p.dessert_profile = updates.dessert_profile;
    p.updated_at = new Date().toISOString();
    saveLocalDB(db);
  },

  async revealSecretSanta(slug: string, accessCode: string): Promise<RevealResult> {
    if (supabase) {
      const { data, error } = await supabase.rpc('reveal_secret_santa', {
        p_slug: slug,
        p_access_code: accessCode,
      });
      if (error) unwrapRpcError(error);
      return data as RevealResult;
    }

    const db = loadLocalDB();
    const list = db.lists.find((l) => l.slug.toLowerCase() === slug.trim().toLowerCase());
    if (!list) throw new Error('Lista no encontrada.');

    const code = accessCode.trim();
    const giver = db.participants.find(
      (item) =>
        item.list_id === list.id &&
        (item.access_token === code || item.pin_code.toUpperCase() === code.toUpperCase())
    );
    if (!giver) throw new Error('Código PIN o enlace personal incorrecto.');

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
      throw new Error('No tienes asignación en este sorteo.');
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
        gift_profile: receiver.gift_profile,
        dessert_profile: receiver.dessert_profile,
      },
    };
  },

  // ---------------- MASTER ADMIN LIST MANAGEMENT ----------------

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
    if (supabase) {
      const { data, error } = await supabase.rpc('master_create_list', {
        p_password: password,
        p_name: input.name,
        p_family_name: input.family_name,
        p_description: input.description,
        p_event_date: input.event_date || null,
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

  async masterUpdateList(
    password: string,
    slug: string,
    updates: {
      name: string;
      family_name: string;
      description: string;
      event_date: string | null;
      budget_amount: number | null;
      budget_currency: string;
      prevent_same_household: boolean;
      theme_color: ThemeColor;
    }
  ): Promise<AdminDashboardData> {
    if (supabase) {
      const { data, error } = await supabase.rpc('master_update_list', {
        p_password: password,
        p_slug: slug,
        p_name: updates.name,
        p_family_name: updates.family_name,
        p_description: updates.description,
        p_event_date: updates.event_date || null,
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

  /**
   * Seeds 2 demo family lists in Local Demo Mode (only called from inside Admin Panel).
   */
  seedDemoFamiliesInAdmin(password: string): { slug1: string; slug2: string } {
    const db = loadLocalDB();
    assertLocalMasterAdmin(db, password);

    if (db.lists.some((l) => l.slug === 'familia-morales-navidad')) {
      return { slug1: 'familia-morales-navidad', slug2: 'primos-nochebuena-2026' };
    }

    const now = new Date().toISOString();
    const list1Id = randomId();
    const list2Id = randomId();

    db.lists.push(
      {
        id: list1Id,
        slug: 'familia-morales-navidad',
        name: 'Intercambio Nochebuena 2026',
        family_name: 'Familia Morales',
        description:
          'Cada quien trae el regalo envuelto y el postre favorito de su Amigo Secreto para compartir después de la cena.',
        event_date: '2026-12-24',
        budget_amount: 120000,
        budget_currency: 'COP',
        prevent_same_household: true,
        theme_color: 'pine',
        status: 'open',
        drawn_at: null,
        created_at: now,
      },
      {
        id: list2Id,
        slug: 'primos-nochebuena-2026',
        name: 'Amigo Secreto de Primos',
        family_name: 'Los Primos Rojas',
        description: 'Regalo divertido + postre individual para la novena del 20 de diciembre.',
        event_date: '2026-12-20',
        budget_amount: 60000,
        budget_currency: 'COP',
        prevent_same_household: false,
        theme_color: 'cranberry',
        status: 'open',
        drawn_at: null,
        created_at: now,
      }
    );

    const samplePeople: Array<{
      list_id: string;
      full_name: string;
      household: string;
      pin_code: string;
      gift_profile: GiftProfile;
      dessert_profile: DessertProfile;
    }> = [
      {
        list_id: list1Id,
        full_name: 'Camila Morales',
        household: 'Casa Camila y Mateo',
        pin_code: 'NOEL-CAM1',
        gift_profile: {
          categories: ['libros', 'hogar', 'gastronomia'],
          giftStyle: 'capricho',
          clothingSize: 'M',
          shoeSize: '38',
          favoriteColors: 'Verde oliva, beige y dorado',
          hobbiesAndClues:
            'Me encanta leer novelas históricas, el café de especialidad y las velas aromáticas.',
          wishlist: [
            { title: 'Prensa francesa pequeña o molinillo manual', link: '' },
            { title: 'Vela artesanal aroma vainilla y canela', link: '' },
          ],
          avoidGifts: 'Perfumes dulces fuertes ni adornos navideños grandes.',
        },
        dessert_profile: {
          flavors: ['cafe', 'chocolate', 'queso'],
          dessertTypes: ['torta', 'individual'],
          sweetnessLevel: 'equilibrado',
          dietaryRestrictions: ['sin_lactosa'],
          customAllergies: 'Prefiero postres deslactosados o con leche de almendras.',
          favoriteDrink: 'cafe',
          dreamDessert: 'Tiramisú clásico o cheesecake de frutos rojos deslactosado',
          avoidDesserts: 'Pasas o coco rallado.',
        },
      },
      {
        list_id: list1Id,
        full_name: 'Mateo Díaz',
        household: 'Casa Camila y Mateo',
        pin_code: 'NOEL-MAT2',
        gift_profile: {
          categories: ['tecnologia', 'juegos', 'deportes'],
          giftStyle: 'util',
          clothingSize: 'L',
          shoeSize: '42',
          favoriteColors: 'Azul marino, gris y negro',
          hobbiesAndClues:
            'Salgo a trotar los fines de semana y colecciono juegos de mesa rápidos.',
          wishlist: [
            { title: 'Juego de mesa Código Secreto o Azul', link: '' },
            { title: 'Termo deportivo de acero inoxidable', link: '' },
          ],
          avoidGifts: 'Corbatas o camisas formales.',
        },
        dessert_profile: {
          flavors: ['chocolate', 'vainilla_caramelo'],
          dessertTypes: ['galletas', 'frio'],
          sweetnessLevel: 'goloso',
          dietaryRestrictions: ['ninguna'],
          customAllergies: '',
          favoriteDrink: 'leche',
          dreamDessert: 'Brownie melcochudo con helado de vainilla y salsa de arequipe',
          avoidDesserts: 'Postres muy ácidos de limón.',
        },
      },
      {
        list_id: list1Id,
        full_name: 'Abuela Rosa',
        household: 'Casa Abuelos',
        pin_code: 'NOEL-ROS3',
        gift_profile: {
          categories: ['hogar', 'ropa', 'cuidado'],
          giftStyle: 'personalizado',
          clothingSize: 'M',
          shoeSize: '36',
          favoriteColors: 'Vino tinto, azul cielo y crema',
          hobbiesAndClues: 'Amo cuidar mis orquídeas, tejer y tomar té en las tardes.',
          wishlist: [
            { title: 'Pashmina suave en tono crema o vino', link: '' },
            { title: 'Taza bonita con infusor de té', link: '' },
          ],
          avoidGifts: 'Objetos muy pesados o tecnología complicada.',
        },
        dessert_profile: {
          flavors: ['frutas', 'navideno', 'tres_leches'],
          dessertTypes: ['tarta', 'torta'],
          sweetnessLevel: 'suave',
          dietaryRestrictions: ['sin_azucar'],
          customAllergies: 'Apto para controlar azúcar (endulzado con stevia o fruta natural).',
          favoriteDrink: 'te',
          dreamDessert: 'Pie de manzana tibio sin azúcar añadida o natilla suave',
          avoidDesserts: 'Chocolates muy empalagosos.',
        },
      },
      {
        list_id: list1Id,
        full_name: 'Tío Andrés',
        household: 'Casa Tío Andrés',
        pin_code: 'NOEL-AND4',
        gift_profile: {
          categories: ['gastronomia', 'ropa', 'experiencias'],
          giftStyle: 'util',
          clothingSize: 'XL',
          shoeSize: '43',
          favoriteColors: 'Verde bosque, café y negro',
          hobbiesAndClues: 'Fanático de los asados los domingos y del buen vino tinto.',
          wishlist: [
            { title: 'Delantal de lona para parrilla', link: '' },
            { title: 'Botella de vino Malbec o Carmenere', link: '' },
          ],
          avoidGifts: 'Libros largos (casi no tengo tiempo de leer).',
        },
        dessert_profile: {
          flavors: ['frutos_secos', 'chocolate', 'navideno'],
          dessertTypes: ['chocolates', 'torta'],
          sweetnessLevel: 'equilibrado',
          dietaryRestrictions: ['ninguna'],
          customAllergies: '',
          favoriteDrink: 'vino',
          dreamDessert: 'Turrón blando de almendra o torta de zanahoria con nueces',
          avoidDesserts: 'Gelatinas.',
        },
      },
    ];

    for (const p of samplePeople) {
      db.participants.push({
        id: randomId(),
        list_id: p.list_id,
        full_name: p.full_name,
        household: p.household,
        contact: '',
        access_token: randomToken(32),
        pin_code: p.pin_code,
        gift_profile: p.gift_profile,
        dessert_profile: p.dessert_profile,
        has_revealed: false,
        created_at: now,
        updated_at: now,
      });
    }

    saveLocalDB(db);
    return { slug1: 'familia-morales-navidad', slug2: 'primos-nochebuena-2026' };
  },
};
