import { UserMongoose } from "../DAO/models/mongoose/users.mongoose.js";
import { userService } from "../services/users.service.js";
import { createHash } from "../utils/Bcrypt.js";
import {
  issueAccessSession,
  revokeAllSessionsForUser,
} from "../services/authSessions.service.js";
import { logger } from "../utils/logger.js";
import UserDTO from "./DTO/users.dto.js";
import { isValidUserUnitAsync } from "../constants/userUnits.js";
import {
  applyUserStatesModification,
  canonicalUserStateName,
  mergeUserStatesFromDocument,
} from "../constants/userStates.js";
import { USER_ROLE_SET } from "../constants/userRoles.js";
import {
  ACCOUNT_CREATION_SUSPENDED,
  ACCOUNT_CREATION_SUSPENDED_MSG,
  ARMADA_EMAIL_REQUIRED_MSG,
  isArmadaMilUyEmail,
} from "../constants/accountCreation.js";
import {
  deleteStoredAvatarFile,
  finalizeAvatarFilename,
} from "../utils/avatarFiles.js";
import { verifyAccountRequestRejectToken } from "../utils/accountRequestReject.js";

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function userWithoutPassword(user) {
  if (!user) return null;
  const o = user.toObject ? user.toObject() : { ...user };
  delete o.password;
  const mfaEnabled = o.mfa?.enabled === true;
  delete o.mfa;
  o.mfaEnabled = mfaEnabled;
  return o;
}

class UsersController {
  async getAll(req, res) {
    try {
      const users = await userService.getAll();
      return res.status(200).json({
        status: "success",
        msg: "All users found",
        payload: users,
      });
    } catch (e) {
      logger.info(e);
      return res.status(500).json({
        status: "error",
        msg: "Something went wrong",
        payload: {},
      });
    }
  }

  async findById(req, res) {
    try {
      const { id } = req.params;
      const user = await userService.findById(id);
      if (user) {
        return res.status(200).json({
          status: "success",
          message: "User by ID found",
          payload: userWithoutPassword(user),
        });
      } else {
        return res
          .status(404)
          .json({ status: "error", message: "User does not exist" });
      }
    } catch (error) {
      return res.status(500).json({ error: "Internal server error!!" });
    }
  }

