import type {
  Expense,
  ExpenseSplit,
  RouteStop,
  Trip,
  TripMember,
} from "@/types/database";

export const DEMO_TRIP_ID = "11111111-1111-4111-8111-111111111111";
export const DEMO_JOIN_CODE = "RAJ2026";

export const DEMO_MEMBER_IDS = {
  aarav: "22222222-2222-4222-8222-222222222201",
  priya: "22222222-2222-4222-8222-222222222202",
  rohan: "22222222-2222-4222-8222-222222222203",
  kavya: "22222222-2222-4222-8222-222222222204", // Late joiner (Day 4, Pushkar)
  dev: "22222222-2222-4222-8222-222222222205", // Early leaver (Day 3, Ajmer)
} as const;

export const DEMO_TRIP: Trip = {
  id: DEMO_TRIP_ID,
  name: "Rajasthan Winter Circuit",
  origin: "Delhi",
  destination: "Udaipur",
  start_date: "2026-12-10",
  end_date: "2026-12-16",
  base_currency: "INR",
  join_code: DEMO_JOIN_CODE,
  status: "active",
  is_demo: true,
  created_by: null,
  created_at: "2026-12-01T09:00:00Z",
};

export const DEMO_MEMBERS: TripMember[] = [
  {
    id: DEMO_MEMBER_IDS.aarav,
    trip_id: DEMO_TRIP_ID,
    user_id: null,
    display_name: "Aarav Mehta",
    role: "admin",
    joined_at: "2026-12-10T06:00:00Z",
    left_at: null,
    is_active: true,
  },
  {
    id: DEMO_MEMBER_IDS.priya,
    trip_id: DEMO_TRIP_ID,
    user_id: null,
    display_name: "Priya Sharma",
    role: "member",
    joined_at: "2026-12-10T06:00:00Z",
    left_at: null,
    is_active: true,
  },
  {
    id: DEMO_MEMBER_IDS.rohan,
    trip_id: DEMO_TRIP_ID,
    user_id: null,
    display_name: "Rohan Verma",
    role: "member",
    joined_at: "2026-12-10T06:00:00Z",
    left_at: null,
    is_active: true,
  },
  {
    id: DEMO_MEMBER_IDS.kavya,
    trip_id: DEMO_TRIP_ID,
    user_id: null,
    display_name: "Kavya Nair (Late Joiner)",
    role: "member",
    joined_at: "2026-12-13T10:00:00Z",
    left_at: null,
    is_active: true,
  },
  {
    id: DEMO_MEMBER_IDS.dev,
    trip_id: DEMO_TRIP_ID,
    user_id: null,
    display_name: "Dev Kapoor (Left Early)",
    role: "member",
    joined_at: "2026-12-10T06:00:00Z",
    left_at: "2026-12-12T20:00:00Z",
    is_active: false,
  },
];

export const DEMO_ROUTE_STOPS: RouteStop[] = [
  {
    id: "33333333-3333-4333-8333-333333333300",
    trip_id: DEMO_TRIP_ID,
    order_index: 0,
    location_name: "Delhi",
    arrival_time: null,
    departure_time: "2026-12-10T07:00:00Z",
    stay_duration_mins: 60,
    travel_mode_to_next: "car",
    notes: "Pickup at India Gate; NH-48 highway drive to Jaipur.",
  },
  {
    id: "33333333-3333-4333-8333-333333333301",
    trip_id: DEMO_TRIP_ID,
    order_index: 1,
    location_name: "Jaipur",
    arrival_time: "2026-12-10T12:30:00Z",
    departure_time: "2026-12-12T08:30:00Z",
    stay_duration_mins: 2640,
    travel_mode_to_next: "train",
    notes: "Amber Fort, Hawa Mahal & Chokhi Dhani traditional dinner.",
  },
  {
    id: "33333333-3333-4333-8333-333333333302",
    trip_id: DEMO_TRIP_ID,
    order_index: 2,
    location_name: "Ajmer",
    arrival_time: "2026-12-12T11:00:00Z",
    departure_time: "2026-12-12T18:30:00Z",
    stay_duration_mins: 450,
    travel_mode_to_next: "bus",
    notes: "Dargah Sharif & Ana Sagar Lake; Dev catches evening train home.",
  },
  {
    id: "33333333-3333-4333-8333-333333333303",
    trip_id: DEMO_TRIP_ID,
    order_index: 3,
    location_name: "Pushkar",
    arrival_time: "2026-12-12T19:30:00Z",
    departure_time: "2026-12-14T09:30:00Z",
    stay_duration_mins: 2280,
    travel_mode_to_next: "car",
    notes: "Kavya joins Day 4 morning; Brahma Temple, sunset ghats & desert jeep.",
  },
  {
    id: "33333333-3333-4333-8333-333333333304",
    trip_id: DEMO_TRIP_ID,
    order_index: 4,
    location_name: "Udaipur",
    arrival_time: "2026-12-14T15:30:00Z",
    departure_time: "2026-12-16T18:00:00Z",
    stay_duration_mins: 3030,
    travel_mode_to_next: "none",
    notes: "City Palace, Lake Pichola boat ride & farewell rooftop dinner.",
  },
];

