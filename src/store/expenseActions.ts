import { createClient } from "@/lib/supabase/client";
import { getErrorMessage } from "@/lib/supabase/helpers";
import {
  guardTripEditable,
  isRpcMissingError,
  sortExpenses,
  upsertById,
} from "@/store/storeHelpers";
import type { StoreGet, StoreSet, TripStoreState } from "@/store/types";
import type { Expense, ExpenseSplit } from "@/types/database";

type ExpenseActions = Pick<
  TripStoreState,
  "addExpenseWithSplits" | "deleteExpense"
>;

export function createExpenseActions(
  set: StoreSet,
  get: StoreGet
): ExpenseActions {
  return {
    addExpenseWithSplits: async (input) => {
      const state = get();
      if (!guardTripEditable(state) || !state.trip) return null;

      const expenseId = crypto.randomUUID();
      const nowIso = new Date().toISOString();

      const newExpense: Expense = {
        id: expenseId,
        trip_id: state.trip.id,
        title: input.title.trim(),
        amount_paise: input.amount_paise,
        category: input.category,
        expense_date: input.expense_date,
        is_fixed_upfront: input.is_fixed_upfront,
        paid_by_member_id: input.paid_by_member_id,
        split_type: input.split_type,
        created_by: state.currentUserId,
        created_at: nowIso,
      };

      const newSplits: ExpenseSplit[] = input.splits.map((s) => ({
        id: crypto.randomUUID(),
        expense_id: expenseId,
        member_id: s.member_id,
        owed_amount_paise: s.owed_amount_paise,
      }));

      if (state.isOfflineDemo) {
        set((prev) => ({
          expenses: sortExpenses([newExpense, ...prev.expenses]),
          expenseSplits: [...prev.expenseSplits, ...newSplits],
        }));
        get().pushToast({
          kind: "success",
          title: "Expense added",
          description: `${newExpense.title} logged to the ledger.`,
        });
        return newExpense;
      }

      set({ isMutating: true });
      try {
        const supabase = createClient();
        let insertedExpense: Expense | null = null;
        let persistedSplits: ExpenseSplit[] = newSplits;

        const { data: rpcExpense, error: rpcError } = await supabase.rpc(
          "create_expense_with_splits",
          {
            p_id: expenseId,
            p_trip_id: state.trip.id,
            p_title: newExpense.title,
            p_amount_paise: newExpense.amount_paise,
            p_category: newExpense.category,
            p_expense_date: newExpense.expense_date,
            p_is_fixed_upfront: newExpense.is_fixed_upfront,
            p_paid_by_member_id: newExpense.paid_by_member_id,
            p_split_type: newExpense.split_type,
            p_splits: newSplits.map((s) => ({
              id: s.id,
              member_id: s.member_id,
              owed_amount_paise: s.owed_amount_paise,
            })),
          }
        );

        if (!rpcError && rpcExpense) {
          insertedExpense = rpcExpense as Expense;
        } else if (rpcError && !isRpcMissingError(rpcError)) {
          throw rpcError;
        } else {
          // Fallback when migration 002 RPC is not yet deployed on remote DB
          const { data: fallbackExpense, error: expenseError } = await supabase
            .from("expenses")
            .insert(newExpense)
            .select("*")
            .single<Expense>();
          if (expenseError) throw expenseError;

          const { data: insertedSplits, error: splitsError } = await supabase
            .from("expense_splits")
            .insert(newSplits)
            .select("*");
          if (splitsError) {
            await supabase.from("expenses").delete().eq("id", expenseId);
            throw splitsError;
          }
          insertedExpense = fallbackExpense;
          if (insertedSplits) {
            persistedSplits = insertedSplits as ExpenseSplit[];
          }
        }

        if (!insertedExpense) {
          throw new Error("Expense creation returned empty result.");
        }

        set((prev) => ({
          expenses: sortExpenses(upsertById(prev.expenses, insertedExpense!)),
          expenseSplits: [
            ...prev.expenseSplits.filter((s) => s.expense_id !== expenseId),
            ...persistedSplits,
          ],
          isMutating: false,
        }));
        get().pushToast({
          kind: "success",
          title: "Expense added",
          description: `${insertedExpense.title} logged to the ledger.`,
        });
        return insertedExpense;
      } catch (err) {
        set({ isMutating: false });
        get().pushToast({
          kind: "error",
          title: "Could not save expense",
          description: getErrorMessage(err, "Expense submission failed."),
        });
        return null;
      }
    },

    deleteExpense: async (expenseId) => {
      const state = get();
      if (!guardTripEditable(state)) return;
      const target = state.expenses.find((e) => e.id === expenseId);
      if (!target) return;

      if (state.isOfflineDemo) {
        set((prev) => ({
          expenses: prev.expenses.filter((e) => e.id !== expenseId),
          expenseSplits: prev.expenseSplits.filter(
            (s) => s.expense_id !== expenseId
          ),
        }));
        get().pushToast({
          kind: "info",
          title: "Expense deleted",
          description: target.title,
        });
        return;
      }

      set({ isMutating: true });
      try {
        const supabase = createClient();
        const { error } = await supabase
          .from("expenses")
          .delete()
          .eq("id", expenseId);
        if (error) throw error;

        set((prev) => ({
          expenses: prev.expenses.filter((e) => e.id !== expenseId),
          expenseSplits: prev.expenseSplits.filter(
            (s) => s.expense_id !== expenseId
          ),
          isMutating: false,
        }));
        get().pushToast({
          kind: "info",
          title: "Expense deleted",
          description: target.title,
        });
      } catch (err) {
        set({ isMutating: false });
        get().pushToast({
          kind: "error",
          title: "Delete failed",
          description: getErrorMessage(err, "Could not delete expense."),
        });
      }
    },
  };
}