  async paginateList(req, res) {
    try {
      let {
        currentPage,
        pageSize,
        sort,
        first_name,
        last_name,
        rank,
        email,
        role,
        fines,
        unit,
        documentId,
      } = req.query;
      const sortOption =
        sort === "asc"
          ? { last_name: 1 }
          : sort === "desc"
            ? { last_name: -1 }
            : {};

      const options = {
        sort: sortOption,
        limit: parseInt(pageSize, 10) || 10,
        page: parseInt(currentPage, 10) || 1,
      };

      const mongooseFilter = {};
      if (first_name) {
        mongooseFilter.first_name = { $regex: new RegExp(first_name, "i") };
      }
      if (last_name) {
        mongooseFilter.last_name = { $regex: new RegExp(last_name, "i") };
      }
      if (rank) {
        mongooseFilter.rank = { $regex: new RegExp(rank, "i") };
      }
      if (email) {
        mongooseFilter.email = { $regex: new RegExp(email, "i") };
      }
      if (documentId && String(documentId).trim()) {
        const digits = String(documentId).replace(/[.\-\s]/g, "");
        mongooseFilter.documentId = {
          $regex: new RegExp(escapeRegex(digits), "i"),
        };
      }
      if (role) {
        mongooseFilter.role = { $regex: new RegExp(`^${escapeRegex(role)}$`, "i") };
      }
      if (unit && String(unit).trim()) {
        const u = String(unit).trim();
        mongooseFilter.unit = { $regex: new RegExp(`^${escapeRegex(u)}$`, "i") };
      }
      if (fines) {
        mongooseFilter.fines = { $size: parseInt(fines, 10) };
      }

      const queryResult = await UserMongoose.paginate(mongooseFilter, options);

      const paginatedUsers = queryResult.docs.map((u) => ({
        _id: u._id,
        first_name: u.first_name,
        last_name: u.last_name,
        rank: u.rank,
        unit: u.unit ?? "",
        email: u.email,
        role: u.role,
        documentId: u.documentId ?? "",
        fines: u.fines.length,
        avatar: u.avatar,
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
        msg: "Users list",
        payload: {
          paginatedUsers,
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
      console.error("Error getting users and pagination:", error);
      return res.status(500).json({
        status: "error",
        msg: "Error getting users and pagination.",
      });
    }
  }

  async create(req, res) {
    try {
      const { avatar, first_name, last_name, rank, unit, email, password } = req.body;
      if (!(await isValidUserUnitAsync(unit))) {
        return res.status(400).json({
          status: "error",
          msg: "Debe indicar una unidad válida.",
          payload: {},
        });
      }
      const normalizedEmail = userService.normalizeEmail(email);
      if (!normalizedEmail) {
        return res.status(400).json({
          status: "error",
          msg: "Debe indicar un email válido.",
          payload: {},
        });
      }
      if (!isArmadaMilUyEmail(normalizedEmail)) {
        return res.status(400).json({
          status: "error",
          msg: ARMADA_EMAIL_REQUIRED_MSG,
          payload: {},
        });
      }
      if (await userService.isEmailInUse(normalizedEmail)) {
        return res.status(409).json({
          status: "error",
          msg: "Ya existe una cuenta con ese email.",
          payload: {},
        });
      }
      const userDTO = new UserDTO(
        avatar,
        first_name,
        last_name,
        rank,
        normalizedEmail,
        createHash(password),
        undefined,
        unit
      );
      if (!userDTO.first_name || !userDTO.last_name || !userDTO.email) {
        logger.info(
          "Validation error: please complete first_name, last_name and email."
        );
        return res.status(400).json({
          status: "error",
          msg: "Please complete first_name, last_name and email.",
          payload: {},
        });
      }
      const userCreated = await userService.create(userDTO);
      return res.status(201).json({
        status: "success",
        msg: "User created",
        payload: userCreated,
      });
    } catch (e) {
      const dup =
        e?.code === 11000 || String(e?.message || "").includes("E11000");
      return res.status(dup ? 409 : 500).json({
        status: "error",
        msg: dup
          ? "Ya existe una cuenta con ese email."
          : "Something went wrong: " + e,
        payload: {},
      });
    }
  }

  async updateOne(req, res) {
    try {
      const { _id } = req.params;
      const { avatar, first_name, last_name, email } = req.body;
      if (!first_name || !last_name || !email || !_id) {
        logger.info(
          "Validation error: please complete firstName, lastName and email."
        );
        return res.status(400).json({
          status: "error",
          msg: "Please complete first_name, last_name and email.",
          payload: {},
        });
      }
      try {
        const userUpdated = await userService.updateOne({
          _id,
          avatar,
          first_name,
          last_name,
          email,
        });
        logger.info(JSON.stringify(userUpdated));
        if (userUpdated.matchedCount > 0) {
          return res.status(201).json({
            status: "success",
            msg: "User updated",
            payload: {},
          });
        } else {
          return res.status(404).json({
            status: "error",
            msg: "User not found",
            payload: {},
          });
        }
      } catch (e) {
        return res.status(500).json({
          status: "error",
          msg: "db server error while updating user",
          payload: {},
        });
      }
    } catch (e) {
      logger.info(e);
      return res.status(500).json({
        status: "error",
        msg: "something went wrong",
        payload: {},
      });
    }
  }

  async deleteOne(req, res) {
    try {
      const { _id } = req.params;

      const result = await userService.deleteOne({ _id });

      if (result?.deletedCount > 0) {
        return res.status(200).json({
          status: "success",
          msg: "User deleted",
          payload: {},
        });
      } else {
        return res.status(404).json({
          status: "failed",
          msg: "User not found",
          payload: {},
        });
      }
    } catch (e) {
      logger.info(e);
      return res.status(500).json({
        status: "error",
        msg: "Something went wrong",
        payload: {},
      });
    }
  }

  async updatePassword(req, res) {
    try {
      const email = req.user.email;
      const password = req.body;
      const userUpdated = await userService.updatePassword({ email, password });
      if (userUpdated) {
        return res.status(200).json({
          status: "success",
          msg: "Password updated",
          payload: {},
        });
      } else {
        return res.status(400).json({
          status: "failed",
          msg: "Password could not be updated",
          payload: {},
        });
      }
    } catch (error) {
      logger.info(error);
      return res.status(500).json({
        status: "error",
        msg: "Something went wrong " + error,
        payload: {},
      });
    }
  }

  async updatePasswordAndRender(req, res) {
    try {
      const user = req.user;
      const email = req.user.email;
      const { newPassword, confirmPassword } = req.body;
      if (newPassword == confirmPassword) {
        const userUpdated = await userService.updatePassword({
          email,
          newPassword: createHash(newPassword),
        });
        if (userUpdated.acknowledged == true) {
          await revokeAllSessionsForUser(user._id);
          const updatedDoc = await UserMongoose.findOneAndUpdate(
            { _id: user._id },
            { $inc: { tokenVersion: 1 } },
            { new: true }
          );
          logger.info(
            email +
              " actualizó su contraseña con éxito (tokenVersion incrementada)"
          );
          const issued = await issueAccessSession(updatedDoc, {
            userAgent: req.headers?.["user-agent"] || "",
            ip: req.ip || "",
          });
          return res.status(200).json({
            ok: true,
            msg: "Contraseña actualizada con éxito.",
            token: issued.token,
          });
        }
        logger.error(email + " NO logró actualizar su contraseña con éxito");
        return res.status(400).json({
          ok: false,
          msg: "La contraseña no ha podido ser actualizada.",
        });
      }
      return res.status(400).json({
        ok: false,
        msg: "LAS CONTRASEÑAS DEBEN COINCIDIR",
      });
    } catch (error) {
      logger.error("Error de servidor: " + error);
      return res.status(500).json({
        status: "error",
        msg: "Something went wrong " + error,
        payload: {},
      });
    }
  }

  async sendNewAccEmail(req, res) {
    try {
      if (ACCOUNT_CREATION_SUSPENDED) {
        return res.status(403).json({
          ok: false,
          msg: ACCOUNT_CREATION_SUSPENDED_MSG,
        });
      }
      const {
        first_name,
        last_name,
        rank,
        unit,
        position,
        email,
        newAccBody,
        accountType,
        documentId,
        birthDate,
      } = req.body;
      const normalizedEmail = userService.normalizeEmail(email);
      if (!normalizedEmail) {
        return res.status(400).json({
          ok: false,
          msg: "Debe indicar un email válido.",
        });
      }
      if (await userService.isEmailInUse(normalizedEmail)) {
        return res.status(409).json({
          ok: false,
          msg: "Ese email ya tiene una cuenta. Si olvidó su contraseña, use Recuperar contraseña.",
        });
      }
      await userService.sendNewAccEmail({
        first_name,
        last_name,
        rank,
        unit,
        position,
        email: normalizedEmail,
        newAccBody,
        accountType,
        documentId,
        birthDate,
      });
      return res.status(200).json({
        ok: true,
        msg: "Solicitud enviada con éxito.",
      });
    } catch (error) {
      logger.error("Error in users.controller sendNewAccEmail: " + error);
      return res.status(400).json({
        ok: false,
        msg: "La solicitud no fue realizada con exito.",
      });
    }
  }

  /** Preview del token de rechazo (admin). */
  async previewRejectAccountRequest(req, res) {
    try {
      const token =
        typeof req.query.token === "string"
          ? req.query.token
          : typeof req.body?.token === "string"
            ? req.body.token
            : "";
      const payload = verifyAccountRequestRejectToken(token);
      if (!payload) {
        return res.status(400).json({
          ok: false,
          msg: "El enlace de rechazo no es válido o expiró.",
        });
      }
      return res.status(200).json({ ok: true, request: payload });
    } catch (error) {
      logger.error(
        "Error in users.controller previewRejectAccountRequest: " + error
      );
      return res.status(500).json({
        ok: false,
        msg: "No se pudo validar el enlace de rechazo.",
      });
    }
  }

  /** Confirma rechazo y avisa al solicitante por email (admin). */
  async rejectAccountRequest(req, res) {
    try {
      const token =
        typeof req.body?.token === "string" ? req.body.token.trim() : "";
      const payload = verifyAccountRequestRejectToken(token);
      if (!payload) {
        return res.status(400).json({
          ok: false,
          msg: "El enlace de rechazo no es válido o expiró.",
        });
      }
      await userService.sendAccountRequestRejectedEmail({
        first_name: payload.first_name,
        last_name: payload.last_name,
        email: payload.email,
        typeLabel: payload.typeLabel,
      });
      logger.info(
        `Solicitud de cuenta rechazada para ${payload.email} por ${req.user?.email || "admin"}.`
      );
      return res.status(200).json({
        ok: true,
        msg: "Se informó al solicitante que la solicitud no fue aprobada.",
        request: payload,
      });
    } catch (error) {
      logger.error(
        "Error in users.controller rejectAccountRequest: " + error
      );
      return res.status(500).json({
        ok: false,
        msg: "No se pudo enviar el aviso de rechazo al solicitante.",
      });
    }
  }

  async updateDataAndRender(req, res) {
    try {
      const {
        first_name,
        newFirstName,
        last_name,
        newLastName,
        rank,
        newRank,
        role,
        newRole,
        unit,
        newUnit,
        email,
        newEmail,
        newDataBody,
        profilePhotoDataUrl,
        specializationRequests,
      } = req.body;

      const linkStatus = req.user?.seafarerLink?.status;
      if (linkStatus === "linked" || linkStatus === "pending_unlink") {
        const curFirst = String(req.user.first_name ?? "").trim();
        const curLast = String(req.user.last_name ?? "").trim();
        const nf = String(newFirstName ?? "").trim();
        const nl = String(newLastName ?? "").trim();
        if (
          (nf && nf !== curFirst) ||
          (nl && nl !== curLast)
        ) {
          return res.status(409).json({
            ok: false,
            msg: "Nombres y apellidos no se pueden modificar mientras su cuenta esté vinculada a un perfil de náuta. Solicite la desvinculación desde Mi documentación.",
          });
        }
      }

      const emailSent = await userService.sendNewDataEmail({
        first_name,
        newFirstName,
        last_name,
        newLastName,
        rank,
        newRank,
        role,
        newRole,
        unit,
        newUnit,
        email,
        newEmail,
        newDataBody,
        profilePhotoDataUrl,
        specializationRequests,
      });
      return res.status(200).json({
        ok: true,
        msg: "Solicitud enviada con éxito.",
      });
    } catch (error) {
      logger.error("Error in users.controller updateDataAndRender: " + error);
      return res.status(400).json({
        ok: false,
        msg: "La solicitud no fue realizada con éxito.",
      });
    }
  }

  async createAndSendEmail(req, res) {
    const user = req.user;
    let uploadedAvatarPath = null;
    try {
      if (req.file) {
        uploadedAvatarPath = `/uploads/avatars/${req.file.filename}`;
      }
      const avatar = uploadedAvatarPath || "/img/avatar.png";
      const { first_name, last_name } = req.body;
      const normalizedEmail = userService.normalizeEmail(req.body.email);
      if (!normalizedEmail) {
        if (uploadedAvatarPath) deleteStoredAvatarFile(uploadedAvatarPath);
        return res.status(400).json({
          ok: false,
          msg: "Debe indicar un email válido.",
        });
      }
      if (!isArmadaMilUyEmail(normalizedEmail)) {
        if (uploadedAvatarPath) deleteStoredAvatarFile(uploadedAvatarPath);
        return res.status(400).json({
          ok: false,
          msg: ARMADA_EMAIL_REQUIRED_MSG,
        });
      }
      if (await userService.isEmailInUse(normalizedEmail)) {
        if (uploadedAvatarPath) deleteStoredAvatarFile(uploadedAvatarPath);
        return res.status(409).json({
          ok: false,
          msg: "Ya existe una cuenta con ese email.",
        });
      }
      const email = normalizedEmail;
      let role =
        typeof req.body.role === "string" ? req.body.role.trim() : "";
      if (!role) role = "user";
      if (!USER_ROLE_SET.has(role)) {
        if (uploadedAvatarPath) deleteStoredAvatarFile(uploadedAvatarPath);
        return res.status(400).json({
          ok: false,
          msg: "El rol indicado no es válido.",
        });
      }
      if (role === "superAdmin" && user.role !== "superAdmin") {
        if (uploadedAvatarPath) deleteStoredAvatarFile(uploadedAvatarPath);
        return res.status(403).json({
          ok: false,
          msg: "Solo un super administrador puede asignar el rol super administrador.",
        });
      }

      const isSkipper = role === "skipper";
      let rank =
        typeof req.body.rank === "string" ? req.body.rank.trim() : "";
      let unit =
        typeof req.body.unit === "string" ? req.body.unit.trim() : "";
      let documentId =
        typeof req.body.documentId === "string"
          ? req.body.documentId.trim()
          : "";
      let phone =
        typeof req.body.phone === "string" ? req.body.phone.trim() : "";
      let FN = null;

      if (isSkipper) {
        rank = rank || "Nauta";
        unit = "";
        documentId =
          documentId ||
          (typeof req.body.document_id === "string"
            ? req.body.document_id.trim()
            : "");
        if (!documentId) {
          if (uploadedAvatarPath) deleteStoredAvatarFile(uploadedAvatarPath);
          return res.status(400).json({
            ok: false,
            msg: "Debe indicar DNI o pasaporte.",
          });
        }
        if (!phone) {
          if (uploadedAvatarPath) deleteStoredAvatarFile(uploadedAvatarPath);
          return res.status(400).json({
            ok: false,
            msg: "Debe indicar un teléfono.",
          });
        }
        const birthRaw =
          typeof req.body.birthDate === "string"
            ? req.body.birthDate.trim()
            : typeof req.body.FN === "string"
              ? req.body.FN.trim()
              : "";
        if (!/^\d{4}-\d{2}-\d{2}$/.test(birthRaw)) {
          if (uploadedAvatarPath) deleteStoredAvatarFile(uploadedAvatarPath);
          return res.status(400).json({
            ok: false,
            msg: "Debe indicar una fecha de nacimiento válida.",
          });
        }
        FN = new Date(`${birthRaw}T00:00:00.000Z`);
        if (Number.isNaN(FN.getTime())) {
          if (uploadedAvatarPath) deleteStoredAvatarFile(uploadedAvatarPath);
          return res.status(400).json({
            ok: false,
            msg: "Debe indicar una fecha de nacimiento válida.",
          });
        }
      } else {
        if (!rank) {
          if (uploadedAvatarPath) deleteStoredAvatarFile(uploadedAvatarPath);
          return res.status(400).json({
            ok: false,
            msg: "Debe indicar el grado.",
          });
        }
        if (!(await isValidUserUnitAsync(unit))) {
          if (uploadedAvatarPath) deleteStoredAvatarFile(uploadedAvatarPath);
          return res.status(400).json({
            ok: false,
            msg: "Debe indicar una unidad válida.",
          });
        }
      }

      const password = createHash("123456789");
      const emailSent = await userService.sendDataToNewUser({
        first_name,
        last_name,
        rank,
        email,
      });
      const userCreated = await userService.create({
        avatar,
        first_name,
        last_name,
        rank,
        unit,
        email,
        password,
        role,
        documentId: isSkipper ? documentId : undefined,
        phone: isSkipper ? phone : undefined,
        FN: isSkipper ? FN : undefined,
      });
      console.log(emailSent + " " + userCreated);
      if (emailSent && userCreated) {
        if (req.file && userCreated._id) {
          const finalAvatar = finalizeAvatarFilename(
            req.file.filename,
            first_name,
            last_name,
            userCreated._id
          );
          if (finalAvatar) {
            await userService.updateOne({
              _id: userCreated._id,
              avatar: finalAvatar,
            });
          } else {
            deleteStoredAvatarFile(`/uploads/avatars/${req.file.filename}`);
            await userService.updateOne({
              _id: userCreated._id,
              avatar: "/img/avatar.png",
            });
          }
        }
        logger.info(
          `La cuenta de ${rank} ${first_name} ${last_name} fue creada correctamente por ${user.rank} ${user.first_name} ${user.last_name} (${user.role}).`
        );
        return res.status(200).json({
          ok: true,
          msg: `Cuenta de ${rank} ${first_name} ${last_name} fue creada con éxito.`,
        });
      }
      if (uploadedAvatarPath) deleteStoredAvatarFile(uploadedAvatarPath);
      logger.info(
        `La cuenta de ${rank} ${first_name} ${last_name} no fue creada correctamente por ${user.rank} ${user.first_name} ${user.last_name} (${user.role}).`
      );
      return res.status(400).json({
        ok: false,
        msg: "La cuenta no pudo ser creada con éxito.",
      });
    } catch (error) {
      if (req.file) {
        deleteStoredAvatarFile(`/uploads/avatars/${req.file.filename}`);
      }
      logger.error("Error in users.controller createAndSendEmail: " + error);
      const dup =
        error?.code === 11000 ||
        String(error?.message || "").includes("E11000") ||
        String(error?.cause?.code || "") === "11000";
      return res.status(dup ? 409 : 400).json({
        ok: false,
        msg: dup
          ? "Ya existe una cuenta con ese email."
          : "La cuenta no pudo ser creada con éxito. Verifique los datos e intente de nuevo.",
      });
    }
  }

  async findByIdAndRenderForUpdate(req, res) {
    try {
      const { id } = req.query;
      const user = req.user;
      if (
        user.role !== "admin" &&
        user.role !== "superAdmin" &&
        user.role !== "contable"
      ) {
        return res.status(403).json({
          ok: false,
          msg: `Su rol "${user.role}" no cuenta con autorización para modificar usuarios.`,
        });
      }
      const userFound = await userService.findById(id);
      if (userFound) {
        return res.status(200).json({
          ok: true,
          userFound: userWithoutPassword(userFound),
        });
      }
      return res.status(404).json({
        ok: false,
        msg: "Usuario no encontrado. Verifique el ID.",
      });
    } catch (e) {
      logger.error("Error on userController.findByIdAndRenderForUpdate: " + e);
      return res.status(500).json({
        ok: false,
        msg: "Error del servidor al buscar usuario.",
      });
    }
  }

  async findByIdAndUpdate(req, res) {
    const user = req.user;
    const { id } = req.params;

    function discardUploadedAvatar() {
      if (req.file) {
        deleteStoredAvatarFile(`/uploads/avatars/${req.file.filename}`);
      }
    }

    const existing = await userService.findById(id);
    if (!existing) {
      discardUploadedAvatar();
      return res.status(404).json({
        ok: false,
        msg: `El usuario con ID: ${id} no fue encontrado en la base de datos.`,
      });
    }

    const updatedUser = { ...req.query, ...req.body };
    delete updatedUser.avatar;

    if (updatedUser.states !== undefined && updatedUser.states !== null) {
      if (typeof updatedUser.states === "string") {
        try {
          updatedUser.states = JSON.parse(updatedUser.states);
        } catch {
          discardUploadedAvatar();
          return res.status(400).json({
            ok: false,
            msg: "El formato de habilitaciones (states) no es válido.",
          });
        }
      }
      /* Registramos en cada habilitación que cambió quién la modificó
         (`modifyBy`) y cuándo (`lastModify`); las que no cambian conservan su
         auditoría previa. */
      updatedUser.states = applyUserStatesModification(
        existing.states,
        updatedUser.states,
        user.email,
      );
    }

    updatedUser._id = id;
    updatedUser.last_modified_by = user.email;

    const existingLinkStatus = existing?.seafarerLink?.status;
    if (
      existingLinkStatus === "linked" ||
      existingLinkStatus === "pending_unlink"
    ) {
      const nextFirst =
        updatedUser.first_name !== undefined
          ? String(updatedUser.first_name ?? "").trim()
          : String(existing.first_name ?? "").trim();
      const nextLast =
        updatedUser.last_name !== undefined
          ? String(updatedUser.last_name ?? "").trim()
          : String(existing.last_name ?? "").trim();
      const curFirst = String(existing.first_name ?? "").trim();
      const curLast = String(existing.last_name ?? "").trim();
      if (nextFirst !== curFirst || nextLast !== curLast) {
        discardUploadedAvatar();
        return res.status(409).json({
          ok: false,
          msg: "Nombres y apellidos no se pueden editar mientras la cuenta esté vinculada a un perfil de náuta. Primero desvincule el perfil.",
        });
      }
      updatedUser.first_name = existing.first_name;
      updatedUser.last_name = existing.last_name;
      if (Object.prototype.hasOwnProperty.call(updatedUser, "documentId")) {
        updatedUser.documentId = existing.documentId;
      }
    }

    if (
      updatedUser.role !== undefined &&
      updatedUser.role !== null &&
      updatedUser.role !== ""
    ) {
      if (!USER_ROLE_SET.has(updatedUser.role)) {
        discardUploadedAvatar();
        return res.status(400).json({
          ok: false,
          msg: "El rol indicado no es válido.",
        });
      }
      if (updatedUser.role === "superAdmin" && user.role !== "superAdmin") {
        if (!existing || existing.role !== "superAdmin") {
          discardUploadedAvatar();
          return res.status(403).json({
            ok: false,
            msg: "Solo un super administrador puede asignar el rol superAdmin.",
          });
        }
      }
    }

    if (
      Object.prototype.hasOwnProperty.call(updatedUser, "unit") &&
      !(await isValidUserUnitAsync(updatedUser.unit))
    ) {
      discardUploadedAvatar();
      return res.status(400).json({
        ok: false,
        msg: "Debe indicar una unidad válida.",
      });
    }

    let newAvatarPath = null;
    if (req.file) {
      newAvatarPath = finalizeAvatarFilename(
        req.file.filename,
        updatedUser.first_name,
        updatedUser.last_name,
        id
      );
      if (!newAvatarPath) {
        discardUploadedAvatar();
        return res.status(500).json({
          ok: false,
          msg: "No se pudo guardar la foto de perfil.",
        });
      }
      updatedUser.avatar = newAvatarPath;
    }

    let shouldRevokeTokens = false;
    if (
      updatedUser.role !== undefined &&
      updatedUser.role !== existing.role
    ) {
      shouldRevokeTokens = true;
      logger.info(
        `Cambio de rol ${existing.role} → ${updatedUser.role} para ${existing.email} (revocar tokens)`
      );
    }
    if (updatedUser.states && Array.isArray(updatedUser.states)) {
      const existingStates = existing.states || [];
      for (let i = 0; i < updatedUser.states.length; i++) {
        const newState = updatedUser.states[i];
        const oldState = existingStates.find(
          (s) =>
            canonicalUserStateName(s.name) ===
            canonicalUserStateName(newState.name)
        );
        if (
          oldState?.isActive === true &&
          newState.isActive === false
        ) {
          shouldRevokeTokens = true;
          logger.info(
            `Desactivación de habilitación "${newState.name}" para ${existing.email} (revocar tokens)`
          );
          break;
        }
      }
    }

    try {
      const result = await userService.updateOne(updatedUser);
      if (result.matchedCount > 0) {
        if (shouldRevokeTokens) {
          await revokeAllSessionsForUser(id);
          await UserMongoose.updateOne(
            { _id: id },
            { $inc: { tokenVersion: 1 } }
          );
        }
        if (
          newAvatarPath &&
          existing.avatar &&
          existing.avatar !== newAvatarPath
        ) {
          deleteStoredAvatarFile(existing.avatar);
        }
        logger.info(
          `Usuario ${updatedUser.rank} ${updatedUser.first_name} ${
            updatedUser.last_name
          } actualizado con éxito por ${user.rank} ${user.first_name} ${
            user.last_name
          }: ${JSON.stringify(updatedUser)}`
        );
        const payload = {
          ok: true,
          msg: `Usuario ${updatedUser.rank} ${updatedUser.first_name} ${updatedUser.last_name} actualizado con éxito.`,
        };
        if (newAvatarPath) {
          payload.avatarUrl = newAvatarPath;
        }
        return res.status(200).json(payload);
      }
      discardUploadedAvatar();
      logger.info(
        `No se encontró el usuario con el ID: ${id} por ${user.rank} ${user.first_name} ${user.last_name}.`
      );
      return res.status(404).json({
        ok: false,
        msg: `El usuario con ID: ${id} no fue encontrado en la base de datos.`,
      });
    } catch (error) {
      discardUploadedAvatar();
      logger.error(
        `Error de servidor al actualizar usuario con ID: ${id} por ${user.rank} ${user.first_name} ${user.last_name}:`,
        error
      );
      return res.status(500).json({
        ok: false,
        msg: `El usuario con el ID: ${id} no pudo ser actualizado por un error del servidor.`,
      });
    }
  }

  async findByIdAndRenderForDelete(req, res) {
    try {
      const { id } = req.query;
      const user = req.user;
      if (user.role !== "admin" && user.role !== "superAdmin") {
        return res.status(403).json({
          ok: false,
          msg: `Su rol "${user.role}" no cuenta con autorización para eliminar usuarios.`,
        });
      }
      const userFound = await userService.findById(id);
      if (userFound) {
        return res.status(200).json({
          ok: true,
          userFound: userWithoutPassword(userFound),
        });
      }
      return res.status(404).json({
        ok: false,
        msg: "Usuario no encontrado. Verifique el ID.",
      });
    } catch (e) {
      logger.error("Error on userController.findByIdAndRenderForDelete: " + e);
      return res.status(500).json({
        ok: false,
        msg: "Error del servidor al buscar usuario.",
      });
    }
  }

  async findByIdAndDelete(req, res) {
    const user = req.user;
    const { id } = req.params;
    try {
      const userFound = await userService.findById(id);
      if (userFound) {
        deleteStoredAvatarFile(userFound.avatar);
        await revokeAllSessionsForUser(id);
        const userDeleted = await userService.deleteOne({ _id: id });
        if (userDeleted.deletedCount > 0) {
          logger.info(
            `Usuario ${userFound.rank} ${userFound.first_name} ${userFound.last_name} eliminado con éxito por ${user.rank} ${user.first_name} ${user.last_name} (${user.email}).`
          );
          return res.status(200).json({
            ok: true,
            msg: `Usuario ${userFound.rank} ${userFound.first_name} ${userFound.last_name} eliminado con éxito.`,
          });
        }
        logger.info(`No se encontró el usuario con ID: ${id} en la base de datos.`);
        return res.status(404).json({
          ok: false,
          msg: `El usuario con ID: ${id} no pudo ser eliminado por no encontrarse en la base de datos.`,
        });
      }
      return res.status(404).json({
        ok: false,
        msg: `Usuario con ID: ${id} no encontrado.`,
      });
    } catch (error) {
      logger.error(
        `Error de servidor al eliminar el usuario con ID: ${id} en la base de datos:`,
        error
      );
      return res.status(500).json({
        ok: false,
        msg: `El usuario con ID: ${id} no pudo ser eliminado por un error del servidor.`,
      });
    }
  }

  async completeUserTutorial(req, res) {
    try {
      const user = req.user;
      if (!user?._id) {
        return res.status(401).json({ ok: false, msg: "Debe iniciar sesión." });
      }
      if (user.userTutorial === true) {
        const found = await userService.findById(user._id);
        const u = userWithoutPassword(found);
        return res.status(200).json({
          ok: true,
          msg: "El curso Manual usuario ya estaba completado.",
          user: {
            ...u,
            states: mergeUserStatesFromDocument(u?.states),
            userTutorial: true,
          },
        });
      }
      await userService.updateOne({
        _id: user._id,
        userTutorial: true,
        last_modified_by: user.email,
      });
      const updated = await userService.findById(user._id);
      const u = userWithoutPassword(updated);
      logger.info(`${user.email} completó el tutorial Manual usuario.`);
      return res.status(200).json({
        ok: true,
        msg: 'Curso "Manual usuario" completado. Ya puede utilizar el sistema.',
        user: {
          ...u,
          states: mergeUserStatesFromDocument(u?.states),
          userTutorial: true,
        },
      });
    } catch (error) {
      logger.error("Error en users.controller.completeUserTutorial: " + error);
      return res.status(500).json({
        ok: false,
        msg: "No se pudo registrar la finalización del curso.",
      });
    }
  }
}

export const usersController = new UsersController();
