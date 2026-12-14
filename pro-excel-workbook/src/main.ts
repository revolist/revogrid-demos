import '@revolist/revogrid-pro/styles.css';
import '@revolist/ui/styles.css';

async function bootstrap() {
  const host = document.querySelector<HTMLElement>('#app')!;
  switch (import.meta.env.MODE) {
    case 'react': {
      const [{ createElement }, { createRoot }, { default: Demo }] =
        await Promise.all([
          import('react'),
          import('react-dom/client'),
          import('./workbook.react'),
        ]);
      createRoot(host).render(createElement(Demo));
      break;
    }
    case 'vue': {
      const [{ createApp }, { default: Demo }] = await Promise.all([
        import('vue'),
        import('./workbook.vue'),
      ]);
      createApp(Demo).mount(host);
      break;
    }
    case 'angular': {
      const { publishFacade } = await import('@angular/compiler');
      publishFacade(globalThis);
      host.append(document.createElement('northstar-workbook'));
      const [{ bootstrapApplication }, { WorkbookComponent }] =
        await Promise.all([
          import('@angular/platform-browser'),
          import('./workbook.angular'),
        ]);
      await bootstrapApplication(WorkbookComponent);
      break;
    }
    default: {
      const { load } = await import('./workbook');
      load('#app');
    }
  }
}

void bootstrap();
