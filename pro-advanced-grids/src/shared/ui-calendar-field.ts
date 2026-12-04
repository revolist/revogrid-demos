import { createCalendarField } from '@revolist/ui/native';
import '@revolist/ui/styles/calendar.scss';
import '@revolist/ui/calendar/date-field.css';
import './styles/ui-calendar-field.scss';

/** Apply the workbench's labels and icon styling to the shared native control. */
export function calendarField(label: string, value = '') {
  return createCalendarField(document, {
    label,
    openLabel: `Choose ${label}`,
    value,
    triggerClassName: 'workbench-icon',
    triggerIcon: 'calendar-add',
    popupClassName: 'rv-popover ui-calendar-field__popup',
  });
}
