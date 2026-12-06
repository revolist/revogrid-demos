import type { EventSchedulerResourceEntity } from '@revolist/scheduler';

export const resourceSearchText = {
  label: 'Search resources',
  placeholder: 'Search resources…',
};

export function resourceIdsForSearch(
  resources: readonly EventSchedulerResourceEntity[],
  query: string,
) {
  const search = query.trim().toLowerCase();
  return search
    ? resources
        .filter(({ name }) => name.toLowerCase().includes(search))
        .map(({ id }) => id)
    : undefined;
}
