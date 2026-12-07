export const EVIDENCE_PACKAGE_FORMAT_VERSION = 1;

export const EVIDENCE_PACKAGE_CASE_TYPES = Object.freeze([
  "carFine",
  "shipFine",
  "personalFine",
  "vesselInspection",
]);

export const EVIDENCE_PACKAGE_PURPOSE = "evidencePackages";

export const EVIDENCE_PACKAGE_DOWNLOAD_TTL_SECONDS_DEFAULT = 900;
export const EVIDENCE_PACKAGE_DOWNLOAD_TTL_SECONDS_MIN = 600;
export const EVIDENCE_PACKAGE_DOWNLOAD_TTL_SECONDS_MAX = 900;

export const EVIDENCE_PACKAGE_SIGNING_ALG_DEFAULT = "ed25519";
export const EVIDENCE_PACKAGE_KEY_VERSION_DEFAULT = "v1";

export const EVIDENCE_PACKAGE_MANIFEST_NAME = "manifest.json";
export const EVIDENCE_PACKAGE_REPORT_NAME = "report.html";
export const EVIDENCE_PACKAGE_SHA256SUMS_NAME = "SHA256SUMS";
export const EVIDENCE_PACKAGE_SIGNATURE_NAME = "SIGNATURE.json";
export const EVIDENCE_PACKAGE_PUBLIC_KEY_NAME = "publickey.pem";
