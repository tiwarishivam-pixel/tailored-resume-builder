import { AsyncLocalStorage } from "node:async_hooks";

export type TokenUsage = { input: number; output: number };

const usageStore = new AsyncLocalStorage<TokenUsage>();

export function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

export function runWithUsage<T>(fn: () => Promise<T>): Promise<T> {
  return usageStore.run({ input: 0, output: 0 }, fn);
}

export function addUsage(input: number, output: number): void {
  const current = usageStore.getStore();
  if (!current) return;
  current.input += Math.max(0, input);
  current.output += Math.max(0, output);
}

export function currentUsage(): TokenUsage {
  const current = usageStore.getStore();
  return current ? { ...current } : { input: 0, output: 0 };
}
