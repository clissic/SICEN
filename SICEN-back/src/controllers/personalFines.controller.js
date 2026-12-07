import { PersonalFinesMongoose } from "../DAO/models/mongoose/personalFines.mongoose.js";
import { personalFinesServices } from "../services/personalFines.service.js";
import {
  applyProveUpdatesForFine,
  deleteStoredProveFiles,
  renameProveFilesByFineNumber,
} from "../utils/personalFineProveFiles.js";
import { evidenceRecordsForFiles } from "../utils/evidenceHash.js";
import { applyFineProveSlotUpdate } from "../utils/fineProveVersioning.js";
import { recordCustodyFromReq } from "../utils/custodyAudit.js";
import { logger } from "../utils/logger.js";
import {
  omitServerManagedFields,
  parseVoidReason,
  resolveVoidedMode,
  voidedFilter,
} from "../utils/voidRecord.js";
import PersonalFineDTO from "./DTO/personalFine.dto.js";

const ALLOWED_SEX = new Set(["M", "F", "X"]);

function sanitizeCI(value) {
  return String(value ?? "").replace(/[^\d]/g, "");
}

class PersonalFinesController {
  async getAll(req, res) {
    try {
      const fines = await personalFinesServices.getAll();
      if (fines) {
        return res.status(200).json({
          status: "success",
          msg: "All personal fines found",
          payload: fines,
        });
      }
      return res.status(404).json({
        status: "failed",
        msg: "Personal fines not found",
        payload: [],
      });
    } catch (e) {
      logger.error("Error on personalFinesController.getAll: " + e);
      return res
        .status(500)
        .json({ status: "error", msg: "Server error", payload: [] });
    }
  }

  async findById(req, res) {
    try {
      const user = req.user;
      const { id } = req.params;
      const fine = await personalFinesServices.findById(id);
      if (!fine) {
        return res.status(404).json({
          status: "failed",
          msg: "Personal fine not found by ID",
          payload: [],
        });
      }
      const privileged = ["admin", "superAdmin", "contable"].includes(
        user.role
      );
      const isAuthor =
        fine.fine_author && fine.fine_author === user.email;
      if (!privileged && !isAuthor) {
        return res.status(403).json({
          status: "error",
          msg: "No autorizado a consultar esta multa.",
          payload: [],
        });
      }
      return res.status(200).json({
        status: "success",
        msg: "Personal fine found by ID",
        payload: fine,
      });
    } catch (e) {
      logger.error("Error on personalFinesController.findById: " + e);
      return res
        .status(500)
        .json({ status: "error", msg: "Server error", payload: [] });
    }
  }

