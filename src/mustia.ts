export type MustieFlag = "misleading" | "ugly" | "superseded" | "trivial" | "irrelevant" | "elsewhere";

export type RetentionException =
  | "legal"
  | "tax"
  | "medical"
  | "insurance"
  | "warranty"
  | "immigration"
  | "estate"
  | "sentimental"
  | "active-dispute"
  | "stakeholder-owned"
  | "provenance";

export type CollectionType =
  | "warranties-manuals"
  | "medical-folder"
  | "school-packet"
  | "tax-receipts"
  | "recipes"
  | "course-notes"
  | "craft-patterns"
  | "household-policies"
  | "travel-documents"
  | "digital-pdfs"
  | "inherited-folder"
  | "small-office-references"
  | "other";

export type DecisionLane = "keep" | "replace" | "discard" | "archive" | "ask-first" | "review-later";

export interface ElsewhereSource {
  label: string;
  accessPath: string;
  reliable: boolean;
}

export interface ItemCard {
  id: string;
  title: string;
  date?: string;
  source?: string;
  format: "paper" | "pdf" | "photo" | "email" | "mixed";
  location?: string;
  condition?: "good" | "damaged" | "illegible" | "mold-risk" | "corrupted";
  duplicateOf?: string;
  knownReplacement?: string;
  whyItMightMatter?: string;
  whoMightNeedIt?: string[];
  flags: MustieFlag[];
  exceptions: RetentionException[];
  elsewhereSources?: ElsewhereSource[];
  stakeholderApproval?: boolean;
  aliasesSensitiveDetails?: boolean;
}

export interface Collection {
  id: string;
  name: string;
  type: CollectionType;
  communityServed: string[];
  purpose: string;
  items: ItemCard[];
  reviewCadenceDays?: number;
}

export interface WeedingDecision {
  itemId: string;
  title: string;
  lane: DecisionLane;
  confidence: "high" | "medium" | "low";
  mustieReasons: MustieFlag[];
  safetyStops: RetentionException[];
  explanation: string;
  recommendedAction: string;
  replacementOrElsewhere?: string;
  nextReviewDays?: number;
}

export interface BoardSummary {
  collectionName: string;
  totals: Record<DecisionLane, number>;
  decisions: WeedingDecision[];
  unsafeDiscardBlocked: number;
  concreteMustieReasonRate: number;
}

const RETENTION_STOP_TEXT: Record<RetentionException, string> = {
  legal: "legal minimum or rights evidence",
  tax: "tax window or audit support",
  medical: "medical continuity or dosage/history context",
  insurance: "insurance claim, coverage, or incident context",
  warranty: "active warranty, serial, or claim support",
  immigration: "identity, status, or immigration continuity",
  estate: "estate, probate, inheritance, or executor context",
  sentimental: "sentimental or family meaning",
  "active-dispute": "active dispute, complaint, chargeback, or appeal",
  "stakeholder-owned": "belongs to or affects another stakeholder",
  provenance: "provenance or origin context"
};

const MUSTIE_TEXT: Record<MustieFlag, string> = {
  misleading: "could cause a wrong action because it is inaccurate, mislabeled, or stale",
  ugly: "is physically or digitally hard to use because of damage, illegibility, mold risk, or corruption",
  superseded: "has been replaced by a newer policy, manual, note, edition, or plan",
  trivial: "was useful for a one-time moment but no longer supports the collection purpose",
  irrelevant: "no longer fits the household, appliance, school, job, hobby, location, or health situation served",
  elsewhere: "is reliably obtainable faster from an official or trusted source"
};

export function hasReliableElsewhere(item: ItemCard): boolean {
  return (item.elsewhereSources ?? []).some((source) => source.reliable && source.label.trim().length > 0 && source.accessPath.trim().length > 0);
}

export function normalizeFlags(flags: MustieFlag[]): MustieFlag[] {
  return [...new Set(flags)].sort();
}

