import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { DatePicker } from '@revolist/ui/react';
import '@revolist/ui/styles/calendar.scss';

type IsoDate = `${number}-${number}-${number}`;

type CalendarField = HTMLDivElement & {
  value: string;
  readonly valueAsNumber: number;
  required: boolean;
  disabled: boolean;
  max: string;
};

/** A shared UI-library date picker for the vanilla examples. */
export function calendarField(label: string, initialValue = ''): CalendarField {
  const host = document.createElement('div') as CalendarField;
  const root = createRoot(host);
  let value = initialValue;
  let required = false;
  let disabled = false;
  let max = '';

  function update() {
    root.render(
      createElement(DatePicker, {
        label,
        openLabel: `Choose ${label}`,
        value: (value || undefined) as IsoDate | undefined,
        required,
        disabled,
        maxDate: (max || undefined) as IsoDate | undefined,
        onChange: (next?: string) => {
          value = next ?? '';
          host.dispatchEvent(new Event('change', { bubbles: true }));
          update();
        },
      }),
    );
  }

  Object.defineProperties(host, {
    value: {
      get: () => value,
      set: (next: string) => {
        value = next;
        update();
      },
    },
    valueAsNumber: {
      get: () => (value ? Date.parse(`${value}T00:00:00Z`) : NaN),
    },
    required: {
      get: () => required,
      set: (next: boolean) => {
        required = next;
        update();
      },
    },
    disabled: {
      get: () => disabled,
      set: (next: boolean) => {
        disabled = next;
        update();
      },
    },
    max: {
      get: () => max,
      set: (next: string) => {
        max = next;
        update();
      },
    },
  });
  update();
  queueMicrotask(() => {
    if (!host.isConnected) {
      root.unmount();
      return;
    }
    const observer = new MutationObserver(() => {
      if (!host.isConnected) {
        observer.disconnect();
        root.unmount();
      }
    });
    observer.observe(document, { childList: true, subtree: true });
  });
  return host;
}
