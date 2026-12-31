import { paymentBrand } from "@payrako/ui";
import { useQuery } from "@tanstack/react-query";
import { request } from "./lib";
import { useProduction } from "./access/context";
import { providers } from "./credentials/live/model";
type Capabilities = Record<string, string>;
export const isRoutable = (caps: Capabilities) =>
  Object.values(caps).some(
    (value) => value === "simulated" || value === "sandbox",
  );

export function useCapabilities() {
  const live = useProduction();
  return useQuery({
    enabled: !live,
    queryKey: ["capabilities"],
    queryFn: () => request<Record<string, Capabilities>>("capabilities"),
    staleTime: 60000,
  });
}
export const defaultProcessors = ["atlas", "boreal"];
export function useProcessors() {
  const { data } = useCapabilities();
  if (useProduction()) return [...providers];
  return data
    ? Object.entries(data)
        .filter(([, caps]) => isRoutable(caps))
        .map(([id]) => id)
    : defaultProcessors;
}
export const processorName = (id: string) =>
  paymentBrand(id)?.label ?? id.charAt(0).toUpperCase() + id.slice(1);