export function recommendDecision(item: ItemCard): WeedingDecision {
  const flags = normalizeFlags(item.flags);
  const safetyStops = [...new Set(item.exceptions)].sort() as RetentionException[];
  const blocksDiscard = safetyStops.length > 0 || (item.whoMightNeedIt?.length ?? 0) > 0 && !item.stakeholderApproval;
  const hasFlags = flags.length > 0;
  const elsewhereIsValid = flags.includes("elsewhere") ? hasReliableElsewhere(item) : true;

  let lane: DecisionLane = "keep";
  let confidence: "high" | "medium" | "low" = "medium";
  let recommendedAction = "Keep in the active collection.";
  let nextReviewDays = 180;
  let replacementOrElsewhere: string | undefined;

  if (blocksDiscard) {
    lane = safetyStops.includes("sentimental") || safetyStops.includes("provenance") ? "archive" : "ask-first";
    confidence = "high";
    recommendedAction = safetyStops.length > 0
      ? "Do not casually discard. Retain, archive with context, or ask the responsible person first."
      : "Ask stakeholder before moving, shredding, or discarding.";
    nextReviewDays = 365;
  } else if (flags.includes("misleading") || flags.includes("superseded")) {
    lane = item.knownReplacement || hasReliableElsewhere(item) ? "replace" : "archive";
    confidence = "high";
    recommendedAction = item.knownReplacement
      ? `Replace with current version: ${item.knownReplacement}.`
      : hasReliableElsewhere(item)
        ? "Replace local copy with a recorded official elsewhere source."
        : "Archive with a visible superseded/misleading note until a current replacement is found.";
    replacementOrElsewhere = item.knownReplacement ?? item.elsewhereSources?.find((s) => s.reliable)?.accessPath;
    nextReviewDays = 90;
  } else if (flags.includes("elsewhere") && !elsewhereIsValid) {
    lane = "review-later";
    confidence = "low";
    recommendedAction = "Do not remove yet: record a reliable source and access path before treating this as Elsewhere.";
    nextReviewDays = 30;
  } else if (flags.includes("trivial") || (flags.includes("irrelevant") && flags.includes("elsewhere"))) {
    lane = "discard";
    confidence = flags.length >= 2 ? "high" : "medium";
    recommendedAction = item.format === "paper" ? "Recycle or shred according to sensitivity after logging the reason." : "Delete or remove from active folder after exporting the log.";
    replacementOrElsewhere = item.elsewhereSources?.find((s) => s.reliable)?.accessPath;
    nextReviewDays = 0;
  } else if (flags.includes("ugly")) {
    lane = "archive";
    confidence = "medium";
    recommendedAction = "Rehouse, scan, or replace the damaged copy; do not let poor condition hide unique value.";
    nextReviewDays = 60;
  } else if (hasFlags) {
    lane = "review-later";
    confidence = "medium";
    recommendedAction = "Review in a short session with a clearer purpose statement or replacement evidence.";
    nextReviewDays = 45;
  }

  return {
    itemId: item.id,
    title: item.title,
    lane,
    confidence,
    mustieReasons: flags,
    safetyStops,
    explanation: buildExplanation(item, lane, flags, safetyStops),
    recommendedAction,
    replacementOrElsewhere,
    nextReviewDays
  };
}

export function buildExplanation(item: ItemCard, lane: DecisionLane, flags: MustieFlag[], safetyStops: RetentionException[]): string {
  const parts: string[] = [];
  if (flags.length > 0) {
    parts.push(`MUSTIE: ${flags.map((flag) => `${flag} (${MUSTIE_TEXT[flag]})`).join("; ")}.`);
  } else {
    parts.push("No MUSTIE withdrawal reason was recorded, so the item remains in the active collection.");
  }
  if (safetyStops.length > 0) {
    parts.push(`Safety stop: ${safetyStops.map((stop) => RETENTION_STOP_TEXT[stop]).join("; ")}.`);
  }
  if (item.duplicateOf) {
    parts.push(`Duplicate/version note: duplicates or repeats ${item.duplicateOf}.`);
  }
  if (item.knownReplacement) {
    parts.push(`Known replacement: ${item.knownReplacement}.`);
  }
  parts.push(`Lane: ${lane}.`);
  return parts.join(" ");
}

export function analyzeCollection(collection: Collection): BoardSummary {
  const decisions = collection.items.map(recommendDecision);
  const totals: Record<DecisionLane, number> = {
    keep: 0,
    replace: 0,
    discard: 0,
    archive: 0,
    "ask-first": 0,
    "review-later": 0
  };
  for (const decision of decisions) {
    totals[decision.lane] += 1;
  }
  const unsafeDiscardBlocked = decisions.filter((decision) => decision.safetyStops.length > 0 && decision.lane !== "discard").length;
  const concrete = decisions.filter((decision) => decision.mustieReasons.length > 0).length;
  return {
    collectionName: collection.name,
    totals,
    decisions,
    unsafeDiscardBlocked,
    concreteMustieReasonRate: decisions.length === 0 ? 0 : concrete / decisions.length
  };
}

