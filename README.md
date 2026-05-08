# Mustia

Mustia is a local-first VS Code extension that turns library-science MUSTIE/CREW weeding criteria into a practical workbench for personal file and paper collections.

MUSTIE means **Misleading, Ugly, Superseded, Trivial, Irrelevant, Elsewhere**. Mustia helps a household, caregiver, student, renter, hobbyist, or small-office worker decide why a document has stopped serving a collection without accidentally discarding records that need legal, tax, medical, warranty, insurance, estate, sentimental, or stakeholder review.

## What it does

- Scores item cards with deterministic MUSTIE rules.
- Blocks unsafe discard when retention exceptions are present.
- Requires reliable source/access details before treating an item as "Elsewhere".
- Produces a board with keep, replace, discard, archive, ask-first, and review-later lanes.
- Exports a collection policy and CSV weeding log.
- Runs entirely locally; no OCR, cloud upload, account connection, LLM, or legal-advice API.

## VS Code commands

After installing/running the extension, use the Command Palette:

- `Mustia: Open Weeding Workbench` — opens a webview board for a sample collection.
- `Mustia: Analyze Sample Collection` — opens a Markdown report for a caregiver medication-folder example.
- `Mustia: Export Collection Policy` — opens a policy sheet and CSV weeding log.

## Development

```bash
npm install
npm run check
npm test
npm run compile
```

The test suite uses Node's built-in test runner against pure TypeScript domain logic. It does not launch Electron, so it works in headless CI/cron environments.

## Architecture

```text
src/mustia.ts       Pure deterministic MUSTIE engine, sample data, policy/log renderers
src/extension.ts    Thin VS Code command/webview layer using ExtensionContext.globalState
test/suite/         Node test-runner scenarios for flags, retention blocks, exports
```

## Example decision logic

- A superseded dosage leaflet with a medical exception becomes **ask-first**, not discard.
- A trivial portal-reset printout with a reliable portal recovery path becomes **discard**.
- A damaged handwritten specialist note becomes **archive** with context.
- An "elsewhere" claim without a reliable source becomes **review-later**.

## Safety disclaimer

Mustia is not legal, medical, tax, insurance, immigration, estate, or records-management advice. It is a conservative local organizer: when safety stops are present, retain, archive with context, or ask the responsible stakeholder before shredding, recycling, or deleting.

## Repository

Built via the automated spec tournament from:

`~/specs/260-mustia-mustie-library-weeding-personal-file-paper-collections.md`
