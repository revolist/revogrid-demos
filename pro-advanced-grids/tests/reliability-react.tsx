import { createRoot, type Root } from 'react-dom/client';
import ReliabilityIndex from '../src/examples/reliability-index/react/ReliabilityIndex.react';
const container = document.getElementById('app')!;
let root: Root;
function mount() {
  root = createRoot(container);
  root.render(<ReliabilityIndex />);
}
mount();
Object.assign(window, {
  unmountReliability: () => root.unmount(),
  remountReliability: mount,
});
