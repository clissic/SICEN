import { collectSupersededEvidence, evidenceRecordsAfterSlotUpdate } from "./evidenceHash.js";

export function applyFineProveSlotUpdate({
  applyProveUpdatesForFine,
  existingProves,
  existingEvidence,
  existingPrevious = [],
  slotActions,
  slotFiles,
  fineNumber,
  supersededBy = "",
}) {
  const proves = Array.isArray(existingProves)
    ? existingProves
    : existingProves
      ? [existingProves]
      : [];
  const evidence = Array.isArray(existingEvidence) ? existingEvidence : [];
  const { finalUrls, archivedUrls } = applyProveUpdatesForFine({
    existingProves: proves,
    slotActions,
    slotFiles,
    fineNumber,
  });
  const superseded = collectSupersededEvidence({
    existingProves: proves,
    existingEvidence: evidence,
    slotActions,
    supersededBy,
  }).map((record) => ({
    ...record,
    url: archivedUrls[record.url] || record.url,
  }));
  const nextEvidence = evidenceRecordsAfterSlotUpdate({
    existingProves: proves,
    existingEvidence: evidence,
    slotActions,
    slotFiles,
    finalUrls,
  });
  const replaced = slotActions?.some((action) => action === "replace");
  const removed = slotActions?.some((action) => action === "remove");
  return {
    fine_proves: finalUrls,
    fine_proves_evidence: nextEvidence,
    fine_proves_previous: [
      ...(Array.isArray(existingPrevious) ? existingPrevious : []),
      ...superseded,
    ],
    custodyAction: replaced ? "replace" : removed ? "remove" : "edit",
    beforeHash: superseded[0]?.sha256 || "",
    afterHash: nextEvidence[0]?.sha256 || "",
    evidenceUrl: finalUrls[0] || superseded[0]?.url || "",
  };
}