  async createAndRender(req, res) {
    const uploadedFiles = Array.isArray(req.files) ? req.files : [];
    let fine_proves = [];
    try {
      const fine_author = req.user.email;
      const last_modified_by = "S/M";
      const {
        fine_date,
        fine_time,
        fine_article,
        fine_amount,
        fine_extra_amount,
        person_ci,
        person_first_name,
        person_last_name,
        person_nationality,
        person_birth_date,
        person_sex,
        person_tel,
        person_dir,
      } = req.body;

      if (uploadedFiles.length === 0) {
        return res.status(400).json({
          status: "failed",
          msg: "Debe adjuntar al menos una foto de prueba (.jpg, hasta 5 MB).",
          payload: {},
        });
      }

      const ci = sanitizeCI(person_ci);
      if (ci.length < 6 || ci.length > 9) {
        deleteStoredProveFiles(
          uploadedFiles.map(
            (f) => `/uploads/personalFineProves/${f.filename}`
          )
        );
        return res.status(400).json({
          status: "failed",
          msg: "El número de DNI debe contener entre 6 y 9 dígitos.",
          payload: {},
        });
      }

      const sex = String(person_sex || "").trim().toUpperCase();
      if (!ALLOWED_SEX.has(sex)) {
        deleteStoredProveFiles(
          uploadedFiles.map(
            (f) => `/uploads/personalFineProves/${f.filename}`
          )
        );
        return res.status(400).json({
          status: "failed",
          msg: "Sexo inválido. Valores aceptados: M, F, X.",
          payload: {},
        });
      }
      if (
        !person_first_name ||
        !person_last_name ||
        !person_nationality ||
        !person_birth_date
      ) {
        deleteStoredProveFiles(
          uploadedFiles.map(
            (f) => `/uploads/personalFineProves/${f.filename}`
          )
        );
        return res.status(400).json({
          status: "failed",
          msg: "Nombre, apellido, nacionalidad y fecha de nacimiento son obligatorios.",
          payload: {},
        });
      }

      const fine_number = await personalFinesServices.getNextFineNumber();
      fine_proves = renameProveFilesByFineNumber(uploadedFiles, fine_number);
      const fine_proves_evidence = evidenceRecordsForFiles(
        uploadedFiles,
        fine_proves
      );

      const dto = new PersonalFineDTO(
        fine_number,
        fine_date,
        fine_time,
        fine_article,
        Number(fine_amount),
        fine_extra_amount ? Number(fine_extra_amount) : 0,
        fine_author,
        fine_proves,
        ci,
        String(person_first_name).trim(),
        String(person_last_name).trim(),
        String(person_nationality).trim(),
        String(person_birth_date).trim(),
        sex,
        person_tel,
        person_dir,
        last_modified_by
      );

      const created = await personalFinesServices.create({
        ...dto,
        fine_proves_evidence,
      });
      logger.info(
        `Personal fine: ${JSON.stringify(created)} created by ${fine_author}`
      );
      if (created) {
        await recordCustodyFromReq(req, {
          action: "upload",
          entityType: "personalFine",
          entityId: String(created.fine_number),
          evidenceUrl: Array.isArray(fine_proves) ? fine_proves[0] || "" : "",
          afterHash: fine_proves_evidence[0]?.sha256 || "",
        });
        return res.status(201).json({
          status: "success",
          msg: `Multa N° ${created.fine_number} creada correctamente.`,
          payload: created,
        });
      }
      deleteStoredProveFiles(fine_proves);
      return res.status(400).json({
        status: "failed",
        msg: "Algunas propiedades son incorrectas al crear la multa personal.",
        payload: {},
      });
    } catch (e) {
      deleteStoredProveFiles(fine_proves);
      logger.error(
        "Error on personalFinesController.createAndRender: " + e
      );
      return res
        .status(500)
        .json({ status: "error", msg: "Server error", payload: {} });
    }
  }

  async mine(req, res) {
    try {
      const user = req.user;
      const userFines = await personalFinesServices.findByEmail(user.email);
      const filtered = (userFines || []).map((fine) => ({
        _id: fine._id,
        fine_number: fine.fine_number,
        fine_date: fine.fine_date,
        fine_time: fine.fine_time,
        fine_article: fine.fine_article,
        fine_amount: fine.fine_amount,
        fine_extra_amount: fine.fine_extra_amount,
        fine_author: fine.fine_author,
        fine_proves: fine.fine_proves,
        fine_status: fine.fine_status,
        person_ci: fine.person_ci,
        person_first_name: fine.person_first_name,
        person_last_name: fine.person_last_name,
        person_nationality: fine.person_nationality,
        person_birth_date: fine.person_birth_date,
        person_sex: fine.person_sex,
        person_tel: fine.person_tel,
        person_dir: fine.person_dir,
      }));
      return res.status(200).json({ status: "success", payload: filtered });
    } catch (e) {
      logger.error("Error on personalFinesController.mine: " + e);
      return res.status(500).json({ status: "error", msg: "Server error" });
    }
  }

