export const CUSTODY_GENESIS_SEED = "SICEN-CUSTODY-GENESIS-V1";

export const CUSTODY_ACTIONS = Object.freeze([
  "upload",
  "view",
  "download",
  "create",
  "edit",
  "replace",
  "remove",
  "void",
  "approve",
  "cancel",
  "reject",
  "pin",
  "unpin",
  "migrate",
  "export",
]);

export const CUSTODY_ENTITY_TYPES = Object.freeze([
  "carFine",
  "shipFine",
  "personalFine",
  "vesselInspection",
  "seafarerLinkRequest",
  "vesselAdminRequest",
  "evidenceFile",
  "aisRawMessage",
  "aisSignalGap",
  "providerResponse",
  "simulationRun",
  "originPin",
  "storedFile",
  "evidencePackage",
]);
