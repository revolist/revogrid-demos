import { personPortrait } from '../../../composables/demo-portraits';
import '../styles/campaign-rich-options.scss';

/** Shared Revo UI dropdown renderer for a person and their portrait. */
export function renderPersonOption(
  h: (...args: any[]) => any,
  option: { label: string; value: unknown },
) {
  return h('span', { class: 'campaign-rich-option' }, [
    ...(option.value
      ? [
          h('img', {
            class: 'campaign-owner-photo',
            src: personPortrait(option.label),
            alt: '',
          }),
        ]
      : []),
    h('span', {}, option.label),
  ]);
}
