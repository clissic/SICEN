import { ShipFinesMongoose } from "../DAO/models/mongoose/shipFines.mongoose.js";
import { shipFinesServices } from "../services/shipFines.service.js";
import {
  applyProveUpdatesForFine,
  deleteStoredProveFiles,
  renameProveFilesByFineNumber,
} from "../utils/shipFineProveFiles.js";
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
import ShipFineDTO from "./DTO/shipFine.dto.js";

class ShipFinesController {
  async getAll(req, res) {
    try {
      const shipFines = await shipFinesServices.getAll();
      if (shipFines) {
        return res.status(200).json({
          status: "success",
          msg: "All ship fines found",
          payload: shipFines,
        });
      }
      return res.status(404).json({
        status: "failed",
        msg: "Ship fines not found",
        payload: [],
      });
    } catch (e) {
      logger.error("Error on shipFinesController.getAll: " + e);
      return res
        .status(500)
        .json({ status: "error", msg: "Server error", payload: [] });
    }
  }

  async findById(req, res) {
    try {
      const user = req.user;
      const { id } = req.params;
      const shipFine = await shipFinesServices.findById(id);
      if (!shipFine) {
        return res.status(404).json({
          status: "failed",
          msg: "Ship fine not found by ID",
          payload: [],
        });
      }
      const privileged = ["admin", "superAdmin", "contable"].includes(
        user.role
      );
      const isAuthor =
        shipFine.fine_author && shipFine.fine_author === user.email;
      if (!privileged && !isAuthor) {
        return res.status(403).json({
          status: "error",
          msg: "No autorizado a consultar esta multa.",
          payload: [],
        });
      }
      return res.status(200).json({
        status: "success",
        msg: "Ship fine found by ID",
        payload: shipFine,
      });
    } catch (e) {
      logger.error("Error on shipFinesController.findById: " + e);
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
        omi,
        ship_reg_number,
        flag,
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

      const omiNumber = Number(omi);
      if (!Number.isFinite(omiNumber) || omiNumber <= 0) {
        deleteStoredProveFiles(
          uploadedFiles.map(
            (f) => `/uploads/shipFineProves/${f.filename}`
          )
        );
        return res.status(400).json({
          status: "failed",
          msg: "El número OMI debe ser un valor numérico mayor a 0.",
          payload: {},
        });
      }

      const fine_number = await shipFinesServices.getNextFineNumber();
      fine_proves = renameProveFilesByFineNumber(uploadedFiles, fine_number);
      const fine_proves_evidence = evidenceRecordsForFiles(
        uploadedFiles,
        fine_proves
      );

      const shipFineDTO = new ShipFineDTO(
        fine_number,
        fine_date,
        fine_time,
        fine_article,
        fine_amount,
        fine_extra_amount,
        fine_author,
        fine_proves,
        omiNumber,
        ship_reg_number,
        typeof flag === "string" ? flag.trim() : "",
        owner_ci,
        owner_name,
        owner_tel,
        owner_dir,
        last_modified_by
      );
      const shipFineCreated = await shipFinesServices.create({
        ...shipFineDTO,
        fine_proves_evidence,
      });
      logger.info(
        `Ship fine: ${JSON.stringify(shipFineCreated)} created by ${fine_author}`
      );
      if (shipFineCreated) {
        await recordCustodyFromReq(req, {
          action: "upload",
          entityType: "shipFine",
          entityId: String(shipFineCreated.fine_number),
          evidenceUrl: Array.isArray(fine_proves) ? fine_proves[0] || "" : "",
          afterHash: fine_proves_evidence[0]?.sha256 || "",
        });
        return res.status(201).json({
          status: "success",
          msg: `Multa N° ${shipFineCreated.fine_number} creada correctamente.`,
          payload: shipFineCreated,
        });
      }
      deleteStoredProveFiles(fine_proves);
      return res.status(400).json({
        status: "failed",
        msg: "Algunas propiedades son incorrectas en la creación de la multa de buque.",
        payload: {},
      });
    } catch (e) {
      deleteStoredProveFiles(fine_proves);
      logger.error("Error on shipFinesController.createAndRender: " + e);
      return res
        .status(500)
        .json({ status: "error", msg: "Server error", payload: {} });
    }
  }

