import { visitDate, visitStart, visitDayMs } from './visit-display';
import { serviceKeys } from './visit-projection';
import type { Kitchen, Service } from './visit-model';
export interface SiteDraft {
  label: string;
  address: string;
  manager: string;
  volume: Kitchen['volume'];
  services: Service[];
  priorDone: Partial<Record<Service, string>>;
}
export function createSiteDraft(site?: Kitchen): SiteDraft {
  return {
    label: site?.label ?? '',
    address: site?.address ?? '',
    manager: site?.manager ?? '',
    volume: site?.volume ?? 'high',
    services: site ? [...site.services] : [...serviceKeys],
    priorDone: Object.fromEntries(
      serviceKeys.flatMap((key) =>
        site?.priorDone[key] == null
          ? []
          : [[key, visitDate(site.priorDone[key]!)]],
      ),
    ),
  };
}
export function siteDraftValue(
  draft: SiteDraft,
  id: number,
  previous?: Kitchen,
): Kitchen {
  const priorDone = previous
    ? { ...previous.priorDone }
    : Object.fromEntries(
        draft.services.flatMap((key) => {
          const date = draft.priorDone[key];
          return date
            ? [
                [
                  key,
                  Math.round(
                    (Date.parse(`${date}T00:00:00Z`) - visitStart) / visitDayMs,
                  ),
                ],
              ]
            : [];
        }),
      );
  return {
    id,
    label: draft.label.trim(),
    address: draft.address.trim(),
    manager: draft.manager,
    volume: draft.volume,
    services: [...draft.services],
    priorDone,
  };
}
