export type TripStatus = "active" | "closed";

export type MemberRole = "admin" | "member";

export type TravelMode =
  | "car"
  | "bus"
  | "train"
  | "flight"
  | "bike"
  | "walking"
  | "none";

export type ExpenseCategory =
  | "stay"
  | "food"
  | "transport"
  | "activities"
  | "shopping"
  | "other";

export type SplitType = "equal" | "exact";

export interface Trip {
  id: string;
  name: string;
  origin: string;
  destination: string;
  start_date: string; // ISO date string YYYY-MM-DD
  end_date: string; // ISO date string YYYY-MM-DD
  base_currency: string;
  join_code: string;
  status: TripStatus;
  is_demo: boolean;
  created_by: string | null;
  created_at: string;
}

export interface TripMember {
  id: string;
  trip_id: string;
  user_id: string | null;
  display_name: string;
  role: MemberRole;
  joined_at: string;
  left_at: string | null;
  is_active: boolean;
}

export interface RouteStop {
  id: string;
  trip_id: string;
  order_index: number;
  location_name: string;
  arrival_time: string | null;
  departure_time: string | null;
  stay_duration_mins: number | null;
  travel_mode_to_next: TravelMode;
  notes: string | null;
}

export interface Expense {
  id: string;
  trip_id: string;
  title: string;
  amount_paise: number;
  category: ExpenseCategory;
  expense_date: string;
  is_fixed_upfront: boolean;
  paid_by_member_id: string;
  split_type: SplitType;
  created_by: string | null;
  created_at: string;
}

export interface ExpenseSplit {
  id: string;
  expense_id: string;
  member_id: string;
  owed_amount_paise: number;
}
