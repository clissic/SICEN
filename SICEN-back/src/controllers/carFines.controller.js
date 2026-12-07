import { CarFinesMongoose } from "../DAO/models/mongoose/carFines.mongoose.js";
import { carFinesServices } from "../services/carFines.service.js";
import { userService } from "../services/users.service.js";
import {
  applyProveUpdatesForFine,
  deleteStoredProveFiles,
  renameProveFilesByFineNumber,
} from "../utils/carFineProveFiles.js";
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
import CarFineDTO from "./DTO/carFine.dto.js";

class CarFinesController {
  async getAll(req, res) {
    try {
      const carFines = await carFinesServices.getAll();
      if (carFines) {
        return res.status(200).json({
          status: "success",
          msg: "All car fines found",
          payload: carFines,
        });
      } else {
        return res.status(404).json({
          status: "failed",
          msg: "Car fines not found",
          payload: [],
        });
      }
    } catch (e) {
      logger.error("Error on carFinesController.getAll: " + e);
      return res.status(500).json({
        status: "error",
        msg: "Server error",
        payload: [],
      });
      /* return res.status(500).render("errorPage", {msg: "Código 500. Error del servidor."}) */
    }
  }

  async findById(req, res) {
    try {
      const user = req.user;
      const { id } = req.params;
      const carFine = await carFinesServices.findById(id);
      if (!carFine) {
        return res.status(404).json({
          status: "failed",
          msg: "Car fine not found by ID",
          payload: [],
        });
      }
      const privileged = ["admin", "superAdmin", "contable"].includes(
        user.role
      );
      const isAuthor =
        carFine.fine_author && carFine.fine_author === user.email;
      if (!privileged && !isAuthor) {
        return res.status(403).json({
          status: "error",
          msg: "No autorizado a consultar esta multa.",
          payload: [],
        });
      }
      return res.status(200).json({
        status: "success",
        msg: "Car fine found by ID",
        payload: carFine,
      });
    } catch (e) {
      logger.error("Error on carFinesController.findById: " + e);
      return res.status(500).json({
        status: "error",
        msg: "Server error",
        payload: [],
      });
    }
  }

