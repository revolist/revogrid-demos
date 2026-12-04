import type { Type } from '@angular/core';
import '../styles/standalone.scss';

export async function mountAngular(selector: string, load: () => Promise<Type<unknown>>) {
  await import('zone.js');
  const compiler = await import('@angular/compiler');
  compiler.publishFacade(globalThis);
  document.querySelector<HTMLElement>('#app')!.append(document.createElement(selector));
  const [{ bootstrapApplication }, component] = await Promise.all([
    import('@angular/platform-browser'),
    load(),
  ]);
  await bootstrapApplication(component);
}
