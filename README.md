# Send Cap

Simulate a rolling contact limit across overlapping campaign calendars before scheduling the next send.

**[Download the offline app](https://github.com/rhfardin/send-cap/releases/latest/download/send-cap.html)** · [Sample CSV](example.csv) · [Other email tools](https://github.com/rhfardin/open-source-projects)

Open the downloaded HTML file in a modern desktop browser and select **Load example**. You can also clone the repository and open `index.html` alongside its scripts. No account, server or package installation required.

## Try the example

```csv
contact,at,event,campaign
c1,2026-03-01T12:00:00Z,sent,welcome
c1,2026-03-01T17:00:00Z,planned,news
c1,2026-03-01T18:00:00Z,planned,offer
c1,2026-03-02T12:00:00Z,planned,reminder
```

The first result is **within_cap**. Include full history for the rolling window. Held rows do not consume a slot. Recheck the schedule after moving a send.

## Read the report

Use stable case-sensitive contact IDs, UTC timestamps with seconds, and sent or planned events. Sent history must end at or before the first plan. Every row counts as a separate message. Same-time history comes first, then planned rows in file order. A send exactly one window old expires.

The report includes planned messages only. recheck_after shows the first opening given earlier decisions, without reserving a slot. For a weekly cap try `node cli.cjs plan.csv hours=168 limit=3`.

## Automate a run

Use Node.js 22 or later. The command reads a UTF-8 CSV file or `-` for standard input. Results go to standard output. Invalid input exits with code 2. Review decisions are data and exit successfully.

```sh
node cli.cjs example.csv > report.csv
node cli.cjs --demo --json
node --test
```

Options and defaults

- `hours=24` for window in hours
- `limit=2` for maximum sends

Use comma-separated UTF-8 text with unique headers. Surround cells containing commas or line breaks with double quotes and double any quotes within them. Outer whitespace is trimmed. Browser imports are limited to 12 MB and preview 100 results. CSV downloads prefix formula-like text with an apostrophe. Use JSON for unescaped values.

Data stays in memory in the browser. Keep exports private. Work on copies and review decisions before changing a live campaign. This initial release has been tested with synthetic examples.

## Development

Edit `engine.js` for the shared calculation and `app.js` for the browser controls. Run `node build.cjs` to generate the standalone HTML. See [contribution guidelines](CONTRIBUTING.md). MIT licensed.