  async paginateList(req, res) {
    try {
      let {
        currentPage,
        pageSize,
        sort,
        fine_number,
        fine_date,
        fine_article,
        fine_amount,
        fine_author,
        fine_status,
        person_ci,
        person_first_name,
        person_last_name,
        person_nationality,
        person_sex,
      } = req.query;
      const sortOption =
        sort === "asc"
          ? { fine_date: 1 }
          : sort === "desc"
            ? { fine_date: -1 }
            : {};

      const options = {
        sort: sortOption,
        limit: parseInt(pageSize, 10) || 10,
        page: parseInt(currentPage, 10) || 1,
      };

      const mongooseFilter = voidedFilter(
        resolveVoidedMode(req.query.voided, req.user)
      );
      if (fine_number) mongooseFilter.fine_number = fine_number;
      if (fine_date) {
        mongooseFilter.fine_date = { $regex: new RegExp(fine_date) };
      }
      if (fine_article) {
        mongooseFilter.fine_article = {
          $regex: new RegExp(fine_article, "i"),
        };
      }
      if (fine_amount) mongooseFilter.fine_amount = fine_amount;
      if (fine_author) {
        mongooseFilter.fine_author = { $regex: new RegExp(fine_author, "i") };
      }
      if (fine_status) mongooseFilter.fine_status = fine_status;
      if (person_ci) {
        mongooseFilter.person_ci = { $regex: new RegExp(person_ci) };
      }
      if (person_first_name) {
        mongooseFilter.person_first_name = {
          $regex: new RegExp(person_first_name, "i"),
        };
      }
      if (person_last_name) {
        mongooseFilter.person_last_name = {
          $regex: new RegExp(person_last_name, "i"),
        };
      }
      if (person_nationality) {
        mongooseFilter.person_nationality = {
          $regex: new RegExp(person_nationality, "i"),
        };
      }
      if (person_sex) {
        mongooseFilter.person_sex = String(person_sex).toUpperCase();
      }

      const queryResult = await PersonalFinesMongoose.paginate(
        mongooseFilter,
        options
      );

      const paginatedFines = queryResult.docs.map((fine) => ({
        _id: fine._id,
        fine_number: fine.fine_number,
        fine_date: fine.fine_date,
        fine_time: fine.fine_time,
        fine_article: fine.fine_article,
        fine_amount: fine.fine_amount,
        fine_extra_amount: fine.fine_extra_amount,
        fine_author: fine.fine_author,
        fine_proves: fine.fine_proves,
        fine_status: fine.fine_status,
        voidedAt: fine.voidedAt,
        voidedBy: fine.voidedBy,
        voidReason: fine.voidReason,
        person_ci: fine.person_ci,
        person_first_name: fine.person_first_name,
        person_last_name: fine.person_last_name,
        person_nationality: fine.person_nationality,
        person_birth_date: fine.person_birth_date,
        person_sex: fine.person_sex,
        person_tel: fine.person_tel,
        person_dir: fine.person_dir,
      }));

      const {
        totalDocs,
        limit,
        totalPages,
        page,
        pagingCounter,
        hasPrevPage,
        hasNextPage,
        prevPage,
        nextPage,
      } = queryResult;

      return res.status(200).json({
        status: "success",
        msg: "Personal fines list",
        payload: {
          paginatedFines,
          totalDocs,
          limit,
          totalPages,
          prevPage,
          nextPage,
          page,
          hasPrevPage,
          hasNextPage,
          pagingCounter,
        },
      });
    } catch (error) {
      logger.error(
        "Error getting personal fines and pagination: " + error
      );
      return res.status(500).json({
        status: "error",
        msg: "Error getting personal fines and pagination.",
      });
    }
  }

  async findByNumberAndRenderForUpdate(req, res) {
    try {
      const { fine_number } = req.query;
      const fine = await personalFinesServices.findByNumber(fine_number);
      if (fine?.voidedAt) {
        return res.status(409).json({
          ok: false,
          msg: `La multa N°${fine_number} está anulada y no puede modificarse.`,
        });
      }
      if (fine) {
        return res.status(200).json({ ok: true, personalFine: fine });
      }
      return res.status(404).json({
        ok: false,
        msg: "Multa no encontrada. Verifique la numeración.",
      });
    } catch (e) {
      logger.error(
        "Error on personalFinesController.findByNumberAndRenderForUpdate: " +
          e
      );
      return res
        .status(500)
        .json({ ok: false, msg: "Error del servidor al buscar la multa." });
    }
  }

