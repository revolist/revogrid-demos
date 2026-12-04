import { defineCustomElements } from '@revolist/revogrid/loader';
import { mountScreen } from '../../../shared/workbench-ui';
import { supplierQuality } from './supplier-quality';
import '../../../../../composables/clickup-theme.scss';

/** Mount this example independently of the gallery. */
export function load(parentSelector: string) {
  const host = document.querySelector<HTMLElement>(parentSelector);
  if (!host) return undefined;
  void defineCustomElements();
  return mountScreen(host, supplierQuality);
}
