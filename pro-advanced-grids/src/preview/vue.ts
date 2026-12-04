import { createApp, type Component } from 'vue';
import '../styles/standalone.scss';

export function mountVue(component: Component) {
  createApp(component).mount('#app');
}
