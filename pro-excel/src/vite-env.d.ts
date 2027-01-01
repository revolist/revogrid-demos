/// <reference types="vite/client" />

import 'vue';

declare module 'vue' {
  interface HTMLAttributes {
    [attribute: `data-${string}`]: string | undefined;
  }
}
