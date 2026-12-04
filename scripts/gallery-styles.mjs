import { compileAsync } from 'sass-embedded';
import { join } from 'node:path';
import { root } from './catalog.mjs';

const sources = {
  '/assets/standalone-font.css': 'gallery/standalone-font.scss',
  '/assets/gallery.css': 'gallery/gallery.scss',
  '/assets/standalone-demo-shell.css': 'gallery/demo-shell.scss',
};

export async function galleryStyle(pathname) {
  const source = sources[pathname];
  if (!source) return undefined;
  return (await compileAsync(join(root, source))).css;
}
