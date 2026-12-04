import { visitDate, visitStart, visitDayMs } from './visit-display';
import {
  suggestCrew,
  type Kitchen,
  type Service,
  type Visit,
  type VisitWindow,
  type Technician,
} from './visit-model';
export interface VisitPreset {
  kitchen: Kitchen;
  day?: number;
  service?: Service;
}
export interface BookingDraft {
  kitchen: string;
  service: Service | '';
  date: string;
  window: VisitWindow;
  crew: string;
  status: 'Awaiting' | 'Booked';
  notes: string;
}
export function bookingDay(value: string) {
  return value
    ? Math.round((Date.parse(`${value}T00:00:00Z`) - visitStart) / visitDayMs)
    : NaN;
}
export function createBookingDraft(
  visits: readonly Visit[],
  technicians: readonly Technician[],
  preset?: VisitPreset,
  editing?: Visit,
): BookingDraft {
  const service = editing?.service ?? preset?.service ?? '';
  const date = editing
    ? visitDate(editing.day)
    : preset?.day != null
      ? visitDate(preset.day)
      : '';
  const suggestion = service
    ? suggestCrew(service, date ? bookingDay(date) : 4, visits, technicians)
    : undefined;
  return {
    kitchen: editing
      ? String(editing.kitchen)
      : preset
        ? String(preset.kitchen.id)
        : '',
    service,
    date,
    window: editing?.window ?? suggestion?.window ?? 'opening',
    crew: editing?.crew ?? suggestion?.crew ?? '',
    status: editing?.status === 'Booked' ? 'Booked' : 'Awaiting',
    notes: editing?.notes ?? '',
  };
}
export function bookingDraftValue(draft: BookingDraft): Visit {
  return {
    kitchen: Number(draft.kitchen),
    service: draft.service as Service,
    day: bookingDay(draft.date),
    window: draft.window,
    crew: draft.crew,
    status: draft.status,
    notes: draft.notes.trim(),
    report: '',
  };
}
