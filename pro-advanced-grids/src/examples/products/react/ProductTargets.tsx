import { ButtonControl as UiButtonControl } from '@revolist/ui/react-control';
import { useState } from 'react';
import { Dropdown, Legend } from '@revolist/ui/react';
import infoIcon from '@fortawesome/fontawesome-free/svgs/solid/circle-info.svg?raw';
import {
  defaultProductTargets,
  productTargetEntries,
  previewProductTargets,
} from '../product-targets';
import type { ProductGuardrails } from '../product-guardrails';
import type { Product } from '../product-model';
export function ProductTargets({
  rows,
  weeks,
  targets,
  portalTarget,
  onApply,
  onCancel,
}: {
  rows: Product[];
  weeks: number;
  targets: ProductGuardrails;
  portalTarget: HTMLElement;
  onApply: (targets: ProductGuardrails) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(() => ({ ...targets }));
  const preview = previewProductTargets(rows, weeks, draft);
  return (
    <div className="product-targets">
      <div className="product-targets__header">
        <strong>Performance targets</strong>
        <p>
          {weeks}-week reporting window · All {rows.length} products
        </p>
      </div>
      <div className="product-targets__metrics">
        {productTargetEntries.map((entry, index) => (
          <section key={entry.key} className="product-targets__metric">
            <div className="product-targets__metric-heading">
              <span
                className={`product-targets__icon product-targets__icon--${index}`}
                aria-hidden="true"
                dangerouslySetInnerHTML={{ __html: entry.icon }}
              />
              <div className="product-targets__copy">
                <strong>{entry.label}</strong>
                <small>{entry.description}</small>
              </div>
              <Dropdown
                className="rv-select"
                source={Array.from(
                  { length: (entry.end - entry.start) / entry.step + 1 },
                  (_, i) => {
                    const value = entry.start + i * entry.step;
                    return { value, label: entry.format(value) };
                  },
                )}
                value={draft[entry.key]}
                config={{
                  ariaLabel: entry.label,
                  topLayer: true,
                  portalTarget,
                  nativeTabNavigation: true,
                  maxHeight: 240,
                }}
                onChange={(value) => {
                  if (typeof value === 'number')
                    setDraft((current) => ({ ...current, [entry.key]: value }));
                }}
              />
            </div>
            <p className="product-targets__metric-summary">
              {preview.met[index]} of {rows.length} products meet this target
            </p>
          </section>
        ))}
      </div>
      <Legend
        label="Product status preview"
        className="product-targets__legend"
        items={preview.legend}
      />
      <p className="product-targets__note">
        <span
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: infoIcon }}
        />
        Targets recalculate product status when applied.
      </p>
      <div className="product-targets__footer">
        <UiButtonControl
          className="rv-btn"
          onClick={() => setDraft({ ...defaultProductTargets })}
        >
          Restore defaults
        </UiButtonControl>
        <UiButtonControl className="rv-btn" onClick={onCancel}>
          Cancel
        </UiButtonControl>
        <UiButtonControl
          className="rv-btn rv-btn-primary primary"
          onClick={() => onApply({ ...draft })}
        >
          Apply targets
        </UiButtonControl>
      </div>
    </div>
  );
}
