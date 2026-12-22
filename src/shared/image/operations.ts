import { filters, keyFromEdges, keyOut, type FilterValues, type Pixels } from './filters.ts';

/** What the worker can do to a picture. */
export const operations: Readonly<Record<string, (image: Pixels, values: FilterValues) => void>> = {
  ...filters,
  keyOut: (image, { a, amount, second }) => keyOut(image, a, amount, second),
  keyEdges: (image, { a, amount }) => keyFromEdges(image, a, amount),
};
export type Step = readonly [name: string, values?: Partial<FilterValues>];
export function applySteps(image: Pixels, steps: readonly Step[]) {
  for (const [name, values] of steps) operations[name](image, { amount: 0, second: 0, a: [0, 0, 0], b: [255, 255, 255], ...values });
}