export function generatePolicy(collection: Collection, board?: BoardSummary): string {
  const summary = board ?? analyzeCollection(collection);
  const reviewCadence = collection.reviewCadenceDays ?? 90;
  const lanes = Object.entries(summary.totals).map(([lane, count]) => `- ${lane}: ${count}`).join("\n");
  return [
    `# ${collection.name} Collection Policy`,
    "",
    `Purpose: ${collection.purpose}`,
    `Community served: ${collection.communityServed.join(", ") || "current household/community"}`,
    `Review cadence: every ${reviewCadence} days, one small session at a time.`,
    "",
    "## What belongs here",
    "Items that are current, readable, findable, and useful for the collection purpose or protected by a retention exception.",
    "",
    "## What does not belong here",
    "Misleading, unusable, superseded, trivial, irrelevant, or reliably-elsewhere items without legal, tax, medical, warranty, insurance, estate, sentimental, dispute, or stakeholder exceptions.",
    "",
    "## Decision lanes",
    lanes,
    "",
    "## Safety rule",
    "Mustia never certifies disposal as legal advice. If a safety stop is present, retain, archive with context, or ask the responsible stakeholder before shredding, recycling, or deleting.",
    ""
  ].join("\n");
}

export function exportWeedingLog(collection: Collection, board?: BoardSummary): string {
  const summary = board ?? analyzeCollection(collection);
  const header = ["item_id", "title", "lane", "mustie_reasons", "safety_stops", "action", "replacement_or_elsewhere"].join(",");
  const rows = summary.decisions.map((decision) => [
    decision.itemId,
    decision.title,
    decision.lane,
    decision.mustieReasons.join("|"),
    decision.safetyStops.join("|"),
    decision.recommendedAction,
    decision.replacementOrElsewhere ?? ""
  ].map(csvEscape).join(","));
  return [header, ...rows].join("\n");
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function sampleCollection(): Collection {
  return {
    id: "caregiver-med-folder",
    name: "Caregiver medication information folder",
    type: "medical-folder",
    communityServed: ["caregiver", "patient", "pharmacy visits"],
    purpose: "Keep current, safe-to-act-on medication and discharge instructions findable while preserving context that clinicians may need.",
    reviewCadenceDays: 60,
    items: [
      {
        id: "old-dose-leaflet",
        title: "Old pharmacy leaflet for prior dosage",
        date: "2023-03-10",
        source: "pharmacy",
        format: "paper",
        condition: "good",
        knownReplacement: "2026 pharmacy leaflet in current meds pocket",
        flags: ["misleading", "superseded"],
        exceptions: ["medical"],
        whoMightNeedIt: ["patient", "clinician"]
      },
      {
        id: "portal-reset-printout",
        title: "Patient portal password reset printout",
        date: "2024-01-05",
        source: "clinic portal",
        format: "paper",
        condition: "good",
        flags: ["trivial", "elsewhere"],
        exceptions: [],
        elsewhereSources: [{ label: "Clinic portal", accessPath: "portal.example.com account recovery", reliable: true }]
      },
      {
        id: "current-discharge",
        title: "Current discharge instructions",
        date: "2026-04-08",
        source: "hospital",
        format: "paper",
        condition: "good",
        flags: [],
        exceptions: ["medical"]
      },
      {
        id: "handwritten-specialist-note",
        title: "Specialist handwritten note",
        date: "2025-11-02",
        source: "specialist",
        format: "paper",
        condition: "damaged",
        flags: ["ugly"],
        exceptions: ["medical", "provenance"]
      },
      {
        id: "duplicate-appointment-map",
        title: "Duplicate appointment map from old clinic address",
        date: "2022-07-01",
        source: "clinic",
        format: "paper",
        condition: "good",
        duplicateOf: "current maps app location",
        flags: ["irrelevant", "elsewhere"],
        exceptions: [],
        elsewhereSources: [{ label: "Clinic official website", accessPath: "clinic.example.com/location", reliable: true }]
      }
    ]
  };
}

export function renderBoardMarkdown(board: BoardSummary): string {
  const lines: string[] = [`# Mustia board for ${board.collectionName}`, ""];
  lines.push("## Lane totals");
  for (const [lane, count] of Object.entries(board.totals)) {
    lines.push(`- ${lane}: ${count}`);
  }
  lines.push("", `Unsafe discard blocks: ${board.unsafeDiscardBlocked}`);
  lines.push(`Concrete MUSTIE reason rate: ${(board.concreteMustieReasonRate * 100).toFixed(0)}%`, "");
  lines.push("## Item cards");
  for (const decision of board.decisions) {
    lines.push(`### ${decision.title}`);
    lines.push(`Lane: ${decision.lane}`);
    lines.push(`Reasons: ${decision.mustieReasons.join(", ") || "none"}`);
    if (decision.safetyStops.length > 0) {
      lines.push(`Safety stops: ${decision.safetyStops.join(", ")}`);
    }
    lines.push(decision.explanation, "");
  }
  return lines.join("\n");
}
