import { ButtonControl as UiButtonControl, Summary as UiSummary } from '@revolist/ui/react-control';
import { useRef, useState } from 'react';
import { RevoGrid } from '@revolist/react-datagrid';
import { Menu, MenuItem, Tabs } from '@revolist/ui/react';
import { fixedDate } from '../../../shared/workbench-values';
import {
  services,
  type Kitchen,
  type Service,
  type Visit,
} from '../visit-model';
import { siteDetails, exportSiteHistory } from '../visit-site-details';
import { createVisitPlanColumns } from '../visit-plan-columns';
import { visitDateLabel } from '../visit-display';
import type { VisitActivity } from '../visit-activity';
const Grid = RevoGrid as any;
export function SiteDetails({
  site,
  visits,
  activities,
  compact,
  onEdit,
  onRemove,
  onBook,
  onShowVisit,
}: {
  site: Kitchen;
  visits: Visit[];
  activities: VisitActivity[];
  compact: boolean;
  onEdit: () => void;
  onRemove: () => void;
  onBook: (preset: {
    kitchen: Kitchen;
    day?: number;
    service?: Service;
  }) => void;
  onShowVisit: (visit: Visit, anchor: HTMLElement) => void;
}) {
  const [tab, setTab] = useState('plan'),
    menu = useRef<HTMLDetailsElement>(null),
    detail = siteDetails(site, visits, activities);
  const tabs = [
    {
      value: 'plan',
      label: 'Plan',
      id: `kitchen-plan-tab-${site.id}`,
      ariaControls: `kitchen-tab-panel-${site.id}`,
      count: detail.plan.length,
    },
    {
      value: 'history',
      label: 'History',
      id: `kitchen-history-tab-${site.id}`,
      ariaControls: `kitchen-tab-panel-${site.id}`,
      count: detail.history.length + detail.changes.length,
    },
  ];
  const columns = createVisitPlanColumns({
    kitchen: site,
    visits,
    plan: detail.plan,
    compact,
    showVisit: onShowVisit,
    bookVisit: onBook,
  });
  const closeMenu = () => {
    if (menu.current) {
      menu.current.open = false;
      menu.current.querySelector<HTMLElement>('summary')?.focus();
    }
  };
  const initials = (name: string) =>
    name
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2);
  return (
    <div className="visit-book-editor visit-kitchen-view">
      <div className="visit-kitchen-view__description">
        <span>{site.address ?? ''}</span>
        <span>
          {site.manager} •{' '}
          {site.volume === 'high' ? 'High activity' : 'Moderate activity'}
        </span>
      </div>
      <Tabs
        value={tab}
        options={tabs}
        ariaLabel="Site details"
        className="visit-kitchen-tabs rv-tabs--underline"
        countClassName="visit-kitchen-tabs__count"
        onChange={(value) => setTab(String(value))}
      />
      <div
        id={`kitchen-tab-panel-${site.id}`}
        className="visit-kitchen-content"
        role="tabpanel"
        aria-labelledby={`kitchen-${tab}-tab-${site.id}`}
      >
        {tab === 'plan' ? (
          <section className="visit-kitchen-plan">
            <div className="visit-kitchen-plan__heading">
              <div>
                <strong>Service Cycles</strong>
                <small>{detail.note}</small>
              </div>
              <div
                className={`visit-kitchen-plan__meter ${detail.result.priority >= 3 ? 'bad' : detail.result.priority ? 'warn' : 'good'}`}
              >
                <progress
                  aria-label={`Coverage ${detail.result.onTrack} of ${detail.result.total}`}
                  value={detail.result.onTrack}
                  max={detail.result.total}
                />
                <small>
                  {detail.result.onTrack}/{detail.result.total}
                </small>
              </div>
            </div>
            <Grid
              className="visit-kitchen-plan-grid"
              theme="compact"
              rowSize={55}
              columns={columns}
              source={detail.plan}
              style={{
                height: `${40 + detail.plan.length * 55 + 2}px`,
                '--revo-grid-header-height': '40px',
              }}
              readonly
              hideAttribution
            />
          </section>
        ) : (
          <section className="visit-kitchen-history">
            <div className="visit-kitchen-history__heading">
              <div>
                <strong>History</strong>
                <small>Signed-off visits and today’s changes</small>
              </div>
              <UiButtonControl
                className="rv-btn"
                onClick={() =>
                  exportSiteHistory(site, detail.history, detail.changes)
                }
              >
                Export CSV
              </UiButtonControl>
            </div>
            <div className="visit-kitchen-history__list">
              {detail.changes.map((item, index) => (
                <div
                  key={`activity-${index}`}
                  className="visit-kitchen-history__row"
                >
                  <span
                    className="visit-kitchen-history__avatar"
                    aria-hidden="true"
                  >
                    •
                  </span>
                  <div className="visit-kitchen-history__copy">
                    <strong>{item.title}</strong>
                    <small>{item.detail}</small>
                  </div>
                  <time>Today</time>
                </div>
              ))}
              {detail.history.map((visit, index) => (
                <div
                  key={`visit-${index}`}
                  className="visit-kitchen-history__row"
                >
                  <span
                    className="visit-kitchen-history__avatar"
                    aria-hidden="true"
                  >
                    {initials(visit.crew)}
                  </span>
                  <div className="visit-kitchen-history__copy">
                    <strong>{services[visit.service].label} done</strong>
                    {visit.notes && <small>{visit.notes}</small>}
                    <small>
                      {visit.crew}
                      {visit.report ? `  •  Report ${visit.report}` : ''}
                    </small>
                  </div>
                  <time>{visitDateLabel.format(fixedDate(visit.day))}</time>
                </div>
              ))}
              {!detail.history.length && !detail.changes.length && (
                <p>No signed-off visits yet.</p>
              )}
            </div>
          </section>
        )}
      </div>
      <div className="workbench-actions">
        <details ref={menu} className="visit-kitchen-view__menu">
          <UiSummary aria-label="More actions" role="button" aria-haspopup="menu">
            ⋯
          </UiSummary>
          <div>
            <Menu label="Site actions" onClose={closeMenu}>
              <MenuItem
                onClick={() => {
                  closeMenu();
                  onEdit();
                }}
              >
                Edit Site
              </MenuItem>
              <MenuItem
                onClick={() => {
                  closeMenu();
                  onRemove();
                }}
              >
                Remove Site
              </MenuItem>
            </Menu>
          </div>
        </details>
        <UiButtonControl className="rv-btn" data-icon="edit" onClick={onEdit}>
          Edit
        </UiButtonControl>
        <UiButtonControl
          className="rv-btn rv-btn-primary primary"
          data-icon="calendar-add"
          onClick={() => onBook({ kitchen: site })}
        >
          Book Visit
        </UiButtonControl>
      </div>
    </div>
  );
}
