import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  analyzeCollection,
  exportWeedingLog,
  generatePolicy,
  hasReliableElsewhere,
  recommendDecision,
  renderBoardMarkdown,
  sampleCollection,
  type ItemCard
} from "../../src/mustia.js";

describe("Mustia MUSTIE decision engine", () => {
  it("blocks casual discard when a medical retention exception is present", () => {
    const item: ItemCard = {
      id: "old-dose",
      title: "Old dosage leaflet",
      format: "paper",
      flags: ["misleading", "superseded"],
      exceptions: ["medical"],
      knownReplacement: "current dosage leaflet"
    };
    const decision = recommendDecision(item);
    assert.notEqual(decision.lane, "discard");
    assert.equal(decision.lane, "ask-first");
    assert.match(decision.explanation, /medical continuity/);
  });

  it("allows trivial elsewhere material to leave the active collection when source is reliable", () => {
    const item: ItemCard = {
      id: "portal-reset",
      title: "Portal reset printout",
      format: "paper",
      flags: ["trivial", "elsewhere"],
      exceptions: [],
      elsewhereSources: [{ label: "Portal", accessPath: "https://example.test/recover", reliable: true }]
    };
    const decision = recommendDecision(item);
    assert.equal(hasReliableElsewhere(item), true);
    assert.equal(decision.lane, "discard");
  });

  it("refuses vague elsewhere claims without access path", () => {
    const item: ItemCard = {
      id: "manual",
      title: "Possibly online appliance manual",
      format: "pdf",
      flags: ["elsewhere"],
      exceptions: [],
      elsewhereSources: [{ label: "", accessPath: "", reliable: true }]
    };
    const decision = recommendDecision(item);
    assert.equal(decision.lane, "review-later");
    assert.match(decision.recommendedAction, /record a reliable source/);
  });

  it("routes superseded current-version candidates to replace", () => {
    const item: ItemCard = {
      id: "policy-old",
      title: "Old school policy",
      format: "paper",
      flags: ["superseded"],
      exceptions: [],
      knownReplacement: "2026 school handbook"
    };
    const decision = recommendDecision(item);
    assert.equal(decision.lane, "replace");
    assert.equal(decision.replacementOrElsewhere, "2026 school handbook");
  });

  it("archives damaged unique items instead of discarding them", () => {
    const item: ItemCard = {
      id: "note",
      title: "Grandparent handwritten recipe note",
      format: "paper",
      condition: "damaged",
      flags: ["ugly"],
      exceptions: ["sentimental", "provenance"]
    };
    const decision = recommendDecision(item);
    assert.equal(decision.lane, "archive");
    assert.match(decision.recommendedAction, /Retain|archive/i);
  });

  it("summarizes sample collection with multiple lanes and safety blocks", () => {
    const board = analyzeCollection(sampleCollection());
    assert.equal(board.collectionName, "Caregiver medication information folder");
    assert.ok(board.totals["ask-first"] >= 1);
    assert.ok(board.totals.discard >= 1);
    assert.ok(board.unsafeDiscardBlocked >= 2);
    assert.ok(board.concreteMustieReasonRate >= 0.7);
  });

  it("exports a collection policy with safety disclaimer", () => {
    const collection = sampleCollection();
    const policy = generatePolicy(collection);
    assert.match(policy, /Collection Policy/);
    assert.match(policy, /never certifies disposal as legal advice/);
    assert.match(policy, /Review cadence/);
  });

  it("exports valid CSV log rows for every item", () => {
    const collection = sampleCollection();
    const csv = exportWeedingLog(collection);
    const lines = csv.split("\n");
    assert.equal(lines.length, collection.items.length + 1);
    assert.match(lines[0], /item_id,title,lane/);
    assert.match(csv, /old-dose-leaflet/);
  });

  it("renders board markdown with lane totals and item cards", () => {
    const markdown = renderBoardMarkdown(analyzeCollection(sampleCollection()));
    assert.match(markdown, /# Mustia board/);
    assert.match(markdown, /Unsafe discard blocks/);
    assert.match(markdown, /Current discharge instructions/);
  });

  it("keeps current records when no MUSTIE flag is present", () => {
    const item: ItemCard = {
      id: "current-lease",
      title: "Current lease",
      format: "pdf",
      flags: [],
      exceptions: ["legal"]
    };
    const decision = recommendDecision(item);
    assert.equal(decision.lane, "ask-first");
    assert.match(decision.explanation, /No MUSTIE/);
  });
});
