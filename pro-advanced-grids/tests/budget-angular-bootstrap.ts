import { bootstrapApplication } from '@angular/platform-browser';
import { ProjectBudgetAngular } from '../src/examples/budget/angular/project-budget.angular';
document.getElementById('app')!.append(document.createElement('project-budget-angular'));
void bootstrapApplication(ProjectBudgetAngular);
