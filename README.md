# Tunnel 707 | Wind tunnel time saving and test planning

Which test sections fit a proposed campaign, and how much booked time could a different run order save? Tunnel 707 screens facility specifications, compares two schedules and records the assumptions behind the difference.

![Illustrative schedule change from 238 to 162 minutes](docs/overview.svg)

The example uses a fictional wing-section campaign and published facility specifications. Grouping the same 14 runs reduces configuration changes from eight to two. At the example rates, that saves **76 minutes of modelled tunnel time**. No physical test campaign or timed user study was performed.

[Two-page case study](examples/Tunnel-707-case-study.pdf) · [Worked example](docs/method.md) · [Source register](docs/sources.md) · [Verification](docs/verification.md) · [Server API](docs/api.md)

## Try it

**Without installation.** Download the repository ZIP, extract it and open [dist/Tunnel-707.html](dist/Tunnel-707.html) in a browser. GitHub displays the source of HTML files, so open the downloaded copy. This version includes the planner, local search, source review, time comparisons and export. Browser storage depends on the browser and file location. Export the plan JSON to retain a portable copy.

**Full application.** Use [Node.js 24](https://nodejs.org/) or later. On Windows, double-click `START-WINDOWS.bat`. On other systems, run this from the extracted directory.

```sh
node server.mjs
```

Open [http://127.0.0.1:7070](http://127.0.0.1:7070). Stop the server with Ctrl+C. No dependency installation, cloud account or API key is required for the core app.

| Feature | Standalone HTML | Local server |
| --- | --- | --- |
| Section screening, schedule and costs | Yes | Yes |
| Plans, reviewed sections and measured trials | Browser or current session | SQLite |
| TXT, Markdown and pasted source text | Yes | Yes |
| Embedded PDF text | Paste an excerpt | Optional PDF.js |
| Keyword search and metric extraction | Yes | Yes |
| Cited LLM drafts and LLM-assisted extraction | No | Optional Ollama |

## Example walkthrough

1. Open **Overview**. The sample requires a 1.25 m wide model, 0.12 m² peak frontal area and a balance with at least three components. Inspect a row for the checks and source links. You can download an enquiry for the operator.
2. Select **PIV required** and apply the screen. Notice why Southampton’s high-speed section moves to review. The selected source does not establish PIV availability, so the planner asks for confirmation.
3. In **Run schedule**, switch between the original and proposed sequences. R13 repeats the settings of R04. Keep both until the test lead confirms whether a replicate is intentional.
4. Open **Time & cost**. Change the configuration time from 12 to 4 minutes. The estimated saving falls from 76 to 28 minutes. Enter actual paired review times separately under **Log trial**.
5. Open **Evidence**. Search for `Cranfield speed limits` to see why the catalogue distinguishes 45 and 50 m/s. Use **Add section** to import the [fictional source note](examples/facility-note.txt) and review the fields before saving.
6. Choose **Export**. The HTML report captures the source notes, checks, rates and both schedules. Open the downloaded report and use the browser’s Print command to save a PDF. Plan JSON reopens through **Saved plans → Open JSON**.

## Enable language-model assistance

The application uses a local [Ollama](https://docs.ollama.com/) chat endpoint. Choose an installed model that supports [structured outputs](https://docs.ollama.com/capabilities/structured-outputs). The main planner works independently of this feature. Use a locally installed model for sensitive data, check your Ollama deployment and permissions, and start with the fictional example.

In PowerShell, from the project folder, start Ollama, list the installed models and select the exact model name.

```powershell
ollama list
$env:OLLAMA_MODEL = Read-Host "Installed local model name"
node server.mjs
```

For macOS or Linux, in a terminal with Ollama running, use the following.

```sh
ollama list
printf 'Installed local model name: '
read -r OLLAMA_MODEL
export OLLAMA_MODEL
node server.mjs
```

The Evidence tab sends the question and up to five retrieved passages to the model. Extraction sends the first 12,000 characters of a source note. The model cannot update the catalogue or run schedule. Check every field before saving. A configured model name does not imply that a model is running. Model errors fall back to search or pattern extraction with a visible notice. See [model checks and limits](docs/method.md#evidence-and-model-use).

## Enable local PDF import

From the project folder, stop the server, run `npm run setup:pdf` and restart it. The command installs the optional [PDF.js](https://mozilla.github.io/pdf.js/) package. Use trusted, text-based documents of at most 6 MiB, 40 pages and 50,000 extracted characters. Inspect columns, units and page breaks. Scans require separate OCR. The [sample PDF](examples/facility-note.pdf) is fictional.

## Engineering and validation

```sh
node scripts/build.mjs
node --test
node scripts/benchmark.mjs
```

The standalone build embeds the same screening and scheduling code used on the server. The benchmark regenerates the [sensitivity study](examples/sensitivity.csv), [reference checks](examples/benchmark.json), [proposed matrix](examples/proposed-runs.csv) and [example report](examples/Screening-report.html). Optional browser tests are documented in [verification](docs/verification.md).

- **Frontend** uses HTML, CSS, SVG and JavaScript modules with bundled fonts. No remote assets are required.
- **Server** uses Node HTTP and SQLite. The default workspace lives in `.var/workspace.sqlite`. Set `PORT` or `WT_DB` before starting for a different port or database path.
- **Analysis** uses deterministic eligibility checks, bounded sequence optimisation and explicit time and cost calculations. The source register covers eight test sections across seven UK tunnels.
- **Evidence** uses BM25 keyword retrieval. Optional model answers must return supporting passages and quotes. Operator confirmation remains necessary.

This is a single-user, loopback-only application. Do not expose the service to a network. The database, browser storage, downloaded reports and exported catalogues may contain source text. Store them securely and keep private files out of version control. Built-in records are date-stamped research notes, not live booking data. The software does not control a tunnel or certify a test.

## Attribution

The facility operators and the National Wind Tunnel Facility are credited in [the source register](docs/sources.md). The interface includes [DM Sans](web/assets/DM-Sans-OFL.txt), [DM Mono](web/assets/DM-Mono-OFL.txt) and [Lucide icons](web/assets/LUCIDE-LICENSE.txt) under their supplied licences. The tunnel illustration is schematic. Its lines do not represent computed flow.
