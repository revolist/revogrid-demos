import { createRequire } from 'node:module';

/** Leave PDF viewer imports external when the optional PDF.js peer is absent. */
export function optionalPdf() {
  return {
    name: 'optional-pdf-js',
    enforce: 'pre' as const,
    resolveId(source: string, importer?: string) {
      if (!/^pdfjs-dist(?:\/|$)/.test(source) || !importer) return null;
      try {
        createRequire(importer.split('?')[0]).resolve(source.split('?')[0]);
        return null;
      } catch {
        return { id: source, external: true };
      }
    },
  };
}
