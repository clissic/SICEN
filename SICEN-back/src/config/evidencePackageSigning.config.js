import { createPrivateKey, createPublicKey } from "node:crypto";
import { z } from "zod";
import {
  EVIDENCE_PACKAGE_DOWNLOAD_TTL_SECONDS_DEFAULT,
  EVIDENCE_PACKAGE_DOWNLOAD_TTL_SECONDS_MAX,
  EVIDENCE_PACKAGE_DOWNLOAD_TTL_SECONDS_MIN,
  EVIDENCE_PACKAGE_KEY_VERSION_DEFAULT,
  EVIDENCE_PACKAGE_SIGNING_ALG_DEFAULT,
} from "../constants/evidencePackage.js";

const pemPrivateKeySchema = z
  .string()
  .trim()
  .min(1)
  .refine(
    (value) =>
      value.includes("BEGIN PRIVATE KEY") ||
      value.includes("BEGIN PRIVATE KEY-----"),
    { message: "EVIDENCE_PACKAGE_PRIVATE_KEY debe ser un PEM PKCS#8." }
  )
  .refine(
    (value) => {
      try {
        const key = createPrivateKey({
          key: normalizePem(value),
          format: "pem",
          type: "pkcs8",
        });
        return key.asymmetricKeyType === "ed25519";
      } catch {
        return false;
      }
    },
    { message: "EVIDENCE_PACKAGE_PRIVATE_KEY no es una clave Ed25519 válida." }
  );

const pemPublicKeySchema = z
  .string()
  .trim()
  .min(1)
  .refine(
    (value) =>
      value.includes("BEGIN PUBLIC KEY") ||
      value.includes("BEGIN PUBLIC KEY-----"),
    { message: "EVIDENCE_PACKAGE_PUBLIC_KEY debe ser un PEM SPKI." }
  )
  .refine(
    (value) => {
      try {
        const key = createPublicKey({
          key: normalizePem(value),
          format: "pem",
          type: "spki",
        });
        return key.asymmetricKeyType === "ed25519";
      } catch {
        return false;
      }
    },
    { message: "EVIDENCE_PACKAGE_PUBLIC_KEY no es una clave Ed25519 válida." }
  );

const evidencePackageEnvSchema = z.object({
  signingAlg: z
    .string()
    .trim()
    .toLowerCase()
    .default(EVIDENCE_PACKAGE_SIGNING_ALG_DEFAULT)
    .refine((value) => value === "ed25519", {
      message:
        "EVIDENCE_PACKAGE_SIGNING_ALG solo admite ed25519 por ahora (ML-DSA pendiente).",
    }),
  keyVersion: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Z0-9._-]+$/, {
      message: "EVIDENCE_PACKAGE_KEY_VERSION tiene caracteres no válidos.",
    })
    .default(EVIDENCE_PACKAGE_KEY_VERSION_DEFAULT),
  privateKeyPem: z.string().optional().default(""),
  publicKeyPem: z.string().optional().default(""),
  downloadTtlSeconds: z.coerce
    .number()
    .int()
    .min(EVIDENCE_PACKAGE_DOWNLOAD_TTL_SECONDS_MIN)
    .max(EVIDENCE_PACKAGE_DOWNLOAD_TTL_SECONDS_MAX)
    .default(EVIDENCE_PACKAGE_DOWNLOAD_TTL_SECONDS_DEFAULT),
  rateLimitMax: z.coerce.number().int().min(1).max(100).default(5),
  rateLimitWindowMs: z.coerce
    .number()
    .int()
    .min(60_000)
    .max(60 * 60 * 1000)
    .default(15 * 60 * 1000),
});

export function normalizePem(value) {
  return String(value || "")
    .replace(/\\n/g, "\n")
    .replace(/\r\n/g, "\n")
    .trim();
}

export function parseEvidencePackageEnv(env = process.env) {
  const parsed = evidencePackageEnvSchema.safeParse({
    signingAlg: env.EVIDENCE_PACKAGE_SIGNING_ALG,
    keyVersion: env.EVIDENCE_PACKAGE_KEY_VERSION,
    privateKeyPem: env.EVIDENCE_PACKAGE_PRIVATE_KEY || "",
    publicKeyPem: env.EVIDENCE_PACKAGE_PUBLIC_KEY || "",
    downloadTtlSeconds: env.EVIDENCE_PACKAGE_DOWNLOAD_TTL_SECONDS,
    rateLimitMax: env.EVIDENCE_PACKAGE_RATE_LIMIT_MAX,
    rateLimitWindowMs: env.EVIDENCE_PACKAGE_RATE_LIMIT_WINDOW_MS,
  });
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    const error = new Error(
      `Configuración del paquete de evidencia inválida: ${detail}`
    );
    error.code = "EVIDENCE_PACKAGE_ENV_INVALID";
    throw error;
  }
  return parsed.data;
}

export function resolveEvidencePackageSigning(env = process.env) {
  const config = parseEvidencePackageEnv(env);
  const privateRaw = normalizePem(config.privateKeyPem);
  const publicRaw = normalizePem(config.publicKeyPem);

  let privateKey = null;
  let publicKeyPem = "";
  let configured = false;

  if (privateRaw) {
    const privateCheck = pemPrivateKeySchema.safeParse(privateRaw);
    if (!privateCheck.success) {
      const detail = privateCheck.error.issues
        .map((issue) => issue.message)
        .join("; ");
      const error = new Error(detail);
      error.code = "EVIDENCE_PACKAGE_PRIVATE_KEY_INVALID";
      throw error;
    }
    privateKey = createPrivateKey({
      key: privateRaw,
      format: "pem",
      type: "pkcs8",
    });
    publicKeyPem = createPublicKey(privateKey)
      .export({ type: "spki", format: "pem" })
      .toString();
    configured = true;
  }

  if (publicRaw) {
    const publicCheck = pemPublicKeySchema.safeParse(publicRaw);
    if (!publicCheck.success) {
      const detail = publicCheck.error.issues
        .map((issue) => issue.message)
        .join("; ");
      const error = new Error(detail);
      error.code = "EVIDENCE_PACKAGE_PUBLIC_KEY_INVALID";
      throw error;
    }
    const fromEnv = createPublicKey({
      key: publicRaw,
      format: "pem",
      type: "spki",
    })
      .export({ type: "spki", format: "pem" })
      .toString();
    if (configured && fromEnv !== publicKeyPem) {
      const error = new Error(
        "EVIDENCE_PACKAGE_PUBLIC_KEY no corresponde a EVIDENCE_PACKAGE_PRIVATE_KEY."
      );
      error.code = "EVIDENCE_PACKAGE_KEY_MISMATCH";
      throw error;
    }
    publicKeyPem = fromEnv;
    if (!configured) configured = Boolean(publicKeyPem);
  }

  return {
    signingAlg: config.signingAlg,
    keyVersion: config.keyVersion,
    privateKey,
    publicKeyPem,
    configured: Boolean(privateKey),
    downloadTtlSeconds: config.downloadTtlSeconds,
    rateLimitMax: config.rateLimitMax,
    rateLimitWindowMs: config.rateLimitWindowMs,
  };
}

export const generatePackageParamsSchema = z.object({
  entityType: z.enum([
    "carFine",
    "shipFine",
    "personalFine",
    "vesselInspection",
  ]),
  entityId: z.string().trim().min(1).max(128),
});

export const downloadPackageParamsSchema = z.object({
  packageId: z
    .string()
    .trim()
    .regex(
      /^[a-f0-9-]{36}$/i,
      "Identificador de paquete no válido."
    ),
});
