import {
  createButtonElement,
  createTextControl,
  createDropdownControl,
} from '@revolist/ui/native';
import {
  dropdownConfig,
  stringOptions,
} from '../../../composables/demo-dropdown';
import { renderPersonOption } from './person-option';
import { make } from './workbench-values';

export function button(text: string, click: () => void, primary = false) {
  const control = createButtonElement(document, {
    label: text,
    className: primary ? 'rv-btn rv-btn-primary primary' : 'rv-btn',
    onClick: click,
  });
  // The visible text may change later; let it remain the accessible name.
  control.removeAttribute('aria-label');
  return control;
}

export function deleteButton(text: string, click: () => void) {
  const control = button(text, click);
  control.classList.add('rv-btn-danger');
  control.dataset.icon = 'trash';
  return control;
}

const dropdownOwners = new WeakMap<
  HTMLElement,
  ReturnType<typeof createDropdownControl<string>>
>();
export function disposeDropdowns(root: ParentNode) {
  const elements = [
    ...root.querySelectorAll<HTMLElement>('[data-demo-dropdown]'),
  ];
  if (root instanceof HTMLElement && root.matches('[data-demo-dropdown]'))
    elements.unshift(root);
  elements.forEach((element) => {
    dropdownOwners.get(element)?.destroy();
    dropdownOwners.delete(element);
  });
}
/** Shared select control; the workbench releases it with its containing surface. */
export function dropdown(
  label: string,
  values: readonly string[],
  initial: string,
) {
  const control = createDropdownControl(document, {
    source: stringOptions(values),
    value: initial,
    config: dropdownConfig(label),
  });
  control.element.dataset.demoDropdown = '';
  dropdownOwners.set(control.element, control);
  return control;
}
export type SharedSelectElement = HTMLDivElement & {
  value: string;
  disabled: boolean;
  required: boolean;
  setOptionLabel: (index: number, label: string) => void;
  setOptions: (options: readonly { value: string; label: string }[]) => void;
};
/** DOM-facing adapter for existing workbench form and toolbar handlers. */
export function select(
  label: string,
  values: readonly string[],
  initial: string,
  change?: (value: string) => void,
): SharedSelectElement {
  const control = dropdown(label, values, initial);
  const element = control.element as SharedSelectElement;
  let required = false;
  Object.defineProperties(element, {
    value: {
      get: () => control.value,
      set: (value) => {
        control.value = value;
      },
    },
    disabled: {
      get: () => control.disabled,
      set: (value) => {
        control.disabled = value;
      },
    },
    required: {
      get: () => required,
      set: (value) => {
        required = !!value;
        control.update({
          triggerAttributes: { 'aria-required': required ? 'true' : undefined },
        });
      },
    },
  });
  element.setOptionLabel = (index, nextLabel) => {
    control.source = control.source.map((item, i) =>
      i === index ? { ...item, label: nextLabel } : item,
    );
  };
  element.setOptions = (options) => {
    control.source = options.map((option) => ({ ...option }));
  };
  if (change) element.onchange = () => change(element.value);
  control.onChange = () =>
    element.dispatchEvent(new Event('change', { bubbles: true }));
  return element;
}

/** Render a person's portrait in both the selected value and the menu. */
export function personSelect(
  label: string,
  values: readonly string[],
  initial: string,
): SharedSelectElement {
  const element = select(label, values, initial);
  const owner = dropdownOwners.get(element)!;
  owner.update({
    renderOption: (h, option) => renderPersonOption(h, option),
    renderValue: (h, option) => renderPersonOption(h, option),
  });
  return element;
}

export function selectOptions(
  label: string,
  options: readonly { value: string; label: string }[],
  initial: string,
): SharedSelectElement {
  const control = select(
    label,
    options.map((option) => option.value),
    initial,
  );
  control.setOptions(options);
  return control;
}

export function input(label: string, value = '', type = 'text') {
  const control = createTextControl(document, '');
  control.removeAttribute('placeholder');
  control.setAttribute('aria-label', label);
  control.type = type;
  control.value = value;
  return control;
}

export function field(label: string, control: HTMLElement) {
  const wrapper = make(
    control.hasAttribute('data-demo-dropdown') ? 'div' : 'label',
    '',
    'workbench-field',
  );
  wrapper.append(make('span', label), control);
  return wrapper;
}
