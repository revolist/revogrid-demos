import 'vue';
import type { EcommerceColumnView } from './ecommerce.filtering';

declare module 'vue' {
  interface HTMLAttributes {
    'data-view'?: EcommerceColumnView;
  }
}