  async mine(req, res) {
    try {
      const user = req.user;
      const userFines = await shipFinesServices.findByEmail(user.email);
      const filteredUserFines = (userFines || []).map((fine) => ({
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
        omi: fine.omi,
        ship_reg_number: fine.ship_reg_number,
        flag: fine.flag,
        owner_ci: fine.owner_ci,
        owner_name: fine.owner_name,
        owner_tel: fine.owner_tel,
        owner_dir: fine.owner_dir,
      }));
      return res
        .status(200)
        .json({ status: "success", payload: filteredUserFines });
    } catch (e) {
      logger.error("Error on shipFinesController.mine: " + e);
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
        omi,
        ship_reg_number,
        flag,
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
      if (fine_number) mongooseFilter.fine_number = fine_number;
      if (fine_date) {
        mongooseFilter.fine_date = { $regex: new RegExp(fine_date) };
      }
      if (fine_article) {
        mongooseFilter.fine_article = { $regex: new RegExp(fine_article, "i") };
      }
      if (fine_amount) mongooseFilter.fine_amount = fine_amount;
      if (fine_author) {
        mongooseFilter.fine_author = { $regex: new RegExp(fine_author, "i") };
      }
      if (fine_status) mongooseFilter.fine_status = fine_status;
      if (omi) mongooseFilter.omi = omi;
      if (ship_reg_number) {
        mongooseFilter.ship_reg_number = {
          $regex: new RegExp(ship_reg_number, "i"),
        };
      }
      if (flag) {
        mongooseFilter.flag = { $regex: new RegExp(flag, "i") };
      }
      if (owner_ci) {
        mongooseFilter.owner_ci = { $regex: new RegExp(owner_ci) };
      }
      if (owner_name) {
        mongooseFilter.owner_name = { $regex: new RegExp(owner_name, "i") };
      }

      const queryResult = await ShipFinesMongoose.paginate(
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
        omi: fine.omi,
        ship_reg_number: fine.ship_reg_number,
        flag: fine.flag,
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
        msg: "Ship fines list",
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
      logger.error("Error getting ship fines and pagination: " + error);
      return res.status(500).json({
        status: "error",
        msg: "Error getting ship fines and pagination.",
      });
    }
  }

  async findByNumberAndRenderForUpdate(req, res) {
    try {
      const { fine_number } = req.query;
      const shipFine = await shipFinesServices.findByNumber(fine_number);
      if (shipFine?.voidedAt) {
        return res.status(409).json({
          ok: false,
          msg: `La multa N°${fine_number} está anulada y no puede modificarse.`,
        });
      }
      if (shipFine) {
        return res.status(200).json({ ok: true, shipFine });
      }
      return res.status(404).json({
        ok: false,
        msg: "Multa no encontrada. Verifique la numeración.",
      });
    } catch (e) {
      logger.error(
        "Error on shipFinesController.findByNumberAndRenderForUpdate: " + e
      );
      return res
        .status(500)
        .json({ ok: false, msg: "Error del servidor al buscar la multa." });
    }
  }

  async findByNumberAndUpdate(req, res) {
    const user = req.user;
    const { fine_number } = req.params;
    const updatedShipFine = omitServerManagedFields({
      ...req.query,
      ...req.body,
    });
    delete updatedShipFine.fine_number;
    delete updatedShipFine.prove_slot_1_action;
    delete updatedShipFine.prove_slot_2_action;
    delete updatedShipFine.prove_slot_3_action;
    updatedShipFine.last_modified_by = user.email;

    if (typeof updatedShipFine.fine_amount === "string") {
      const n = Number(updatedShipFine.fine_amount);
      if (!Number.isNaN(n)) updatedShipFine.fine_amount = n;
    }
    if (typeof updatedShipFine.fine_extra_amount === "string") {
      const n = Number(updatedShipFine.fine_extra_amount);
      if (!Number.isNaN(n)) updatedShipFine.fine_extra_amount = n;
    }
    if (typeof updatedShipFine.omi === "string") {
      const n = Number(updatedShipFine.omi);
      if (!Number.isNaN(n)) updatedShipFine.omi = n;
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
      .map((f) => `${"/uploads/shipFineProves/"}${f.filename}`);

    try {
      const current = await shipFinesServices.findByNumber(fine_number);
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
        entityType: "shipFine",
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
        updatedShipFine.fine_proves = proveUpdate.fine_proves;
        updatedShipFine.fine_proves_evidence = proveUpdate.fine_proves_evidence;
        updatedShipFine.fine_proves_previous = proveUpdate.fine_proves_previous;
        custodyPartial = {
          ...custodyPartial,
          action: proveUpdate.custodyAction,
          evidenceUrl: proveUpdate.evidenceUrl,
          beforeHash: proveUpdate.beforeHash,
          afterHash: proveUpdate.afterHash,
        };
        cleanupFiles = [];
      } else {
        delete updatedShipFine.fine_proves;
      }

      const shipFine = await shipFinesServices.findOneAndUpdate(
        { fine_number, voidedAt: null },
        updatedShipFine
      );
      if (shipFine) {
        await recordCustodyFromReq(req, custodyPartial);
        logger.info(
          `Multa de buque N° ${fine_number} actualizada con éxito por ${user.rank} ${user.first_name} ${user.last_name}.`
        );
        return res.status(200).json({
          ok: true,
          msg: `Multa N°${fine_number} actualizada correctamente.`,
          payload: shipFine,
        });
      }
      logger.info(
        `No se encontró la multa de buque con el N° ${fine_number}.`
      );
      deleteStoredProveFiles(cleanupFiles);
      return res.status(404).json({
        ok: false,
        msg: `La multa N°${fine_number} no fue encontrada.`,
      });
    } catch (error) {
      deleteStoredProveFiles(cleanupFiles);
      logger.error(
        `Error de servidor al actualizar la multa de buque N° ${fine_number}: ` +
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
      const shipFine = await shipFinesServices.findByNumber(fine_number);
      if (shipFine) {
        return res.status(200).json({ ok: true, shipFine });
      }
      return res.status(404).json({
        ok: false,
        msg: "Multa no encontrada. Verifique la numeración.",
      });
    } catch (e) {
      logger.error(
        "Error on shipFinesController.findByNumberAndRenderForVoid: " + e
      );
      return res
        .status(500)
        .json({ ok: false, msg: "Error del servidor al buscar la multa." });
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
      const current = await shipFinesServices.findByNumber(fineNumber);
      if (!current) {
        return res.status(404).json({
          ok: false,
          msg: `La multa N°${fineNumber} no fue encontrada.`,
        });
      }
      const voided = current.voidedAt
        ? null
        : await shipFinesServices.voidByNumber(fineNumber, parsed.reason, user);
      if (!voided) {
        return res.status(409).json({
          ok: false,
          msg: `La multa N°${fineNumber} ya estaba anulada.`,
        });
      }
      await recordCustodyFromReq(req, {
        action: "void",
        entityType: "shipFine",
        entityId: String(fineNumber),
        beforeHash: current.fine_proves_evidence?.[0]?.sha256 || "",
        evidenceUrl: Array.isArray(current.fine_proves)
          ? current.fine_proves[0] || ""
          : "",
      });
      logger.info(`Multa de buque N° ${fineNumber} anulada por ${user.email}.`);
      return res.status(200).json({
        ok: true,
        msg: `Multa N°${fineNumber} anulada correctamente.`,
        payload: voided,
      });
    } catch (error) {
      logger.error(`Error al anular la multa de buque N° ${fineNumber}: ` + error);
      return res.status(500).json({
        ok: false,
        msg: `La multa N°${fineNumber} no pudo ser anulada por un error del servidor.`,
      });
    }
  }

  /**
   * Conteo agregado de multas de buques.
   * Devuelve `total` (no desestimadas) y `dismissed`.
   */
  async getCounts(req, res) {
    try {
      const [total, dismissed] = await Promise.all([
        ShipFinesMongoose.countDocuments({
          fine_status: { $ne: "dismissed" },
          voidedAt: null,
        }),
        ShipFinesMongoose.countDocuments({
          fine_status: "dismissed",
          voidedAt: null,
        }),
      ]);
      return res.status(200).json({
        status: "success",
        msg: "Ship fines counts",
        payload: { total, dismissed },
      });
    } catch (error) {
      logger.error("Error on shipFinesController.getCounts: " + error);
      return res.status(500).json({
        status: "error",
        msg: "Error generando conteos de multas de buques.",
      });
    }
  }

  /**
   * Estadísticas de multas de buques: ranking de banderas más infractoras y
   * artículos más aplicados. Excluye multas en estado `dismissed`.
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

      const [totalConsidered, flagsAgg, articlesAgg, ownersAgg] =
        await Promise.all([
          ShipFinesMongoose.countDocuments(baseMatch),
          ShipFinesMongoose.aggregate(
            buildGroupedAggregation("flag", "Sin bandera")
          ),
          ShipFinesMongoose.aggregate(
            buildGroupedAggregation("fine_article", "Sin artículo")
          ),
          ShipFinesMongoose.aggregate(
            buildGroupedAggregation("owner_ci", "Sin DNI / Pasaporte")
          ),
        ]);

      return res.status(200).json({
        status: "success",
        msg: "Ship fines stats",
        payload: {
          totalConsidered,
          limit,
          excludedStatuses: ["dismissed"],
          topFlags: flagsAgg,
          topArticles: articlesAgg,
          topOwners: ownersAgg,
        },
      });
    } catch (error) {
      logger.error("Error on shipFinesController.getStats: " + error);
      return res.status(500).json({
        status: "error",
        msg: "Error generando estadísticas de multas de buques.",
      });
    }
  }
}

export const shipFinesController = new ShipFinesController();
