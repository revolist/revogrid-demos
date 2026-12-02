import assert from 'node:assert/strict';
import test from 'node:test';
import { optionalPdf } from '../../vite.optional-pdf.ts';

test('keeps PDF.js external when the optional dependency is unavailable', () => {
  const plugin = optionalPdf();
  const importer = '/nonexistent/standalone-ui/native.js';
  assert.deepEqual(
    plugin.resolveId('pdfjs-dist/web/pdf_viewer.css?inline', importer),
    {
      id: 'pdfjs-dist/web/pdf_viewer.css?inline',
      external: true,
    },
  );
  assert.equal(plugin.resolveId('react', importer), null);
});
