import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listCashiers,
  createCashier,
  updateCashier,
  getCashierSummary,
  getCashierLedger,
  CashierLedgerTransactionType,
  listEligibleUsers,
  addCashierFunds,
  recordCashHandover
} from "./api";

const cashierKeys = {
  all: ["cashiers"] as const,
  lists: () => [...cashierKeys.all, "list"] as const,
  list: (params?: { plantId?: string }) => [...cashierKeys.lists(), params] as const,
  details: () => [...cashierKeys.all, "detail"] as const,
  detail: (id: string) => [...cashierKeys.details(), id] as const,
  summary: (id: string) => [...cashierKeys.detail(id), "summary"] as const,
  ledger: (id: string, params?: any) => [...cashierKeys.detail(id), "ledger", params] as const
};

export const useCashiers = (params?: { plantId?: string }) =>
  useQuery({
    queryKey: cashierKeys.list(params),
    queryFn: () => listCashiers(params),
    staleTime: 30_000,
    refetchOnWindowFocus: false
  });

export const useCreateCashier = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createCashier,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cashierKeys.lists() });
    }
  });
};

export const useUpdateCashier = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { isActive: boolean } }) =>
      updateCashier(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: cashierKeys.lists() });
      queryClient.invalidateQueries({ queryKey: cashierKeys.detail(variables.id) });
    }
  });
};

export const useCashierSummary = (id: string) =>
  useQuery({
    queryKey: cashierKeys.summary(id),
    queryFn: () => getCashierSummary(id),
    enabled: Boolean(id),
    staleTime: 15_000
  });

export const useCashierLedger = (
  id: string,
  params?: {
    page?: number;
    pageSize?: number;
    transactionType?: CashierLedgerTransactionType;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
  }
) =>
  useQuery({
    queryKey: cashierKeys.ledger(id, params),
    queryFn: () => getCashierLedger(id, params),
    enabled: Boolean(id),
    staleTime: 15_000,
    refetchOnWindowFocus: false
  });

export const useEligibleUsers = (plantId?: string) =>
  useQuery({
    queryKey: ["cashiers", "eligible-users", plantId],
    queryFn: () => listEligibleUsers(plantId),
    staleTime: 60_000,
    refetchOnWindowFocus: false
  });

export const useAddCashierFunds = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ cashierId, payload }: Parameters<typeof addCashierFunds> extends [string, infer P]
      ? { cashierId: string; payload: P }
      : never) => addCashierFunds(cashierId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: cashierKeys.lists() });
      queryClient.invalidateQueries({ queryKey: cashierKeys.detail(variables.cashierId) });
    }
  });
};

export const useRecordCashHandover = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: recordCashHandover,
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: cashierKeys.lists() });
      queryClient.invalidateQueries({ queryKey: cashierKeys.detail(variables.cashierId) });
    }
  });
};
