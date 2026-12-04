import { createRoot } from 'react-dom/client';
import SupplierQuality from '../src/examples/supplier-quality/react/SupplierQuality';
const host = document.querySelector<HTMLElement>('#app')!;
let root = createRoot(host);
root.render(<SupplierQuality />);
Object.assign(window, {
  unmountSupplierQuality: () => root.unmount(),
  remountSupplierQuality: () => {
    root = createRoot(host);
    root.render(<SupplierQuality />);
  },
});
