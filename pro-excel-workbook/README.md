# Northstar Excel Workbook

A RevoGrid Pro demo with four linked worksheets for the FY2027 operating budget. Enter `D18` in the **Cell address** field. Set March marketing to €12,000 and press Enter. Budget operating profit and the FY2028 Forecast recalculate from the same formulas. Switch back to Budget to undo or redo that edit.

To reference another worksheet, select a cell, click **Edit formula** (ƒx), and enter a formula such as `=Budget!D24` or `=SUM(Budget!B6:M6)`. Wrap worksheet names containing spaces in single quotes, as in `='Vendor Plan'!A1`. The formula recalculates after source values change, and worksheet renames update its references.

In Expenses, use the column letters to sort and the dropdown arrows beside the headings to filter. The Category, Billing, and Status cells have dropdown editors. The workbook keeps the current sort and filter when you switch sheets. Undo history resets when you leave a sorted or filtered Expenses view so a saved edit cannot replay against a different vendor. Use the formatting toolbar to format a cell or range. The Notes button opens notes for the selected cell. Use Find or right-click a cell for additional grid actions.

**Import XLSX** opens a local workbook. Its hidden sheets can feed formulas and remain hidden in the downloaded file. The grid displays rich content as text and locks cells covered by a merge. **Export XLSX** writes the edits back to the imported workbook and retains supported file metadata, including number formats, hyperlinks, merged ranges, and defined names. The demo evaluates supported formulas, and Excel recalculates the workbook when it opens. The import limit is 100,000 cells per workbook and 10 MB per file.

From the demos workspace, run `pnpm --dir pro-excel-workbook dev:vue`. Use `dev:ts`, `dev:react`, or `dev:angular` for the other framework implementations. Run `pnpm --dir pro-excel-workbook test` for the XLSX file tests. The demo uses the trial package under the `@revolist/revogrid-pro` alias.

The worksheet tab strip comes from `@revolist/revogrid-pro/worksheet-tabs`. Inside the Pro checkout, Vite loads this export from local source. A standalone checkout needs a Pro or trial release that includes the export.

Pass `localeText` to `defineWorksheetTabs` to translate the tab controls. `WorksheetTabsLocaleText` includes the picker, rename editor, delete confirmation, palette swatches, and note count formatting. Call `update` with a new `localeText` object to switch languages. Supply translated worksheet display names in `sheets` and return localized workbook validation messages from `validateName`.

To preview changes from Pro before a trial release, set `REVOGRID_PRO_DIST` in the environment or in `pro-excel-workbook/.env.local` to the build output directory. Vite uses the JavaScript and stylesheet from that build for all four framework variants. Relative paths start at `pro-excel-workbook`.
