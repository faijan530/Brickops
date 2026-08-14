import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listAdvanceSettlements,
  getAdvanceSettlementById,
  reverseAdvanceSettlement,
  ListAdvanceSettlementsParams
} from "@/services/api/advance-settlement";

export const useAdvanceSettlements = (params?: ListAdvanceSettlementsParams) =>
  useQuery({
    queryKey: ["advanceSettlements", params],
    queryFn: () => listAdvanceSettlements(params)
  });

export const useAdvanceSettlementById = (id?: string) =>
  useQuery({
    queryKey: ["advanceSettlement", id],
    queryFn: () => (id ? getAdvanceSettlementById(id) : null),
    enabled: Boolean(id)
  });

export const useReverseAdvanceSettlement = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => reverseAdvanceSettlement(id, { reason }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["advanceSettlements"] });
      void queryClient.invalidateQueries({ queryKey: ["vendorSummary"] });
      void queryClient.invalidateQueries({ queryKey: ["customerSummary"] });
      void queryClient.invalidateQueries({ queryKey: ["vendorLedger"] });
      void queryClient.invalidateQueries({ queryKey: ["customerLedger"] });
      void queryClient.invalidateQueries({ queryKey: ["customerStatement"] });
      void queryClient.invalidateQueries({ queryKey: ["materialPurchases"] });
      void queryClient.invalidateQueries({ queryKey: ["sales"] });
    }
  });
};
