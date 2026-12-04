import {
  createControl,
  createButtonElement,
  createCheckboxElement,
  createProgressElement,
  mountTabs,
} from '@revolist/ui/native';
import { calendarField } from '../../../shared/ui-calendar-field';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Badge,
  CalendarNavigator,
  CalendarPicker,
  Checkbox,
  Menu,
  MenuItem,
  MultiSelect,
  RadioGroup,
} from '@revolist/ui/react';
import { diffInCalendarDays, type ISODateString } from '@revolist/ui/dates';
import '@revolist/ui/styles/calendar.scss';
import {
  button,
  deleteButton,
  field,
  fixedDate,
  input,
  make,
  select,
  personSelect,
  selectOptions,
  type Example,
} from '../../../shared/workbench-ui';

import { GridPopoverPlugin } from '@revolist/revogrid-pro';
import { KeyedRowSelectionPlugin } from '@revolist/revogrid-pro';
import {
  facilitySites as initialKitchens,
  facilityVisits as initialVisits,
  facilityTechnicians as technicians,
  facilityManagers as areaManagers,
} from '../data/facility-fixtures';
import {
  services,
  serviceStates,
  kitchenPlan,
  coverage,
  dueVisits,
  effectiveStatus,
  suggestCrew,
  technicianConflict,
  bookingError,
  kitchenError,
  visitWindows,
  type VisitWindow,
  type Kitchen,
  type Visit,
  type Service,
  type Status,
} from '../visit-model';

import { createVisitColumns } from '../visit-columns';
import { visitVendors as vendor } from '../visit-vendors';
import { createVisitPlanColumns } from '../visit-plan-columns';
import { siteDetails, exportSiteHistory } from '../visit-site-details';
import {
  updateVisitSite,
  removeVisitSites,
  saveVisitBooking,
  updateScheduledVisit,
  removeScheduledVisit,
  bookDueVisits,
  confirmScheduledVisits,
} from '../visit-actions';
import {
  addVisitActivities,
  visitActivityDate,
  type VisitActivity,
} from '../visit-activity';
import {
  projectVisits,
  serviceKeys,
  serviceLabels,
  visitStatuses as statuses,
} from '../visit-projection';

import {
  visitDate as iso,
  visitStart as start,
  visitDayMs as dayMs,
  visitWeekday as weekday,
  visitDateLabel as dateLabel,
  visitStatusOptions as statusOptions,
} from '../visit-display';

