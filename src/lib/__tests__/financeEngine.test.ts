import { describe, expect, it } from "vitest";
import {
  calculateEqualSplit,
  calculateMemberBalances,
  computeTripAnalytics,
  formatPaise,
  getEligibleMembers,
  isMemberEligibleAtDate,
  simplifyDebts,
  toPaise,
  validateExactSplits,
} from "@/lib/financeEngine";
import {
  DEMO_EXPENSE_SPLITS,
  DEMO_EXPENSES,
  DEMO_MEMBERS,
} from "@/lib/demoSeedData";
import type { Expense, ExpenseSplit, TripMember } from "@/types/database";

function makeMember(
  id: string,
  displayName: string,
  joinedAt: string,
  leftAt: string | null = null
): TripMember {
  return {
    id,
    trip_id: "trip-1",
    user_id: null,
    display_name: displayName,
    role: "member",
    joined_at: joinedAt,
    left_at: leftAt,
    is_active: leftAt === null,
  };
}

describe("financeEngine", () => {
  describe("integer paisa conversion and formatting", () => {
    it("converts major currency inputs deterministically to integer paise", () => {
      expect(toPaise(100)).toBe(10000);
      expect(toPaise(33.33)).toBe(3333);
      expect(toPaise(19.99)).toBe(1999);
      expect(toPaise(1.005)).toBe(101);
      expect(formatPaise(123456, "INR", "en-IN")).toContain("1,234.56");
      expect(formatPaise(-50000, "INR", "en-IN")).toMatch(/^-/);
    });
  });

  describe("PRD Section 5 Edge Case 1: Late joiner excluded from Days 1-3 unless Admin overrides", () => {
    const members = [
      makeMember("m1", "Aarav", "2026-12-10T06:00:00Z"),
      makeMember("m2", "Priya", "2026-12-10T06:00:00Z"),
      makeMember("m3", "Kavya (Day 4)", "2026-12-13T10:00:00Z"),
    ];

    it("excludes Day 4 joiner from Day 1, Day 2, and Day 3 expenses", () => {
      const day1Eligible = getEligibleMembers(members, "2026-12-10T14:00:00Z");
      const day3Eligible = getEligibleMembers(members, "2026-12-12T22:00:00Z");
      const day4Eligible = getEligibleMembers(members, "2026-12-13T12:00:00Z");

      expect(day1Eligible.map((m) => m.id)).toEqual(["m1", "m2"]);
      expect(day3Eligible.map((m) => m.id)).toEqual(["m1", "m2"]);
      expect(day4Eligible.map((m) => m.id)).toEqual(["m1", "m2", "m3"]);
    });

    it("allows Admin override to include late joiner on Day 2 and supports upfront fixed costs", () => {
      const overridden = getEligibleMembers(members, "2026-12-11T12:00:00Z", {
        overrideIncludeMemberIds: ["m3"],
      });
      expect(overridden.map((m) => m.id)).toEqual(["m1", "m2", "m3"]);

      const upfront = getEligibleMembers(members, "2026-12-10T08:00:00Z", {
        isFixedUpfront: true,
      });
      expect(upfront.map((m) => m.id)).toEqual(["m1", "m2", "m3"]);
    });
  });

  describe("PRD Section 5 Edge Case 2: Early leaver excluded from Day 4+ expenses", () => {
    const earlyLeaver = makeMember(
      "m-dev",
      "Dev",
      "2026-12-10T06:00:00Z",
      "2026-12-12T20:00:00Z"
    );

    it("includes member up to exact left_at timestamp and excludes afterwards", () => {
      expect(isMemberEligibleAtDate(earlyLeaver, "2026-12-12T18:00:00Z")).toBe(true);
      expect(isMemberEligibleAtDate(earlyLeaver, "2026-12-12T20:00:00Z")).toBe(true);
      expect(isMemberEligibleAtDate(earlyLeaver, "2026-12-13T09:00:00Z")).toBe(false);
    });
  });

  describe("PRD Section 5 Edge Case 3: Subset expense leaves unaffected members at 0 impact", () => {
    it("only impacts the 2 selected beneficiaries out of 5 trip members", () => {
      const members = [
        makeMember("m1", "A", "2026-12-10T00:00:00Z"),
        makeMember("m2", "B", "2026-12-10T00:00:00Z"),
        makeMember("m3", "C", "2026-12-10T00:00:00Z"),
        makeMember("m4", "D", "2026-12-10T00:00:00Z"),
        makeMember("m5", "E", "2026-12-10T00:00:00Z"),
      ];

      const shares = calculateEqualSplit(toPaise(500), ["m2", "m4"]);
      const expenses: Pick<Expense, "id" | "amount_paise" | "paid_by_member_id">[] = [
        { id: "e1", amount_paise: toPaise(500), paid_by_member_id: "m1" },
      ];
      const splits: Pick<ExpenseSplit, "expense_id" | "member_id" | "owed_amount_paise">[] =
        shares.map((s) => ({
          expense_id: "e1",
          member_id: s.memberId,
          owed_amount_paise: s.owedAmountPaise,
        }));

      const balances = calculateMemberBalances(members, expenses, splits);
      expect(balances.find((b) => b.memberId === "m1")?.netBalancePaise).toBe(50000);
      expect(balances.find((b) => b.memberId === "m2")?.netBalancePaise).toBe(-25000);
      expect(balances.find((b) => b.memberId === "m3")?.netBalancePaise).toBe(0);
      expect(balances.find((b) => b.memberId === "m4")?.netBalancePaise).toBe(-25000);
      expect(balances.find((b) => b.memberId === "m5")?.netBalancePaise).toBe(0);
    });
  });

  describe("PRD Section 5 Edge Case 4: Payer included in beneficiary list", () => {
    it("records payer consumption while cancelling self-debt cleanly", () => {
      const members = [
        makeMember("m1", "Aarav", "2026-12-10T00:00:00Z"),
        makeMember("m2", "Priya", "2026-12-10T00:00:00Z"),
        makeMember("m3", "Rohan", "2026-12-10T00:00:00Z"),
      ];

      // Aarav pays ₹300 split equally among Aarav, Priya, Rohan
      const shares = calculateEqualSplit(toPaise(300), ["m1", "m2", "m3"]);
      const expenses = [{ id: "e1", amount_paise: 30000, paid_by_member_id: "m1" }];
      const splits = shares.map((s) => ({
        expense_id: "e1",
        member_id: s.memberId,
        owed_amount_paise: s.owedAmountPaise,
      }));

      const balances = calculateMemberBalances(members, expenses, splits);
      const aarav = balances.find((b) => b.memberId === "m1");
      expect(aarav).toMatchObject({
        totalPaidPaise: 30000,
        totalConsumedPaise: 10000,
        netBalancePaise: 20000, // Owed ₹200 (never owes himself ₹100)
        status: "owed",
      });

      const settlements = simplifyDebts(balances);
      expect(settlements).toEqual([
        {
          fromMemberId: "m2",
          fromDisplayName: "Priya",
          toMemberId: "m1",
          toDisplayName: "Aarav",
          amountPaise: 10000,
        },
        {
          fromMemberId: "m3",
          fromDisplayName: "Rohan",
          toMemberId: "m1",
          toDisplayName: "Aarav",
          amountPaise: 10000,
        },
      ]);
    });
  });

  describe("PRD Section 5 Edge Case 5: Odd amount rounding (₹100 split 3 ways)", () => {
    it("splits ₹100.00 into ₹33.34, ₹33.33, ₹33.33 deterministically by member ID", () => {
      // Unsorted input order should still distribute remainder deterministically
      const shares = calculateEqualSplit(toPaise(100), ["m-c", "m-a", "m-b"]);

      expect(shares).toEqual([
        { memberId: "m-a", owedAmountPaise: 3334 },
        { memberId: "m-b", owedAmountPaise: 3333 },
        { memberId: "m-c", owedAmountPaise: 3333 },
      ]);

      const total = shares.reduce((sum, s) => sum + s.owedAmountPaise, 0);
      expect(total).toBe(10000);
    });

    it("validates exact splits must sum strictly to totalPaise", () => {
      const invalid = validateExactSplits(10000, [
        { memberId: "m1", amountPaise: 6000 },
        { memberId: "m2", amountPaise: 3999 },
      ]);
      expect(invalid.isValid).toBe(false);
      expect(invalid.deltaPaise).toBe(1);

      const valid = validateExactSplits(10000, [
        { memberId: "m1", amountPaise: 6001 },
        { memberId: "m2", amountPaise: 3999 },
      ]);
      expect(valid.isValid).toBe(true);
      expect(valid.deltaPaise).toBe(0);
    });
  });

  describe("PRD Section 5 Edge Case 6: Circular debt simplification", () => {
    it("simplifies A owes B 500, B owes C 500, C owes A 500 into 0 transactions", () => {
      const members = [
        makeMember("a", "A", "2026-12-10T00:00:00Z"),
        makeMember("b", "B", "2026-12-10T00:00:00Z"),
        makeMember("c", "C", "2026-12-10T00:00:00Z"),
      ];

      // B paid ₹500 for A; C paid ₹500 for B; A paid ₹500 for C
      const expenses = [
        { id: "e1", amount_paise: 50000, paid_by_member_id: "b" },
        { id: "e2", amount_paise: 50000, paid_by_member_id: "c" },
        { id: "e3", amount_paise: 50000, paid_by_member_id: "a" },
      ];
      const splits = [
        { expense_id: "e1", member_id: "a", owed_amount_paise: 50000 },
        { expense_id: "e2", member_id: "b", owed_amount_paise: 50000 },
        { expense_id: "e3", member_id: "c", owed_amount_paise: 50000 },
      ];

      const balances = calculateMemberBalances(members, expenses, splits);
      expect(balances.every((b) => b.netBalancePaise === 0 && b.status === "settled")).toBe(
        true
      );
      expect(simplifyDebts(balances)).toEqual([]);
    });

    it("reduces multi-party chain debts into minimal transfers (at most M - 1)", () => {
      const members = [
        makeMember("a", "A", "2026-12-10T00:00:00Z"),
        makeMember("b", "B", "2026-12-10T00:00:00Z"),
        makeMember("c", "C", "2026-12-10T00:00:00Z"),
        makeMember("d", "D", "2026-12-10T00:00:00Z"),
      ];

      // A owes 700, B owes 300, C is owed 400, D is owed 600
      const balances = calculateMemberBalances(
        members,
        [
          { id: "e1", amount_paise: 40000, paid_by_member_id: "c" },
          { id: "e2", amount_paise: 60000, paid_by_member_id: "d" },
        ],
        [
          { expense_id: "e1", member_id: "a", owed_amount_paise: 40000 },
          { expense_id: "e2", member_id: "a", owed_amount_paise: 30000 },
          { expense_id: "e2", member_id: "b", owed_amount_paise: 30000 },
        ]
      );

      const settlements = simplifyDebts(balances);
      expect(settlements.length).toBeLessThanOrEqual(members.length - 1);
      const totalSettled = settlements.reduce((sum, t) => sum + t.amountPaise, 0);
      expect(totalSettled).toBe(100000);
    });
  });

  describe("Rajasthan Demo Trip dataset consistency", () => {
    it("balances the seeded Rajasthan Demo Trip with zero ledger drift", () => {
      const analytics = computeTripAnalytics(
        DEMO_MEMBERS,
        DEMO_EXPENSES,
        DEMO_EXPENSE_SPLITS
      );

      expect(analytics.totalSpendPaise).toBe(3900000); // ₹39,000.00
      const netSum = analytics.memberBalances.reduce(
        (sum, b) => sum + b.netBalancePaise,
        0
      );
      expect(netSum).toBe(0);
      expect(analytics.settlements.length).toBeLessThanOrEqual(
        DEMO_MEMBERS.length - 1
      );
      expect(analytics.settlements.length).toBeGreaterThan(0);
    });
  });
});
