import { randomUUID } from "crypto";
import fs from "fs/promises";
import multer from "multer";
import {
  PERSONAL_FINE_PROVES_DIR,
  ensurePersonalFineProvesDirSync,
} from "../utils/personalFineProveFiles.js";
import { attachEvidenceOrRespond } from "../utils/evidenceHash.js";
import { validateJpeg } from "../utils/fileValidation.js";
import { commitUploadedFilesOrRespond } from "../services/storedFiles.service.js";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_FILES = 3;
const FIELD_NAME = "fine_proves";

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    ensurePersonalFineProvesDirSync();
    cb(null, PERSONAL_FINE_PROVES_DIR);
  },
  filename(_req, _file, cb) {
    cb(null, `${randomUUID()}.jpg`);
  },
});

function fileFilter(_req, file, cb) {
  const name = (file.originalname || "").toLowerCase();
  const okExt = name.endsWith(".jpg") || name.endsWith(".jpeg");
  const okMime =
    file.mimetype === "image/jpeg" ||
    file.mimetype === "image/pjpeg" ||
    file.mimetype === "" ||
    file.mimetype === "application/octet-stream";
  if (okExt && okMime) {
    cb(null, true);
    return;
  }
  cb(new Error("Las pruebas deben ser archivos JPEG (.jpg / .jpeg)."));
}

const personalFineProvesUpload = multer({
  storage,
  limits: { fileSize: MAX_BYTES, files: MAX_FILES },
  fileFilter,
});

export function uploadPersonalFineProves(req, res, next) {
  personalFineProvesUpload.array(FIELD_NAME, MAX_FILES)(req, res, async (err) => {
    if (err) {
      return mapMulterErrorToJson(err, res);
    }

    // Validar cada archivo por magic bytes
    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        const isValid = await validateJpeg(file.path);
        if (!isValid) {
          // Eliminar todos los archivos subidos en esta petición
          for (const f of req.files) {
            await fs.unlink(f.path).catch(() => {});
          }
          return res.status(400).json({
            ok: false,
            status: "failed",
            msg: "Uno o más archivos no son imágenes JPEG válidas.",
          });
        }
      }
    }

    const uploadedFiles = req.files ?? [];
    if (
      uploadedFiles.length > 0 &&
      !(await attachEvidenceOrRespond(uploadedFiles, req.user?.email, res))
    ) {
      return;
    }
    if (
      uploadedFiles.length > 0 &&
      !(await commitUploadedFilesOrRespond(
        uploadedFiles,
        "personalFineProves",
        req.user,
        res,
        MAX_BYTES
      ))
    ) {
      return;
    }

    next();
  });
}

export const PROVE_SLOT_FIELDS = [
  { name: "prove_slot_1", maxCount: 1 },
  { name: "prove_slot_2", maxCount: 1 },
  { name: "prove_slot_3", maxCount: 1 },
];

export function uploadPersonalFineProveSlots(req, res, next) {
  personalFineProvesUpload.fields(PROVE_SLOT_FIELDS)(req, res, async (err) => {
    if (err) {
      return mapMulterErrorToJson(err, res);
    }

    // Validar cada archivo por magic bytes
    if (req.files) {
      const allFiles = [];
      for (const fieldName of Object.keys(req.files)) {
        allFiles.push(...req.files[fieldName]);
      }
      
      for (const file of allFiles) {
        const isValid = await validateJpeg(file.path);
        if (!isValid) {
          // Eliminar todos los archivos subidos
          for (const f of allFiles) {
            await fs.unlink(f.path).catch(() => {});
          }
          return res.status(400).json({
            ok: false,
            status: "failed",
            msg: "Uno o más archivos no son imágenes JPEG válidas.",
          });
        }
      }
    }

    const slotFiles = Object.values(req.files ?? {}).flat();
    if (
      slotFiles.length > 0 &&
      !(await attachEvidenceOrRespond(slotFiles, req.user?.email, res))
    ) {
      return;
    }
    if (
      slotFiles.length > 0 &&
      !(await commitUploadedFilesOrRespond(
        slotFiles,
        "personalFineProves",
        req.user,
        res,
        MAX_BYTES
      ))
    ) {
      return;
    }

    next();
  });
}

function mapMulterErrorToJson(err, res) {
  let msg;
  if (err.code === "LIMIT_FILE_SIZE") {
    msg = "Cada imagen de prueba debe pesar 5 MB o menos.";
  } else if (err.code === "LIMIT_FILE_COUNT") {
    msg = "Solo se permiten hasta 3 imágenes de prueba.";
  } else if (err.code === "LIMIT_UNEXPECTED_FILE") {
    msg = "Campo de archivo inesperado en las pruebas.";
  } else {
    msg = err.message || "Archivo no válido.";
  }
  return res.status(400).json({ ok: false, status: "failed", msg });
}
