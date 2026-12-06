// Real bundled portraits reused from our existing planning examples.
import lena from './assets/lena.webp';
import marcus from './assets/marcus.webp';
import esme from './assets/esme.webp';
import theo from './assets/theo.webp';
import violet from './assets/violet.webp';
import jules from './assets/jules.webp';

const portraitUrl = (asset: string) => new URL(asset, import.meta.url).href;
export const portraits = {
  lena: portraitUrl(lena),
  marcus: portraitUrl(marcus),
  esme: portraitUrl(esme),
  theo: portraitUrl(theo),
  violet: portraitUrl(violet),
  jules: portraitUrl(jules),
};
