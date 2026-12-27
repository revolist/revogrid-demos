# Financial Reporting

Use the August ledger to build a profit and loss statement, compare actuals with plan, and inspect contributing postings. The TypeScript starter also includes charts, saved views, cell notes, and XLSX export.

## Run locally

Reporting is a private workspace preview. Use an authorized RevoGrid Pro source checkout with this repository checked out at `examples/revogrid-demos`. Install the Pro workspace dependencies, then run these commands from its root.

```sh
git submodule update --init examples/revogrid-demos
pnpm exec turbo run build --filter=@revolist/reporting...
pnpm --filter @revolist/reporting dev
```

Open [the TypeScript starter](http://127.0.0.1:5193/), [the Vue starter](http://127.0.0.1:5193/vue/), or [the API starter](http://127.0.0.1:5193/lessons/first-report.html). The API starter uses four records and logs the actual gross profit to the console.

The [Reporting guides](https://pro.rv-grid.com/guides/reporting/) include downloadable lessons for profit and loss, budget variance, drill-through, and reporting periods. Save the downloaded files in `examples/revogrid-demos/pro-financial-reporting/lessons/` and open the downloaded HTML file through the same local server. The August ledger is already available in this checkout.
