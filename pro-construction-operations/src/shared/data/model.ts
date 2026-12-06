import type {
  ConstructionDepartment,
  ConstructionModel,
  ConstructionTask,
  ProjectEntity,
} from '../types';
import tasksCsv from '../../csv/tasks.csv?raw';
import resourcesCsv from '../../csv/resources.csv?raw';
import lookAheadCsv from '../../csv/lookahead.csv?raw';
import dependenciesCsv from '../../csv/dependencies.csv?raw';
import { parseCsv } from './csv';

const departmentLabel: Record<ConstructionDepartment, string> = {
  projects: 'Project',
  fabrication: 'Fabrication',
  installation: 'Installation',
  procurement: 'Procurement',
  external: 'External',
};
const asNumber = (value: string | undefined) => Number(value || 0);
const taskId = (projectRef: string, id: string) => `task:${projectRef}:${id}`;
const projectId = (projectRef: string) => `project:${projectRef}`;
const mapDepartment = (value: string): ConstructionDepartment =>
  value === 'construction'
    ? 'installation'
    : value === 'fabrication' || value === 'procurement' || value === 'external'
      ? value
      : 'projects';
const status = (source: string, percent: number) =>
  percent >= 100
    ? 'done'
    : source === 'open'
      ? 'blocked'
      : source === 'in_progress' || source === 'confirmed' || percent > 0
        ? 'in-progress'
        : 'not-started';
const statusLabels: Record<ReturnType<typeof status>, string> = {
  'not-started': 'New',
  'in-progress': 'Progress',
  blocked: 'Blocked',
  done: 'Done',
};

function taskStatus(source: string, percent: number) {
  const workflowStatus = status(source, percent);
  const statusLabel =
    source === 'confirmed'
      ? 'Confirmed'
      : source === 'planned'
        ? 'Planned'
        : statusLabels[workflowStatus];
  return { workflowStatus, statusLabel };
}

