# Northstar Excel Workbook

A RevoGrid Pro demo with four linked worksheets for the FY2027 operating budget. Enter `D18` in the **Cell address** field. Set March marketing to €12,000 and press Enter. Budget operating profit and the FY2028 Forecast recalculate from the same formulas. Switch back to Budget to undo or redo that edit.

To pick a reference on the current worksheet, enter a formula in a cell or the formula bar, then click a cell or drag a range before pressing Enter. The referenced cells are outlined while editing.

To reference another worksheet, start a formula in a cell or the formula bar, switch worksheet tabs, and click a cell or drag a range. Press Enter to save the formula back to the original cell, or Escape to cancel. You can also type a reference such as `=Budget!D24` or `=SUM(Budget!B6:M6)`; wrap worksheet names containing spaces in single quotes, as in `='Vendor Plan'!A1`. The formula recalculates after source values change, and worksheet renames update its references.

Click a column letter or row number to select the entire column or row. Hold Shift to extend the selection.

In Expenses, use the sort indicator next to a column letter to sort and the dropdown arrows beside the headings to filter. The Category, Billing, and Status cells have dropdown editors. The workbook keeps the current sort and filter when you switch sheets. Undo history resets when you leave a sorted or filtered Expenses view so a saved edit cannot replay against a different vendor. Use the formatting toolbar to format a cell or range. The Notes button opens notes for the selected cell. Use Find or right-click a cell for additional grid actions.

**Export XLSX** downloads all worksheets with their committed cell values, formulas, and number formats. Excel recalculates the workbook when it opens. Cell edits and saved notes reset when you leave the demo.

From the demos workspace, run `pnpm install` and then `pnpm --dir pro-excel-workbook dev:vue`. Use `dev:ts`, `dev:react`, or `dev:angular` for the other framework implementations. See `package.json` for the supported Node.js versions and exact RevoGrid dependencies. Run `pnpm --dir pro-excel-workbook test` for the workbook tests. The demo uses the trial package under the `@revolist/revogrid-pro` alias.

The worksheet tab strip comes from `@revolist/revogrid-pro/worksheet-tabs`. Inside the Pro checkout, Vite loads this export from local source. A standalone checkout needs a Pro or trial release that includes the export.

Pass `localeText` to `defineWorksheetTabs` to translate the tab controls. `WorksheetTabsLocaleText` includes the picker, rename editor, delete confirmation, palette swatches, and note count formatting. Call `update` with a new `localeText` object to switch languages. Supply translated worksheet display names in `sheets` and return localized workbook validation messages from `validateName`.

To preview changes from Pro before a trial release, set `REVOGRID_PRO_DIST` in the environment or in `pro-excel-workbook/.env.local` to the build output directory. Vite uses the JavaScript and stylesheet from that build for all four framework variants. Relative paths start at `pro-excel-workbook`.