  async create(req, res) {
    try {
      const fine_author = req.user.email;
      const {
        fine_date,
        fine_time,
        fine_article,
        fine_amount,
        fine_extra_amount,
        fine_proves,
        car_brand,
        car_model,
        car_reg_number,
        owner_ci,
        owner_name,
        owner_tel,
        owner_dir,
      } = req.body;
      const last_modified_by = "S/M";
      const carFineDTO = new CarFineDTO(
        undefined,
        fine_date,
        fine_time,
        fine_article,
        fine_amount,
        fine_extra_amount,
        fine_author,
        fine_proves,
        car_brand,
        car_model,
        car_reg_number,
        owner_ci,
        owner_name,
        owner_tel,
        owner_dir,
        last_modified_by,
      );
      const carFineCreated = await carFinesServices.create(carFineDTO);
      if (carFineCreated) {
        return res.status(201).json({
          status: "success",
          msg: "Car fine created",
          payload: carFineCreated,
        });
      } else {
        return res.status(400).json({
          status: "failed",
          msg: "Some properties are incorrect in carFinesController.create, please check",
          payload: {},
        });
      }
    } catch (e) {
      logger.error("Error on carFinesController.create: " + e);
      return res.status(500).json({
        status: "error",
        msg: "Server error",
        payload: [],
      });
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
        car_brand,
        car_model,
        car_reg_number,
        owner_ci,
        owner_name,
        owner_tel,
        owner_dir,
      } = req.body;

      if (uploadedFiles.length === 0) {
        return res.status(400).json({
          status: "failed",
          msg: "Debe adjuntar al menos una foto de prueba (.jpg, hasta 5 MB).",
          payload: {},
        });
      }

      const fine_number = await carFinesServices.getNextFineNumber();
      fine_proves = renameProveFilesByFineNumber(uploadedFiles, fine_number);
      const fine_proves_evidence = evidenceRecordsForFiles(
        uploadedFiles,
        fine_proves
      );

      const carFineDTO = new CarFineDTO(
        fine_number,
        fine_date,
        fine_time,
        fine_article,
        fine_amount,
        fine_extra_amount,
        fine_author,
        fine_proves,
        car_brand,
        car_model,
        car_reg_number,
        owner_ci,
        owner_name,
        owner_tel,
        owner_dir,
        last_modified_by,
      );
      const carFineCreated = await carFinesServices.create({
        ...carFineDTO,
        fine_proves_evidence,
      });
      logger.info(`Car fine: ${JSON.stringify(carFineCreated)} created by ${fine_author}`);
      if (carFineCreated) {
        await recordCustodyFromReq(req, {
          action: "upload",
          entityType: "carFine",
          entityId: String(carFineCreated.fine_number),
          evidenceUrl: Array.isArray(fine_proves) ? fine_proves[0] || "" : "",
          afterHash: fine_proves_evidence[0]?.sha256 || "",
        });
        return res.status(201).json({
          status: "success",
          msg: `Multa N° ${carFineCreated.fine_number} creada correctamente.`,
          payload: carFineCreated,
        });
      } else {
        deleteStoredProveFiles(fine_proves);
        return res.status(400).json({
          status: "failed",
          msg: "Some properties are incorrect in carFinesController.createAndRender, please check",
          payload: {},
        });
      }
    } catch (e) {
      deleteStoredProveFiles(fine_proves);
      logger.error("Error on carFinesController.createAndRender: " + e);
      return res.status(500).json({
        status: "error",
        msg: "Server error",
        payload: {},
      });
    }
  }

  async mine(req, res) {
    try {
      const user = req.user;
      const userFines = await carFinesServices.findByEmail(user.email);
      const filteredUserFines = userFines.map((fine) => ({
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
        car_brand: fine.car_brand,
        car_model: fine.car_model,
        car_reg_number: fine.car_reg_number,
        owner_ci: fine.owner_ci,
        owner_name: fine.owner_name,
        owner_tel: fine.owner_tel,
        owner_dir: fine.owner_dir,
      }));
      return res.status(200).json({
        status: "success",
        payload: filteredUserFines,
      });
    } catch (e) {
      logger.error("Error on carFinesController.mine: " + e);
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
        car_brand,
        car_model,
        car_reg_number,
        owner_ci,
        owner_name,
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
      if (fine_number) {
        mongooseFilter.fine_number = fine_number;
      }
      if (fine_date) {
        mongooseFilter.fine_date = { $regex: new RegExp(fine_date) };
      }
      if (fine_article) {
        mongooseFilter.fine_article = { $regex: new RegExp(fine_article, "i") };
      }
      if (fine_amount) {
        mongooseFilter.fine_amount = fine_amount;
      }
      if (fine_author) {
        mongooseFilter.fine_author = { $regex: new RegExp(fine_author, "i") };
      }
      if (fine_status) {
        mongooseFilter.fine_status = fine_status;
      }
      if (car_brand) {
        mongooseFilter.car_brand = { $regex: new RegExp(car_brand, "i") };
      }
      if (car_model) {
        mongooseFilter.car_model = { $regex: new RegExp(car_model, "i") };
      }
      if (car_reg_number) {
        mongooseFilter.car_reg_number = {
          $regex: new RegExp(car_reg_number, "i"),
        };
      }
      if (owner_ci) {
        mongooseFilter.owner_ci = { $regex: new RegExp(owner_ci) };
      }
      if (owner_name) {
        mongooseFilter.owner_name = { $regex: new RegExp(owner_name, "i") };
      }

      const queryResult = await CarFinesMongoose.paginate(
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
        car_brand: fine.car_brand,
        car_model: fine.car_model,
        car_reg_number: fine.car_reg_number,
        owner_ci: fine.owner_ci,
        owner_name: fine.owner_name,
        owner_tel: fine.owner_tel,
        owner_dir: fine.owner_dir,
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
        msg: "Fines list",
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
      console.error("Error getting fines and pagination:", error);
      return res.status(500).json({
        status: "error",
        msg: "Error getting fines and pagination.",
      });
    }
  }

  async findByNumberAndRenderForUpdate(req, res) {
    try {
      const { fine_number } = req.query;
      const carFine = await carFinesServices.findByNumber(fine_number);
      if (carFine?.voidedAt) {
        return res.status(409).json({
          ok: false,
          msg: `La multa N°${fine_number} está anulada y no puede modificarse.`,
        });
      }
      if (carFine) {
        return res.status(200).json({ ok: true, carFine });
      }
      return res.status(404).json({
        ok: false,
        msg: "Multa no encontrada. Verifique la numeración.",
      });
    } catch (e) {
      logger.error(
        "Error on carFinesController.findByNumberAndRenderForUpdates: " + e
      );
      return res
        .status(500)
        .json({ ok: false, msg: "Error del servidor al buscar la multa." });
    }
  }

  async findByNumberAndUpdate(req, res) {
    const user = req.user;
    const { fine_number } = req.params;
    const updatedCarFine = omitServerManagedFields({
      ...req.query,
      ...req.body,
    });
    delete updatedCarFine.fine_number;
    delete updatedCarFine.prove_slot_1_action;
    delete updatedCarFine.prove_slot_2_action;
    delete updatedCarFine.prove_slot_3_action;
    updatedCarFine.last_modified_by = user.email;

    if (typeof updatedCarFine.fine_amount === "string") {
      const n = Number(updatedCarFine.fine_amount);
      if (!Number.isNaN(n)) updatedCarFine.fine_amount = n;
    }
    if (typeof updatedCarFine.fine_extra_amount === "string") {
      const n = Number(updatedCarFine.fine_extra_amount);
      if (!Number.isNaN(n)) updatedCarFine.fine_extra_amount = n;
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
      .map((f) => `${"/uploads/carFineProves/"}${f.filename}`);

    try {
      const current = await carFinesServices.findByNumber(fine_number);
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
        entityType: "carFine",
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
        updatedCarFine.fine_proves = proveUpdate.fine_proves;
        updatedCarFine.fine_proves_evidence = proveUpdate.fine_proves_evidence;
        updatedCarFine.fine_proves_previous = proveUpdate.fine_proves_previous;
        custodyPartial = {
          ...custodyPartial,
          action: proveUpdate.custodyAction,
          evidenceUrl: proveUpdate.evidenceUrl,
          beforeHash: proveUpdate.beforeHash,
          afterHash: proveUpdate.afterHash,
        };
        cleanupFiles = [];
      } else {
        delete updatedCarFine.fine_proves;
      }

      const carFine = await carFinesServices.findOneAndUpdate(
        { fine_number, voidedAt: null },
        updatedCarFine
      );
      if (carFine) {
        await recordCustodyFromReq(req, custodyPartial);
        logger.info(
          `Multa N° ${fine_number} actualizada con éxito por ${user.rank} ${user.first_name} ${user.last_name}: ${carFine}`
        );
        return res.status(200).json({
          ok: true,
          msg: `Multa N°${fine_number} actualizada correctamente.`,
          payload: carFine,
        });
      }
      logger.info(
        `No se encontró la multa con el N° ${fine_number} por ${user.rank} ${user.first_name} ${user.last_name}.`
      );
      deleteStoredProveFiles(cleanupFiles);
      return res.status(404).json({
        ok: false,
        msg: `La multa N°${fine_number} no fue encontrada.`,
      });
    } catch (error) {
      deleteStoredProveFiles(cleanupFiles);
      logger.error(
        `Error de servidor al actualizar la multa N° ${fine_number} por ${user.rank} ${user.first_name} ${user.last_name}:`,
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
      const carFine = await carFinesServices.findByNumber(fine_number);
      if (carFine) {
        return res.status(200).json({ ok: true, carFine });
      }
      return res.status(404).json({
        ok: false,
        msg: "Multa no encontrada. Verifique la numeración.",
      });
    } catch (e) {
      logger.error(
        "Error on carFinesController.findByNumberAndRenderForVoid: " + e
      );
      return res
        .status(500)
        .json({ ok: false, msg: "Error del servidor al buscar la multa." });
    }
  }

  /**
   * Conteo agregado de multas vehiculares.
   * Devuelve `total` (no desestimadas) y `dismissed`.
   */
  async getCounts(req, res) {
    try {
      const [total, dismissed] = await Promise.all([
        CarFinesMongoose.countDocuments({
          fine_status: { $ne: "dismissed" },
          voidedAt: null,
        }),
        CarFinesMongoose.countDocuments({
          fine_status: "dismissed",
          voidedAt: null,
        }),
      ]);
      return res.status(200).json({
        status: "success",
        msg: "Car fines counts",
        payload: { total, dismissed },
      });
    } catch (error) {
      logger.error("Error on carFinesController.getCounts: " + error);
      return res.status(500).json({
        status: "error",
        msg: "Error generando conteos de multas vehiculares.",
      });
    }
  }

  /**
   * Estadísticas de multas vehiculares: rankings de matrículas, artículos y
   * DNI/Pasaporte de titulares más infractores. Excluye multas en estado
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

      const [totalConsidered, platesAgg, articlesAgg, ownersAgg] =
        await Promise.all([
          CarFinesMongoose.countDocuments(baseMatch),
          CarFinesMongoose.aggregate(
            buildGroupedAggregation("car_reg_number", "Sin matrícula")
          ),
          CarFinesMongoose.aggregate(
            buildGroupedAggregation("fine_article", "Sin artículo")
          ),
          CarFinesMongoose.aggregate(
            buildGroupedAggregation("owner_ci", "Sin DNI / Pasaporte")
          ),
        ]);

      return res.status(200).json({
        status: "success",
        msg: "Car fines stats",
        payload: {
          totalConsidered,
          limit,
          excludedStatuses: ["dismissed"],
          topPlates: platesAgg,
          topArticles: articlesAgg,
          topOwners: ownersAgg,
        },
      });
    } catch (error) {
      logger.error("Error on carFinesController.getStats: " + error);
      return res.status(500).json({
        status: "error",
        msg: "Error generando estadísticas de multas vehiculares.",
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
      const current = await carFinesServices.findByNumber(fineNumber);
      if (!current) {
        return res.status(404).json({
          ok: false,
          msg: `La multa N°${fineNumber} no fue encontrada.`,
        });
      }
      const voided = current.voidedAt
        ? null
        : await carFinesServices.voidByNumber(fineNumber, parsed.reason, user);
      if (!voided) {
        return res.status(409).json({
          ok: false,
          msg: `La multa N°${fineNumber} ya estaba anulada.`,
        });
      }
      if (current._id) {
        await userService.pullFineFromAllUsers(current._id);
      }
      await recordCustodyFromReq(req, {
        action: "void",
        entityType: "carFine",
        entityId: String(fineNumber),
        beforeHash: current.fine_proves_evidence?.[0]?.sha256 || "",
        evidenceUrl: Array.isArray(current.fine_proves)
          ? current.fine_proves[0] || ""
          : "",
      });
      logger.info(`Multa N° ${fineNumber} anulada por ${user.email}.`);
      return res.status(200).json({
        ok: true,
        msg: `Multa N°${fineNumber} anulada correctamente.`,
        payload: voided,
      });
    } catch (error) {
      logger.error(`Error al anular la multa N° ${fineNumber}: ` + error);
      return res.status(500).json({
        ok: false,
        msg: `La multa N°${fineNumber} no pudo ser anulada por un error del servidor.`,
      });
    }
  }
}

export const carFinesController = new CarFinesController();
