import { ButtonControl as UiButtonControl } from '@revolist/ui/react-control';
import { useEffect, useMemo, useRef } from 'react';
import { DialogActionFooter } from '@revolist/ui/react';
import {
  money,
  rate,
  read,
  score,
  type Supplier,
} from '../data/supplier-quality-data';
import { qualityMonths } from '../supplier-quality-model';
import { mountSupplierDetailCharts } from '../supplier-quality-detail-charts';
export function SupplierQualityDetails({
  supplier,
  period,
  onClose,
  onEdit,
  onRemove,
}: {
  supplier: Supplier;
  period: string;
  onClose: () => void;
  onEdit: (supplier: Supplier) => void;
  onRemove: (supplier: Supplier) => void;
}) {
  const reading = useMemo(
    () => read([supplier], qualityMonths(period)),
    [supplier, period],
  );
  const histogram = useRef<HTMLDivElement>(null);
  const dispositions = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      histogram.current && dispositions.current
        ? mountSupplierDetailCharts(
            histogram.current,
            dispositions.current,
            reading,
          )
        : undefined,
    [reading],
  );
  return (
    <>
      <h2>{supplier.name}</h2>
      <div className="quality-detail">
        <p className="quality-detail__meta">
          {supplier.division} · {supplier.tier} · {supplier.status}
        </p>
        <p className="quality-detail__buyer">Buyer: {supplier.buyer}</p>
        <div className="quality-detail__metrics">
          <div>
            <span>Average score</span>
            <strong>{score(reading)}</strong>
          </div>
          <div>
            <span>Accepted</span>
            <strong>{rate(reading)}</strong>
          </div>
          <div>
            <span>Spend</span>
            <strong>{money(reading.spend)}</strong>
          </div>
        </div>
        <section className="quality-detail__lots">
          <div className="quality-detail__lots-heading">
            <h3>Inspected lots</h3>
            <span>
              {reading.lots.length} {reading.lots.length === 1 ? 'lot' : 'lots'}
            </span>
          </div>
          {reading.lots.length ? (
            <div className="quality-detail__lot-layout">
              <div
                className="quality-detail__table-scroll"
                tabIndex={0}
                role="region"
                aria-label="Inspected lots"
              >
                <table
                  className="quality-detail__table"
                  aria-label="Inspected lots"
                >
                  <thead>
                    <tr>
                      <th scope="col">Lot</th>
                      <th scope="col">Score</th>
                      <th scope="col">Status</th>
                      <th scope="col">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reading.lots.map((lot) => (
                      <tr key={lot.id}>
                        <td>{lot.product}</td>
                        <td>{lot.score.toFixed(1)}</td>
                        <td>
                          <span
                            className={`quality-detail__status is-${lot.disposition.toLowerCase()}`}
                          >
                            {lot.disposition}
                          </span>
                        </td>
                        <td>{money(lot.value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <aside className="quality-detail__distribution">
                <h4>Score distribution</h4>
                <p>
                  {period} · {reading.lots.length} inspected
                </p>
                <div ref={histogram} />
                <h4>Disposition</h4>
                <div ref={dispositions} />
              </aside>
            </div>
          ) : (
            <p className="quality-detail__empty">No lots inspected</p>
          )}
        </section>
        <div className="quality-detail__actions">
          <UiButtonControl className="rv-btn" onClick={() => onEdit(supplier)}>
            Edit supplier
          </UiButtonControl>
          <UiButtonControl
            className="rv-btn rv-btn-danger"
            onClick={() => onRemove(supplier)}
          >
            Delete supplier
          </UiButtonControl>
        </div>
      </div>
      <DialogActionFooter
        className="workbench-actions"
        cancel={{ label: 'Close', onClick: onClose }}
        save={false}
      />
    </>
  );
}
