import {
  createDialogCloseButton,
  mountDialogActionFooter,
  type NativeDialogAction,
} from '@revolist/ui/native';
import { releasePreactElement } from '@revolist/ui/preact-mount';
import { disposeDropdowns } from './workbench-controls';
import { make } from './workbench-values';
import type { Workbench, WorkbenchFormHandle } from './workbench-ui';

/** Host shared, reusable detail content in a framework-owned dialog. */
export function createWorkbenchFormHost(
  overlay: HTMLDialogElement,
  onOpenChange?: (open: boolean) => void,
): {
  form: Workbench['form'];
  destroy: () => void;
} {
  let cleanup: (() => void) | undefined;
  const clear = () => {
    cleanup?.();
    cleanup = undefined;
    disposeDropdowns(overlay);
  };
  const closed = () => {
    clear();
    onOpenChange?.(false);
  };
  overlay.addEventListener('close', closed);
  return {
    form(
      title,
      fields,
      save,
      extra,
      saveLabel = 'Save',
      release,
      options = {},
    ): WorkbenchFormHandle {
      clear();
      const form = make('form'),
        heading = make('h2', title);
      heading.id = 'workbench-dialog-title';
      form.append(heading, ...fields);
      let submit: false | NativeDialogAction =
        options.submit === false
          ? false
          : { label: saveLabel, ...options.submit };
      const footer = mountDialogActionFooter(form, {
        className: 'workbench-actions',
        cancel:
          options.cancel === false
            ? false
            : {
                label: options.cancel?.label ?? 'Cancel',
                onClick: () => overlay.close(),
              },
        save: submit,
      });
      if (extra)
        (
          footer.start ??
          form.querySelector<HTMLElement>('.rv-dialog__action-start')
        )?.append(extra);
      form.append(...(options.content ?? []));
      const close =
        options.close &&
        createDialogCloseButton(document, options.close.label, () =>
          overlay.close(),
        );
      if (close) {
        if (options.close?.className)
          close.classList.add(options.close.className);
        form.append(close);
      }
      let active = true;
      cleanup = () => {
        active = false;
        release?.();
        footer.destroy();
        if (close) releasePreactElement(close);
      };
      form.onsubmit = (event) => {
        event.preventDefault();
        if (save() !== false) overlay.close();
      };
      overlay.replaceChildren(form);
      if (!overlay.open) overlay.showModal();
      onOpenChange?.(true);
      return {
        setSubmit(update) {
          if (!active || submit === false) return;
          submit = { ...submit, ...update };
          footer.update({ save: submit });
        },
        close() {
          if (active && overlay.open) overlay.close();
        },
      };
    },
    destroy() {
      overlay.removeEventListener('close', closed);
      clear();
      if (overlay.open) overlay.close();
    },
  };
}
