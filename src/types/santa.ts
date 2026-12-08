export type ThemeColor = 'pine' | 'cranberry' | 'gold' | 'midnight';
export type ListStatus = 'open' | 'drawn';

export interface WishlistItem {
  title: string;
  link?: string;
}

export interface GiftProfile {
  categories: string[];
  giftStyle: string;
  clothingSize: string;
  shoeSize: string;
  favoriteColors: string;
  hobbiesAndClues: string;
  wishlist: WishlistItem[];
  avoidGifts: string;
}

export interface DessertProfile {
  flavors: string[];
  dessertTypes: string[];
  sweetnessLevel: 'suave' | 'equilibrado' | 'goloso';
  dietaryRestrictions: string[];
  customAllergies: string;
  favoriteDrink: string;
  dreamDessert: string;
  avoidDesserts: string;
}

export interface SantaListSummary {
  id: string;
  slug: string;
  name: string;
  family_name: string;
  description: string;
  event_date: string | null;
  budget_min: number | null;
  budget_amount: number | null;
  budget_currency: string;
  prevent_same_household: boolean;
  theme_color: ThemeColor;
  status: ListStatus;
  drawn_at: string | null;
  created_at: string;
  participant_count: number;
  emergency_count?: number;
}

export interface AdminParticipant {
  id: string;
  full_name: string;
  household: string;
  contact: string;
  pin_code: string;
  access_token: string;
  has_revealed: boolean;
  gift_completed: boolean;
  dessert_completed: boolean;
  profile_completed: boolean;
  created_at: string;
}

export interface CreatedParticipantKey {
  id: string;
  full_name: string;
  household: string;
  contact: string;
  pin_code: string;
  access_token: string;
}

export interface SantaExclusion {
  id: string;
  giver_id: string;
  excluded_receiver_id: string;
}

export interface EmergencyAuditLog {
  id: string;
  admin_name: string;
  reason: string;
  scope: 'single' | 'all';
  target_participant_name: string | null;
  activated_at: string;
}

export interface EmergencyAssignmentPair {
  giver_id: string;
  giver_name: string;
  giver_household: string;
  receiver_id: string;
  receiver_name: string;
  receiver_household: string;
}

export interface EmergencyRevealResult {
  scope: 'single' | 'all';
  reason: string;
  activated_at: string;
  assignments: EmergencyAssignmentPair[];
}

export interface AdminDashboardData {
  list: SantaListSummary;
  participants: AdminParticipant[];
  exclusions: SantaExclusion[];
  emergency_logs: EmergencyAuditLog[];
}

export interface ParticipantSelfData {
  list: {
    id: string;
    slug: string;
    name: string;
    family_name: string;
    description: string;
    event_date: string | null;
    budget_min: number | null;
    budget_amount: number | null;
    budget_currency: string;
    theme_color: ThemeColor;
    status: ListStatus;
    drawn_at: string | null;
  };
  participant: {
    id: string;
    full_name: string;
    household: string;
    contact: string;
    pin_code: string;
    access_token: string;
    gift_profile: GiftProfile;
    dessert_profile: DessertProfile;
    profile_completed: boolean;
    has_revealed: boolean;
  };
}

export interface RevealResult {
  drawn: boolean;
  list?: {
    slug: string;
    name: string;
    family_name: string;
    event_date: string | null;
    budget_min: number | null;
    budget_amount: number | null;
    budget_currency: string;
    theme_color: ThemeColor;
  };
  giver: {
    id: string;
    full_name: string;
    pin_code: string;
    access_token: string;
  };
  receiver: {
    id: string;
    full_name: string;
    household: string;
    gift_profile: GiftProfile;
    dessert_profile: DessertProfile;
    profile_completed: boolean;
  } | null;
}

export interface CreateListInput {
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

export interface AdminAddParticipantInput {
  full_name: string;
  household: string;
  contact: string;
  same_household_as_id?: string | null;
}
