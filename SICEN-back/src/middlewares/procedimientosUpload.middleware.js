import path from "path";
import { randomUUID } from "crypto";
import fs from "fs/promises";
import multer from "multer";
import { attachEvidenceOrRespond } from "../utils/evidenceHash.js";
import { validateDocument } from "../utils/fileValidation.js";
import {
  UNIT_PROCEDIMIENTOS_DIR,
  ensureUnitProcedimientosDirSync,
} from "../utils/unitProcedimientoFiles.js";
import { commitUnitProcedimientoUpload } from "../services/unitFiles.service.js";

const MAX_BYTES = 40 * 1024 * 1024;

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    ensureUnitProcedimientosDirSync();
    cb(null, UNIT_PROCEDIMIENTOS_DIR);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const safeExt = [".pdf", ".doc", ".docx"].includes(ext) ? ext : ".bin";
    cb(null, `${randomUUID()}${safeExt}`);
  },
});

function fileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || "").toLowerCase();
  const mime = String(file.mimetype || "").toLowerCase();
  if (mime.includes("svg") || ext === ".svg") {
    cb(new Error("Tipo de archivo no permitido."));
    return;
  }
  if ([".pdf", ".doc", ".docx"].includes(ext)) {
    cb(null, true);
    return;
  }
  cb(
    new Error(
      "Tipo de archivo no permitido. Use solo .pdf, .doc o .docx."
    )
  );
}

export function procedimientosUploadSingle(divisionDir) {
  const multerInstance = multer({
    storage,
    limits: { fileSize: MAX_BYTES },
    fileFilter,
  }).single("file");

  return (req, res, next) => {
    multerInstance(req, res, async (err) => {
      if (err) {
        const msg =
          err.code === "LIMIT_FILE_SIZE"
            ? "El archivo supera el límite de 40 MB."
            : err.message || "Archivo no válido.";
        return res.status(400).json({ ok: false, msg });
      }

      if (!req.file) {
        return next();
      }

      const isValid = await validateDocument(req.file.path);
      if (!isValid) {
        await fs.unlink(req.file.path).catch(() => {});
        return res.status(400).json({
          ok: false,
          msg: "El archivo no es un documento válido (PDF, DOC o DOCX).",
        });
      }

      if (
        !(await attachEvidenceOrRespond(
          [req.file],
          req.user?.email,
          res
        ))
      ) {
        return;
      }

      try {
        const unit =
          req.unitCode || (req.user?.unit || "").trim().toUpperCase();
        const committed = await commitUnitProcedimientoUpload({
          file: req.file,
          unit,
          divisionDir,
          user: req.user,
        });
        req.committedProcedimiento = committed;
      } catch (commitErr) {
        await fs.unlink(req.file.path).catch(() => {});
        return res.status(500).json({
          ok: false,
          msg: commitErr?.message || "No se pudo guardar el archivo.",
        });
      }

      next();
    });
  };
}
