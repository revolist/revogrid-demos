import type { Workbook } from 'exceljs';
import excelJsUrl from 'exceljs/dist/exceljs.min.js?url';

type WorkbookConstructor = new () => Workbook;
type ExcelJsWindow = Window & { ExcelJS?: { Workbook: WorkbookConstructor } };

let workbookConstructor: Promise<WorkbookConstructor> | undefined;

function loadWorkbookConstructor(): Promise<WorkbookConstructor> {
  const browser = window as ExcelJsWindow;
  const previous = browser.ExcelJS;
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = excelJsUrl;
    script.onerror = () => {
      script.remove();
      reject(new Error('Could not export the workbook.'));
    };
    script.onload = () => {
      script.remove();
      const Workbook = browser.ExcelJS?.Workbook;
      if (previous) browser.ExcelJS = previous;
      else delete browser.ExcelJS;
      if (typeof Workbook !== 'function') {
        reject(new Error('Could not export the workbook.'));
        return;
      }
      resolve(Workbook);
    };
    document.head.append(script);
  });
}

export async function createBrowserWorkbook(): Promise<Workbook> {
  // A failed module import is cached for the page lifetime. A new classic
  // script request lets a subsequent export retry the same bundled asset.
  workbookConstructor ??= loadWorkbookConstructor().catch((error: unknown) => {
    workbookConstructor = undefined;
    throw error;
  });
  const Workbook = await workbookConstructor;
  return new Workbook();
}
