import useSWR, { mutate as globalMutate } from "swr";
import { getFetcher, putFetcher } from "@/api/global-fetcher";
import { DEFAULT_COST_MODEL, type CostModel } from "@/api/quotations/calculation";

const KEY = "/api/settings/cost";

/** 成本模型：成本项（分档表 / 材料价 / 机型工价 / 系数费率），设置页「成本维护」读写。 */
export function useCostModel() {
  const { data, isLoading, error, mutate } = useSWR<CostModel>(KEY, getFetcher, {
    fallbackData: DEFAULT_COST_MODEL,
    revalidateOnFocus: false,
  });
  return { costModel: data ?? DEFAULT_COST_MODEL, isLoading, error, mutate };
}

export async function updateCostModel(input: CostModel) {
  const next = await putFetcher(KEY, input);
  await globalMutate(KEY, next, false);
  return next as CostModel;
}