  async findByNumberAndUpdate(req, res) {
    const user = req.user;
    const { fine_number } = req.params;
    const updated = omitServerManagedFields({
      ...req.query,
      ...req.body,
    });
    delete updated.fine_number;
    delete updated.prove_slot_1_action;
    delete updated.prove_slot_2_action;
    delete updated.prove_slot_3_action;
    updated.last_modified_by = user.email;

    if (typeof updated.fine_amount === "string") {
      const n = Number(updated.fine_amount);
      if (!Number.isNaN(n)) updated.fine_amount = n;
    }
    if (typeof updated.fine_extra_amount === "string") {
      const n = Number(updated.fine_extra_amount);
      if (!Number.isNaN(n)) updated.fine_extra_amount = n;
    }
    if (typeof updated.person_ci === "string") {
      updated.person_ci = sanitizeCI(updated.person_ci);
    }
    if (typeof updated.person_sex === "string") {
      const sex = updated.person_sex.trim().toUpperCase();
      if (sex && !ALLOWED_SEX.has(sex)) {
        return res.status(400).json({
          ok: false,
          msg: "Sexo inválido. Valores aceptados: M, F, X.",
        });
      }
      updated.person_sex = sex;
    }

    const reqFiles = req.files;
    const filesBySlot = [null, null, null];
    if (reqFiles && !Array.isArray(reqFiles)) {
      for (let i = 0; i < 3; i++) {
        const arr = reqFiles[`prove_slot_${i + 1}`];
        if (Array.isArray(arr) && arr[0]) filesBySlot[i] = arr[0];
      }
    }
    const slotActions = [
      String(req.body?.prove_slot_1_action || "").toLowerCase(),
      String(req.body?.prove_slot_2_action || "").toLowerCase(),
      String(req.body?.prove_slot_3_action || "").toLowerCase(),
    ];
    const hasProveChanges = slotActions.some(
      (a) => a === "replace" || a === "remove"
    );

    let cleanupFiles = filesBySlot
      .filter(Boolean)
      .map((f) => `${"/uploads/personalFineProves/"}${f.filename}`);

    try {
      const current = await personalFinesServices.findByNumber(fine_number);
      if (!current) {
        deleteStoredProveFiles(cleanupFiles);
        return res.status(404).json({
          ok: false,
          msg: `La multa N°${fine_number} no fue encontrada.`,
        });
      }
      if (current.voidedAt) {
        deleteStoredProveFiles(cleanupFiles);
        return res.status(409).json({
          ok: false,
          msg: `La multa N°${fine_number} está anulada y no puede modificarse.`,
        });
      }
      let custodyPartial = {
        action: "edit",
        entityType: "personalFine",
        entityId: String(fine_number),
      };
      if (hasProveChanges) {
        const proveUpdate = applyFineProveSlotUpdate({
          applyProveUpdatesForFine,
          existingProves: current.fine_proves,
          existingEvidence: current.fine_proves_evidence ?? [],
          existingPrevious: current.fine_proves_previous ?? [],
          slotActions,
          slotFiles: filesBySlot,
          fineNumber: fine_number,
          supersededBy: user.email,
        });
        updated.fine_proves = proveUpdate.fine_proves;
        updated.fine_proves_evidence = proveUpdate.fine_proves_evidence;
        updated.fine_proves_previous = proveUpdate.fine_proves_previous;
        custodyPartial = {
          ...custodyPartial,
          action: proveUpdate.custodyAction,
          evidenceUrl: proveUpdate.evidenceUrl,
          beforeHash: proveUpdate.beforeHash,
          afterHash: proveUpdate.afterHash,
        };
        cleanupFiles = [];
      } else {
        delete updated.fine_proves;
      }

      const fine = await personalFinesServices.findOneAndUpdate(
        { fine_number, voidedAt: null },
        updated
      );
      if (fine) {
        await recordCustodyFromReq(req, custodyPartial);
        logger.info(
          `Multa personal N° ${fine_number} actualizada con éxito por ${user.rank} ${user.first_name} ${user.last_name}.`
        );
        return res.status(200).json({
          ok: true,
          msg: `Multa N°${fine_number} actualizada correctamente.`,
          payload: fine,
        });
      }
      logger.info(`No se encontró la multa personal con el N° ${fine_number}.`);
      deleteStoredProveFiles(cleanupFiles);
      return res.status(404).json({
        ok: false,
        msg: `La multa N°${fine_number} no fue encontrada.`,
      });
    } catch (error) {
      deleteStoredProveFiles(cleanupFiles);
      logger.error(
        `Error de servidor al actualizar la multa personal N° ${fine_number}: ` +
          error
      );
      return res.status(500).json({
        ok: false,
        msg: `La multa N°${fine_number} no pudo ser actualizada por un error del servidor.`,
      });
    }
  }

  async findByNumberAndRenderForVoid(req, res) {
    try {
      const { fine_number } = req.query;
      const fine = await personalFinesServices.findByNumber(fine_number);
      if (fine) {
        return res.status(200).json({ ok: true, personalFine: fine });
      }
      return res.status(404).json({
        ok: false,
        msg: "Multa no encontrada. Verifique la numeración.",
      });
    } catch (e) {
      logger.error(
        "Error on personalFinesController.findByNumberAndRenderForVoid: " +
          e
      );
      return res
        .status(500)
        .json({ ok: false, msg: "Error del servidor al buscar la multa." });
    }
  }