export const DEMO_EXPENSES: Expense[] = [
  {
    id: "44444444-4444-4444-8444-444444444401",
    trip_id: DEMO_TRIP_ID,
    title: "Jaipur Heritage Haveli (2 Nights Upfront)",
    amount_paise: 1200000, // ₹12,000.00
    category: "stay",
    expense_date: "2026-12-10T09:00:00Z",
    is_fixed_upfront: true,
    paid_by_member_id: DEMO_MEMBER_IDS.aarav,
    split_type: "equal",
    created_by: null,
    created_at: "2026-12-10T09:05:00Z",
  },
  {
    id: "44444444-4444-4444-8444-444444444402",
    trip_id: DEMO_TRIP_ID,
    title: "Delhi to Jaipur Innova Cab & Highway Tolls",
    amount_paise: 460000, // ₹4,600.00
    category: "transport",
    expense_date: "2026-12-10T13:00:00Z",
    is_fixed_upfront: false,
    paid_by_member_id: DEMO_MEMBER_IDS.rohan,
    split_type: "equal",
    created_by: null,
    created_at: "2026-12-10T13:10:00Z",
  },
  {
    id: "44444444-4444-4444-8444-444444444403",
    trip_id: DEMO_TRIP_ID,
    title: "Chokhi Dhani Rajasthani Thali Dinner",
    amount_paise: 320000, // ₹3,200.00
    category: "food",
    expense_date: "2026-12-11T20:30:00Z",
    is_fixed_upfront: false,
    paid_by_member_id: DEMO_MEMBER_IDS.priya,
    split_type: "equal",
    created_by: null,
    created_at: "2026-12-11T20:45:00Z",
  },
  {
    id: "44444444-4444-4444-8444-444444444404",
    trip_id: DEMO_TRIP_ID,
    title: "Ajmer Kachori Breakfast & First-Aid Kit",
    amount_paise: 100000, // ₹1,000.00
    category: "other",
    expense_date: "2026-12-12T12:00:00Z",
    is_fixed_upfront: false,
    paid_by_member_id: DEMO_MEMBER_IDS.dev,
    split_type: "equal",
    created_by: null,
    created_at: "2026-12-12T12:15:00Z",
  },
  {
    id: "44444444-4444-4444-8444-444444444405",
    trip_id: DEMO_TRIP_ID,
    title: "Pushkar Desert Jeep Safari & Sunset Cafe",
    amount_paise: 500000, // ₹5,000.00
    category: "activities",
    expense_date: "2026-12-13T16:30:00Z",
    is_fixed_upfront: false,
    paid_by_member_id: DEMO_MEMBER_IDS.kavya,
    split_type: "equal",
    created_by: null,
    created_at: "2026-12-13T17:00:00Z",
  },
  {
    id: "44444444-4444-4444-8444-444444444406",
    trip_id: DEMO_TRIP_ID,
    title: "Pushkar to Udaipur Cab Transfer",
    amount_paise: 650000, // ₹6,500.00
    category: "transport",
    expense_date: "2026-12-14T11:00:00Z",
    is_fixed_upfront: false,
    paid_by_member_id: DEMO_MEMBER_IDS.aarav,
    split_type: "equal",
    created_by: null,
    created_at: "2026-12-14T11:30:00Z",
  },
  {
    id: "44444444-4444-4444-8444-444444444407",
    trip_id: DEMO_TRIP_ID,
    title: "Lake Pichola Boat Ride (3-Person Subset)",
    amount_paise: 250000, // ₹2,500.00 -> 83334 + 83333 + 83333
    category: "activities",
    expense_date: "2026-12-15T17:30:00Z",
    is_fixed_upfront: false,
    paid_by_member_id: DEMO_MEMBER_IDS.priya,
    split_type: "equal",
    created_by: null,
    created_at: "2026-12-15T17:45:00Z",
  },
  {
    id: "44444444-4444-4444-8444-444444444408",
    trip_id: DEMO_TRIP_ID,
    title: "Udaipur Handicrafts & Bapu Bazaar Souvenirs",
    amount_paise: 420000, // ₹4,200.00 (exact split)
    category: "shopping",
    expense_date: "2026-12-15T20:30:00Z",
    is_fixed_upfront: false,
    paid_by_member_id: DEMO_MEMBER_IDS.rohan,
    split_type: "exact",
    created_by: null,
    created_at: "2026-12-15T21:00:00Z",
  },
];

