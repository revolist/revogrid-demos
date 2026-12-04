import { mountAngular } from '../../../src/preview/angular';

void mountAngular('project-budget-angular', () => import('../../../src/examples/budget/angular/project-budget.angular').then((module) => module.ProjectBudgetAngular));
