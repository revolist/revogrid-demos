async function bootstrap() {
  const host = document.querySelector<HTMLElement>('#app')!;
  switch (import.meta.env.MODE) {
    case 'react': {
      const [{ createElement }, { createRoot }, { default: Demo }] =
        await Promise.all([
          import('react'),
          import('react-dom/client'),
          import('./react/Forecast'),
        ]);
      createRoot(host).render(createElement(Demo));
      break;
    }
    case 'vue': {
      const [{ createApp }, { default: Demo }] = await Promise.all([
        import('vue'),
        import('./vue/Forecast.vue'),
      ]);
      createApp(Demo).mount(host);
      break;
    }
    case 'angular': {
      await import('zone.js');
      const compiler = await import('@angular/compiler');
      compiler.publishFacade(globalThis);
      host.append(document.createElement('forecast-angular'));
      const [{ bootstrapApplication }, { ForecastAngular }] = await Promise.all(
        [
          import('@angular/platform-browser'),
          import('./angular/forecast.angular'),
        ],
      );
      await bootstrapApplication(ForecastAngular);
      break;
    }
    default: {
      const { load } = await import('./javascript/forecast');
      load('#app');
    }
  }
}

void bootstrap();
