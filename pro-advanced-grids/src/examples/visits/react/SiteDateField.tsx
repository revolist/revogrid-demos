import { useEffect, useRef } from 'react';
import { calendarField } from '../../../shared/ui-calendar-field';
export function SiteDateField({
  label,
  value,
  max,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  max: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const host = useRef<HTMLSpanElement>(null),
    field = useRef<ReturnType<typeof calendarField> | undefined>(undefined),
    callback = useRef(onChange);
  callback.current = onChange;
  useEffect(() => {
    const element = calendarField(label, value);
    field.current = element;
    const change = () => callback.current(element.value);
    element.addEventListener('change', change);
    host.current?.append(element);
    return () => {
      element.removeEventListener('change', change);
      element.remove();
      field.current = undefined;
    };
  }, [label]);
  useEffect(() => {
    if (field.current) {
      field.current.value = value;
      field.current.max = max;
      field.current.disabled = disabled;
    }
  }, [value, max, disabled]);
  return <span ref={host} />;
}
