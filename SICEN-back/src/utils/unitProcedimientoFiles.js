import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { logger } from "./logger.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const UNIT_PROCEDIMIENTOS_PURPOSE = "unitProcedimientos";

export const UNIT_PROCEDIMIENTOS_DIR = path.join(
  __dirname,
  "..",
  "..",
  "storage",
  UNIT_PROCEDIMIENTOS_PURPOSE
);

export const UPLOADED_UNIT_PROCEDIMIENTOS_PREFIX = `/uploads/${UNIT_PROCEDIMIENTOS_PURPOSE}/`;

export function ensureUnitProcedimientosDirSync() {
  try {
    fs.mkdirSync(UNIT_PROCEDIMIENTOS_DIR, { recursive: true });
  } catch (e) {
    logger.error("ensureUnitProcedimientosDirSync: " + e);
  }
}
