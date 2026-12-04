import { createRoot, type Root } from 'react-dom/client';
import CampaignPerformance from '../src/examples/campaigns/react/CampaignPerformance.react';
const container = document.getElementById('app')!;
let root: Root;
function mount() {
  root = createRoot(container);
  root.render(<CampaignPerformance />);
}
mount();
Object.assign(window, {
  unmountCampaign: () => root.unmount(),
  remountCampaign: mount,
});
