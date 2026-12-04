import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ProductEditForm } from '../src/examples/products/react/ProductEditForm';
import { ProductTargets } from '../src/examples/products/react/ProductTargets';
import { createProducts } from '../src/examples/products/product-model';
import { defaultProductTargets } from '../src/examples/products/product-targets';
import '@revolist/ui/styles.scss';
import '../../composables/clickup-theme.scss';
import '../src/styles/workbench.scss';
const rows = createProducts();
function App() {
  const [host, setHost] = useState<HTMLDivElement | null>(null),
    [result, setResult] = useState('');
  return (
    <main>
      <div ref={setHost}>
        {host && (
          <ProductTargets
            rows={rows}
            weeks={13}
            targets={defaultProductTargets}
            portalTarget={host}
            onApply={(value) => setResult(JSON.stringify(value))}
            onCancel={() => {}}
          />
        )}
      </div>
      <ProductEditForm
        product={rows[0]}
        rows={rows}
        onSave={(value) => setResult(JSON.stringify(value))}
        onCancel={() => {}}
        onBack={() => {}}
      />
      <output>{result}</output>
    </main>
  );
}
createRoot(document.getElementById('app')!).render(<App />);
