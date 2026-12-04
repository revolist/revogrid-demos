import { createRoot } from 'react-dom/client';
import ProductPerformance from '../src/examples/products/react/ProductPerformance.react';
const host = document.getElementById('app')!;
let root = createRoot(host);
root.render(<ProductPerformance />);
Object.assign(window, {
  unmountProduct: () => root.unmount(),
  remountProduct: () => {
    root = createRoot(host);
    root.render(<ProductPerformance />);
  },
});
