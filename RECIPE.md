# Mustia VS Code Extension Recipe

This project is a TypeScript VS Code extension adapted from a rust + vscode_extension tournament slot. VS Code extensions are implemented with TypeScript by platform design; the domain logic remains pure, deterministic, and dependency-light.

## Build and verify

```bash
npm install
npm run check
npm test
npm run compile
```

## Structure

- `src/mustia.ts` — pure MUSTIE/CREW weeding engine, sample data, Markdown/CSV renderers.
- `src/extension.ts` — thin VS Code command and webview integration.
- `test/suite/mustia.test.ts` — Node built-in test-runner coverage for decisions, safety stops, exports, and reporting.

## Git hygiene

Do not commit `node_modules/`, `out/`, `.vscode-test/`, generated `.vsix` packages, `.built`, or `.failed`.
