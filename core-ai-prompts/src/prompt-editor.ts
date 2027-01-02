import { renderControl } from '@revolist/ui';
import '@revolist/ui/styles.css';
import { TextEditor, type HyperFunc, type VNode } from '@revolist/revogrid';

export class PromptEditor extends TextEditor {
  render(h: HyperFunc<VNode>) {
    return renderControl(h, 'textarea', {
      class: 'prompt-editor',
      value: this.editCell?.val ?? '',
      ref: (element: HTMLTextAreaElement | null) => {
        // TextEditor uses value, focus and blur, which textarea also supports.
        const editor: {
          editInput: HTMLInputElement | HTMLTextAreaElement | null;
        } = this;
        editor.editInput = element;
      },
      onKeyDown: (event: KeyboardEvent) => this.onKeyDown(event),
    });
  }
}

export const PROMPT_EDITORS = { prompt: PromptEditor };
