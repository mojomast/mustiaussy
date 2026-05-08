import * as vscode from "vscode";
import { analyzeCollection, exportWeedingLog, generatePolicy, renderBoardMarkdown, sampleCollection, type Collection } from "./mustia.js";

const STATE_KEY = "mustia.collections";

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand("mustia.openWorkbench", async () => openWorkbench(context)),
    vscode.commands.registerCommand("mustia.analyzeSample", async () => analyzeSample()),
    vscode.commands.registerCommand("mustia.exportPolicy", async () => exportPolicy(context))
  );
}

export function deactivate(): void {
  // No background resources to release.
}

async function getCollections(context: vscode.ExtensionContext): Promise<Collection[]> {
  const stored = context.globalState.get<Collection[]>(STATE_KEY);
  if (stored && stored.length > 0) {
    return stored;
  }
  const seed = [sampleCollection()];
  await context.globalState.update(STATE_KEY, seed);
  return seed;
}

async function openWorkbench(context: vscode.ExtensionContext): Promise<void> {
  const collections = await getCollections(context);
  const collection = collections[0] ?? sampleCollection();
  const board = analyzeCollection(collection);
  const panel = vscode.window.createWebviewPanel(
    "mustiaWorkbench",
    "Mustia Weeding Workbench",
    vscode.ViewColumn.One,
    { enableScripts: false }
  );
  panel.webview.html = renderWorkbenchHtml(collection, board);
}

async function analyzeSample(): Promise<void> {
  const collection = sampleCollection();
  const board = analyzeCollection(collection);
  const doc = await vscode.workspace.openTextDocument({
    content: renderBoardMarkdown(board),
    language: "markdown"
  });
  await vscode.window.showTextDocument(doc);
}

async function exportPolicy(context: vscode.ExtensionContext): Promise<void> {
  const collections = await getCollections(context);
  const collection = collections[0] ?? sampleCollection();
  const board = analyzeCollection(collection);
  const policy = generatePolicy(collection, board);
  const log = exportWeedingLog(collection, board);
  const doc = await vscode.workspace.openTextDocument({
    content: `${policy}\n\n---\n\n## Weeding log CSV\n\n\`\`\`csv\n${log}\n\`\`\`\n`,
    language: "markdown"
  });
  await vscode.window.showTextDocument(doc);
}

function renderWorkbenchHtml(collection: Collection, board: ReturnType<typeof analyzeCollection>): string {
  const cards = board.decisions.map((decision) => `
    <article class="card lane-${escapeHtml(decision.lane)}">
      <h3>${escapeHtml(decision.title)}</h3>
      <p><strong>Lane:</strong> ${escapeHtml(decision.lane)}</p>
      <p><strong>Action:</strong> ${escapeHtml(decision.recommendedAction)}</p>
      <p>${escapeHtml(decision.explanation)}</p>
    </article>`).join("\n");
  const totals = Object.entries(board.totals).map(([lane, count]) => `<li><strong>${escapeHtml(lane)}</strong>: ${count}</li>`).join("");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Mustia</title>
<style>
body{font-family:var(--vscode-font-family);padding:24px;line-height:1.45;color:var(--vscode-foreground);background:var(--vscode-editor-background)}
.hero{border:1px solid var(--vscode-panel-border);border-radius:14px;padding:18px;margin-bottom:18px;background:rgba(125,125,125,.08)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px}.card{border-left:6px solid #777;border-radius:12px;padding:12px;background:rgba(125,125,125,.10)}
.lane-discard{border-left-color:#d97706}.lane-ask-first{border-left-color:#dc2626}.lane-replace{border-left-color:#2563eb}.lane-archive{border-left-color:#7c3aed}.lane-keep{border-left-color:#16a34a}.lane-review-later{border-left-color:#64748b}
.badge{display:inline-block;padding:2px 8px;border-radius:99px;background:#854d0e;color:white;font-size:.8rem}
</style>
</head>
<body>
<section class="hero">
<h1>Mustia: ${escapeHtml(collection.name)}</h1>
<p>${escapeHtml(collection.purpose)}</p>
<p><span class="badge">MUSTIE</span> Misleading · Ugly · Superseded · Trivial · Irrelevant · Elsewhere</p>
<ul>${totals}</ul>
<p>Unsafe discard blocks: <strong>${board.unsafeDiscardBlocked}</strong>. Concrete MUSTIE reason rate: <strong>${(board.concreteMustieReasonRate * 100).toFixed(0)}%</strong>.</p>
</section>
<section class="grid">${cards}</section>
</body>
</html>`;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch] ?? ch));
}
