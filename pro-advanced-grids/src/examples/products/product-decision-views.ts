export interface DecisionView {
  name: string;
  weeks: number;
  guardrail: number | null;
  weeklySalesTarget: number;
  minimumMargin: number;
  maxDiscount: number;
}
const decisionViewsKey = 'revogrid-demo-product-decision-views-v1';
export function loadDecisionViews(): DecisionView[] {
  try {
    const value: unknown = JSON.parse(
      globalThis.localStorage.getItem(decisionViewsKey) ?? '[]',
    );
    if (!Array.isArray(value)) return [];
    return value.filter(
      (view): view is DecisionView =>
        view &&
        typeof view.name === 'string' &&
        view.name.trim().length > 0 &&
        [4, 13, 26].includes(view.weeks) &&
        (view.guardrail === null || [0, 1, 2, 3].includes(view.guardrail)) &&
        [view.weeklySalesTarget, view.minimumMargin, view.maxDiscount].every(
          Number.isFinite,
        ),
    );
  } catch {
    return [];
  }
}

export function saveDecisionViews(views: readonly DecisionView[]) {
  try {
    globalThis.localStorage.setItem(decisionViewsKey, JSON.stringify(views));
  } catch {
    /* Session state remains usable without storage. */
  }
}
