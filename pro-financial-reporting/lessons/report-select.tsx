import { h } from 'preact';
import { Select } from '@revolist/ui/select';
import { renderPreactInto } from '@revolist/ui/preact-mount';
import '@revolist/ui/styles.css';

export function reportSelect<T extends string>(
  host: Element,
  {
    label,
    options,
    initial,
    onChange,
  }: {
    label: string;
    options: [T, string][];
    initial: T;
    onChange: (value: T) => void;
  },
  signal?: AbortSignal,
) {
  const field = document.createElement('div');
  field.className = 'report-field';
  host.append(field);
  let value = initial;

  function change(next: string) {
    control.value = next as T;
    onChange(value);
  }

  function render() {
    const choices = options.map(([key, text]) =>
      h('option', { key, value: key }, text),
    );
    renderPreactInto(field, [
      h('span', null, label),
      h(Select, { 'aria-label': label, value, onValueChange: change }, choices),
    ]);
  }

  const control = {
    get value() {
      return value;
    },
    set value(next: T) {
      if (value === next) {
        return;
      }
      value = next;
      render();
    },
  };
  render();
  signal?.addEventListener(
    'abort',
    () => {
      renderPreactInto(field, null);
      field.remove();
    },
    { once: true },
  );
  return control;
}