export const visitPlanner: Example = {
  id: 'service-visits',
  title: 'Visit Planner',
  description:
    'Contractor coverage across a rolling three-week facilities schedule',
  setup(bench) {
    let firstDay = 0;
    let nextId = initialKitchens.length;
    const kitchens: Kitchen[] = structuredClone(initialKitchens);
    const visits: Visit[] = structuredClone(initialVisits);
    const activities: VisitActivity[] = [];
    const logActivities = (items: VisitActivity[]) =>
      addVisitActivities(activities, items);
    const activityDate = visitActivityDate;
    let selectedKitchenIds: number[] = [];
    let selectionPlugin: KeyedRowSelectionPlugin | undefined;
    const selectionReady = customElements
      .whenDefined('revo-grid')
      .then(() => bench.grid.componentOnReady())
      .then(() => bench.grid.getPlugins())
      .then(
        (plugins) =>
          (selectionPlugin = plugins.find(
            (plugin): plugin is KeyedRowSelectionPlugin =>
              plugin instanceof KeyedRowSelectionPlugin,
          )),
      );
    const clearSelected = () => {
      selectedKitchenIds = [];
      renderSelection();
      if (selectionPlugin) selectionPlugin.clear();
      else void selectionReady.then((plugin) => plugin?.clear());
    };
    const service = select(
      'Service',
      ['All Services', ...serviceLabels],
      'All Services',
      () => {
        clearSelected();
        bench.resetPage();
        refresh();
      },
    );
    const selectedStatuses = new Set<Status>();
    const statusGroup = make('div', '', 'visit-status-controls');
    const statusMenu = make('div', '', 'visit-status-select');
    statusGroup.append(statusMenu);
    const statusRoot = createRoot(statusMenu);
    bench.summary.hidden = true;
    const renderStatus = (allRows: ReturnType<typeof kitchenRows>) => {
      const source = statusOptions.map((option) => ({
        ...option,
        count: allRows
          .flatMap((row) => row.visits)
          .filter((visit) => visit.status === option.value).length,
      }));
      statusRoot.render(
        createElement(MultiSelect, {
          source,
          value: [...selectedStatuses],
          placeholder: 'Status',
          config: {
            ariaLabel: 'Status',
            multiSelect: true,
            selectedDisplay: 'count',
            topLayer: true,
            nativeTabNavigation: true,
          },
          onChange: (value: unknown) => {
            selectedStatuses.clear();
            for (const status of Array.isArray(value) ? value : [value])
              if (
                typeof status === 'string' &&
                statuses.includes(status as Status)
              )
                selectedStatuses.add(status as Status);
            clearSelected();
            bench.resetPage();
            refresh();
          },
          renderOption: (option: any, selected: boolean) =>
            createElement(
              'div',
              { className: 'option-content visit-status-multiselect-option' },
              createElement(Checkbox, {
                checked: selected,
                readOnly: true,
                tabIndex: -1,
                'aria-hidden': true,
              }),
              createElement('span', null, option.label),
              createElement(
                Badge,
                {
                  className: 'visit-status-count',
                  variant: 'neutral',
                  shape: 'pill',
                },
                String(option.count),
              ),
            ),
        }),
      );
    };
    bench.onDispose(() => statusRoot.unmount());
    const navigator = make('div', '', 'visit-navigation');
    const navigatorRoot = createRoot(navigator);
    const renderNavigator = () =>
      navigatorRoot.render(
        createElement(CalendarNavigator, {
          value: iso(firstDay),
          today: iso(0),
          stepDays: 7,
          labels: {
            previous: 'Previous week',
            next: 'Next week',
            today: 'Today',
            calendar: 'Start date',
            dialog: 'Choose start date',
            title: (value: ISODateString) => `Start date: ${value}`,
          },
          calendar: {
            referenceDate: iso(firstDay),
            weekStartsOn: 0,
            showOutsideDays: true,
            fixedWeeks: false,
            enableYearView: false,
            formatWeekday: (value: ISODateString) =>
              weekday.format(new Date(`${value}T00:00:00Z`)).slice(0, 2),
            popup: { className: 'visit-navigator-popup' },
          },
          onChange: (value: ISODateString) =>
            shift(diffInCalendarDays(iso(0), value)),
        }),
      );
    bench.onDispose(() => navigatorRoot.unmount());
    const addKitchen = button('Add Site', () => editKitchen());
    addKitchen.dataset.icon = 'store';
    bench.heading.append(
      navigator,
      addKitchen,
      button('Book Visit', () => bookVisit(), true),
    );
    const bookDue = (due: Visit[]) => {
      if (!due.length) return;
      const change = bookDueVisits(
        due,
        kitchens,
        visits,
        technicians,
        activities,
      );
      refresh();
      bench.report(
        change.message,
        change.undo
          ? () => {
              change.undo?.();
              refresh();
            }
          : undefined,
      );
    };
    const bookAll = button('Book due visits', () =>
      bookDue(
        kitchenRows().flatMap((row) =>
          row.visits.filter((visit) => visit.status === 'Due'),
        ),
      ),
    );
    const selectionPanel = make('div', '', 'visit-selection');
    selectionPanel.setAttribute('role', 'region');
    selectionPanel.setAttribute('aria-label', 'Selected sites');
    selectionPanel.hidden = true;
    const selectionSummary = make('div', '', 'visit-selection__summary');
    const confirmSelected = button('Confirm All', () => {
      const selected = kitchenRows().filter((row) =>
        selectedKitchenIds.includes(row.id),
      );
      const pending = selected.flatMap((row) =>
        row.visits
          .filter((visit) => visit.status === 'Awaiting')
          .map(
            (visit) =>
              (visit as Visit & { original?: Visit }).original ?? visit,
          ),
      );
      if (!pending.length) return;
      const undo = confirmScheduledVisits(pending, activities);
      refresh();
      bench.report(
        `${pending.length} ${pending.length === 1 ? 'visit' : 'visits'} confirmed.`,
        () => {
          undo();
          refresh();
        },
      );
    });
    confirmSelected.dataset.icon = 'calendar-add';
    const bookSelected = button('Book All', () =>
      bookDue(
        kitchenRows()
          .filter((row) => selectedKitchenIds.includes(row.id))
          .flatMap((row) =>
            row.visits.filter((visit) => visit.status === 'Due'),
          ),
      ),
    );
    bookSelected.dataset.icon = 'calendar-add';
    const removeSelected = deleteButton('Remove', () => {
      const ids = new Set(selectedKitchenIds);
      const removedKitchens = kitchens.flatMap((kitchen, index) =>
        ids.has(kitchen.id) ? [{ kitchen, index }] : [],
      );
      const removedVisits = visits.flatMap((visit, index) =>
        ids.has(visit.kitchen) ? [{ visit, index }] : [],
      );
      bench.form(
        'Remove sites?',
        [
          make(
            'p',
            `${removedKitchens.length} ${removedKitchens.length === 1 ? 'site' : 'sites'} and ${removedVisits.length} visits will leave the plan.`,
          ),
        ],
        () => {
          const change = removeVisitSites(ids, kitchens, visits);
          clearSelected();
          refresh();
          bench.report(
            `${removedKitchens.length} ${removedKitchens.length === 1 ? 'site' : 'sites'} removed.`,
            () => {
              change.undo();
              refresh();
            },
          );
        },
        undefined,
        'Remove Sites',
        undefined,
        { submit: { variant: 'danger', icon: 'trash' } },
      );
    });
    removeSelected.classList.add('visit-selection__remove');
    const clearSelection = button('Clear', clearSelected);
    const selectionActions = make('div', '', 'visit-selection__actions');
    selectionActions.append(
      confirmSelected,
      bookSelected,
      removeSelected,
      clearSelection,
    );
    selectionPanel.append(selectionSummary, selectionActions);
    bench.grid.addEventListener('keyedrowselectionchange', (event) => {
      selectedKitchenIds = event.detail.keys.filter(
        (key): key is number => typeof key === 'number',
      );
      renderSelection();
    });
    function renderSelection() {
      const active = selectedKitchenIds.length > 0;
      selectionPanel.hidden = !active;
      for (const child of Array.from(bench.toolbar.children))
        if (child !== selectionPanel) (child as HTMLElement).hidden = active;
      if (!active) return;
      const rows = kitchenRows().filter((row) =>
        selectedKitchenIds.includes(row.id),
      );
      const windowVisits = rows.flatMap((row) => row.visits);
      const awaiting = windowVisits.filter(
        (visit) => visit.status === 'Awaiting',
      ).length;
      const due = windowVisits.filter((visit) => visit.status === 'Due').length;
      selectionSummary.replaceChildren(
        make(
          'strong',
          `${selectedKitchenIds.length} ${selectedKitchenIds.length === 1 ? 'site' : 'sites'} selected`,
        ),
        make('span', `  •  ${awaiting} awaiting  •  ${due} unbooked`),
      );
      confirmSelected.disabled = awaiting === 0;
      bookSelected.disabled = due === 0;
    }
    bookAll.dataset.icon = 'calendar-check';
    bench.toolbar.append(service, statusGroup, bookAll, selectionPanel);
    bench.onSearch(() => {
      clearSelected();
      bench.resetPage();
      refresh();
    });
    let columns = makeColumns();
    const syncCompact = () => {
      service.setOptionLabel(
        0,
        window.matchMedia('(max-width: 650px)').matches
          ? 'All'
          : 'All Services',
      );
      columns = makeColumns();
      refresh();
    };
    bench.onCompactChange(syncCompact);
    syncCompact();

    function shift(day: number) {
      clearSelected();
      firstDay = day;
      columns = makeColumns();
      refresh();
    }

    function kitchenRows(applyStatus = true) {
      return projectVisits(
        kitchens,
        visits,
        firstDay,
        bench.currentQuery(),
        service.value,
        selectedStatuses,
        applyStatus,
      );
    }

    function refresh() {
      renderNavigator();
      const allRows = kitchenRows(false);
      renderStatus(allRows);
      const rows = selectedStatuses.size
        ? allRows.filter((row) =>
            row.visits.some((visit) => selectedStatuses.has(visit.status)),
          )
        : allRows;
      const visible = rows.flatMap((row) => row.visits);
      const due = visible.filter((visit) => visit.status === 'Due').length;
      bookAll.disabled = !due;
      bookAll.textContent = 'Book All';
      bookAll.setAttribute(
        'aria-label',
        due ? `Book all ${due} unbooked visits` : 'Book all due visits',
      );
      bench.setSubtitle(
        `${dateLabel.format(fixedDate(firstDay))} to ${dateLabel.format(fixedDate(firstDay + 20))} • ${rows.length} sites`,
      );
      bench.render(columns, rows);
      renderSelection();
    }

    function makeColumns() {
      return createVisitColumns({
        firstDay,
        compact: window.matchMedia('(max-width: 650px)').matches,
        bookVisit,
        showVisit,
        showKitchen,
        editKitchen,
        showMultiple: (items, anchor) =>
          bench.form(
            'Visits on this day',
            items.map((item) =>
              button(`${services[item.service].label} · ${item.status}`, () =>
                showVisit(
                  (item as Visit & { original?: Visit }).original ?? item,
                  anchor,
                ),
              ),
            ),
            () => {},
          ),
      });
    }

    function showKitchen(kitchen: Kitchen) {
      kitchen = kitchens.find((item) => item.id === kitchen.id) ?? kitchen;
      const body = make('div', '', 'visit-book-editor visit-kitchen-view');
      const description = make('div', '', 'visit-kitchen-view__description');
      description.append(
        make('span', kitchen.address ?? ''),
        make(
          'span',
          `${kitchen.manager}  •  ${kitchen.volume === 'high' ? 'High activity' : 'Moderate activity'}`,
        ),
      );
      const tabs = make('div');
      const panel = make('div', '', 'visit-kitchen-content');
      panel.setAttribute('role', 'tabpanel');
      panel.id = `kitchen-tab-panel-${kitchen.id}`;
      const history = () => siteDetails(kitchen, visits, activities).history;
      const options = () => [
        {
          value: 'plan' as const,
          label: 'Plan',
          id: `kitchen-plan-tab-${kitchen.id}`,
          ariaControls: panel.id,
          count: kitchenPlan(kitchen, visits).length,
        },
        {
          value: 'history' as const,
          label: 'History',
          id: `kitchen-history-tab-${kitchen.id}`,
          ariaControls: panel.id,
          count:
            history().length +
            activities.filter((item) => item.kitchen === kitchen.id).length,
        },
      ];
      const tabProps = (value: 'plan' | 'history') => ({
        value,
        options: options(),
        onChange: showTab,
        ariaLabel: 'Site details',
        className: 'visit-kitchen-tabs rv-tabs--underline',
        countClassName: 'visit-kitchen-tabs__count',
      });
      const tabControl = mountTabs(tabs, tabProps('plan'));
      body.append(description, tabs, panel);
      function showTab(tab: 'plan' | 'history') {
        const plan = kitchenPlan(kitchen, visits),
          done = history(),
          changes = activities.filter((item) => item.kitchen === kitchen.id);
        tabControl.update(tabProps(tab));
        panel.setAttribute(
          'aria-labelledby',
          `kitchen-${tab}-tab-${kitchen.id}`,
        );
        panel.replaceChildren();
        if (tab === 'plan') {
          const { result, note } = siteDetails(kitchen, visits, activities);
          const card = make('section', '', 'visit-kitchen-plan');
          const head = make('div', '', 'visit-kitchen-plan__heading');
          const caption = make('div');
          caption.append(make('strong', 'Service Cycles'), make('small', note));
          const meter = make(
            'div',
            '',
            `visit-kitchen-plan__meter ${result.priority >= 3 ? 'bad' : result.priority ? 'warn' : 'good'}`,
          );
          const progress = createProgressElement(document, {
            label: `Coverage ${result.onTrack} of ${result.total}`,
            value: result.onTrack,
            max: result.total,
          });
          meter.append(
            progress,
            make('small', `${result.onTrack}/${result.total}`),
          );
          head.append(caption, meter);
          card.append(head);
          const grid = make('revo-grid', '', 'visit-kitchen-plan-grid');
          const compact = window.matchMedia('(max-width: 650px)').matches;
          grid.readonly = true;
          grid.theme = bench.grid.theme;
          grid.rowSize = 55;
          grid.hideAttribution = true;
          grid.style.setProperty('--revo-grid-header-height', '40px');
          grid.style.height = `${40 + plan.length * 55 + 2}px`;
          const columns = createVisitPlanColumns({
            kitchen,
            visits,
            plan,
            compact,
            showVisit,
            bookVisit: (preset) => bookVisit(preset, undefined, kitchen),
          });
          grid.columns = columns;
          grid.source = plan;
          card.append(grid);
          panel.append(card);
        } else {
          const section = make('section', '', 'visit-kitchen-history');
          const head = make('div', '', 'visit-kitchen-history__heading');
          const title = make('div');
          title.append(
            make('strong', 'History'),
            make('small', 'Signed-off visits and today’s changes'),
          );
          const exportButton = button('Export CSV', () =>
            exportSiteHistory(kitchen, done, changes),
          );
          head.append(title, exportButton);
          section.append(head);
          const list = make('div', '', 'visit-kitchen-history__list');
          for (const item of changes) {
            const row = make('div', '', 'visit-kitchen-history__row');
            const icon = make('span', '•', 'visit-kitchen-history__avatar');
            icon.setAttribute('aria-hidden', 'true');
            const copy = make('div', '', 'visit-kitchen-history__copy');
            copy.append(make('strong', item.title), make('small', item.detail));
            row.append(icon, copy, make('time', 'Today'));
            list.append(row);
          }
          for (const visit of done) {
            const row = make('div', '', 'visit-kitchen-history__row');
            const avatar = make(
              'span',
              visit.crew
                .split(' ')
                .map((part) => part[0])
                .join('')
                .slice(0, 2),
              'visit-kitchen-history__avatar',
            );
            avatar.setAttribute('aria-hidden', 'true');
            const copy = make('div', '', 'visit-kitchen-history__copy');
            copy.append(
              make('strong', `${services[visit.service].label} done`),
            );
            if (visit.notes) copy.append(make('small', visit.notes));
            copy.append(
              make(
                'small',
                `${visit.crew}${visit.report ? `  •  Report ${visit.report}` : ''}`,
              ),
            );
            row.append(
              avatar,
              copy,
              make('time', dateLabel.format(fixedDate(visit.day))),
            );
            list.append(row);
          }
          if (!done.length && !changes.length)
            list.append(make('p', 'No signed-off visits yet.'));
          section.append(list);
          panel.append(section);
        }
      }

      showTab('plan');
      const edit = button('Edit', () => editKitchen(kitchen, true));
      edit.dataset.icon = 'edit';
      const menuHost = make('div', '', 'visit-popover__menu-items');
      const menuRoot = createRoot(menuHost);
      const menu = make('details', '', 'visit-kitchen-view__menu');
      const trigger = createControl(document, 'summary');
      trigger.textContent = '⋯';
      trigger.setAttribute('aria-label', 'More actions');
      trigger.setAttribute('role', 'button');
      trigger.setAttribute('aria-haspopup', 'menu');
      menuRoot.render(
        createElement(
          Menu,
          {
            label: 'Site actions',
            onClose: () => {
              menu.open = false;
              trigger.focus();
            },
          },
          createElement(
            MenuItem,
            {
              onClick: () => {
                menu.open = false;
                editKitchen(kitchen, true);
              },
            },
            'Edit Site',
          ),
          createElement(
            MenuItem,
            {
              onClick: () => {
                menu.open = false;
                removeKitchen(kitchen);
              },
            },
            'Remove Site',
          ),
        ),
      );
      menu.append(trigger, menuHost);
      bench.form(
        kitchen.label,
        [body],
        () => {
          bookVisit({ kitchen }, undefined, kitchen);
          return false;
        },
        edit,
        'Book Visit',
        () => {
          tabControl.destroy();
          menuRoot.unmount();
        },
        {
          cancel: false,
          submit: { icon: 'calendar-add' },
          close: { label: 'Close', className: 'visit-book-close' },
          content: [menu],
        },
      );
    }

    function editKitchen(kitchen?: Kitchen, fromView = false) {
      if (kitchen)
        kitchen = kitchens.find((item) => item.id === kitchen!.id) ?? kitchen;
      const name = input('Site name', kitchen?.label);
      name.placeholder = 'Facility name';
      name.maxLength = 50;
      name.required = true;
      const address = input('Address', kitchen?.address);
      address.placeholder = 'Street and city';
      address.maxLength = 80;
      address.required = true;
      const manager = personSelect(
        'Area Manager',
        ['', ...areaManagers],
        kitchen?.manager ?? '',
      );
      manager.setOptionLabel(0, 'Pick a manager');
      manager.required = true;
      let selectedVolume: Kitchen['volume'] = kitchen?.volume ?? 'high';
      const volume = make('div');
      const volumeRoot = createRoot(volume);
      const renderVolume = () =>
        volumeRoot.render(
          createElement(RadioGroup, {
            label: 'Site activity',
            name: 'kitchen-volume',
            className: 'visit-book-status visit-kitchen-volume',
            value: selectedVolume,
            options: [
              { value: 'high', label: 'High activity' },
              { value: 'moderate', label: 'Moderate activity' },
            ],
            onChange: (value: string | number) => {
              if (value === 'high' || value === 'moderate') {
                selectedVolume = value;
                renderVolume();
                syncCycles();
              }
            },
          }),
        );
      renderVolume();
      const volumeHelp = make(
        'small',
        'Sets the lift inspection cycle: every 90 days at high volume, 180 at moderate',
        'visit-book-help',
      );
      const section = make('fieldset', '', 'visit-kitchen-services');
      section.append(make('legend', 'Services'));
      section.append(
        make(
          'small',
          kitchen
            ? 'Unchecking a service cancels its open visits'
            : 'Set when each was last done; without a date it is due today',
          'visit-book-help',
        ),
      );
      const selections = new Map<
        Service,
        {
          checkbox: HTMLInputElement;
          date: ReturnType<typeof calendarField>;
          cycle: HTMLElement;
        }
      >();
      for (const key of serviceKeys) {
        const line = make('div', '', 'visit-kitchen-service');
        const checkbox = createCheckboxElement(document, {
          checked: kitchen ? kitchen.services.includes(key) : true,
          'aria-label': services[key].label,
        });
        const serviceLabel = make('label', '', 'visit-kitchen-service-label');
        serviceLabel.append(make('span', services[key].label));
        const cycle = make('small', '', 'visit-book-help');
        serviceLabel.append(cycle);
        serviceLabel.prepend(checkbox);
        const date = calendarField(
          `${services[key].label} last done`,
          kitchen?.priorDone[key] == null ? '' : iso(kitchen.priorDone[key]),
        );
        date.max = iso(4);
        date.disabled = !checkbox.checked;
        const dateControl = make('div', '', 'visit-kitchen-date');
        checkbox.onchange = () => {
          date.disabled = !checkbox.checked;
          dateControl.classList.toggle('disabled', !checkbox.checked);
        };
        dateControl.append(date);
        selections.set(key, { checkbox, date, cycle });
        line.append(serviceLabel);
        if (!kitchen) line.append(dateControl);
        section.append(line);
      }
      const syncCycles = () => {
        const selected = selectedVolume;
        for (const [key, item] of selections)
          item.cycle.textContent = `Every ${services[key][selected]} days`;
      };
      syncCycles();
      const error = make('p', '', 'visit-book-error');
      error.setAttribute('role', 'alert');
      error.hidden = true;
      const body = make('div', '', 'visit-book-editor visit-kitchen-editor');
      body.append(
        make(
          'p',
          kitchen
            ? kitchen.label
            : 'Joins the plan on the last-done dates you set.',
          'visit-book-description',
        ),
        field('Name', name),
        field('Address', address),
        field('Area Manager', manager),
        volume,
        volumeHelp,
        section,
        error,
      );
      const remove =
        kitchen && deleteButton('Delete site', () => removeKitchen(kitchen));
      bench.form(
        kitchen ? 'Edit Site' : 'Add Site',
        [body],
        () => {
          const selected = serviceKeys.filter(
            (key) => selections.get(key)!.checkbox.checked,
          );
          const priorDone = kitchen
            ? { ...kitchen.priorDone }
            : Object.fromEntries(
                selected.flatMap((key) => {
                  const value = selections.get(key)!.date.valueAsNumber;
                  return Number.isFinite(value)
                    ? [[key, Math.round((value - start) / dayMs)]]
                    : [];
                }),
              );
          const draft: Kitchen = {
            id: kitchen?.id ?? nextId,
            label: name.value.trim(),
            address: address.value.trim(),
            manager: manager.value,
            volume: selectedVolume,
            services: selected,
            priorDone,
          };
          const problem = kitchenError(draft, kitchens, areaManagers);
          if (problem) {
            error.textContent = problem;
            error.hidden = false;
            return false;
          }
          if (kitchen) {
            const change = updateVisitSite(kitchen, draft, visits, activities);
            refresh();
            bench.report(change.message, () => {
              change.undo();
              refresh();
            });
            if (fromView) {
              showKitchen(kitchen);
              return false;
            }
          } else {
            nextId++;
            kitchens.push(draft);
            const undoActivity = logActivities([
              { kitchen: draft.id, title: 'Site added', detail: '' },
            ]);
            bench.resetPage();
            refresh();
            bench.report(`Site added. ${draft.label}`, () => {
              const index = kitchens.indexOf(draft);
              if (index >= 0) kitchens.splice(index, 1);
              undoActivity();
              refresh();
            });
            showKitchen(draft);
            return false;
          }
          return true;
        },
        remove,
        kitchen ? 'Save Changes' : 'Add Site',
        () => volumeRoot.unmount(),
        { close: { label: 'Close', className: 'visit-book-close' } },
      );
    }

    function removeKitchen(kitchen: Kitchen) {
      const removed = visits.flatMap((visit, index) =>
        visit.kitchen === kitchen.id ? [{ visit, index }] : [],
      );
      bench.form(
        'Remove site?',
        [
          make(
            'p',
            `${kitchen.label} and its ${removed.length} visits will leave the plan.`,
          ),
        ],
        () => {
          if (!kitchens.includes(kitchen)) return;
          const change = removeVisitSites(
            new Set([kitchen.id]),
            kitchens,
            visits,
          );
          refresh();
          bench.report(
            `Site removed. ${kitchen.label} left the plan with ${removed.length} visits.`,
            () => {
              change.undo();
              refresh();
            },
          );
        },
        undefined,
        'Remove Site',
        undefined,
        { submit: { variant: 'danger', icon: 'trash' } },
      );
    }

    function bookVisit(
      preset?: { kitchen: Kitchen; day?: number; service?: Service },
      editing?: Visit,
      origin?: Kitchen,
    ) {
      const kitchen = selectOptions(
        'Site',
        [
          { value: '', label: 'Pick a site' },
          ...kitchens.map((item) => ({
            value: String(item.id),
            label: item.label,
          })),
        ],
        editing
          ? String(editing.kitchen)
          : preset
            ? String(preset.kitchen.id)
            : '',
      );
      kitchen.disabled = !!editing;
      kitchen.required = true;
      const type = selectOptions(
        'Service',
        [{ value: '', label: 'Pick a site first' }],
        '',
      );
      type.required = true;
      const date = input(
        'Visit date',
        editing ? iso(editing.day) : preset?.day != null ? iso(preset.day) : '',
        'date',
      );
      date.hidden = true;
      date.removeAttribute('aria-label');
      const dateTrigger = button('', () => openBookingCalendar());
      dateTrigger.className = 'visit-book-date-trigger';
      dateTrigger.dataset.icon = 'calendar-add';
      dateTrigger.setAttribute('aria-label', 'Visit date');
      dateTrigger.setAttribute('aria-haspopup', 'dialog');
      const dateDescription = make('span', '', 'visit-date-description');
      dateDescription.id = 'visit-date-description';
      dateTrigger.setAttribute('aria-describedby', dateDescription.id);
      const updateDateLabel = () => {
        const value = date.value
          ? dateLabel.format(new Date(`${date.value}T00:00:00Z`))
          : '';
        dateTrigger.textContent = value || 'Pick a day';
        dateDescription.textContent = value
          ? `Selected ${value}`
          : 'No date selected';
        dateTrigger.classList.toggle('empty', !date.value);
      };
      updateDateLabel();
      const time = selectOptions(
        'Time',
        Object.entries(visitWindows).map(([value, label]) => ({
          value,
          label,
        })),
        '',
      );
      const crew = personSelect('Technician', [''], '');
      crew.setOptions([{ value: '', label: 'Pick a service first' }]);
      crew.required = true;
      const crewHelp = make('small', '', 'visit-book-help');
      const availability = make('p', '', 'visit-book-availability');
      availability.setAttribute('role', 'status');
      availability.setAttribute('aria-live', 'polite');
      const dateHelp = make('small', '', 'visit-book-help');
      let selectedStatus: Status =
        editing?.status === 'Booked' ? 'Booked' : 'Awaiting';
      const statusGroup = make('div');
      const statusRoot = createRoot(statusGroup);
      const renderVisitStatus = () =>
        statusRoot.render(
          createElement(RadioGroup, {
            label: 'Status',
            name: 'visit-status',
            className: 'visit-book-status',
            value: selectedStatus,
            options: [
              { value: 'Awaiting', label: 'Awaiting' },
              { value: 'Booked', label: 'Confirmed' },
            ],
            onChange: (value: string | number) => {
              if (value === 'Awaiting' || value === 'Booked') {
                selectedStatus = value;
                renderVisitStatus();
              }
            },
          }),
        );
      renderVisitStatus();
      const statusHelp = make(
        'small',
        'Confirmed once the vendor has said yes to the day',
        'visit-book-help',
      );
      const notes = createControl(document, 'textarea');
      notes.setAttribute('aria-label', 'Notes for the Crew');
      notes.placeholder = 'Access, parking, who to ask for';
      notes.maxLength = 160;
      notes.value = editing?.notes ?? '';
      const error = make('p', '', 'visit-book-error');
      error.setAttribute('role', 'alert');
      error.hidden = true;
      const description = make(
        'p',
        'One visit a day per site.',
        'visit-book-description',
      );
      const body = make(
        'div',
        '',
        'visit-book-editor visit-book-editor--visit',
      );
      const firstRow = make('div', '', 'visit-book-row');
      firstRow.append(field('Site', kitchen), field('Service', type));
      const dateField = make('div', '', 'workbench-field');
      dateField.append(
        make('span', 'Date'),
        dateTrigger,
        dateDescription,
        date,
        dateHelp,
      );
      const secondRow = make('div', '', 'visit-book-row');
      secondRow.append(dateField, field('Time', time));
      const crewField = field('Technician', crew);
      crewField.append(crewHelp);
      body.append(
        description,
        firstRow,
        secondRow,
        crewField,
        availability,
        statusGroup,
        statusHelp,
        field('Notes for the Crew', notes),
        error,
      );
      function updateAvailability() {
        if (!crew.value || !date.value || !time.value) {
          availability.textContent =
            'Select a date, time and technician to check availability.';
          availability.dataset.state = 'pending';
          return;
        }
        const day = Math.round((date.valueAsNumber - start) / dayMs);
        const clash = technicianConflict(
          crew.value,
          day,
          time.value as VisitWindow,
          visits,
          editing,
        );
        const place =
          clash && kitchens.find((item) => item.id === clash.kitchen)?.label;
        const windowPhrase =
          time.value === 'afternoon'
            ? 'in the afternoon'
            : visitWindows[time.value as VisitWindow].toLowerCase();
        availability.textContent = clash
          ? `${crew.value} is already booked at ${place ?? 'another site'} ${windowPhrase}.`
          : `${crew.value} is available ${windowPhrase} on ${dateLabel.format(fixedDate(day))}.`;
        availability.dataset.state = clash ? 'conflict' : 'available';
      }
      function rebuildServices(selected?: Service) {
        const unit = kitchen.value
          ? kitchens.find((item) => item.id === Number(kitchen.value))
          : undefined;
        type.setOptions([
          { value: '', label: unit ? 'Pick a service' : 'Pick a site first' },
          ...(unit?.services ?? []).map((key) => ({
            value: key,
            label: services[key].label,
          })),
        ]);
        type.disabled = !unit;
        type.value =
          selected && unit?.services.includes(selected) ? selected : '';
        rebuildCrew();
      }
      function rebuildCrew() {
        const key = type.value as Service | '';
        crew.setOptions([
          {
            value: '',
            label: key ? 'Pick a technician' : 'Pick a service first',
          },
          ...technicians
            .filter((person) => person.service === key)
            .map((person) => ({ value: person.name, label: person.name })),
        ]);
        crew.disabled = !key;
        if (key) {
          const day = date.value
            ? Math.round((date.valueAsNumber - start) / dayMs)
            : 4;
          const suggestion = suggestCrew(key, day, visits, technicians);
          crew.value = suggestion.crew;
          time.value = suggestion.window;
          crewHelp.textContent = `Only crews certified for ${services[key].label.toLowerCase()}`;
        } else {
          crewHelp.textContent = '';
        }
        const unit = kitchen.value
          ? kitchens.find((item) => item.id === Number(kitchen.value))
          : undefined;
        description.textContent = unit
          ? key
            ? `${services[key].label} at ${unit.label}`
            : unit.label
          : 'One visit a day per site.';
        const state =
          unit && key
            ? serviceStates(unit, visits).find((item) => item.service === key)
            : undefined;
        dateHelp.textContent = state
          ? `Due ${weekday.format(fixedDate(state.due))}, ${dateLabel.format(fixedDate(state.due))}`
          : '';
        error.hidden = true;
        updateAvailability();
      }
      kitchen.onchange = () => rebuildServices(type.value as Service);
      type.onchange = rebuildCrew;
      date.onchange = () => {
        updateDateLabel();
        rebuildCrew();
      };
      time.onchange = () => {
        error.hidden = true;
        updateAvailability();
      };
      crew.onchange = () => {
        error.hidden = true;
        updateAvailability();
      };
      rebuildServices(editing?.service ?? preset?.service);
      if (editing) {
        crew.value = editing.crew;
        time.value = editing.window ?? 'opening';
      }
      updateAvailability();
      function openBookingCalendar() {
        void bench.grid.getPlugins().then((plugins) => {
          const popover = plugins.find(
            (plugin) => plugin instanceof GridPopoverPlugin,
          );
          if (!popover || !dateTrigger.isConnected) return;
          const host = make('div', '', 'visit-calendar visit-date-popup');
          const root = createRoot(host);
          const selected = date.value
            ? (date.value as ISODateString)
            : undefined;
          popover.open(dateTrigger, {
            label: 'Choose visit date',
            content: host,
            cleanup: () => root.unmount(),
            align: 'start',
            className: 'visit-popover',
          });
          root.render(
            createElement(CalendarPicker, {
              selected,
              defaultMonth:
                `${(selected ?? iso(4)).slice(0, 7)}-01` as ISODateString,
              referenceDate: iso(4),
              weekStartsOn: 0,
              showOutsideDays: true,
              fixedWeeks: false,
              enableYearView: false,
              formatWeekday: (value: string) =>
                weekday.format(new Date(`${value}T00:00:00Z`)).slice(0, 2),
              isDateDisabled: (value: string) => {
                const day = Math.round(
                  (Date.parse(`${value}T00:00:00Z`) - start) / dayMs,
                );
                return (
                  day < 4 ||
                  (!!kitchen.value &&
                    visits.some(
                      (item) =>
                        item !== editing &&
                        item.kitchen === Number(kitchen.value) &&
                        item.day === day,
                    ))
                );
              },
              onSelectionChange: (value: ISODateString | undefined) => {
                if (!value) return;
                date.value = value;
                date.dispatchEvent(new Event('change', { bubbles: true }));
                popover.close(true);
              },
            }),
          );
          requestAnimationFrame(() => popover.position());
        });
      }
      bench.form(
        editing ? 'Edit Visit' : 'Book Visit',
        [body],
        () => {
          if (!kitchen.value) {
            error.textContent = 'Pick the site to visit.';
            error.hidden = false;
            return false;
          }
          const draft: Visit = {
            kitchen: Number(kitchen.value),
            service: type.value as Service,
            day: Math.round((date.valueAsNumber - start) / dayMs),
            window: time.value as VisitWindow,
            crew: crew.value,
            status: selectedStatus,
            notes: notes.value.trim(),
            report: '',
          };
          const problem = bookingError(
            draft,
            kitchens,
            visits,
            technicians,
            editing,
          );
          if (problem) {
            error.textContent = problem;
            error.hidden = false;
            return false;
          }
          const change = saveVisitBooking(
            draft,
            kitchens,
            visits,
            activities,
            editing,
          );
          refresh();
          bench.report(change.message, () => {
            change.undo();
            refresh();
          });
          if (origin) {
            showKitchen(origin);
            return false;
          }
          return true;
        },
        origin ? button('Back', () => showKitchen(origin)) : undefined,
        editing ? 'Save Changes' : 'Book Visit',
        () => statusRoot.unmount(),
        { close: { label: 'Close', className: 'visit-book-close' } },
      );
    }

    function showVisit(visit: Visit, anchor: HTMLElement) {
      visit =
        visits.find(
          (item) =>
            item.kitchen === visit.kitchen &&
            item.day === visit.day &&
            item.service === visit.service,
        ) ?? visit;
      void bench.grid.getPlugins().then((plugins) => {
        const popover = plugins.find(
          (plugin) => plugin instanceof GridPopoverPlugin,
        );
        const kitchen = kitchens.find((item) => item.id === visit.kitchen);
        if (!popover || !kitchen || !anchor.isConnected) return;
        const insideKitchen = !!anchor.closest('.visit-kitchen-view');
        const effective = effectiveStatus(visit);
        const state = serviceStates(kitchen, visits).find(
          (item) => item.service === visit.service,
        );
        const body = make('div', '', 'visit-popover__body');
        const header = make('div', '', 'visit-popover__header');
        const title = make('div', '', 'visit-popover__title');
        title.append(
          make('strong', services[visit.service].label),
          make('small', kitchen.label),
        );
        const badge = make(
          'span',
          effective === 'Booked'
            ? 'Confirmed'
            : effective === 'Completed'
              ? 'Done'
              : effective,
          `visit-popover__badge visit-popover__badge--${effective.toLowerCase()}`,
        );
        const menu = make('details', '', 'visit-popover__menu');
        const menuTrigger = createControl(document, 'summary');
        menuTrigger.textContent = '⋯';
        menuTrigger.setAttribute('aria-label', 'More visit actions');
        menuTrigger.setAttribute('role', 'button');
        const menuItems = make('div', '', 'visit-popover__menu-items');
        menuTrigger.setAttribute('aria-haspopup', 'menu');
        const removeVisit = () => {
          popover.close();
          bench.form(
            effective === 'Completed' ? 'Delete record?' : 'Cancel visit?',
            [make('p', `${services[visit.service].label} at ${kitchen.label}`)],
            () => {
              const undo = removeScheduledVisit(visit, visits, activities);
              if (!undo) return;
              refresh();
              bench.report(
                effective === 'Completed'
                  ? 'Record deleted.'
                  : 'Visit cancelled.',
                () => {
                  undo();
                  refresh();
                },
              );
            },
            undefined,
            effective === 'Completed' ? 'Delete Record' : 'Cancel Visit',
          );
        };
        let menuRoot: ReturnType<typeof createRoot> | undefined;
        const openBody = () => {
          popover.open(anchor, {
            label: services[visit.service].label,
            content: body,
            positionAnchor: anchor.closest<HTMLElement>('.rgCell') ?? anchor,
            className: 'visit-popover',
            cleanup: () => {
              menuRoot?.unmount();
              menuRoot = undefined;
            },
          });
          menuRoot = createRoot(menuItems);
          menuRoot.render(
            createElement(
              Menu,
              {
                label: 'Visit actions',
                onClose: () => {
                  menu.open = false;
                  menuTrigger.focus();
                },
              },
              createElement(
                MenuItem,
                {
                  onClick: () => {
                    popover.close();
                    showKitchen(kitchen);
                  },
                },
                'View Site',
              ),
              effective !== 'Completed'
                ? createElement(
                    MenuItem,
                    {
                      onClick: () => {
                        popover.close();
                        bookVisit(undefined, visit);
                      },
                    },
                    'Edit Visit',
                  )
                : null,
              createElement(
                MenuItem,
                { onClick: removeVisit },
                effective === 'Completed' ? 'Delete Record' : 'Cancel Visit',
              ),
            ),
          );
        };
        menu.append(menuTrigger, menuItems);
        header.append(title, badge, menu);
        body.append(header);
        const rows = make('dl', '', 'visit-popover__rows');
        const addRow = (label: string, value: string) => {
          rows.append(make('dt', label), make('dd', value));
        };
        const fullDate = (day: number) =>
          `${weekday.format(fixedDate(day))}, ${dateLabel.format(fixedDate(day))}`;
        addRow('Date', fullDate(visit.day));
        addRow('Time', visitWindows[visit.window ?? 'opening']);
        rows.append(make('dt', 'Crew'));
        const crewValue = make('dd', '', 'visit-popover__crew');
        const avatar = make(
          'span',
          visit.crew
            ? visit.crew
                .split(' ')
                .map((part) => part[0])
                .join('')
                .slice(0, 2)
            : '?',
          'visit-popover__avatar',
        );
        avatar.setAttribute('aria-hidden', 'true');
        const person = make('span');
        person.append(
          make('span', visit.crew || 'Unassigned'),
          make('small', vendor[visit.service][0]),
        );
        crewValue.append(avatar, person);
        rows.append(crewValue);
        const contact = make('dd');
        const phone = make(
          'a',
          vendor[visit.service][1],
          'visit-popover__contact',
        );
        phone.href = `tel:${vendor[visit.service][1].replace(/[^+0-9]/g, '')}`;
        const email = make(
          'a',
          '',
          'visit-popover__contact visit-popover__email',
        );
        email.href = `mailto:${vendor[visit.service][2]}?subject=${encodeURIComponent(`${services[visit.service].label} at ${kitchen.label}, ${fullDate(visit.day)}`)}`;
        email.setAttribute('aria-label', `Email ${vendor[visit.service][0]}`);
        contact.className = 'visit-popover__contact-row';
        contact.append(phone, email);
        rows.append(make('dt', 'Contact'), contact);
        if (visit.report) addRow('Report', visit.report);
        if (state) {
          const delta = visit.day - state.due;
          addRow(
            'Cycle',
            effective === 'Completed'
              ? `Every ${services[visit.service][kitchen.volume]} days`
              : effective === 'Missed'
                ? `Was due ${dateLabel.format(fixedDate(state.due))}`
                : delta > 0
                  ? `${delta} ${delta === 1 ? 'day' : 'days'} after due ${dateLabel.format(fixedDate(state.due))}`
                  : `Covers due ${dateLabel.format(fixedDate(state.due))}`,
          );
          if (effective === 'Missed')
            rows.lastElementChild?.classList.add('visit-popover__overdue');
        }
        if (visit.notes) addRow('Notes', visit.notes);
        body.append(rows);
        const update = (draft: Partial<Visit>, message: string) => {
          const undo = updateScheduledVisit(visit, draft, activities);
          popover.close();
          refresh();
          if (insideKitchen) showKitchen(kitchen);
          bench.report(message, () => {
            undo();
            refresh();
          });
        };
        const openDateForm = (mode: 'move' | 'signoff') => {
          const form = make(
            'form',
            '',
            `visit-popover__form visit-calendar-form visit-calendar-form--${mode}`,
          );
          form.append(
            make('strong', mode === 'move' ? 'Move Visit' : 'Sign Off Visit'),
          );
          form.append(
            make(
              'small',
              mode === 'move'
                ? `${services[visit.service].label} is due ${state ? dateLabel.format(fixedDate(state.due)) : 'today'}, the underlined day`
                : `${services[visit.service].label}, on the day the crew came`,
            ),
          );
          const calendar = make('div', '', 'visit-calendar');
          form.append(calendar);
          const report = input('Report No.');
          report.maxLength = 24;
          report.placeholder = 'Job sheet or certificate';
          if (mode === 'signoff') form.append(field('Report No.', report));
          const actions = make('div', '', 'visit-popover__actions');
          const back = button('Back', openBody);
          actions.append(back);
          if (mode === 'signoff') {
            const submit = createButtonElement(document, {
              label: 'Sign Off',
              className: 'rv-btn rv-btn-primary primary',
            });
            submit.type = 'submit';
            submit.dataset.visitIcon = 'check';
            actions.append(submit);
          }
          form.append(actions);
          let selected = iso(
            mode === 'move' ? visit.day : Math.min(visit.day, 4),
          );
          const root = createRoot(calendar);
          const dateToDay = (value: string) =>
            Math.round((Date.parse(`${value}T00:00:00Z`) - start) / dayMs);
          const render = () =>
            root.render(
              createElement(CalendarPicker, {
                selected,
                defaultMonth: `${selected.slice(0, 7)}-01` as ISODateString,
                referenceDate: iso(4),
                weekStartsOn: 0,
                showOutsideDays: true,
                fixedWeeks: false,
                enableYearView: false,
                formatWeekday: (date: string) =>
                  weekday.format(new Date(`${date}T00:00:00Z`)).slice(0, 2),
                isDateDisabled: (date: string) =>
                  (mode === 'move'
                    ? dateToDay(date) < 4
                    : dateToDay(date) > 4) ||
                  visits.some(
                    (item) =>
                      item !== visit &&
                      item.kitchen === visit.kitchen &&
                      item.day === dateToDay(date),
                  ),
                dayClassName: (date: string) =>
                  mode === 'move' && state && date === iso(state.due)
                    ? 'visit-calendar__due'
                    : undefined,
                onSelectionChange: (date: ISODateString | undefined) => {
                  if (!date) return;
                  selected = date;
                  if (mode === 'move') {
                    const day = dateToDay(date);
                    if (day === visit.day) popover.close();
                    else
                      update(
                        { day, status: 'Awaiting' },
                        `Visit moved. ${services[visit.service].label} awaits its vendor's confirmation.`,
                      );
                  } else render();
                },
              }),
            );
          form.onsubmit = (event) => {
            event.preventDefault();
            update(
              {
                day: dateToDay(selected),
                status: 'Completed',
                report: report.value.trim(),
              },
              `${services[visit.service].label} signed off.`,
            );
          };
          popover.open(anchor, {
            label: mode === 'move' ? 'Move Visit' : 'Sign Off Visit',
            content: form,
            cleanup: () => root.unmount(),
            positionAnchor: anchor.closest<HTMLElement>('.rgCell') ?? anchor,
            className: 'visit-popover',
          });
          render();
          requestAnimationFrame(() => popover.position());
        };
        if (effective !== 'Completed') {
          const actions = make('div', '', 'visit-popover__actions');
          const moveButton = button('Reschedule', () => openDateForm('move'));
          moveButton.dataset.visitIcon = 'calendar';
          actions.append(moveButton);
          if (effective === 'Awaiting')
            actions.append(
              button(
                'Confirm',
                () => update({ status: 'Booked' }, 'Visit confirmed.'),
                true,
              ),
            );
          else if (effective === 'Missed' || visit.day <= 4) {
            const done = button(
              'Mark Done',
              () => openDateForm('signoff'),
              true,
            );
            done.dataset.visitIcon = 'check';
            actions.append(done);
          }
          body.append(actions);
        }
        openBody();
      });
    }
  },
};