const resourceKey = (name: string) =>
  `resource:${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

const resourceAvatars = import.meta.glob<string>(
  '../../assets/resource-avatars/*.webp',
  { eager: true, import: 'default', query: '?url' },
);

function resourceNameKey(name = '') {
  const key = name.trim().toLowerCase();
  return key === 'hired ewp' ? 'hired ewp - scissor lift' : key;
}

export function projectRow(project: ProjectEntity): ConstructionTask {
  return {
    id: project.id,
    parentId: null,
    projectRef: project.projectRef,
    legacyTaskId: project.legacyTaskId,
    entityKind: 'task',
    source: 'master',
    name: project.name,
    type: 'summary',
    startDate: project.startDate,
    endDate: project.endDate,
    percentDone: project.percentDone,
    ...taskStatus('', project.percentDone),
    calendarId: 'cal-office_mon_fri',
    department: 'projects',
    departmentLabel: 'Project',
    notes: project.notes,
    tags: ['project'],
  };
}

export function buildConstructionModel(
  input = { tasksCsv, resourcesCsv, lookAheadCsv, dependenciesCsv },
): ConstructionModel {
  const sourceTasks = parseCsv(input.tasksCsv);
  const sourceResources = parseCsv(input.resourcesCsv);
  const lookAhead = parseCsv(input.lookAheadCsv);
  const sourceDependencies = parseCsv(input.dependenciesCsv);
  const projectSource = sourceTasks.filter(({ type }) => type === 'project');
  const projects: ProjectEntity[] = projectSource.map((row) => ({
    id: projectId(row.project_ref),
    projectRef: row.project_ref,
    legacyTaskId: row.id,
    name: row.name,
    startDate: row.start,
    endDate: row.finish,
    percentDone: asNumber(row.percent_complete),
    notes: row.notes,
  }));
  const projectRefs = new Set(projects.map(({ projectRef }) => projectRef));
  const resources = sourceResources.map((row) => {
    const id = resourceKey(row.name);
    const avatarFile = id.slice('resource:'.length);
    return {
      id,
      name: row.name,
      avatarUrl:
        resourceAvatars[`../../assets/resource-avatars/${avatarFile}.webp`],
      role: row.type,
      calendarId: `cal-${row.calendar || 'office_mon_fri'}`,
      allocationCapacity: 100,
      hourlyCost: 0,
      headcount: asNumber(row.headcount),
      capacityHoursPerDay: asNumber(row.capacity_hours_per_day),
      costBasis: row.cost_basis,
      notes: row.notes,
    };
  });
  const resourceByName = new Map(
    resources.map((resource) => [resourceNameKey(resource.name), resource]),
  );
  const canonical = sourceTasks
    .filter(({ type }) => type !== 'project')
    .map((row): ConstructionTask => {
      const department = mapDepartment(row.department);
      const parentId = row.parent_id
        ? projectSource.some((project) => project.id === row.parent_id)
          ? projectId(row.project_ref)
          : taskId(row.project_ref, row.parent_id)
        : null;
      return {
        id: taskId(row.project_ref, row.id),
        parentId,
        projectRef: row.project_ref,
        legacyTaskId: row.id,
        entityKind: 'task',
        source: 'master',
        name: row.name,
        type:
          row.type === 'phase'
            ? 'summary'
            : row.type === 'milestone'
              ? 'milestone'
              : 'task',
        startDate: row.start,
        endDate: row.finish,
        ...(row.type === 'milestone' ? { duration: 0 } : {}),
        percentDone: asNumber(row.percent_complete),
        ...taskStatus('', asNumber(row.percent_complete)),
        calendarId:
          resourceByName.get(resourceNameKey(row.owner))?.calendarId ??
          'cal-office_mon_fri',
        department,
        departmentLabel: departmentLabel[department],
        resourceName: row.owner,
        wbs: row.wbs,
        notes: row.notes,
        tags: [row.wbs, department],
      };
    });
  const masterByLegacy = new Map(
    canonical
      .filter((task) => task.legacyTaskId)
      .map((task) => [`${task.projectRef}:${task.legacyTaskId}`, task]),
  );
  const generated: ConstructionTask[] = [];
  const orphanLookAheadRows: string[] = [];
  const residualTaskIds: string[] = [];
  const constraintsByProject = new Map<string, string>();
  for (const row of lookAhead) {
    if (!projectRefs.has(row.project_ref)) {
      orphanLookAheadRows.push(row.id);
      continue;
    }
    const master = row.master_task_id
      ? masterByLegacy.get(`${row.project_ref}:${row.master_task_id}`)
      : undefined;
    let parentId = master?.id;
    if (!parentId) {
      let constraintId = constraintsByProject.get(row.project_ref);
      if (!constraintId) {
        constraintId = `task:${row.project_ref}:constraints`;
        constraintsByProject.set(row.project_ref, constraintId);
        generated.push({
          id: constraintId,
          parentId: projectId(row.project_ref),
          projectRef: row.project_ref,
          entityKind: 'context',
          source: 'lookahead',
          name: 'Constraints & logistics',
          type: 'summary',
          startDate: row.start,
          endDate: row.finish,
          percentDone: 0,
          ...taskStatus('', 0),
          calendarId: 'cal-site_mon_fri',
          department: 'projects',
          departmentLabel: 'Project',
          tags: ['constraints'],
        });
      }
      parentId = constraintId;
    }
    const department =
      row.crew_or_party === 'Workshop Crew' ? 'fabrication' : 'installation';
    const isMilestone =
      row.start === row.finish &&
      (row.activity_type === 'delivery' || row.activity_type === 'inspection');
    generated.push({
      id: `task:${row.project_ref}:lookahead:${row.id}`,
      parentId,
      projectRef: row.project_ref,
      legacyTaskId: row.master_task_id || undefined,
      entityKind: master ? 'execution' : 'context',
      source: 'lookahead',
      name: row.name,
      type: isMilestone ? 'milestone' : 'task',
      startDate: row.start,
      endDate: row.finish,
      ...(isMilestone ? { duration: 0 } : {}),
      percentDone: row.status === 'in_progress' ? 45 : 0,
      ...taskStatus(row.status, 0),
      calendarId:
        resourceByName.get(resourceNameKey(row.crew_or_party))?.calendarId ??
        'cal-site_mon_fri',
      department,
      departmentLabel: departmentLabel[department],
      workArea: row.work_area,
      resourceName: row.crew_or_party,
      originalStatus: row.status,
      legacyPushToMaster: row.push_to_master,
      notes: row.notes,
      tags: [row.work_area, row.activity_type],
    });
  }
  for (const master of canonical.filter((task) => task.type === 'task')) {
    const details = generated.filter(
      (task) => task.parentId === master.id && task.entityKind === 'execution',
    );
    if (!details.length) continue;
    const starts = details.map(({ startDate }) => String(startDate));
    const ends = details.map(({ endDate }) => String(endDate));
    if (
      Math.min(...starts.map(Date.parse)) >
        Date.parse(String(master.startDate)) ||
      Math.max(...ends.map(Date.parse)) < Date.parse(String(master.endDate))
    ) {
      const id = `${master.id}:residual`;
      residualTaskIds.push(id);
      generated.push({
        ...master,
        id,
        parentId: master.id,
        name: 'Remaining scheduled scope (generated)',
        entityKind: 'supplemental',
        generated: true,
        source: 'lookahead',
        startDate: String(master.startDate),
        endDate: String(master.endDate),
        percentDone: Math.max(0, 100 - Number(master.percentDone || 0)),
        workflowStatus: 'not-started',
        statusLabel: 'Remaining',
        tags: ['residual-scope'],
      });
    }
  }
  const tasks = [...canonical, ...generated];
  const assignments = tasks.flatMap((task) => {
    const resource = resourceByName.get(resourceNameKey(task.resourceName));
    return resource
      ? [
          {
            id: `assignment:${task.id}:${resource.id}`,
            taskId: task.id,
            resourceId: resource.id,
            allocationUnits: 100,
            responsibility: 'assigned',
          },
        ]
      : [];
  });
  const dependencies = sourceDependencies.map((row) => ({
    id: `dependency:${row.id}`,
    predecessorTaskId: taskId(
      sourceTasks.find((task) => task.id === row.predecessor_id)!.project_ref,
      row.predecessor_id,
    ),
    successorTaskId: taskId(
      sourceTasks.find((task) => task.id === row.successor_id)!.project_ref,
      row.successor_id,
    ),
    type: row.type === 'SS' ? 'start-to-start' : 'finish-to-start',
    lagDays: asNumber(row.lag_days),
    notes: row.notes,
  }));
  const calendars = [
    {
      id: 'cal-office_mon_fri',
      name: 'Office Mon–Fri',
      workingDays: [1, 2, 3, 4, 5],
      holidays: [],
      hoursPerDay: 8,
    },
    {
      id: 'cal-workshop_mon_fri',
      name: 'Workshop Mon–Fri',
      workingDays: [1, 2, 3, 4, 5],
      holidays: [],
      hoursPerDay: 8,
    },
    {
      id: 'cal-site_mon_fri',
      name: 'Site Mon–Fri',
      workingDays: [1, 2, 3, 4, 5],
      holidays: [],
      hoursPerDay: 8,
    },
    {
      id: 'cal-site_mon_sat',
      name: 'Site Mon–Sat',
      workingDays: [1, 2, 3, 4, 5, 6],
      holidays: [],
      hoursPerDay: 10,
    },
    {
      id: 'cal-supplier_lead_time',
      name: 'Supplier lead time',
      workingDays: [1, 2, 3, 4, 5],
      holidays: [],
      hoursPerDay: 8,
    },
    {
      id: 'cal-builder_programme',
      name: 'Builder programme',
      workingDays: [1, 2, 3, 4, 5],
      holidays: [],
      hoursPerDay: 8,
    },
  ];
  return {
    projects,
    tasks,
    dependencies,
    resources,
    assignments,
    calendars,
    diagnostics: { orphanLookAheadRows, residualTaskIds },
  };
}

export const CONSTRUCTION_MODEL = buildConstructionModel();

const constructionResourcesByName = new Map<
  string,
  { name: string; avatarUrl?: string }
>(
  CONSTRUCTION_MODEL.resources.map((resource) => [
    resourceNameKey(resource.name),
    resource,
  ]),
);

export function constructionResourceForName(name: string) {
  return constructionResourcesByName.get(resourceNameKey(name));
}
