import { ButtonControl as UiButtonControl, Summary as UiSummary } from '@revolist/ui/react-control';
import { useMemo, useRef, useState } from 'react';
import { Menu, MenuItem, Tabs } from '@revolist/ui/react';
import { compactMoney, money } from '../../../shared/workbench-values';
import {
  productDecisionOptions,
  productDetail,
  productWeekLabel,
  signedProductMoney,
} from '../product-detail';
import { productOwners } from '../product-editor';
import { productIcon, productMoney } from '../product-renderers';
import { promotionNames } from '../product-promotion-model';
import type { ProductGuardrails } from '../product-guardrails';
import type { Product } from '../product-model';
const options = ['Overview', 'Promotions', 'Activity'].map((value) => ({
  value,
  label: value,
}));
function closeMenu(element: HTMLDetailsElement | null) {
  if (!element) return;
  element.open = false;
  element.querySelector('summary')?.focus();
}
export function ProductDetails({
  product,
  weeks,
  targets,
  onEdit,
  onRemove,
  onDecision,
}: {
  product: Product;
  weeks: number;
  targets: ProductGuardrails;
  onEdit: () => void;
  onRemove: () => void;
  onDecision: (value: string | null, cap: number | null) => void;
}) {
  const [tab, setTab] = useState('Overview');
  const actions = useRef<HTMLDetailsElement>(null),
    decisions = useRef<HTMLDetailsElement>(null),
    caps = useRef<HTMLDetailsElement>(null);
  const detail = useMemo(
    () => productDetail(product, weeks, targets),
    [product, weeks, targets],
  );
  const h = detail.health,
    target = detail.revenuetarget;
  const metrics = [
    [
      'Revenue',
      productMoney(h.revenue),
      `target ${compactMoney(target)}`,
      h.revenue / Math.max(1, target),
    ],
    [
      'Margin',
      `${(h.margin * 100).toFixed(1)}%`,
      `floor ${targets.marginFloor}%`,
      (h.margin * 100) / Math.max(1, targets.marginFloor),
    ],
    [
      'Discount',
      `${(h.discount * 100).toFixed(1)}%`,
      `ceiling ${targets.discountCeiling}%`,
      targets.discountCeiling / Math.max(1, h.discount * 100),
    ],
  ] as const;
  const choose = (value: string | null, cap: number | null = null) => {
    closeMenu(decisions.current);
    onDecision(value, cap);
  };
  return (
    <div className="scale-profile product-profile">
      <div className="product-profile__heading">
        {product.photo ? (
          <span
            className="product-profile__photo product-photo"
            style={{
              backgroundImage: `url(${product.photo})`,
              backgroundPosition: product.photoPosition ?? '0% 0%',
            }}
            aria-hidden="true"
          />
        ) : (
          <span
            className="product-profile__photo product-fallback"
            aria-hidden="true"
            dangerouslySetInnerHTML={{ __html: productIcon(product.label) }}
          />
        )}
        <div className="product-profile__identity">
          <span className="scale-profile__id">{product.sku}</span>
          <div className="product-profile__title">
            <strong>{product.label}</strong>
            <span
              className={`product-profile__status ${detail.status.toLowerCase().replaceAll(' ', '-')}`}
            >
              {detail.status}
            </span>
          </div>
          <p>
            {product.region[0]?.toUpperCase()}
            {product.region.slice(1)} • {money(product.listPrice)} •{' '}
            {productOwners[product.ownerId]?.name ?? 'Unassigned'}
          </p>
        </div>
        <details ref={actions} className="product-profile__menu">
          <UiSummary aria-label="Product actions" aria-haspopup="menu">
            ⋯
          </UiSummary>
          <div>
            <Menu
              label="Product actions"
              onClose={() => closeMenu(actions.current)}
            >
              <MenuItem
                onClick={() => {
                  closeMenu(actions.current);
                  onRemove();
                }}
              >
                Delete product
              </MenuItem>
            </Menu>
          </div>
        </details>
      </div>
      <Tabs
        className="scale-profile__tabs rv-tabs--underline"
        value={tab}
        options={options}
        ariaLabel="Product details"
        onChange={(value) => setTab(String(value))}
      />
      <div className="scale-profile__content" role="tabpanel">
        {tab === 'Overview' ? (
          <>
            <section
              className="scale-profile__section"
              role="region"
              aria-label="Performance"
            >
              <div className="scale-profile__section-heading">
                <h3>Performance</h3>
                <span>{weeks} weeks to Oct 11</span>
              </div>
              <div className="scale-profile__section-content">
                <div className="product-profile__stats">
                  {detail.stats.map(([label, value, note]) => (
                    <div key={label}>
                      <small>{label}</small>
                      <strong>{value}</strong>
                      <small>{note}</small>
                    </div>
                  ))}
                </div>
              </div>
            </section>
            <section
              className="scale-profile__section"
              role="region"
              aria-label="KPI Status"
            >
              <div className="scale-profile__section-heading">
                <h3>KPI Status</h3>
                <span>
                  {detail.status}
                  {h.revenue
                    ? `, ${h.passes.filter(Boolean).length} of 3 met, score ${h.score}`
                    : ''}
                </span>
              </div>
              <div className="scale-profile__section-content">
                {!h.revenue ? (
                  <p className="product-profile__muted">
                    No sales in the period.
                  </p>
                ) : (
                  metrics.map(([label, value, note, fraction], index) => (
                    <div key={label} className="product-profile__kpi">
                      <div>
                        <span>{label}</span>
                        <span>
                          {value}, {note}
                        </span>
                      </div>
                      <progress
                        className={h.marks[index] ?? ''}
                        value={(h.scores[index] ?? fraction * 100) / 100}
                        max={1}
                        aria-label={`${label}, ${h.marks[index] === 'met' ? 'met' : h.marks[index] === 'near' ? 'just short' : 'missed'}`}
                      />
                    </div>
                  ))
                )}
              </div>
            </section>
            <section className="product-profile__details" aria-label="Details">
              <small>Details</small>
              <dl className="scale-profile__details">
                {detail.details.map(([label, value]) => (
                  <span key={label} style={{ display: 'contents' }}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </span>
                ))}
              </dl>
              <small>
                Estimates use gross sales at list price for the last four weeks.
              </small>
            </section>
          </>
        ) : tab === 'Promotions' ? (
          <section
            className="scale-profile__section"
            role="region"
            aria-label="Promotions"
          >
            <div className="scale-profile__section-heading">
              <h3>Promotions</h3>
              <span>
                {detail.events.length} events, {detail.promo.length} weeks on
                promo
              </span>
            </div>
            <div className="scale-profile__section-content">
              <table
                className="product-profile__table"
                aria-label={`${product.label} promotions`}
              >
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>Depth</th>
                    <th>Net</th>
                    <th>Profit</th>
                    <th>Payback</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.events.map((event) => (
                    <tr key={event.key}>
                      <td>
                        <span>{promotionNames[event.key] ?? event.key}</span>
                        <small>
                          {productWeekLabel(event.start)}
                          {event.end !== event.start
                            ? ` to ${productWeekLabel(event.end)}`
                            : ''}
                          , {event.weeks} {event.weeks === 1 ? 'week' : 'weeks'}
                        </small>
                      </td>
                      <td>
                        {event.gross
                          ? `${Math.round((event.discount / event.gross) * 100)}%`
                          : '–'}
                      </td>
                      <td>{productMoney(event.net)}</td>
                      <td>{signedProductMoney(event.profit)}</td>
                      <td className={event.payback < 0 ? 'negative' : ''}>
                        {signedProductMoney(event.payback)}
                      </td>
                    </tr>
                  ))}
                  {detail.summaries.map((item) => (
                    <tr
                      key={item.label}
                      className="product-profile__summary-row"
                    >
                      <td>
                        <span>{item.label}</span>
                        <small>{item.description}</small>
                        {item.breakdown && <small>{item.breakdown}</small>}
                      </td>
                      <td>{item.depth}</td>
                      <td>{item.net}</td>
                      <td>{item.profit}</td>
                      <td className={item.negative ? 'negative' : ''}>
                        {item.payback}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <section
            className="scale-profile__section"
            role="region"
            aria-label="Activity"
          >
            <div className="scale-profile__section-heading">
              <h3>Activity</h3>
              <span>Every change, newest first</span>
            </div>
            <div className="scale-profile__section-content">
              {product.activity.map((item, index) => (
                <div key={index} className="product-profile__activity">
                  <strong>{item.text}</strong>
                  <small>
                    {productOwners[item.by]?.name ?? item.by} • {item.when}
                  </small>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
      <div className="product-profile__footer">
        <UiButtonControl className="rv-btn" data-icon="edit" onClick={onEdit}>
          Edit Product
        </UiButtonControl>
        <details ref={decisions} className="product-profile__decision">
          <UiSummary aria-haspopup="menu">Set Decision</UiSummary>
          <div className="product-profile__decision-menu">
            <Menu
              label="Product decision"
              onClose={() => closeMenu(decisions.current)}
            >
              {productDecisionOptions.map(([value, label]) => (
                <MenuItem
                  key={value}
                  aria-pressed={product.decision === value}
                  onClick={() => choose(value)}
                >
                  {label}
                </MenuItem>
              ))}
              <details ref={caps}>
                <UiSummary aria-haspopup="menu">Cap Discount</UiSummary>
                <div className="product-profile__caps">
                  <Menu
                    label="Discount cap"
                    onClose={() => closeMenu(caps.current)}
                  >
                    {[10, 15, 20, 25, 30, 35].map((value) => (
                      <MenuItem
                        key={value}
                        onClick={() => choose('cap', value / 100)}
                      >
                        {value}%
                      </MenuItem>
                    ))}
                  </Menu>
                </div>
              </details>
              <MenuItem onClick={() => choose(null)}>Clear Decision</MenuItem>
            </Menu>
          </div>
        </details>
      </div>
    </div>
  );
}