export const DEMO_EXPENSE_SPLITS: ExpenseSplit[] = [
  // Expense 1: Jaipur Heritage Haveli (1,200,000 / 4 Day-1 members = 300,000 each)
  {
    id: "55555555-5555-4555-8555-555555555001",
    expense_id: "44444444-4444-4444-8444-444444444401",
    member_id: DEMO_MEMBER_IDS.aarav,
    owed_amount_paise: 300000,
  },
  {
    id: "55555555-5555-4555-8555-555555555002",
    expense_id: "44444444-4444-4444-8444-444444444401",
    member_id: DEMO_MEMBER_IDS.priya,
    owed_amount_paise: 300000,
  },
  {
    id: "55555555-5555-4555-8555-555555555003",
    expense_id: "44444444-4444-4444-8444-444444444401",
    member_id: DEMO_MEMBER_IDS.rohan,
    owed_amount_paise: 300000,
  },
  {
    id: "55555555-5555-4555-8555-555555555004",
    expense_id: "44444444-4444-4444-8444-444444444401",
    member_id: DEMO_MEMBER_IDS.dev,
    owed_amount_paise: 300000,
  },

  // Expense 2: Delhi-Jaipur Cab (460,000 / 4 = 115,000 each)
  {
    id: "55555555-5555-4555-8555-555555555005",
    expense_id: "44444444-4444-4444-8444-444444444402",
    member_id: DEMO_MEMBER_IDS.aarav,
    owed_amount_paise: 115000,
  },
  {
    id: "55555555-5555-4555-8555-555555555006",
    expense_id: "44444444-4444-4444-8444-444444444402",
    member_id: DEMO_MEMBER_IDS.priya,
    owed_amount_paise: 115000,
  },
  {
    id: "55555555-5555-4555-8555-555555555007",
    expense_id: "44444444-4444-4444-8444-444444444402",
    member_id: DEMO_MEMBER_IDS.rohan,
    owed_amount_paise: 115000,
  },
  {
    id: "55555555-5555-4555-8555-555555555008",
    expense_id: "44444444-4444-4444-8444-444444444402",
    member_id: DEMO_MEMBER_IDS.dev,
    owed_amount_paise: 115000,
  },

  // Expense 3: Chokhi Dhani Dinner (320,000 / 4 = 80,000 each)
  {
    id: "55555555-5555-4555-8555-555555555009",
    expense_id: "44444444-4444-4444-8444-444444444403",
    member_id: DEMO_MEMBER_IDS.aarav,
    owed_amount_paise: 80000,
  },
  {
    id: "55555555-5555-4555-8555-555555555010",
    expense_id: "44444444-4444-4444-8444-444444444403",
    member_id: DEMO_MEMBER_IDS.priya,
    owed_amount_paise: 80000,
  },
  {
    id: "55555555-5555-4555-8555-555555555011",
    expense_id: "44444444-4444-4444-8444-444444444403",
    member_id: DEMO_MEMBER_IDS.rohan,
    owed_amount_paise: 80000,
  },
  {
    id: "55555555-5555-4555-8555-555555555012",
    expense_id: "44444444-4444-4444-8444-444444444403",
    member_id: DEMO_MEMBER_IDS.dev,
    owed_amount_paise: 80000,
  },

  // Expense 4: Ajmer Breakfast & First-Aid (100,000 / 4 = 25,000 each)
  {
    id: "55555555-5555-4555-8555-555555555013",
    expense_id: "44444444-4444-4444-8444-444444444404",
    member_id: DEMO_MEMBER_IDS.aarav,
    owed_amount_paise: 25000,
  },
  {
    id: "55555555-5555-4555-8555-555555555014",
    expense_id: "44444444-4444-4444-8444-444444444404",
    member_id: DEMO_MEMBER_IDS.priya,
    owed_amount_paise: 25000,
  },
  {
    id: "55555555-5555-4555-8555-555555555015",
    expense_id: "44444444-4444-4444-8444-444444444404",
    member_id: DEMO_MEMBER_IDS.rohan,
    owed_amount_paise: 25000,
  },
  {
    id: "55555555-5555-4555-8555-555555555016",
    expense_id: "44444444-4444-4444-8444-444444444404",
    member_id: DEMO_MEMBER_IDS.dev,
    owed_amount_paise: 25000,
  },

  // Expense 5: Pushkar Desert Jeep Safari (500,000 / 4 Day-4 members, Dev excluded = 125,000 each)
  {
    id: "55555555-5555-4555-8555-555555555017",
    expense_id: "44444444-4444-4444-8444-444444444405",
    member_id: DEMO_MEMBER_IDS.aarav,
    owed_amount_paise: 125000,
  },
  {
    id: "55555555-5555-4555-8555-555555555018",
    expense_id: "44444444-4444-4444-8444-444444444405",
    member_id: DEMO_MEMBER_IDS.priya,
    owed_amount_paise: 125000,
  },
  {
    id: "55555555-5555-4555-8555-555555555019",
    expense_id: "44444444-4444-4444-8444-444444444405",
    member_id: DEMO_MEMBER_IDS.rohan,
    owed_amount_paise: 125000,
  },
  {
    id: "55555555-5555-4555-8555-555555555020",
    expense_id: "44444444-4444-4444-8444-444444444405",
    member_id: DEMO_MEMBER_IDS.kavya,
    owed_amount_paise: 125000,
  },

  // Expense 6: Pushkar-Udaipur Cab (650,000 / 4 = 162,500 each)
  {
    id: "55555555-5555-4555-8555-555555555021",
    expense_id: "44444444-4444-4444-8444-444444444406",
    member_id: DEMO_MEMBER_IDS.aarav,
    owed_amount_paise: 162500,
  },
  {
    id: "55555555-5555-4555-8555-555555555022",
    expense_id: "44444444-4444-4444-8444-444444444406",
    member_id: DEMO_MEMBER_IDS.priya,
    owed_amount_paise: 162500,
  },
  {
    id: "55555555-5555-4555-8555-555555555023",
    expense_id: "44444444-4444-4444-8444-444444444406",
    member_id: DEMO_MEMBER_IDS.rohan,
    owed_amount_paise: 162500,
  },
  {
    id: "55555555-5555-4555-8555-555555555024",
    expense_id: "44444444-4444-4444-8444-444444444406",
    member_id: DEMO_MEMBER_IDS.kavya,
    owed_amount_paise: 162500,
  },

  // Expense 7: Lake Pichola Boat Ride (250,000 / 3 subset = 83,334 + 83,333 + 83,333)
  {
    id: "55555555-5555-4555-8555-555555555025",
    expense_id: "44444444-4444-4444-8444-444444444407",
    member_id: DEMO_MEMBER_IDS.aarav,
    owed_amount_paise: 83334,
  },
  {
    id: "55555555-5555-4555-8555-555555555026",
    expense_id: "44444444-4444-4444-8444-444444444407",
    member_id: DEMO_MEMBER_IDS.priya,
    owed_amount_paise: 83333,
  },
  {
    id: "55555555-5555-4555-8555-555555555027",
    expense_id: "44444444-4444-4444-8444-444444444407",
    member_id: DEMO_MEMBER_IDS.kavya,
    owed_amount_paise: 83333,
  },

  // Expense 8: Udaipur Souvenirs (420,000 exact split)
  {
    id: "55555555-5555-4555-8555-555555555028",
    expense_id: "44444444-4444-4444-8444-444444444408",
    member_id: DEMO_MEMBER_IDS.aarav,
    owed_amount_paise: 100000,
  },
  {
    id: "55555555-5555-4555-8555-555555555029",
    expense_id: "44444444-4444-4444-8444-444444444408",
    member_id: DEMO_MEMBER_IDS.priya,
    owed_amount_paise: 120000,
  },
  {
    id: "55555555-5555-4555-8555-555555555030",
    expense_id: "44444444-4444-4444-8444-444444444408",
    member_id: DEMO_MEMBER_IDS.rohan,
    owed_amount_paise: 90000,
  },
  {
    id: "55555555-5555-4555-8555-555555555031",
    expense_id: "44444444-4444-4444-8444-444444444408",
    member_id: DEMO_MEMBER_IDS.kavya,
    owed_amount_paise: 110000,
  },
];
