import {
  addVisitActivities,
  visitActivityDate,
  type VisitActivity,
} from './visit-activity';
import {
  services,
  effectiveStatus,
  planDueBookings,
  type Technician,
  type Kitchen,
  type Visit,
} from './visit-model';
/** Apply a site edit, cancelling open visits for removed services, and retain an undo. */
export function updateVisitSite(
  kitchen: Kitchen,
  draft: Kitchen,
  visits: Visit[],
  activities: VisitActivity[],
) {
  const previous = {
    ...kitchen,
    services: [...kitchen.services],
    priorDone: { ...kitchen.priorDone },
  };
  const cancelled = visits.flatMap((visit, index) =>
    visit.kitchen === kitchen.id &&
    visit.status !== 'Completed' &&
    !draft.services.includes(visit.service)
      ? [{ visit, index }]
      : [],
  );
  for (const item of cancelled.slice().reverse()) visits.splice(item.index, 1);
  Object.assign(kitchen, draft);
  const undoActivity = addVisitActivities(activities, [
    { kitchen: kitchen.id, title: 'Site details edited', detail: '' },
  ]);
  return {
    message: `Site updated. ${cancelled.length ? `${cancelled.length} open ${cancelled.length === 1 ? 'visit' : 'visits'} cancelled.` : kitchen.label}`,
    undo: () => {
      Object.assign(kitchen, previous);
      for (const item of cancelled)
        visits.splice(Math.min(item.index, visits.length), 0, item.visit);
      undoActivity();
    },
  };
}
/** Remove sites and their visits together, retaining their original positions for undo. */
export function removeVisitSites(
  ids: ReadonlySet<number>,
  kitchens: Kitchen[],
  visits: Visit[],
) {
  const removedKitchens = kitchens.flatMap((kitchen, index) =>
    ids.has(kitchen.id) ? [{ kitchen, index }] : [],
  );
  const removedVisits = visits.flatMap((visit, index) =>
    ids.has(visit.kitchen) ? [{ visit, index }] : [],
  );
  for (const item of removedKitchens.slice().reverse())
    kitchens.splice(item.index, 1);
  for (const item of removedVisits.slice().reverse())
    visits.splice(item.index, 1);
  return {
    removedKitchens,
    removedVisits,
    undo: () => {
      for (const item of removedKitchens)
        kitchens.splice(Math.min(item.index, kitchens.length), 0, item.kitchen);
      for (const item of removedVisits)
        visits.splice(Math.min(item.index, visits.length), 0, item.visit);
    },
  };
}

/** Save a booking and its activity as one undoable operation. */
export function saveVisitBooking(
  draft: Visit,
  sites: readonly Kitchen[],
  visits: Visit[],
  activities: VisitActivity[],
  editing?: Visit,
) {
  const site = sites.find((item) => item.id === draft.kitchen);
  if (editing) {
    const previous = { ...editing };
    Object.assign(editing, draft);
    const undoActivity = addVisitActivities(activities, [
      {
        kitchen: draft.kitchen,
        title: `${services[draft.service].label} edited`,
        detail: visitActivityDate(draft.day),
      },
    ]);
    return {
      message: `Visit updated. ${services[draft.service].label} at ${site?.label}.`,
      undo: () => {
        Object.assign(editing, previous);
        undoActivity();
      },
    };
  }
  visits.push(draft);
  const undoActivity = addVisitActivities(activities, [
    {
      kitchen: draft.kitchen,
      title: `${services[draft.service].label} booked`,
      detail: visitActivityDate(draft.day),
    },
  ]);
  return {
    message: `Visit booked. ${services[draft.service].label} at ${site?.label} ${draft.status === 'Awaiting' ? "awaits its vendor's confirmation" : 'is confirmed'}.`,
    undo: () => {
      const index = visits.indexOf(draft);
      if (index >= 0) visits.splice(index, 1);
      undoActivity();
    },
  };
}

export function updateScheduledVisit(
  visit: Visit,
  draft: Partial<Visit>,
  activities: VisitActivity[],
) {
  const previous = { ...visit };
  Object.assign(visit, draft);
  const verb =
    draft.status === 'Completed'
      ? 'signed off'
      : draft.status === 'Booked'
        ? 'confirmed'
        : 'moved';
  const undoActivity = addVisitActivities(activities, [
    {
      kitchen: visit.kitchen,
      title: `${services[visit.service].label} ${verb}`,
      detail: visitActivityDate(visit.day),
    },
  ]);
  return () => {
    Object.assign(visit, previous);
    undoActivity();
  };
}
export function removeScheduledVisit(
  visit: Visit,
  visits: Visit[],
  activities: VisitActivity[],
) {
  const index = visits.indexOf(visit);
  if (index < 0) return undefined;
  const completed = effectiveStatus(visit) === 'Completed';
  visits.splice(index, 1);
  const undoActivity = addVisitActivities(activities, [
    {
      kitchen: visit.kitchen,
      title: `${services[visit.service].label} ${completed ? 'record deleted' : 'cancelled'}`,
      detail: visitActivityDate(visit.day),
    },
  ]);
  return () => {
    visits.splice(Math.min(index, visits.length), 0, visit);
    undoActivity();
  };
}

export function bookDueVisits(
  due: Visit[],
  sites: Kitchen[],
  visits: Visit[],
  technicians: readonly Technician[],
  activities: VisitActivity[],
) {
  const { bookings, skipped } = planDueBookings(
    due,
    sites,
    visits,
    technicians,
  );
  const skippedMessage = skipped.length
    ? ` ${skipped.length} ${skipped.length === 1 ? 'visit was' : 'visits were'} skipped; check availability and existing visits.`
    : '';
  if (!bookings.length)
    return {
      message: `Visits could not be booked.${skippedMessage}`,
      undo: undefined,
    };
  visits.push(...bookings);
  const undoActivity = addVisitActivities(
    activities,
    bookings.map((visit) => ({
      kitchen: visit.kitchen,
      title: `${services[visit.service].label} booked`,
      detail: visitActivityDate(visit.day),
    })),
  );
  return {
    message: `${bookings.length} ${bookings.length === 1 ? 'visit' : 'visits'} booked. Each one awaits its vendor's confirmation.${skippedMessage}`,
    undo: () => {
      for (const visit of bookings) {
        const index = visits.indexOf(visit);
        if (index >= 0) visits.splice(index, 1);
      }
      undoActivity();
    },
  };
}
export function confirmScheduledVisits(
  visits: Visit[],
  activities: VisitActivity[],
) {
  for (const visit of visits) visit.status = 'Booked';
  const undoActivity = addVisitActivities(
    activities,
    visits.map((visit) => ({
      kitchen: visit.kitchen,
      title: `${services[visit.service].label} confirmed`,
      detail: visitActivityDate(visit.day),
    })),
  );
  return () => {
    for (const visit of visits) visit.status = 'Awaiting';
    undoActivity();
  };
}
