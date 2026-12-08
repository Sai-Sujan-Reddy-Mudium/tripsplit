import type {
  Expense,
  ExpenseCategory,
  ExpenseSplit,
  MemberRole,
  RouteStop,
  SplitType,
  Trip,
  TripMember,
  TripStatus,
} from "@/types/database";

export interface ToastMessage {
  id: string;
  kind: "success" | "error" | "info";
  title: string;
  description?: string;
}

export interface NewExpenseInput {
  title: string;
  amount_paise: number;
  category: ExpenseCategory;
  expense_date: string;
  is_fixed_upfront: boolean;
  paid_by_member_id: string;
  split_type: SplitType;
  splits: Array<{ member_id: string; owed_amount_paise: number }>;
}

export interface TripStoreState {
  trip: Trip | null;
  members: TripMember[];
  routeStops: RouteStop[];
  expenses: Expense[];
  expenseSplits: ExpenseSplit[];
  activeMemberId: string | null;
  currentUserId: string | null;
  isLoading: boolean;
  isMutating: boolean;
  isOfflineDemo: boolean;
  error: string | null;
  toasts: ToastMessage[];

  pushToast: (toast: Omit<ToastMessage, "id">) => void;
  dismissToast: (id: string) => void;
  setActiveMemberId: (memberId: string | null) => void;
  resetStore: () => void;

  loadTrip: (tripId: string) => Promise<void>;
  subscribeToTrip: (tripId: string) => () => void;

  // FR-1: Member & Trip status actions
  addMember: (input: {
    display_name: string;
    role?: MemberRole;
    joined_at: string;
  }) => Promise<TripMember | null>;
  updateMemberRole: (memberId: string, role: MemberRole) => Promise<void>;
  markMemberLeft: (memberId: string, leftAt: string) => Promise<void>;
  reactivateMember: (memberId: string) => Promise<void>;
  updateTripStatus: (status: TripStatus) => Promise<void>;

  // FR-2: Route planner actions
  upsertRouteStops: (
    normalizedStops: RouteStop[],
    deletedStopIds?: string[]
  ) => Promise<boolean>;

  // FR-3 & FR-4: Expense actions
  addExpenseWithSplits: (input: NewExpenseInput) => Promise<Expense | null>;
  deleteExpense: (expenseId: string) => Promise<void>;
}

export type StoreSet = (
  partial:
    | Partial<TripStoreState>
    | ((state: TripStoreState) => Partial<TripStoreState>)
) => void;

export type StoreGet = () => TripStoreState;