  /**
   * Conteo agregado de multas personales.
   * Devuelve `total` (no desestimadas) y `dismissed`.
   */
  async getCounts(req, res) {
    try {
      const [total, dismissed] = await Promise.all([
        PersonalFinesMongoose.countDocuments({
          fine_status: { $ne: "dismissed" },
          voidedAt: null,
        }),
        PersonalFinesMongoose.countDocuments({
          fine_status: "dismissed",
          voidedAt: null,
        }),
      ]);
      return res.status(200).json({
        status: "success",
        msg: "Personal fines counts",
        payload: { total, dismissed },
      });
    } catch (error) {
      logger.error("Error on personalFinesController.getCounts: " + error);
      return res.status(500).json({
        status: "error",
        msg: "Error generando conteos de multas personales.",
      });
    }
  }

  /**
   * Estadísticas de multas personales: ranking de titulares (DNI / Pasaporte)
   * más infractores y artículos más aplicados. Excluye multas en estado
   * `dismissed`.
   *
   * Query params (opcionales):
   *   - `limit` (default 10, máximo 50)
   */
  async getStats(req, res) {
    try {
      const rawLimit = Number(req.query?.limit);
      const limit =
        Number.isFinite(rawLimit) && rawLimit > 0
          ? Math.min(Math.floor(rawLimit), 50)
          : 10;

      const baseMatch = { fine_status: { $ne: "dismissed" }, voidedAt: null };

      const buildGroupedAggregation = (field, emptyLabel) => [
        { $match: baseMatch },
        {
          $group: {
            _id: {
              $let: {
                vars: {
                  trimmed: {
                    $trim: {
                      input: {
                        $toString: { $ifNull: [`$${field}`, ""] },
                      },
                    },
                  },
                },
                in: {
                  $cond: [
                    { $eq: ["$$trimmed", ""] },
                    emptyLabel,
                    "$$trimmed",
                  ],
                },
              },
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1, _id: 1 } },
        { $limit: limit },
        { $project: { _id: 0, label: "$_id", count: 1 } },
      ];

      const [totalConsidered, ownersAgg, articlesAgg] = await Promise.all([
        PersonalFinesMongoose.countDocuments(baseMatch),
        PersonalFinesMongoose.aggregate(
          buildGroupedAggregation("person_ci", "Sin DNI / Pasaporte")
        ),
        PersonalFinesMongoose.aggregate(
          buildGroupedAggregation("fine_article", "Sin artículo")
        ),
      ]);

      return res.status(200).json({
        status: "success",
        msg: "Personal fines stats",
        payload: {
          totalConsidered,
          limit,
          excludedStatuses: ["dismissed"],
          topOwners: ownersAgg,
          topArticles: articlesAgg,
        },
      });
    } catch (error) {
      logger.error("Error on personalFinesController.getStats: " + error);
      return res.status(500).json({
        status: "error",
        msg: "Error generando estadísticas de multas personales.",
      });
    }
  }

  async voidByNumber(req, res) {
    const user = req.user;
    const fineNumber = Number(req.params.fine_number);
    if (!Number.isInteger(fineNumber) || fineNumber <= 0) {
      return res
        .status(400)
        .json({ ok: false, msg: "El número de multa no es válido." });
    }
    const parsed = parseVoidReason(req.body?.reason);
    if (parsed.error) {
      return res.status(400).json({ ok: false, msg: parsed.error });
    }
    try {
      const current = await personalFinesServices.findByNumber(fineNumber);
      if (!current) {
        return res.status(404).json({
          ok: false,
          msg: `La multa N°${fineNumber} no fue encontrada.`,
        });
      }
      const voided = current.voidedAt
        ? null
        : await personalFinesServices.voidByNumber(fineNumber, parsed.reason, user);
      if (!voided) {
        return res.status(409).json({
          ok: false,
          msg: `La multa N°${fineNumber} ya estaba anulada.`,
        });
      }
      await recordCustodyFromReq(req, {
        action: "void",
        entityType: "personalFine",
        entityId: String(fineNumber),
        beforeHash: current.fine_proves_evidence?.[0]?.sha256 || "",
        evidenceUrl: Array.isArray(current.fine_proves)
          ? current.fine_proves[0] || ""
          : "",
      });
      logger.info(`Multa personal N° ${fineNumber} anulada por ${user.email}.`);
      return res.status(200).json({
        ok: true,
        msg: `Multa N°${fineNumber} anulada correctamente.`,
        payload: voided,
      });
    } catch (error) {
      logger.error(`Error al anular la multa personal N° ${fineNumber}: ` + error);
      return res.status(500).json({
        ok: false,
        msg: `La multa N°${fineNumber} no pudo ser anulada por un error del servidor.`,
      });
    }
  }
}

export const personalFinesController = new PersonalFinesController();
