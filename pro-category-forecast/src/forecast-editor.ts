import {
  departments,
  months,
  newLine,
  type Department,
  type Line,
  type Status,
} from './forecast-data';
export interface ForecastDraft {
  name: string;
  department: Department;
  planner: string;
  status: Status;
  plan: number;
  lastMonth?: number;
}
export function createForecastDraft(
  line?: Line,
  group?: Department,
): ForecastDraft {
  const department = line?.department ?? group ?? departments[0].name;
  return {
    name: line?.name ?? '',
    department,
    planner:
      line?.planner ??
      departments.find((item) => item.name === department)!.planner,
    status: line?.status ?? 'New',
    plan: line?.plan ?? 0,
    lastMonth: line?.lastMonth ?? months.length - 1,
  };
}
export function forecastDraftValue(draft: ForecastDraft): ForecastDraft {
  return {
    ...draft,
    name: draft.name.trim(),
    plan: Number(draft.plan),
    lastMonth: draft.status === 'Exit' ? Number(draft.lastMonth) : undefined,
  };
}
export function saveForecastLine(
  lines: readonly Line[],
  draft: ForecastDraft,
  id: string,
  line?: Line,
) {
  const value = forecastDraftValue(draft);
  if (line)
    return {
      lines: lines.map((item) =>
        item.id === line.id ? { ...item, ...value } : item,
      ),
      line: { ...line, ...value },
      undo: (current: readonly Line[]) =>
        current.map((item) => (item.id === line.id ? line : item)),
    };
  const created = newLine(id, value);
  return {
    lines: [...lines, created],
    line: created,
    undo: (current: readonly Line[]) =>
      current.filter((item) => item.id !== created.id),
  };
}
export function removeForecastLine(lines: readonly Line[], line: Line) {
  const index = lines.findIndex((item) => item.id === line.id);
  if (index < 0) return undefined;
  const result = lines.filter((item) => item.id !== line.id);
  return {
    lines: result,
    undo: (current: readonly Line[]) => {
      const restored = [...current];
      restored.splice(Math.min(index, restored.length), 0, line);
      return restored;
    },
  };
}
