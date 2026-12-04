async function start() {
  await import('zone.js');
  const compiler = await import('@angular/compiler');
  compiler.publishFacade(globalThis);
  await import('./fixtures/supplier-quality-angular-fixture');
}
void start();
