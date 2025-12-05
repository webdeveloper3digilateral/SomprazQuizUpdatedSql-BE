// const { Admin } = require('../models/sequelize');
const { v4: uuidv4 } = require("uuid");
const jwt = require("jsonwebtoken");
const xlsx = require("xlsx");
const XLSX = require("xlsx");
const {
  Admin,
  Tlm,
  Slm,
  Flm,
  Mr,
  Doctor,
  QuizCategory,
  QuizReportData,
  QuestionMatrix,
  CategoryMatrix,
  PlayedDoctorCategory,
  PlayedDoctorQuestion,
  LoginLogFlm,
  LoginLogMr,
  LoginLogSlm,
  LoginLog,
  AdminTlm,
  TlmSlm,
  SlmFlm,
  FlmMr,
  UserReplacementLog,
  Task,
  ReservedUser,
  Session,
} = require("../models");
const moment = require("moment");
const path = require("path");
const cron = require("node-cron");
const axios = require("axios");
const { error } = require("console");
const { Op } = require("sequelize");
// const baseUrl = 'http://localhost:5050';

const bcrypt = require("bcrypt");
const SALT_ROUNDS = 10;

// Helper function to safely hash passwords from Excel data
// Excel may read passwords as numbers, so we need to convert to string and validate
async function safeHashPassword(password) {
  // Return undefined if password is null or undefined
  if (password === null || password === undefined) {
    return undefined;
  }

  // Convert to string (handles numbers from Excel, e.g., "12345" might be read as number 12345)
  const passwordStr = String(password).trim();

  // Return undefined if empty after trimming
  if (passwordStr === "") {
    return undefined;
  }

  // Skip if already hashed (bcrypt hashes start with $2a$, $2b$, or $2y$)
  if (
    passwordStr.startsWith("$2a$") ||
    passwordStr.startsWith("$2b$") ||
    passwordStr.startsWith("$2y$")
  ) {
    return passwordStr; // Return as-is if already hashed
  }

  // Hash the plain text password
  return await bcrypt.hash(passwordStr, SALT_ROUNDS);
}

// Helper to always fetch latest user credentials for audit logs in update user function(promotion,resign and lateral shift)
async function getUserCredentialsForLog(model, id, role, transaction) {
  // Map role to username/password and business key fields
  const usernameFields = {
    mr: "USERNAME",
    flm: "BDMName",
    slm: "SLMName",
    tlm: "TLMName",
    admin: "Name",
  };
  const passwordFields = {
    mr: "PASSWORD",
    flm: "Password",
    slm: "Password",
    tlm: "Password",
    admin: "Password",
  };
  const businessKeyFields = {
    mr: "MRID",
    flm: "FLMEmpID",
    slm: "SLMEmpID",
    tlm: "TLMEmpID",
    admin: "AdminId",
  };
  const roleKey = role ? role.toLowerCase() : "";
  const usernameField = usernameFields[roleKey];
  const passwordField = passwordFields[roleKey];
  const businessKeyField = businessKeyFields[roleKey];
  let oldUsername = null,
    oldPassword = null,
    metadata = null;
  try {
    const user = await model.findOne({
      where: { [businessKeyField]: id },
      raw: true,
      transaction,
    });
    if (user) {
      oldUsername = user[usernameField] || null;
      oldPassword = user[passwordField] || null;
      metadata = JSON.stringify({
        username: oldUsername,
        password: oldPassword,
      });
    }
  } catch (e) {
    // fallback: leave as null
  }
  return { oldUsername, oldPassword, metadata };
}

const handleAdminCreation = async (req, res) => {
  try {
    const { name, AdminId, Password, Gender, MobileNumber } = req.body;

    const existingAdmin = await Admin.findOne({ where: { AdminId } });

    if (existingAdmin) {
      return res.status(400).json({
        msg: "AdminId Already Exists",
        success: false,
      });
    }

    //Hash password before storing
    const hashedPassword = await bcrypt.hash(Password, SALT_ROUNDS);

    const newAdmin = await Admin.create({
      name,
      AdminId,
      Password: hashedPassword,
      Gender,
      MobileNumber,
    });

    //Never send password back
    const adminObj = newAdmin.toJSON();
    delete adminObj.Password;

    return res.status(200).json({
      success: true,
      admin: adminObj,
    });
  } catch (error) {
    console.error("Error in handleAdminCreation:", error);
    return res.status(500).json({
      msg: "Internal Server Error",
      err: error.message,
    });
  }
};

const handleAdminLogin = async (req, res) => {
  try {
    const { AdminId, Password } = req.body;

    const admin = await Admin.findOne({ where: { AdminId } });
    if (!admin) {
      return res.status(400).json({
        msg: "Admin Not Found",
        success: false,
      });
    }

    // Compare with hashed password
    const isValid = await bcrypt.compare(Password, admin.Password);
    if (!isValid) {
      return res.status(400).json({
        msg: "Password is Incorrect",
        success: false,
      });
    }

    const name = admin.name || admin.Name;

    // ---------------------------------------
    // FIX: Add session timeout (JWT expiresIn)
    // ---------------------------------------
    const token = jwt.sign(
      { id: admin.AdminId },
      process.env.SECRET,
      { expiresIn: "30m" } // <-- Session Timeout
    );

    // ---------------------------------------
    // SECURITY FIX: Prevent concurrent logins
    // Invalidate all existing sessions for this admin
    // ---------------------------------------
    await Session.update(
      { isActive: false },
      {
        where: {
          userId: admin.AdminId,
          userType: "admin",
          isActive: true,
        },
      }
    );

    // Calculate expiration time (30 minutes from now)
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 30);

    // Create new session record
    await Session.create({
      userId: admin.AdminId,
      userType: "admin",
      token: token,
      expiresAt: expiresAt,
      isActive: true,
      ipAddress: req.ip || req.connection.remoteAddress,
      userAgent: req.get("user-agent"),
    });

    // // Optional Refresh Token (7 days)
    // const refreshToken = jwt.sign(
    //   { id: admin.AdminId },
    //   process.env.SECRET,
    //   { expiresIn: "7d" }
    // );

    // Remove password before sending
    const { Password: _, ...adminWithoutPassword } = admin.toJSON();

    return res.status(200).json({
      msg: "Login",
      TAG: "ADMIN",
      success: true,
      admin: adminWithoutPassword,
      token,
      // refreshToken,
      name,
    });
  } catch (error) {
    return res.status(500).json({
      msg: "Internal Server Error",
      errMsg: error.message,
    });
  }
};

const handleAdminLogout = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({
        msg: "Authorization header missing",
        success: false,
      });
    }

    const token = authHeader.split(" ")[1];

    // Invalidate the session
    await Session.update(
      { isActive: false },
      {
        where: {
          token: token,
          isActive: true,
        },
      }
    );

    return res.status(200).json({
      msg: "Logout successful",
      success: true,
    });
  } catch (error) {
    return res.status(500).json({
      msg: "Internal Server Error",
      errMsg: error.message,
    });
  }
};

const handleAdminGet = async (req, res) => {
  try {
    const id = req.params.id;
    const admin = await Admin.findOne({ where: { AdminId: id } });
    if (!admin) {
      return res.status(400).json({
        msg: "Admin Not Found",
      });
    }
    return res.json(admin);
  } catch (error) {
    const errMsg = error.message;
    // console.log({ errMsg });
    return res.status(500).json({
      msg: "Internal Server Error",
      errMsg,
    });
  }
};

const handleUpdateAdmin = async (req, res) => {
  try {
    const id = req.params.id;
    const { Name, Password, Gender, MobileNumber } = req.body;

    const admin = await Admin.findOne({ where: { AdminId: id } });

    if (!admin) {
      return res.status(400).json({ msg: "Admin Not Found" });
    }

    const updatedFields = {
      Name,
      Gender,
      MobileNumber,
    };

    if (Password) {
      updatedFields.Password = await bcrypt.hash(Password, 10);
    }

    await admin.update(updatedFields);

    return res.status(200).json({
      msg: "Admin Updated",
      success: true,
    });
  } catch (error) {
    const errMsg = error.message;
    console.log({ errMsg });
    return res.status(500).json({
      msg: "Internal Server Error",
      errMsg,
    });
  }
};

function excelDateToJSDate(serial) {
  if (typeof serial !== "number") return serial;
  const utc_days = Math.floor(serial - 25569);
  const utc_value = utc_days * 86400;
  const date_info = new Date(utc_value * 1000);
  return date_info.toISOString().split("T")[0]; // format: "YYYY-MM-DD"
}

const handleExcelSheetUpload = async (req, res) => {
  const { sequelize } = require("../models");
  const transaction = await sequelize.transaction();

  try {
    const adminId = req.params.id;

    const admin = await Admin.findOne({
      where: { AdminId: adminId },
      transaction,
    });
    if (!admin) {
      await transaction.rollback();
      return res.status(400).json({ msg: "Admin Not Found" });
    }

    const workbook = xlsx.readFile(req.file.path);
    const sheet = workbook.SheetNames[0];
    const data = xlsx.utils.sheet_to_json(workbook.Sheets[sheet]);

    if (!data || data.length === 0) {
      await transaction.rollback();
      return res.status(400).json({ msg: "No data found in Excel file" });
    }

    console.log(`Processing ${data.length} records...`);

    // Extract all unique IDs for batch lookup
    const tlmIds = [...new Set(data.map((row) => row.TLMID).filter(Boolean))];
    const slmIds = [...new Set(data.map((row) => row.SLMID).filter(Boolean))];
    const flmIds = [...new Set(data.map((row) => row.FLMID).filter(Boolean))];
    const mrIds = [...new Set(data.map((row) => row.MRID).filter(Boolean))];

    // Batch fetch all existing records
    const [existingTlms, existingSlms, existingFlms, existingMrs] =
      await Promise.all([
        Tlm.findAll({ where: { TLMEmpID: { [Op.in]: tlmIds } }, transaction }),
        Slm.findAll({ where: { SLMEmpID: { [Op.in]: slmIds } }, transaction }),
        Flm.findAll({ where: { FLMEmpID: { [Op.in]: flmIds } }, transaction }),
        Mr.findAll({ where: { MRID: { [Op.in]: mrIds } }, transaction }),
      ]);

    // Create lookup maps for O(1) access
    const tlmMap = new Map(existingTlms.map((t) => [t.TLMEmpID, t]));
    const slmMap = new Map(existingSlms.map((s) => [s.SLMEmpID, s]));
    const flmMap = new Map(existingFlms.map((f) => [f.FLMEmpID, f]));
    const mrMap = new Map(existingMrs.map((m) => [m.MRID, m]));

    // Batch hash all passwords in parallel
    const passwordHashes = await Promise.all(
      data.flatMap((row) => [
        safeHashPassword(row.TLMPASSWORD),
        safeHashPassword(row.SLMPASSWORD),
        safeHashPassword(row.FLMPASSWORD),
        safeHashPassword(row.MRPASSWORD),
      ])
    );

    // Reconstruct password hashes per row
    let hashIndex = 0;
    data.forEach((row) => {
      row._hashedTLMPassword = passwordHashes[hashIndex++];
      row._hashedSLMPassword = passwordHashes[hashIndex++];
      row._hashedFLMPassword = passwordHashes[hashIndex++];
      row._hashedMRPassword = passwordHashes[hashIndex++];
    });

    // Prepare bulk data arrays (using Maps to prevent duplicates)
    const tlmToCreateMap = new Map(); // Key: TLMEmpID
    const tlmToUpdateMap = new Map(); // Key: TLMEmpID
    const slmToCreateMap = new Map(); // Key: SLMEmpID
    const slmToUpdateMap = new Map(); // Key: SLMEmpID
    const flmToCreateMap = new Map(); // Key: FLMEmpID
    const flmToUpdateMap = new Map(); // Key: FLMEmpID
    const mrToCreateMap = new Map(); // Key: MRID
    const mrToUpdateMap = new Map(); // Key: MRID

    // Association maps (for bulk insert into join tables)
    const adminTlmAssociations = [];
    const tlmSlmAssociations = [];
    const slmFlmAssociations = [];
    const flmMrAssociations = [];

    // Process all rows and prepare bulk operations (deduplicate by ID)
    for (const row of data) {
      // Skip rows with missing required IDs
      if (!row.TLMID || !row.SLMID || !row.FLMID || !row.MRID) {
        console.warn(`Skipping row with missing IDs:`, row);
        continue;
      }

      // TLM - only add if not already processed
      if (!tlmToCreateMap.has(row.TLMID) && !tlmToUpdateMap.has(row.TLMID)) {
        const existingTlm = tlmMap.get(row.TLMID);
        if (existingTlm) {
          tlmToUpdateMap.set(row.TLMID, {
            id: existingTlm.id,
            TLMEmpID: row.TLMID,
            TLMName: row.TLMNAME,
            Password: row._hashedTLMPassword,
            HQ: row.TLMHQ,
            ZONE: row.TLMZONE,
          });
        } else {
          tlmToCreateMap.set(row.TLMID, {
            TLMEmpID: row.TLMID,
            TLMName: row.TLMNAME,
            Password: row._hashedTLMPassword,
            HQ: row.TLMHQ,
            ZONE: row.TLMZONE,
          });
        }
        adminTlmAssociations.push({ adminId: admin.AdminId, tlmId: row.TLMID });
      }

      // SLM - only add if not already processed
      if (!slmToCreateMap.has(row.SLMID) && !slmToUpdateMap.has(row.SLMID)) {
        const existingSlm = slmMap.get(row.SLMID);
        if (existingSlm) {
          slmToUpdateMap.set(row.SLMID, {
            id: existingSlm.id,
            SLMEmpID: row.SLMID,
            SLMName: row.SLMNAME,
            Password: row._hashedSLMPassword,
            HQ: row.SLMHQ,
            REGION: row.SLMREGION,
            ZONE: row.SLMZONE,
            tlmId: row.TLMID,
          });
        } else {
          slmToCreateMap.set(row.SLMID, {
            SLMEmpID: row.SLMID,
            SLMName: row.SLMNAME,
            Password: row._hashedSLMPassword,
            HQ: row.SLMHQ,
            REGION: row.SLMREGION,
            ZONE: row.SLMZONE,
            tlmId: row.TLMID,
          });
        }
      }

      // FLM - only add if not already processed
      if (!flmToCreateMap.has(row.FLMID) && !flmToUpdateMap.has(row.FLMID)) {
        const existingFlm = flmMap.get(row.FLMID);
        if (existingFlm) {
          flmToUpdateMap.set(row.FLMID, {
            id: existingFlm.id,
            FLMEmpID: row.FLMID,
            BDMName: row.FLMNAME,
            Password: row._hashedFLMPassword,
            HQ: row.FLMHQ,
            REGION: row.FLMREGION,
            ZONE: row.FLMZONE,
            slmId: row.SLMID,
          });
        } else {
          flmToCreateMap.set(row.FLMID, {
            FLMEmpID: row.FLMID,
            BDMName: row.FLMNAME,
            Password: row._hashedFLMPassword,
            HQ: row.FLMHQ,
            REGION: row.FLMREGION,
            ZONE: row.FLMZONE,
            slmId: row.SLMID,
          });
        }
      }

      // MR - only add if not already processed
      if (!mrToCreateMap.has(row.MRID) && !mrToUpdateMap.has(row.MRID)) {
        const cleanDOJ = excelDateToJSDate(row.MRDOJ);
        const existingMr = mrMap.get(row.MRID);
        if (existingMr) {
          mrToUpdateMap.set(row.MRID, {
            id: existingMr.id,
            MRID: row.MRID,
            USERNAME: row.MRNAME,
            EMAIL: row.MREMAIL,
            PASSWORD: row._hashedMRPassword,
            ROLE: row.MRROLE,
            HQ: row.MRHQ,
            REGION: row.MRREGION,
            ZONE: row.MRZONE,
            BUSINESSUNIT: row.MRBUSSINESSUNIT,
            DOJ: cleanDOJ,
            flmId: row.FLMID,
          });
        } else {
          mrToCreateMap.set(row.MRID, {
            MRID: row.MRID,
            USERNAME: row.MRNAME,
            EMAIL: row.MREMAIL,
            PASSWORD: row._hashedMRPassword,
            ROLE: row.MRROLE,
            HQ: row.MRHQ,
            REGION: row.MRREGION,
            ZONE: row.MRZONE,
            BUSINESSUNIT: row.MRBUSSINESSUNIT,
            DOJ: cleanDOJ,
            flmId: row.FLMID,
          });
        }
      }

      // Prepare association data (using business keys as per join table models)
      // These can have duplicates (same TLM can have multiple SLMs, etc.)
      tlmSlmAssociations.push({ tlmId: row.TLMID, slmId: row.SLMID });
      slmFlmAssociations.push({ slmId: row.SLMID, flmId: row.FLMID });
      flmMrAssociations.push({ FLMEmpID: row.FLMID, MRID: row.MRID });
    }

    // Convert Maps to Arrays for bulk operations
    const tlmToCreate = Array.from(tlmToCreateMap.values());
    const tlmToUpdate = Array.from(tlmToUpdateMap.values());
    const slmToCreate = Array.from(slmToCreateMap.values());
    const slmToUpdate = Array.from(slmToUpdateMap.values());
    const flmToCreate = Array.from(flmToCreateMap.values());
    const flmToUpdate = Array.from(flmToUpdateMap.values());
    const mrToCreate = Array.from(mrToCreateMap.values());
    const mrToUpdate = Array.from(mrToUpdateMap.values());

    // Execute bulk operations in parallel where possible
    console.log(
      `Creating ${tlmToCreate.length} TLMs, updating ${tlmToUpdate.length}...`
    );
    const [createdTlms] = await Promise.all([
      tlmToCreate.length > 0
        ? Tlm.bulkCreate(tlmToCreate, { transaction, returning: true })
        : Promise.resolve([]),
      tlmToUpdate.length > 0
        ? Promise.all(
            tlmToUpdate.map((tlm) =>
              Tlm.update(
                {
                  TLMName: tlm.TLMName,
                  Password: tlm.Password,
                  HQ: tlm.HQ,
                  ZONE: tlm.ZONE,
                },
                { where: { id: tlm.id }, transaction }
              )
            )
          )
        : Promise.resolve([]),
    ]);

    // Update TLM map with newly created TLMs
    createdTlms.forEach((tlm) => tlmMap.set(tlm.TLMEmpID, tlm));

    console.log(
      `Creating ${slmToCreate.length} SLMs, updating ${slmToUpdate.length}...`
    );
    const [createdSlms] = await Promise.all([
      slmToCreate.length > 0
        ? Slm.bulkCreate(slmToCreate, { transaction, returning: true })
        : Promise.resolve([]),
      slmToUpdate.length > 0
        ? Promise.all(
            slmToUpdate.map((slm) =>
              Slm.update(
                {
                  SLMName: slm.SLMName,
                  Password: slm.Password,
                  HQ: slm.HQ,
                  REGION: slm.REGION,
                  ZONE: slm.ZONE,
                  tlmId: slm.tlmId,
                },
                { where: { id: slm.id }, transaction }
              )
            )
          )
        : Promise.resolve([]),
    ]);

    // Update SLM map
    createdSlms.forEach((slm) => slmMap.set(slm.SLMEmpID, slm));

    console.log(
      `Creating ${flmToCreate.length} FLMs, updating ${flmToUpdate.length}...`
    );
    const [createdFlms] = await Promise.all([
      flmToCreate.length > 0
        ? Flm.bulkCreate(flmToCreate, { transaction, returning: true })
        : Promise.resolve([]),
      flmToUpdate.length > 0
        ? Promise.all(
            flmToUpdate.map((flm) =>
              Flm.update(
                {
                  BDMName: flm.BDMName,
                  Password: flm.Password,
                  HQ: flm.HQ,
                  REGION: flm.REGION,
                  ZONE: flm.ZONE,
                  slmId: flm.slmId,
                },
                { where: { id: flm.id }, transaction }
              )
            )
          )
        : Promise.resolve([]),
    ]);

    // Update FLM map
    createdFlms.forEach((flm) => flmMap.set(flm.FLMEmpID, flm));

    console.log(
      `Creating ${mrToCreate.length} MRs, updating ${mrToUpdate.length}...`
    );
    const [createdMrs] = await Promise.all([
      mrToCreate.length > 0
        ? Mr.bulkCreate(mrToCreate, { transaction, returning: true })
        : Promise.resolve([]),
      mrToUpdate.length > 0
        ? Promise.all(
            mrToUpdate.map((mr) =>
              Mr.update(
                {
                  USERNAME: mr.USERNAME,
                  EMAIL: mr.EMAIL,
                  PASSWORD: mr.PASSWORD,
                  ROLE: mr.ROLE,
                  HQ: mr.HQ,
                  REGION: mr.REGION,
                  ZONE: mr.ZONE,
                  BUSINESSUNIT: mr.BUSINESSUNIT,
                  DOJ: mr.DOJ,
                  flmId: mr.flmId,
                },
                { where: { id: mr.id }, transaction }
              )
            )
          )
        : Promise.resolve([]),
    ]);

    // Handle associations - bulk insert into join tables
    // Note: These operations depend on the models and their associations
    // If associations use join tables, we need to bulk insert there

    // For Admin-TLM associations (if using join table)
    if (adminTlmAssociations.length > 0 && AdminTlm) {
      // Remove duplicates
      const uniqueAdminTlm = Array.from(
        new Map(
          adminTlmAssociations.map((a) => [`${a.adminId}-${a.tlmId}`, a])
        ).values()
      );
      await AdminTlm.bulkCreate(uniqueAdminTlm, {
        transaction,
        ignoreDuplicates: true,
        fields: ["adminId", "tlmId"], // Explicitly specify fields (no id)
      });
    }

    // For TLM-SLM associations
    if (tlmSlmAssociations.length > 0 && TlmSlm) {
      const uniqueTlmSlm = Array.from(
        new Map(
          tlmSlmAssociations.map((a) => [`${a.tlmId}-${a.slmId}`, a])
        ).values()
      );
      await TlmSlm.bulkCreate(uniqueTlmSlm, {
        transaction,
        ignoreDuplicates: true,
        fields: ["tlmId", "slmId"], // Explicitly specify fields (no id)
      });
    }

    // For SLM-FLM associations
    if (slmFlmAssociations.length > 0 && SlmFlm) {
      const uniqueSlmFlm = Array.from(
        new Map(
          slmFlmAssociations.map((a) => [`${a.slmId}-${a.flmId}`, a])
        ).values()
      );
      await SlmFlm.bulkCreate(uniqueSlmFlm, {
        transaction,
        ignoreDuplicates: true,
        fields: ["slmId", "flmId"], // Explicitly specify fields (no id)
      });
    }

    // For FLM-MR associations
    if (flmMrAssociations.length > 0 && FlmMr) {
      const uniqueFlmMr = Array.from(
        new Map(
          flmMrAssociations.map((a) => [`${a.FLMEmpID}-${a.MRID}`, a])
        ).values()
      );
      await FlmMr.bulkCreate(uniqueFlmMr, {
        transaction,
        ignoreDuplicates: true,
        fields: ["FLMEmpID", "MRID"], // Explicitly specify fields (no id)
      });
    }

    // Commit transaction
    await transaction.commit();

    console.log(`Successfully processed ${data.length} records`);

    return res.status(200).json({
      message: "Data uploaded successfully",
      success: true,
      stats: {
        total: data.length,
        tlmCreated: tlmToCreate.length,
        tlmUpdated: tlmToUpdate.length,
        slmCreated: slmToCreate.length,
        slmUpdated: slmToUpdate.length,
        flmCreated: flmToCreate.length,
        flmUpdated: flmToUpdate.length,
        mrCreated: mrToCreate.length,
        mrUpdated: mrToUpdate.length,
      },
    });
  } catch (error) {
    await transaction.rollback();
    console.error("Excel upload error:", error);
    return res.status(500).json({
      error: "Internal Server Error",
      err: error.message,
    });
  }
};

// working but too slow
// const handleExcelSheetUpload = async (req, res) => {
//   try {
//     const adminId = req.params.id;

//     const admin = await Admin.findOne({ where: { AdminId: adminId } });
//     if (!admin) {
//       return res.status(400).json({ msg: "Admin Not Found" });
//     }

//     const workbook = xlsx.readFile(req.file.path);
//     const sheet = workbook.SheetNames[0];
//     const data = xlsx.utils.sheet_to_json(workbook.Sheets[sheet]);

//     for (const row of data) {
//       // console.log("SheetDataExcel :", row);

//       // TLM

//       const hashedTLMPassword = await safeHashPassword(row.TLMPASSWORD);

//       let tlm = await Tlm.findOne({ where: { TLMEmpID: row.TLMID } });
//       if (tlm) {
//         await tlm.update({
//           TLMName: row.TLMNAME,
//           Password: hashedTLMPassword,
//           HQ: row.TLMHQ,
//           ZONE: row.TLMZONE,
//         });
//       } else {
//         tlm = await Tlm.create({
//           TLMEmpID: row.TLMID,
//           TLMName: row.TLMNAME,
//           Password: hashedTLMPassword,
//           HQ: row.TLMHQ,
//           ZONE: row.TLMZONE,
//           adminId: admin.id,
//         });
//       }

//       await admin.addTlm(tlm);

//       // SLM
//       const hashedSLMPassword = await safeHashPassword(row.SLMPASSWORD);

//       let slm = await Slm.findOne({ where: { SLMEmpID: row.SLMID } });
//       if (slm) {
//         await slm.update({
//           SLMName: row.SLMNAME,
//           Password: hashedSLMPassword,
//           HQ: row.SLMHQ,
//           REGION: row.SLMREGION,
//           ZONE: row.SLMZONE,
//         });
//       } else {
//         slm = await Slm.create({
//           SLMEmpID: row.SLMID,
//           SLMName: row.SLMNAME,
//           Password: hashedSLMPassword,
//           HQ: row.SLMHQ,
//           REGION: row.SLMREGION,
//           ZONE: row.SLMZONE,
//           tlmId: tlm.TLMEmpID,
//         });
//       }
//       // 2025-07-09: Changed from 'tlm.addSlm(slm)' to 'tlm.addSlmsMany(slm)' to ensure the TlmSlm join table is populated.
//       // This uses the correct belongsToMany association alias ('slmsMany') as per Sequelize conventions.
//       // This is critical for reporting and hierarchy features that depend on the TLM-SLM relationship.
//       await tlm.addSlmsMany(slm);

//       // FLM
//       const hashedFLMPassword = await safeHashPassword(row.FLMPASSWORD);

//       let flm = await Flm.findOne({ where: { FLMEmpID: row.FLMID } });
//       if (flm) {
//         await flm.update({
//           BDMName: row.FLMNAME,
//           Password: hashedFLMPassword,
//           HQ: row.FLMHQ,
//           REGION: row.FLMREGION,
//           ZONE: row.FLMZONE,
//         });
//       } else {
//         flm = await Flm.create({
//           FLMEmpID: row.FLMID,
//           BDMName: row.FLMNAME,
//           Password: hashedFLMPassword,
//           HQ: row.FLMHQ,
//           REGION: row.FLMREGION,
//           ZONE: row.FLMZONE,
//           slmId: slm.SLMEmpID,
//         });
//       }
//       await slm.addFlm(flm);

//       // MR
//       const hashedMRPassword = await safeHashPassword(row.MRPASSWORD);
//       let mr = await Mr.findOne({ where: { MRID: row.MRID } });

//       const cleanDOJ = excelDateToJSDate(row.MRDOJ); // Proper date conversion

//       if (mr) {
//         await mr.update({
//           USERNAME: row.MRNAME,
//           EMAIL: row.MREMAIL,
//           PASSWORD: hashedMRPassword,
//           ROLE: row.MRROLE,
//           HQ: row.MRHQ,
//           REGION: row.MRREGION,
//           ZONE: row.MRZONE,
//           BUSINESSUNIT: row.MRBUSSINESSUNIT,
//           DOJ: cleanDOJ,
//         });
//       } else {
//         mr = await Mr.create({
//           MRID: row.MRID,
//           USERNAME: row.MRNAME,
//           EMAIL: row.MREMAIL,
//           PASSWORD: hashedMRPassword,
//           ROLE: row.MRROLE,
//           HQ: row.MRHQ,
//           REGION: row.MRREGION,
//           ZONE: row.MRZONE,
//           BUSINESSUNIT: row.MRBUSSINESSUNIT,
//           DOJ: cleanDOJ,
//           flmId: flm.FLMEmpID,
//         });
//       }
//       await flm.addMr(mr);
//     }

//     return res.status(200).json({
//       message: "Data uploaded successfully",
//       success: true,
//     });
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({
//       error: "Internal Server Error",
//       err: error.message,
//     });
//   }
// };

const handleMrData = async (req, res) => {
  try {
    const adminId = req.params.id;

    // const admin = await Admin.findByPk(adminId, {
    //   include: {
    //     model: Tlm,
    //     as: 'Tlms',
    //   },
    // });
    const admin = await Admin.findOne({
      where: { AdminId: adminId },
      include: {
        model: Tlm,
        as: "Tlms",
      },
    });

    if (!admin) {
      return res.status(404).json({ msg: "Admin not found" });
    }

    const mrResponse = [];

    for (const tlm of admin.tlms) {
      const slms = await Slm.findAll({
        where: { tlmId: tlm.TLMEmpID },
      });

      for (const slm of slms) {
        const flms = await Flm.findAll({
          where: { slmId: slm.SLMEmpID },
        });

        for (const flm of flms) {
          const mrs = await Mr.findAll({
            where: { flmId: flm.FLMID },
            attributes: ["MRID", "USERNAME"], // No _id here
          });

          for (const mr of mrs) {
            mrResponse.push({
              MRID: mr.MRID,
              mrName: mr.USERNAME,
            });
          }
        }
      }
    }

    return res.status(200).json(mrResponse);
  } catch (error) {
    console.error({ errMsg: error.message });
    return res.status(500).json({
      msg: "Internal Server Error",
      errMsg: error.message,
    });
  }
};

const handleDoctorDataUnderAdmin = async (req, res) => {
  try {
    const adminId = req.params.id;

    const admin = await Admin.findOne({
      where: { AdminId: adminId },
      include: {
        model: Tlm,
        as: "Tlms",
        include: {
          model: Slm,
          as: "slms",
          include: {
            model: Flm,
            as: "flms",
            include: {
              model: Mr,
              as: "mrs",
              include: {
                model: Doctor,
                as: "Doctors",
                include: [
                  {
                    model: QuizCategory,
                    as: "QuizCategories",
                  },
                  {
                    model: Mr,
                    as: "Mr",
                    attributes: [
                      "MRID",
                      "HQ",
                      "REGION",
                      "BUSINESSUNIT",
                      "DOJ",
                      "USERNAME",
                      "EMAIL",
                    ],
                  },
                ],
              },
            },
          },
        },
      },
    });

    if (!admin) {
      return res.status(404).json({ msg: "Admin not found" });
    }

    // Extract all doctors from nested structure
    const doctorsArray = [];
    for (const tlm of admin.tlms || []) {
      for (const slm of tlm.slms || []) {
        for (const flm of slm.flms || []) {
          for (const mr of flm.mrs || []) {
            for (const doctor of mr.Doctors || []) {
              doctorsArray.push({
                // _id: doctor.id,
                _id: doctor.doctorId,
                doctorName: doctor.doctorName,
                scCode: doctor.scCode,
                city: doctor.city,
                state: doctor.state,
                locality: doctor.locality,
                speciality: doctor.speciality,
                quizCategories: doctor.QuizCategories || [],
                mrReference: doctor.mrReference
                  ? {
                      mrid: doctor.mrReference.id,
                      mrName: doctor.mrReference.USERNAME,
                      MRID: doctor.mrReference.MRID,
                      mrEmail: doctor.mrReference.EMAIL,
                      HQ: doctor.mrReference.HQ,
                      REGION: doctor.mrReference.REGION,
                      BUSINESSUNIT: doctor.mrReference.BUSINESSUNIT,
                      DOJ: doctor.mrReference.DOJ,
                    }
                  : null,
              });
            }
          }
        }
      }
    }

    return res.json(doctorsArray);
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      message: "Internal Server Error",
      errorMessage: error.message,
    });
  }
};

const handleDetailReportAdminPanel = async (req, res) => {
  try {
    const adminId = req.params.id;

    if (!adminId) {
      return res
        .status(404)
        .send({ message: "Admin ID not found...!!", success: false });
    }

    const adminExist = await Admin.findOne({
      where: { AdminId: adminId },
      include: [
        {
          model: Tlm,
          as: "Tlms",
          through: { attributes: [] },
          include: [
            {
              model: Slm,
              as: "slms",
              include: [
                {
                  model: Flm,
                  as: "flms",
                  through: { attributes: [] },
                  include: [
                    {
                      model: Mr,
                      as: "mrs",
                      through: { attributes: [] },
                      include: [
                        {
                          model: Doctor,
                          as: "Doctors",
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });
    // Debug log for nested data
    // if (!adminExist) {
    //   console.log('No admin found for AdminId:', adminId);
    // } else {
    //   console.log('Fetched Tlms:', Array.isArray(adminExist.Tlms) ? adminExist.Tlms.length : 0);
    //   adminExist.Tlms && adminExist.Tlms.forEach((tlm, i) => {
    //     console.log(`Tlm[${i}]`, tlm.TLMEmpID, '- Slms:', Array.isArray(tlm.slms) ? tlm.slms.length : 0);
    //     tlm.slms && tlm.slms.forEach((slm, j) => {
    //       console.log(`  Slm[${j}]`, slm.SLMEmpID, '- Flms:', Array.isArray(slm.flms) ? slm.flms.length : 0);
    //       slm.flms && slm.flms.forEach((flm, k) => {
    //         console.log(`    Flm[${k}]`, flm.FLMEmpID, '- Mrs:', Array.isArray(flm.mrs) ? flm.mrs.length : 0);
    //         flm.mrs && flm.mrs.forEach((mr, m) => {
    //           console.log(`      Mr[${m}]`, mr.MRID, '- Doctors:', Array.isArray(mr.Doctors) ? mr.Doctors.length : 0);
    //         });
    //       });
    //     });
    //   });
    // }

    if (!adminExist) {
      return res
        .status(401)
        .send({ message: "Admin not found..!!!", success: false });
    }

    const detailPatientlist = [];

    adminExist.Tlms.forEach((tlm) => {
      tlm.slms.forEach((slm) => {
        slm.flms.forEach((flm) => {
          flm.mrs.forEach((mrs) => {
            const report = {
              AID: adminExist.AdminId || "",
              ANAME: adminExist.name || "",
              // AROLE: adminExist.role || "",
              AGENDER: adminExist.Gender || "",
              ACONTACT: adminExist.MobileNumber || "",
              TID: tlm.TLMEmpID,
              TNAME: tlm.TLMName,
              THQ: tlm.HQ,
              TZONE: tlm.ZONE,
              SID: slm.SLMEmpID || "",
              SNAME: slm.SLMName || "",
              SHQ: slm.HQ || "",
              SREGION: slm.REGION || "",
              SZONE: slm.ZONE || "",
              FID: flm.FLMEmpID || "",
              FNAME: flm.BDMName || "",
              FHQ: flm.HQ || "",
              FREGION: flm.REGION || "",
              FZONE: flm.ZONE || "",
              MID: mrs.MRID || "",
              MNAME: mrs.USERNAME || "",
              MPASS: mrs.PASSWORD || "",
              MEMAIL: mrs.EMAIL || "",
              MROLE: mrs.ROLE || "",
              MREGION: mrs.REGION || "",
              MZONE: mrs.ZONE || "",
              MHQ: mrs.HQ || "",
              MBUSINESSUNIT: mrs.BUSINESSUNIT || "",
              // MDOJ: mrs.DOJ ? moment(mrs.DOJ, "DD/MM/YYYY").format("DD-MM-YYYY") : "",
              MDOJ: mrs.DOJ
                ? moment(
                    mrs.DOJ,
                    ["DD/MM/YYYY", "YYYY-MM-DD", moment.ISO_8601],
                    true
                  ).isValid()
                  ? moment(mrs.DOJ).format("DD-MM-YYYY")
                  : ""
                : "",
              DNAME: "",
              DNUMBER: "",
              DEMAIL: "",
              DSPEC: "",
              DCITY: "",
              DSTATE: "",
              DLOCALITY: "",
              DPINCODE: "",
              DDOC: "",
            };

            if (mrs.Doctors && mrs.Doctors.length > 0) {
              mrs.Doctors.forEach((doctor) => {
                const doctorInfo = {
                  DNAME: doctor.doctorName || "",
                  DNUMBER: doctor.scCode || "",
                  DEMAIL: doctor.email || "",
                  DSPEC: doctor.speciality || "",
                  DCITY: doctor.city || "",
                  DSTATE: doctor.state || "",
                  DLOCALITY: doctor.locality || "",
                  DPINCODE: doctor.pincode || "",
                  DDOC: doctor.doc
                    ? moment(doctor.doc).format("DD-MM-YYYY")
                    : "",
                };
                const reportWithDoctor = { ...report, ...doctorInfo };
                detailPatientlist.push(reportWithDoctor);
              });
            } else {
              detailPatientlist.push(report);
            }
          });
        });
      });
    });

    res.status(201).json(detailPatientlist);
  } catch (error) {
    console.error("Error:", error);
    res.status(500).send({ message: "Internal Server Error", success: false });
  }
};

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours > 0) {
    return `${hours}h ${remainingMinutes}m ${remainingSeconds}s`;
  } else if (minutes > 0) {
    return `${minutes}m ${remainingSeconds}s`;
  } else {
    return `${remainingSeconds}s`;
  }
}

const AnalyticReport = async (req, res) => {
  try {
    const mrDetails = await Mr.findAll({
      include: [
        {
          model: Doctor,
          as: "Doctors",
          include: [
            {
              model: QuizReportData,
              as: "QuizReportData",
            },
          ],
        },
      ],
    });

    //const questionData = await QuestionMatrix.findAll();
    const questionData = await QuestionMatrix.findAll({
      include: [
        {
          model: PlayedDoctorQuestion,
          as: "playedDoctors",
          attributes: ["id"], // only need count
        },
      ],
    });

    // const categoryData = await CategoryMatrix.findAll();
    const categoryData = await CategoryMatrix.findAll({
      include: [
        {
          model: PlayedDoctorCategory,
          as: "playedDoctors",
          attributes: ["id"],
        },
      ],
    });

    const userReport = [];
    const questionReport = [];
    const categoryReport = [];

    for (const mr of mrDetails) {
      const doctorsUnderMr = mr.Doctors || [];

      for (const doctor of doctorsUnderMr) {
        const quizReports = doctor.QuizReportData || []; // Access the quiz reports for the doctor

        for (const report of quizReports) {
          const generateReport = {
            MrName: mr.USERNAME || "",
            MrCode: mr.MRID || "",
            MrEmail: mr.EMAIL || "",
            MrHq: mr.HQ || "",
            MrRegion: mr.REGION || "",
            MrZone: mr.ZONE || "",
            MrCreatedOn: moment(mr.DOJ).format("DD-MM-YYYY") || "",
            MrLastSync: mr.lastSync || "",
            MrTimeSpend: formatTime(mr.mrSpendTime || 0),
            DrName: doctor.doctorName || "",
            DrCode: doctor.scCode || "",
            DrEmail: doctor.email || "",
            Drspeciality: doctor.speciality || "",
            DrState: doctor.state || "",
            DrCity: doctor.city || "",
            DrPinCode: doctor.pincode || "",
            DrCreatedOn: moment(doctor.doc).format("DD-MM-YYYY") || "",
            DrPlayedQuizType: report.quizType || "",
            DrPlayedCategory: report.categoryName || "",
            DrPoints: report.TotalPoints || 0,
            DrPlayedDate: report.doc || "",
            DrStartPlayTime: report.startTime || "",
            DrEndPlayTime: report.endTime || "",
            DrTimeSpend: formatTime(report.totalTime || 0),
          };

          userReport.push(generateReport);
        }
      }
    }

    for (const allQuestion of questionData) {
      const usage = allQuestion.usage || 0;
      const rightCount = allQuestion.correctFlag || 0;
      const accuracy = usage > 0 ? (rightCount / usage) * 100 : 0;

      const generateReport = {
        questionId: allQuestion.questionObjId || "",
        question: allQuestion.question || "",
        category: allQuestion.category || "",
        NoAttempted: usage,
        userPlayedCount: allQuestion.playedDoctors?.length || 0,
        rightCount: rightCount,
        accuracy: Math.round(accuracy) + "%",
      };
      questionReport.push(generateReport);
    }

    for (const allCategory of categoryData) {
      const generateReport = {
        categoryObjId: allCategory.categoryObjId || "",
        categoryName: allCategory.name || "",
        categoryDescription: allCategory.description || "",
        categoryIsActive: allCategory.isActive || "",
        categoryUsage: allCategory.usage || "",
        userPlayedCount: allCategory.playedDoctors?.length || "",
      };
      categoryReport.push(generateReport);
    }

    const wb = xlsx.utils.book_new();

    const userReportSheet = xlsx.utils.json_to_sheet(userReport);
    xlsx.utils.book_append_sheet(wb, userReportSheet, "User Analytics Report");

    const questionReportSheet = xlsx.utils.json_to_sheet(questionReport);
    xlsx.utils.book_append_sheet(
      wb,
      questionReportSheet,
      "Question Analytics Report"
    );

    const categoryReportSheet = xlsx.utils.json_to_sheet(categoryReport);
    xlsx.utils.book_append_sheet(
      wb,
      categoryReportSheet,
      "Category Analytics Report"
    );

    const filePath = path.join(
      __dirname,
      "..",
      "Reports",
      "QuizAnalysisReport.xlsx"
    );

    xlsx.writeFile(wb, filePath);

    res.status(201).json({
      message: "Report generated successfully",
      filePath,
    });
  } catch (err) {
    console.log(err);
    res
      .status(501)
      .send({ message: "Failed to track user usage..!!", success: false });
  }
};

const adminSideAnaylsisReport = async (req, res) => {
  try {
    const mrDetails = await Mr.findAll({
      include: {
        model: Doctor,
        as: "Doctors",
        include: [
          {
            model: QuizReportData,
            as: "QuizReportData",
          },
        ],
      },
    });

    const questionData = await QuestionMatrix.findAll();
    const categoryData = await CategoryMatrix.findAll();

    const userReport = [];
    const questionReport = [];
    const categoryReport = [];

    for (const mr of mrDetails) {
      for (const doctor of mr.Doctors || []) {
        // console.log("Doctor:", doctor.doctorName);
        // console.log("QuizReportData:", doctor.QuizReportData);
        // for (const playedDetail of doctor.quizAnalysisData || []) {
        for (const playedDetail of doctor.QuizReportData || []) {
          // console.log("Played Detail:", playedDetail);
          const generateReport = {
            MrName: mr.USERNAME || "",
            MrCode: mr.MRID || "",
            MrEmail: mr.EMAIL || "",
            MrHq: mr.HQ || "",
            MrRegion: mr.REGION || "",
            MrZone: mr.ZONE || "",
            MrCreatedOn: moment(mr.DOJ).format("DD-MM-YYYY") || "",
            MrLastSync: mr.lastSync || "",
            MrTimeSpend: formatTime(mr.mrSpendTime || 0),
            DrName: doctor.doctorName || "",
            DrCode: doctor.scCode || "",
            DrEmail: doctor.email || "",
            Drspeciality: doctor.speciality || "",
            DrState: doctor.state || "",
            DrCity: doctor.city || "",
            DrPinCode: doctor.pincode || "",
            DrCreatedOn: moment(doctor.doc).format("DD-MM-YYYY") || "",
            DrPlayedQuizType: playedDetail.quizType,
            DrPlayedCategory: playedDetail.categoryName,
            DrPoints: playedDetail.TotalPoints,
            DrPlayedDate: playedDetail.doc || "",
            DrStartPlayTime: playedDetail.startTime || "",
            DrEndPlayTime: playedDetail.endTime || "",
            DrTimeSpend: formatTime(playedDetail.totalTime || 0),
          };
          userReport.push(generateReport);
        }
      }
    }

    for (const allQuestion of questionData) {
      const usage = allQuestion.usage || 0;
      const rightCount = allQuestion.correctFlag || 0;
      const accuracy = usage > 0 ? (rightCount / usage) * 100 : 0;

      questionReport.push({
        questionId: allQuestion.questionObjId || "",
        question: allQuestion.question || "",
        category: allQuestion.category || "",
        NoAttempted: usage,
        userPlayedCount: (allQuestion.playedDoctors || []).length,
        rightCount,
        accuracy: Math.round(accuracy) + "%",
      });
    }

    for (const allCategory of categoryData) {
      categoryReport.push({
        categoryObjId: allCategory.categoryObjId || "",
        categoryName: allCategory.name || "",
        categoryDescription: allCategory.description || "",
        categoryIsActive: allCategory.isActive || false,
        categoryUsage: allCategory.usage || "",
        userPlayedCount: (allCategory.playedDoctors || []).length,
      });
    }

    userReport.sort((a, b) => {
      const dateTimeA = new Date(
        `${a.DrPlayedDate}T${a.DrStartPlayTime || "00:00:00"}`
      );
      const dateTimeB = new Date(
        `${b.DrPlayedDate}T${b.DrStartPlayTime || "00:00:00"}`
      );

      return dateTimeB - dateTimeA;
    });

    res.status(201).json({ userReport, questionReport, categoryReport });
  } catch (err) {
    console.log(err);
    res
      .status(501)
      .send({ message: "Failed to load report..!!", success: false });
  }
};

const basedFetch = async (req, res) => {
  try {
    const ID = req.body.id;

    if (!ID) {
      return res.status(404).send({
        message: "ID not found..!!",
        success: false,
      });
    }

    // Check in TLM
    user = await Tlm.findOne({
      where: { TLMEmpID: ID },
      include: [
        {
          model: LoginLog,
          where: { tlmEmpID: ID },
          required: false,
          attributes: ["id", "timestamp", "cnt"],
        },
      ],
    });
    if (user) {
      return res.status(200).send({ model: "TLM", user, success: true });
    }

    // Check in FLM
    user = await Flm.findOne({
      where: { FLMEmpID: ID },
      include: [
        {
          model: LoginLogFlm,
          where: { flmEmpID: ID },
          required: false,
          attributes: ["id", "timestamp", "cnt"],
        },
      ],
    });
    if (user) {
      return res.status(200).send({ model: "FLM", user, success: true });
    }

    // Check in SLM
    user = await Slm.findOne({
      where: { SLMEmpID: ID },
      include: [
        {
          model: LoginLogSlm,
          as: "loginLogs",
          where: { slmEmpID: ID },
          required: false,
          attributes: ["id", "timestamp", "cnt"],
        },
      ],
    });
    if (user) {
      return res.status(200).send({ model: "SLM", user, success: true });
    }

    // Check in MR

    user = await Mr.findOne({
      where: { MRID: ID },
      include: [
        {
          model: LoginLogMr,
          as: "loginLogs",
          where: { MrId: ID },
          required: false,
          attributes: ["id", "timestamp", "cnt"],
        },
      ],
    });
    if (user) {
      return res.status(200).send({ model: "MR", user, success: true });
    }

    return res.status(404).send({
      message: "User not found in any model..!!",
      success: false,
    });
  } catch (err) {
    console.log(err);
    res.status(501).send({
      message: "Failed to fetch particular data based on ID..!!",
      success: false,
    });
  }
};

const questionsMigration = async () => {
  try {
    const response = await axios.get(`${process.env.BASE_URL}/api/questions`);
    const responseCategory = await axios.get(
      `${process.env.BASE_URL}/api/allcategories`
    );

    const questions = response.data;
    const categories = responseCategory.data;

    for (const question of questions) {
      const checkQuestion = await QuestionMatrix.findOne({
        where: { questionObjId: question.id },
      });

      if (!checkQuestion) {
        await QuestionMatrix.create({
          questionObjId: question.id,
          question: question.question,
          category: question.category,
          level: question.level,
        });
        console.log(`New question inserted`);
      } else {
        console.log(`Duplicate question skipped`);
      }
    }

    // Save categories
    for (const category of categories) {
      const checkCategory = await CategoryMatrix.findOne({
        where: { categoryObjId: category.id },
      });

      if (!checkCategory) {
        await CategoryMatrix.create({
          categoryObjId: category.id,
          name: category.name,
          description: category.description || "",
          // isActive: category.isActive === 'true' || category.isActive === true,
          isActive:
            category.isActive === true || category.isActive === "true"
              ? "true"
              : "false",
          usage: 0,
        });
        console.log(`New category inserted`);
      } else {
        console.log(`Duplicate category skipped`);
      }
    }
  } catch (error) {
    console.error(" Error in questionsMigration:", error);
  }
};

// cron.schedule('*/5 * * * * *', questionsMigration); // Every 5 seconds
// cron.schedule("0 */12 * * *", questionsMigration); // Every 12 hours
// cron.schedule("*/5 * * * * *", questionsMigration);

// Run once immediately on server start
// questionsMigration();

// Then schedule to run every 12 hours
cron.schedule("0 */12 * * *", questionsMigration);

const countDoctorsForAllMrsUnderAdmin = async (req, res) => {
  const { id: adminId } = req.params;

  try {
    const admin = await Admin.findOne({
      where: { AdminId: adminId },
      include: {
        model: Tlm,
        as: "Tlms",
        include: {
          model: Slm,
          as: "slms",
          include: {
            model: Flm,
            as: "flms",
            include: {
              model: Mr,
              as: "mrs",
              include: {
                model: Doctor,
                as: "Doctors",
                attributes: ["doctorName"],
              },
            },
          },
        },
      },
    });

    if (!admin) return res.status(404).json({ message: "Admin not found" });

    const allMrs = admin.Tlms.flatMap((t) => t.slms || [])
      .flatMap((s) => s.flms || [])
      .flatMap((f) => f.mrs || []);

    const report = await Promise.all(
      allMrs.map(async (mr) => {
        const doctorNames = mr.Doctors.map((d) => d.doctorName);
        const totalDoctors = doctorNames.length;

        const playedDoctors = await PlayedDoctorQuestion.count({
          distinct: true,
          col: "doctorName",
          where: {
            doctorName: doctorNames.length > 0 ? doctorNames : ["null"],
          },
        });

        return {
          MrCode: mr.MRID,
          MrName: mr.USERNAME,
          MrZone: mr.ZONE,
          MrRegion: mr.REGION,
          MrHq: mr.HQ,
          DoctorCount: totalDoctors,
          DoctorPlayedCount: playedDoctors,
        };
      })
    );

    res.status(200).json(report);
  } catch (error) {
    console.error("Error counting doctors:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const getAllUsersUnderAdmin = async (req, res) => {
  const { adminId } = req.params;
  try {
    const adminData = await Admin.findOne(
      { where: { AdminId: adminId } },
      {
        include: [
          {
            model: Tlm,
            as: "Tlms",
            include: [
              {
                model: Slm,
                as: "slms",
                include: [
                  {
                    model: Flm,
                    as: "flms",
                    include: [
                      {
                        model: Mr,
                        as: "mrs",
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      }
    );

    if (!adminData) {
      return res.status(404).json({ message: "Admin not found" });
    }
    return res.status(200).json(adminData);
  } catch (error) {
    console.error("error fetching hierarchy", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

// New: Flat users fetcher
function stripNested(obj, keysToRemove) {
  const clean = { ...obj };
  for (const key of keysToRemove) {
    delete clean[key];
  }
  return clean;
}

// const getAllUsersUnderAdminFlat = async (req, res) => {
//   const { adminId } = req.params;
//   try {
//     const adminData = await Admin.findByPk(adminId, {
//       include: [
//         {
//           model: Tlm,
//           as: "Tlms",
//           include: [
//             {
//               model: Slm,
//               as: "slms",
//               include: [
//                 {
//                   model: Flm,
//                   as: "flms",
//                   include: [
//                     {
//                       model: Mr,
//                       as: "mrs",
//                     },
//                   ],
//                 },
//               ],
//             },
//           ],
//         },
//       ],
//     });
//     if (!adminData) {
//       return res.status(404).json({ message: "Admin not found" });
//     }
//     const flatUsers = [];
//     // Use both AdminID and adminId for compatibility
//     const adminIdVal = adminData.AdminID || adminData.adminId;
//     const adminNameVal = adminData.name || adminData.AdminName || adminData.adminName;
//     for (const tlm of adminData.Tlms || []) {
//       flatUsers.push({
//         type: "TLM",
//         ...stripNested(tlm.dataValues, ["Slms"]),
//         adminId: adminIdVal,
//         adminName: adminNameVal
//       });
//       for (const slm of tlm.Slms || []) {
//         flatUsers.push({
//           type: "SLM",
//           ...stripNested(slm.dataValues, ["flms"]),
//           tlmId: tlm.TLMEmpID,
//           tlmName: tlm.TLMName
//         });
//         for (const flm of slm.flms || []) {
//           flatUsers.push({
//             type: "FLM",
//             ...stripNested(flm.dataValues, ["mrs"]),
//             slmId: slm.SLMEmpID,
//             slmName: slm.SLMName,
//             adminId: adminIdVal,
//             adminName: adminNameVal
//           });
//           for (const mr of flm.mrs || []) {
//             flatUsers.push({
//               type: "MR",
//               ...mr.dataValues,
//               flmId: flm.FLMEmpID,
//               flmName: flm.BDMName
//             });
//           }
//         }
//       }
//     }
//     return res.status(200).json(flatUsers);
//   } catch (error) {
//     console.error("error fetching flat users", error);
//     return res.status(500).json({ message: 'Internal server error' });
//   }
// };

// const getUserById = async (req, res) => {
//   const { id } = req.params;
//   try {
//     const [tlm, slm, flm, mr] = await Promise.all([
//       Tlm.findByPk(id),
//       Slm.findByPk(id),
//       Flm.findByPk(id),
//       Mr.findByPk(id)
//     ]);

//     if (tlm) {
//       return res.status(200).json({ role: "TLM", data: tlm })
//     } else if (slm) {
//       return res.status(200).json({ role: "SLM", data: slm })
//     } else if (flm) {
//       return res.status(200).json({ role: "FLM", data: flm })
//     } else if (mr) {
//       return res.status(200).json({ role: "MR", data: mr })
//     } else {
//       return res.status(404).json({ message: "User not found" })
//     }
//   } catch (error) {
//     console.error("error fetching user by Id", error)
//     return res.status(500).json({ message: 'Internal server error' });
//   }
// }

const getAllUsersUnderAdminFlat = async (req, res) => {
  const { adminId } = req.params;
  try {
    console.log(AdminTlm.rawAttributes);
    // Find all Tlms for this AdminId via the AdminTlm join table
    const adminTlms = await AdminTlm.findAll({
      where: { adminId }, // adminId is the business key
      attributes: ["adminId", "tlmId"],
      include: [
        {
          model: Tlm,
          as: "Tlms",
          include: [
            {
              model: Slm,
              as: "slms",
              include: [
                {
                  model: Flm,
                  as: "flms",
                  through: { attributes: [] }, // Fix for belongsToMany Slm-Flm
                  include: [
                    {
                      model: Mr,
                      as: "mrs",
                      through: { attributes: [] }, // Fix for belongsToMany Flm-Mr
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });
    // console.dir(adminTlms, { depth: 5 });
    //console.log('adminTlms:', JSON.stringify(adminTlms, null, 2));
    if (!adminTlms || adminTlms.length === 0) {
      return res.status(404).json({ message: "No users found for this Admin" });
    }

    // Lookup admin name from Admin table for correct manager name
    let adminName = null;
    // Always try to fetch the admin name for this adminId
    let adminIdForLookup =
      adminTlms.length > 0 && adminTlms[0].adminId
        ? adminTlms[0].adminId
        : adminId;
    let adminRec = null;
    if (adminIdForLookup) {
      adminRec = await Admin.findOne({ where: { AdminId: adminIdForLookup } });
      // console.log('DEBUG Admin record for adminId', adminIdForLookup, ':', adminRec);
      // if (adminRec) {
      //   console.log('DEBUG Admin fields:', {
      //     Name: adminRec.Name,
      //     AdminName: adminRec.AdminName,
      //     adminName: adminRec.adminName,
      //     name: adminRec.name
      //   });
      // }
    }
    adminName = adminRec
      ? adminRec.Name ||
        adminRec.AdminName ||
        adminRec.adminName ||
        adminRec.name
      : null;
    if (!adminName) {
      console.warn("Admin name not found for adminId:", adminIdForLookup);
    }
    const flatUsers = [];
    for (const adminTlm of adminTlms) {
      const tlm = adminTlm.Tlms;
      if (!tlm) continue;
      flatUsers.push({
        type: "TLM",
        ...stripNested(tlm.dataValues, ["slms"]),
        adminId,
        // Place adminName as the last property to guarantee presence
        adminName: adminName === undefined ? null : adminName,
      });
      for (const slm of tlm.slms || []) {
        flatUsers.push({
          type: "SLM",
          ...stripNested(slm.dataValues, ["flms"]),
          tlmId: tlm.TLMEmpID,
          tlmName: tlm.TLMName,
          adminId: adminTlm.adminId,
          adminName: adminName === undefined ? null : adminName,
        });
        for (const flm of slm.flms || []) {
          flatUsers.push({
            type: "FLM",
            ...stripNested(flm.dataValues, ["mrs"]),
            slmId: slm.SLMEmpID,
            slmName: slm.SLMName,
            adminId: adminTlm.adminId,
            adminName: adminName === undefined ? null : adminName,
          });
          for (const mr of flm.mrs || []) {
            flatUsers.push({
              type: "MR",
              ...mr.dataValues,
              flmId: flm.FLMEmpID,
              flmName: flm.BDMName,
            });
          }
        }
      }
    }
    return res.status(200).json(flatUsers);
  } catch (error) {
    console.error("error fetching flat users", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const getUserById = async (req, res) => {
  const { id, usertype } = req.params;
  if (!id || !usertype) {
    return res.status(400).json({ message: "ID and user type are required" });
  }
  const normalizedType = usertype.trim().toLowerCase();
  let Model,
    roleLabel,
    idField,
    include = [];

  if (normalizedType === "tlm") {
    Model = Tlm;
    roleLabel = "TLM";
    idField = "TLMEmpID";
    include = [
      {
        model: Admin,
        through: { attributes: [] },
        attributes: ["AdminId", "Name", "Gender", "MobileNumber"],
      },
    ];
  } else if (normalizedType === "slm") {
    Model = Slm;
    roleLabel = "SLM";
    idField = "SLMEmpID";
    include = [
      {
        model: Tlm,
        as: "tlm",
        attributes: ["TLMEmpID", "TLMName", "HQ", "ZONE"],
      },
    ];
  } else if (normalizedType === "flm") {
    Model = Flm;
    roleLabel = "FLM";
    idField = "FLMEmpID";
    include = [
      {
        model: Slm,
        as: "slms",
        through: { attributes: [] },
        attributes: ["SLMEmpID", "SLMName", "HQ", "REGION", "ZONE"],
        include: [
          {
            model: Tlm,
            as: "tlm",
            attributes: ["TLMEmpID", "TLMName", "HQ", "ZONE"],
            // include: [
            //   {
            //     model: Admin,
            //     through: { attributes: [] },
            //     attributes: ["AdminId", "Name", "Gender", "MobileNumber"],
            //   },
            // ],
          },
        ],
      },
    ];
  } else if (normalizedType === "mr") {
    Model = Mr;
    roleLabel = "MR";
    idField = "MRID";
    include = [
      {
        model: Flm,
        as: "flms",
        through: { attributes: [] },
        attributes: ["FLMEmpID", "BDMName", "HQ", "REGION", "ZONE"],
        include: [
          {
            model: Slm,
            as: "slms",
            through: { attributes: [] },
            attributes: ["SLMEmpID", "SLMName", "HQ", "REGION", "ZONE"],
            include: [
              {
                model: Tlm,
                as: "tlm",
                attributes: ["TLMEmpID", "TLMName", "HQ", "ZONE"],
                include: [
                  {
                    model: Admin,
                    through: { attributes: [] },
                    attributes: ["AdminId", "Name", "Gender", "MobileNumber"],
                  },
                ],
              },
            ],
          },
        ],
      },
    ];
  } else {
    return res.status(400).json({ message: "Invalid user type" });
  }
  try {
    const userInstance = await Model.findOne({
      where: { [idField]: id },
      include,
    });
    if (userInstance) {
      const user = userInstance.get({ plain: true });

      // // Remove parent association from data
      // if (normalizedType === "tlm") {
      //   delete user.Admins;
      // } else if (normalizedType === "slm") {
      //   delete user.tlm;
      // } else if (normalizedType === "flm") {
      //   delete user.slms;
      // } else if (normalizedType === "mr") {
      //   delete user.flms;
      // }
      // // Extract parent info
      // let parent = null;
      // if (
      //   normalizedType === "tlm" &&
      //   userInstance.Admins &&
      //   userInstance.Admins.length > 0
      // ) {
      //   parent = userInstance.Admins[0];
      // } else if (normalizedType === "slm" && userInstance.tlm) {
      //   parent = userInstance.tlm;
      // } else if (
      //   normalizedType === "flm" &&
      //   userInstance.slms &&
      //   userInstance.slms.length > 0
      // ) {
      //   parent = userInstance.slms[0];
      // } else if (
      //   normalizedType === "mr" &&
      //   userInstance.flms &&
      //   userInstance.flms.length > 0
      // ) {
      //   parent = userInstance.flms[0];
      // }

      // Build hierarchy chain
      let hierarchy = {};
      if (normalizedType === "mr" && user.flms && user.flms.length > 0) {
        const flm = user.flms[0];
        hierarchy.flm = flm;
        if (flm.slms && flm.slms.length > 0) {
          const slm = flm.slms[0];
          hierarchy.flm.slm = slm;
          if (slm.tlm) {
            hierarchy.flm.slm.tlm = slm.tlm;
            if (slm.tlm.Admins && slm.tlm.Admins.length > 0) {
              hierarchy.flm.slm.tlm.admin = slm.tlm.Admins[0];
            }
          }
        }
      } else if (
        normalizedType === "flm" &&
        user.slms &&
        user.slms.length > 0
      ) {
        const slm = user.slms[0];
        hierarchy.slm = slm;
        if (slm.tlm) {
          hierarchy.slm.tlm = slm.tlm;
          if (slm.tlm.Admins && slm.tlm.Admins.length > 0) {
            hierarchy.slm.tlm.admin = slm.tlm.Admins[0];
          }
        }
      } else if (normalizedType === "slm" && user.tlm) {
        hierarchy.tlm = user.tlm;
        if (user.tlm.Admins && user.tlm.Admins.length > 0) {
          hierarchy.tlm.admin = user.tlm.Admins[0];
        }
      } else if (
        normalizedType === "tlm" &&
        user.Admins &&
        user.Admins.length > 0
      ) {
        hierarchy.admin = user.Admins[0];
      }
      // Remove redundant slms array from flm in hierarchy if present
      if (hierarchy.flm && hierarchy.flm.slms) delete hierarchy.flm.slms;
      // Remove parent association arrays from data
      if (user.flms) delete user.flms;
      if (user.slms) delete user.slms;
      if (user.tlm) delete user.tlm;
      if (user.Admins) delete user.Admins;
      return res.status(200).json({ role: roleLabel, data: user, hierarchy });
    } else {
      return res
        .status(404)
        .json({ message: "User not found with the selected role and ID" });
    }
  } catch (error) {
    console.error("error fetching user by Id", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const { sequelize } = require("../models");

const updateUserById = async (req, res) => {
  const { id } = req.params;
  const updateData = { ...req.body };

  // Ensure HQ is uppercase if present
  if (updateData.HQ && typeof updateData.HQ === "string") {
    updateData.HQ = updateData.HQ.toUpperCase();
  }

  // Models, join tables, and required fields
  const models = [
    {
      name: "Tlm",
      model: Tlm,
      businessKey: "TLMEmpID",
      parentKey: "adminId",
      joinModel: AdminTlm,
      joinFields: { parent: "adminId", self: "tlmId" },
      requiredFields: ["TLMEmpID", "TLMName", "HQ", "ZONE"],
    },
    {
      name: "Slm",
      model: Slm,
      businessKey: "SLMEmpID",
      parentKey: "tlmId",
      joinModel: TlmSlm,
      joinFields: { parent: "tlmId", self: "slmId" },
      requiredFields: ["SLMEmpID", "SLMName", "HQ", "REGION", "ZONE"],
    },
    {
      name: "Flm",
      model: Flm,
      businessKey: "FLMEmpID",
      parentKey: "slmId",
      joinModel: SlmFlm,
      joinFields: { parent: "slmId", self: "flmId" },
      requiredFields: ["FLMEmpID", "BDMName", "HQ", "REGION", "ZONE"],
    },
    {
      name: "Mr",
      model: Mr,
      businessKey: "MRID",
      parentKey: "flmId",
      joinModel: FlmMr,
      joinFields: { parent: "FLMEmpID", self: "MRID" },
      requiredFields: ["MRID", "USERNAME", "HQ", "REGION", "ZONE"],
    },
  ];

  try {
    for (const {
      name,
      model,
      parentKey,
      joinModel,
      joinFields,
      requiredFields,
      businessKey,
    } of models) {
      // Start a transaction for each attempt
      console.log(
        `[updateUserById] Starting transaction for ${name} (${id}) at`,
        new Date().toISOString()
      );
      const t = await sequelize.transaction();
      try {
        const user = await model.findOne({
          where: { [businessKey]: id },
          transaction: t,
        });
        // const user = await model.findByPk(id);
        if (user) {
          // Validate required fields
          const missingFields = requiredFields.filter(
            (field) =>
              !(field in updateData) ||
              updateData[field] === undefined ||
              updateData[field] === null ||
              updateData[field] === ""
          );
          if (missingFields.length > 0) {
            return res.status(400).json({
              message: `Missing required fields: ${missingFields.join(", ")}`,
            });
          }
        } else {
          await t.rollback();
          console.log(
            `[updateUserById] Transaction rolled back for ${name} (${id}) at`,
            new Date().toISOString(),
            "because user not found."
          );
          continue;
        }

        // --- Extract old values BEFORE updating ---
        const nameFieldMap = {
          Tlm: "TLMName",
          Slm: "SLMName",
          Flm: "BDMName",
          Mr: "USERNAME",
        };
        const empidFieldMap = {
          Tlm: "TLMEmpID",
          Slm: "SLMEmpID",
          Flm: "FLMEmpID",
          Mr: "MRID",
        };

        const updatedFields = [];

        const nameField = nameFieldMap[name];
        const empidField = empidFieldMap[name];

        // --- Clone user data BEFORE updating to guarantee correct old values ---
        const oldUser = user.get({ plain: true });
        const oldEmpid = empidField ? oldUser[empidField] : null;
        // const oldUsername = nameField ? oldUser[nameField] : null;
        const fullOldUsername = nameField ? oldUser[nameField] : null; // for metadata (always set)
        let oldUsername = null;

        if (
          nameField &&
          updateData[nameField] &&
          updateData[nameField] !== oldUser[nameField]
        ) {
          updatedFields.push("name");
          oldUsername = oldUser[nameField]; // only set if name changed
        }

        // const oldPassword = passwordField ? oldUser[passwordField] : null;
        const oldHQ = oldUser.HQ || null;
        const oldRegion = oldUser.REGION || null;
        const oldZone = oldUser.ZONE || null;
        const oldManagerId = parentKey ? oldUser[parentKey] || null : null;
        const oldIdForLog = id;

        // Update password if provided
        if (typeof updateData.Password !== "undefined") {
          user.Password = updateData.Password;
        }
        // Check if the business key (id) is being updated
        let newId = id;
        if (updateData[businessKey] && updateData[businessKey] !== id) {
          // Only update the business key on the main user table (flms).
          // ON UPDATE CASCADE will update all referencing/child tables automatically.
          // Ensure HQ is always uppercase before update
          if (updateData.HQ && typeof updateData.HQ === "string") {
            updateData.HQ = updateData.HQ.toUpperCase();
          }
          const updateObj = {
            ...updateData,
            [businessKey]: updateData[businessKey],
          };
          if (updateObj.HQ && typeof updateObj.HQ === "string") {
            updateObj.HQ = updateObj.HQ.toUpperCase();
          }
          await user.update(updateObj, { transaction: t });

          // If parentId is also being changed, update association as before
          if (
            joinModel &&
            joinFields &&
            typeof updateData.parentId !== "undefined"
          ) {
            // Remove old association(s) for newId (shouldn't exist, but safe)
            await joinModel.destroy({
              where: { [joinFields.self]: updateData[businessKey] },
              transaction: t,
            });
            // Create new association
            const joinPayload = {};
            joinPayload[joinFields.parent] = updateData.parentId;
            joinPayload[joinFields.self] = newId;
            await joinModel.create(joinPayload, { transaction: t });
          }
        } else {
          // Ensure HQ is always uppercase before update
          if (updateData.HQ && typeof updateData.HQ === "string") {
            updateData.HQ = updateData.HQ.toUpperCase();
          }
          await user.update(updateData, { transaction: t });

          // If parentId is provided, update association
          if (typeof updateData.parentId !== "undefined") {
            if (joinModel && joinFields) {
              await joinModel.destroy({
                where: { [joinFields.self]: id },
                transaction: t,
              });
              // Create new association
              const joinPayload = {};
              joinPayload[joinFields.parent] = updateData.parentId;
              joinPayload[joinFields.self] = id;
              await joinModel.create(joinPayload, { transaction: t });
            } else if (parentKey) {
              // Direct FK association
              user[parentKey] = updateData.parentId;
              await user.save({ transaction: t });
            }
          }
        }

        // --- Perform update ---
        await user.update(updateData, { transaction: t });

        // Refetch to get updated values
        const updatedUser = await model.findOne({
          where: { [businessKey]: updateData[businessKey] || id },
          transaction: t,
        });

        // New values
        const newEmpid = empidField ? updatedUser[empidField] : null;
        const newUsername = nameField ? updatedUser[nameField] : null;
        // const newPassword = passwordField ? updatedUser[passwordField] : null;
        const newHQ = updatedUser.HQ || null;
        const newRegion = updatedUser.REGION || null;
        const newZone = updatedUser.ZONE || null;
        const newManagerId = parentKey ? updatedUser[parentKey] || null : null;
        const newIdForLog = updateData[businessKey] || id;

        // Track changes manually
        if (
          nameField &&
          updateData[nameField] &&
          updateData[nameField] !== oldUser[nameField]
        ) {
          updatedFields.push("name");
          oldUsername = oldUser[nameField];
        }

        if (updateData[businessKey] && updateData[businessKey] !== id) {
          updatedFields.push("id");
        }

        if (
          (updateData.HQ && updateData.HQ !== oldHQ) ||
          (updateData.REGION && updateData.REGION !== oldRegion) ||
          (updateData.ZONE && updateData.ZONE !== oldZone)
        ) {
          updatedFields.push("location");
        }

        // Now build action string
        const action =
          updatedFields.length > 0
            ? `replaced with ${updatedFields.join(", ")}`
            : "replaced with";

        // Only include the specified fields in the response metadata, with dynamic keys for empid and username
        let empid, username;
        switch (name) {
          case "Tlm":
            empid = updatedUser?.TLMEmpID || updateData.TLMEmpID;
            username = updatedUser?.TLMName || updateData.TLMName;
            break;
          case "Slm":
            empid = updatedUser?.SLMEmpID || updateData.SLMEmpID;
            username = updatedUser?.SLMName || updateData.SLMName;
            break;
          case "Flm":
            empid = updatedUser?.FLMEmpID || updateData.FLMEmpID;
            username = updatedUser?.BDMName || updateData.BDMName;
            break;
          case "Mr":
            empid = updatedUser?.MRID || updateData.MRID;
            username = updatedUser?.USERNAME || updateData.USERNAME;
            break;
          default:
            empid = null;
            username = null;
        }

        const filteredUser = {
          empid,
          username,
          // [passwordKey]: passwordValue,
          hq: updatedUser?.HQ || updateData.HQ,
          region: updatedUser?.REGION || updateData.REGION,
          zone: updatedUser?.ZONE || updateData.ZONE,
        };

        try {
          // --- Write audit log ---
          await UserReplacementLog.create({
            action,
            userId: newIdForLog,
            createdBy: req.body.adminId || req.query.adminId || "admin",

            oldId: oldIdForLog,
            newId: newIdForLog,
            // oldEmpid,
            // newEmpid,
            oldUsername,
            // newUsername,
            // oldPassword,
            // newPassword,
            oldHQ,
            newHQ,
            oldRegion,
            newRegion,
            oldZone,
            newZone,
            oldManagerId,
            newManagerId,
            metadata: JSON.stringify({
              old: {
                empid: oldEmpid,
                username: fullOldUsername,
                // password: oldPassword,
                hq: oldHQ,
                region: oldRegion,
                zone: oldZone,
                // managerId: oldManagerId,
              },
              new: {
                empid: newEmpid,
                username: newUsername,
                // password: newPassword,
                hq: newHQ,
                region: newRegion,
                zone: newZone,
                // managerId: newManagerId,
              },
              // timestamp: moment().format(),
              // model: name,
            }),
          });
        } catch (logErr) {
          console.error("Failed to create update log:", logErr);
        }

        await t.commit();
        // console.log(`[updateUserById] Transaction committed for ${name} (${id}) at`, new Date().toISOString());

        return res.status(200).json({
          message: `${name} updated successfully`,
          metadata: filteredUser,
        });
      } catch (err) {
        if (t.finished !== "commit") {
          await t.rollback();
          // console.error(`[updateUserById] Transaction rolled back for ${name} (${id}) at`, new Date().toISOString(), '\nError:', err);
        }
        // console.error("[updateUserById] Full error object:", err); // Log the full error object for debugging
        if (err.name === "SequelizeUniqueConstraintError") {
          const field = err.errors && err.errors[0] && err.errors[0].path;
          const value = err.errors && err.errors[0] && err.errors[0].value;
          return res.status(409).json({
            message: `User with this ${field || "ID"} (${
              value || ""
            }) already exists.`,
          });
        }
        if (err.name === "SequelizeForeignKeyConstraintError") {
          return res.status(409).json({
            message:
              "Update failed due to foreign key constraint. Please update or remove dependent associations first.",
          });
        }
        console.error("Update error:", err);
        return res.status(500).json({ message: "Internal server error" });
      }
    }

    return res.status(404).json({ message: `User with ID ${id} not found.` });
  } catch (error) {
    console.error("Update error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

// const addUser = async(req,res) =>{
// try{
//   const {usertype, ...userData} = req.body;

//   if(!usertype){
//     return res.status(400).json({message:"User type is required"})
//   }

//   const normalizedType = usertype.trim().toLowerCase();
//   let Model;

//     if (normalizedType === "tlm") Model = Tlm;
//     else if (normalizedType === "slm") Model = Slm;
//     else if (normalizedType === "flm") Model = Flm;
//     else if (normalizedType === "mr") Model = Mr;
//     else return res.status(400).json({ error: "Invalid user type" });

//     // Get list of allowed fields for that model
//     const modelAttributes = Object.keys(Model.rawAttributes);

//     // Filter out only fields that match model columns
//     const validData = {};
//     for (const key in userData) {
//       if (modelAttributes.includes(key)) {
//         validData[key] = userData[key];
//       }
//     }

//     const user = await Model.create(validData);

//     return res.status(201).json({ message: "User created", user });

// }catch(error){
//   console.error("Error adding user:", error);
//     return res.status(500).json({ error: error.message });
// }
// }

//working
// const addUser = async (req, res) => {
//   try {
//     const { usertype, parentId, ...userData } = req.body;
//     if (!usertype) {
//       return res.status(400).json({ message: "User type is required" });
//     }
//     const normalizedType = usertype.trim().toLowerCase();
//     const models = require("../models");
//     let Model, joinModel, joinData = {};
//     let requiredFields = [], idField, nameField, parentField;

//     if (normalizedType === "tlm") {
//       Model = models.Tlm;
//       joinModel = models.AdminTlm;
//       requiredFields = ["TLMEmpID", "TLMName", "Password", "HQ", "ZONE"];
//       idField = "TLMEmpID";
//       nameField = "TLMName";
//       parentField = "adminId";
//       if (!parentId) return res.status(400).json({ message: "adminId (parentId) is required for TLM" });
//       userData[parentField] = parentId;
//     } else if (normalizedType === "slm") {
//       Model = models.Slm;
//       joinModel = models.TlmSlm;
//       requiredFields = ["SLMEmpID", "SLMName", "Password", "HQ", "REGION", "ZONE"];
//       idField = "SLMEmpID";
//       nameField = "SLMName";
//       parentField = "tlmId";
//       if (!parentId) return res.status(400).json({ message: "tlmId (parentId) is required for SLM" });
//       userData[parentField] = parentId;
//     } else if (normalizedType === "flm") {
//       Model = models.Flm;
//       joinModel = models.SlmFlm;
//       requiredFields = ["FLMEmpID", "BDMName", "Password", "HQ", "REGION", "ZONE"];
//       idField = "FLMEmpID";
//       nameField = "BDMName";
//       parentField = "slmId";
//       if (!parentId) return res.status(400).json({ message: "slmId (parentId) is required for FLM" });
//       userData[parentField] = parentId;
//     } else if (normalizedType === "mr") {
//       Model = models.Mr;
//       joinModel = models.FlmMr;
//       requiredFields = ["MRID", "MRName", "Password", "HQ", "REGION", "ZONE"];
//       idField = "MRID";
//       nameField = "MRName";
//       parentField = "flmId";
//       if (!parentId) return res.status(400).json({ message: "flmId (parentId) is required for MR" });
//       userData[parentField] = parentId;
//     } else {
//       return res.status(400).json({ error: "Invalid user type" });
//     }

//     // Validate required fields
//     const missingFields = requiredFields.filter(field =>
//       !(field in userData) || userData[field] === undefined || userData[field] === null || userData[field] === ""
//     );
//     if (missingFields.length > 0) {
//       return res.status(400).json({ message: `Missing required fields: ${missingFields.join(", ")}` });
//     }

//     // Only use valid model fields for creation
//     const modelAttributes = Object.keys(Model.rawAttributes);
//     const validData = {};
//     for (const key in userData) {
//       if (modelAttributes.includes(key)) {
//         validData[key] = userData[key];
//       }
//     }

//     // Create user with parentId set
//     const user = await Model.create(validData);

//     // Create association if joinModel exists
//     let association = null;
//     if (joinModel && joinModel.create) {
//       if (normalizedType === "tlm") {
//         joinData = { adminId: parentId, tlmId: user[idField] };
//       } else if (normalizedType === "slm") {
//         joinData = { tlmId: parentId, slmId: user[idField] };
//       } else if (normalizedType === "flm") {
//         joinData = { slmId: parentId, flmId: user[idField] };
//       } else if (normalizedType === "mr") {
//         joinData = { FLMEmpID: parentId, MRID: user[idField] };
//       }
//       association = await joinModel.create(joinData);
//     }

//     return res.status(201).json({ message: "User created and associated", user, association });
//   } catch (error) {
//     console.error("Error adding user with association:", error);
//     return res.status(500).json({ error: error.message });
//   }
// };

const addUser = async (req, res) => {
  try {
    const { usertype, parentId, ...userData } = req.body;
    if (!usertype) {
      return res.status(400).json({ message: "User type is required" });
    }
    const normalizedType = usertype.trim().toLowerCase();
    const models = require("../models");
    let Model,
      joinModel,
      joinData = {};
    let requiredFields = [],
      idField,
      nameField,
      parentField;
    let adminId;

    if (normalizedType === "tlm") {
      Model = models.Tlm;
      joinModel = models.AdminTlm;
      requiredFields = ["TLMEmpID", "TLMName", "Password", "HQ", "ZONE"];
      idField = "TLMEmpID";
      nameField = "TLMName";
      parentField = "adminId";
      // Extract adminId from JWT token for TLM creation
      // let adminId;
      const authHeader =
        req.headers["authorization"] || req.headers["Authorization"];
      if (authHeader && authHeader.startsWith("Bearer ")) {
        try {
          const token = authHeader.split(" ")[1];
          const decoded = jwt.verify(token, process.env.SECRET);
          // adminId = decoded.id;
          adminId = decoded.adminId || decoded.id;
          console.log("Decoded JWT:", decoded);
          console.log("adminId used for association:", adminId);
        } catch (err) {
          return res.status(401).json({ message: "Invalid or expired token" });
        }
      } else {
        return res
          .status(401)
          .json({ message: "Authorization token required" });
      }
      // Defensive check for adminId
      if (!adminId) {
        return res
          .status(401)
          .json({ message: "adminId could not be determined from token" });
      }
      // Use adminId for association later
    } else if (normalizedType === "slm") {
      Model = models.Slm;
      joinModel = models.TlmSlm;
      requiredFields = [
        "SLMEmpID",
        "SLMName",
        "Password",
        "HQ",
        "REGION",
        "ZONE",
      ];
      idField = "SLMEmpID";
      nameField = "SLMName";
      parentField = "tlmId";
      if (!parentId)
        return res
          .status(400)
          .json({ message: "tlmId (parentId) is required for SLM" });
      userData[parentField] = parentId;
    } else if (normalizedType === "flm") {
      Model = models.Flm;
      joinModel = models.SlmFlm;
      requiredFields = [
        "FLMEmpID",
        "BDMName",
        "Password",
        "HQ",
        "REGION",
        "ZONE",
      ];
      idField = "FLMEmpID";
      nameField = "BDMName";
      parentField = "slmId";
      if (!parentId)
        return res
          .status(400)
          .json({ message: "slmId (parentId) is required for FLM" });
      userData[parentField] = parentId;
    } else if (normalizedType === "mr") {
      Model = models.Mr;
      joinModel = models.FlmMr;
      requiredFields = ["MRID", "USERNAME", "PASSWORD", "HQ", "REGION", "ZONE"];
      idField = "MRID";
      nameField = "USERNAME";
      parentField = "flmId";
      if (!parentId)
        return res
          .status(400)
          .json({ message: "flmId (parentId) is required for MR" });
      userData[parentField] = parentId;
      // Set default values for MR
      userData.BUSINESSUNIT = "SOLARES";
      userData.ROLE = "MR";
    } else {
      return res.status(400).json({ error: "Invalid user type" });
    }

    // Validate required fields
    const missingFields = requiredFields.filter(
      (field) =>
        !(field in userData) ||
        userData[field] === undefined ||
        userData[field] === null ||
        userData[field] === ""
    );
    if (missingFields.length > 0) {
      return res.status(400).json({
        message: `Missing required fields: ${missingFields.join(", ")}`,
      });
    }

    // Only use valid model fields for creation
    const modelAttributes = Object.keys(Model.rawAttributes);
    const validData = {};
    for (const key in userData) {
      if (modelAttributes.includes(key)) {
        // Always store HQ as uppercase
        if (key === "HQ" && typeof userData[key] === "string") {
          validData[key] = userData[key].toUpperCase();
        } else {
          validData[key] = userData[key];
        }
      }
    }

    const existingUser = await Model.findOne({
      where: { [idField]: userData[idField] },
    });
    if (existingUser) {
      return res
        .status(409)
        .json({ message: "User with this Id already exists" });
    }

    // Create user with parentId set
    const user = await Model.create(validData);

    // Create association if joinModel exists
    let association = null;
    if (joinModel && joinModel.create) {
      try {
        if (normalizedType === "tlm") {
          if (!adminId) {
            yes;
            await user.destroy();
            return res
              .status(500)
              .json({ error: "adminId missing at association time" });
          }
          joinData = { adminId: adminId, tlmId: user[idField] };
          console.log("adminId used for association (TLM):", adminId);
        } else if (normalizedType === "slm") {
          joinData = { tlmId: parentId, slmId: user[idField] };
        } else if (normalizedType === "flm") {
          joinData = { slmId: parentId, flmId: user[idField] };
        } else if (normalizedType === "mr") {
          joinData = { FLMEmpID: parentId, MRID: user[idField] };
        }
        // console.log("Decoded JWT:", decoded);
        console.log("adminId used for association:", adminId);
        association = await joinModel.create(joinData);
      } catch (assocErr) {
        // If association fails, delete the user and return error
        await user.destroy();
        if (assocErr.name === "SequelizeUniqueConstraintError") {
          const field =
            assocErr.errors && assocErr.errors[0] && assocErr.errors[0].path;
          const value =
            assocErr.errors && assocErr.errors[0] && assocErr.errors[0].value;
          return res.status(409).json({
            message: `User Creation failed. User with this ${field || "ID"} (${
              value || ""
            }) already exists.`,
          });
        }
        return res.status(500).json({
          error: "User association failed, user rolled back.",
          details: assocErr.message,
        });
      }
    }

    return res
      .status(201)
      .json({ message: "User created and associated", user, association });
  } catch (error) {
    console.error("Error adding user with association:", error);
    return res.status(500).json({ error: error.message });
  }
};

const deleteUser = async (req, res) => {
  try {
    const { id, usertype } = req.params;

    if (!id || !usertype) {
      return res.status(400).json({ message: "ID and user type are required" });
    }

    const normalizedType = usertype.trim().toLowerCase();
    const models = require("../models");
    let Model,
      idField,
      joinModel,
      joinWhere = {};

    if (normalizedType === "tlm") {
      Model = models.Tlm;
      idField = "TLMEmpID";
      joinModel = models.AdminTlm;
      joinWhere = { tlmId: id };
    } else if (normalizedType === "slm") {
      Model = models.Slm;
      idField = "SLMEmpID";
      joinModel = models.TlmSlm;
      joinWhere = { slmId: id };
    } else if (normalizedType === "flm") {
      Model = models.Flm;
      idField = "FLMEmpID";
      joinModel = models.SlmFlm;
      joinWhere = { flmId: id };
    } else if (normalizedType === "mr") {
      Model = models.Mr;
      idField = "MRID";
      joinModel = models.FlmMr;
      joinWhere = { MRID: id };
    } else {
      return res.status(400).json({ error: "Invalid user type" });
    }

    // const user = await Model.findByPk(id);
    const user = await Model.findOne({ where: { [idField]: id } });
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (joinModel && Object.keys(joinWhere).length > 0) {
      await joinModel.destroy({ where: joinWhere });
    }

    await Model.destroy({ where: { [idField]: id } });
    return res.status(200).json({ message: "User and association deleted" });
  } catch (error) {
    console.error("Error deleting user and association:", error);
    return res.status(500).json({ error: error.message });
  }
};

const deleteUserById = async (req, res) => {
  const { id } = req.params;

  const models = [
    { model: Tlm, key: "TLMEmpID" },
    { model: Slm, key: "SLMEmpID" },
    { model: Flm, key: "FLMEmpID" },
    { model: Mr, key: "MRID" },
  ];

  try {
    for (const { model, key } of models) {
      // const user = await model.findByPk(id);
      const user = await model.findOne({ where: { [key]: id } });
      if (user) {
        await user.destroy();
        return res
          .status(200)
          .json({ message: `User ${id} deleted from ${model.name}` });
      }
    }

    return res.status(404).json({ error: "User not found in any model" });
  } catch (error) {
    console.error("Delete error:", error);
  }
};

const handleLateralShift = async (req, res, adminId) => {
  const { userId, role, targetEmpId } = req.body;
  if (!userId || !role || !targetEmpId) {
    return res
      .status(400)
      .json({ error: "Missing userId, role, or targetEmpId" });
  }

  // Role mappings
  const roleMap = {
    mr: {
      model: Mr,
      key: "MRID",
      nameField: "USERNAME",
      join: FlmMr,
      joinKey: "MRID",
    },
    flm: {
      model: Flm,
      key: "FLMEmpID",
      nameField: "BDMName",
      join: SlmFlm,
      joinKey: "FLMEmpID",
    },
    slm: {
      model: Slm,
      key: "SLMEmpID",
      nameField: "SLMName",
      join: TlmSlm,
      joinKey: "SLMEmpID",
    },
    tlm: {
      model: Tlm,
      key: "TLMEmpID",
      nameField: "TLMName",
      join: AdminTlm,
      joinKey: "TLMEmpID",
    },
  };
  const r = roleMap[role.toLowerCase()];
  if (!r) return res.status(400).json({ error: "Invalid role" });

  try {
    let user1, targetUser, user1Name, newVacantId;
    await sequelize.transaction(async (t) => {
      // 1. Check if target position is vacant
      targetUser = await r.model.findOne({
        where: { [r.key]: targetEmpId },
        transaction: t,
      });
      // Explicit check for not-found (cross-role or bad ID)
      if (!targetUser) {
        throw new Error(
          "Target user not found for the given role. Lateral shift is only allowed between users of the same role."
        );
      }
      const isVacant =
        targetEmpId.startsWith("vacant_") ||
        targetUser[r.nameField] === null ||
        (typeof targetUser[r.nameField] === "string" &&
          targetUser[r.nameField].toLowerCase() === "vacant");
      if (!isVacant) {
        throw new Error("Position is filled, cannot shift the user.");
      }

      // 2. Get user1's current details
      user1 = await r.model.findOne({
        where: { [r.key]: userId },
        transaction: t,
      });
      if (!user1) throw new Error("User not found");
      user1Name = user1[r.nameField];

      // --- Explicit role check: prevent lateral shift across different roles ---
      // If either user1 or targetUser has a ROLE or role field, compare them
      const user1Role = (user1.ROLE || user1.role || role)
        .toString()
        .toLowerCase();
      const targetRole = (targetUser.ROLE || targetUser.role || role)
        .toString()
        .toLowerCase();
      if (user1Role !== targetRole) {
        throw new Error(
          "Lateral shift is only allowed between users of the same role."
        );
      }
      // Generate new vacant id for user1's previous position
      newVacantId = `${userId}_vacant_${role.toLowerCase()}_${uuidv4().slice(
        0,
        5
      )}`;

      // --- Use temp id swap to avoid unique constraint error for ALL roles ---
      const tempId = `temp_swap_${uuidv4().slice(0, 6)}`;
      // 1. Move user1 to temp id
      await r.model.update(
        { [r.key]: tempId },
        { where: { [r.key]: userId }, transaction: t }
      );
      if (r.join) {
        await r.join.update(
          { [r.joinKey]: tempId },
          { where: { [r.joinKey]: userId }, transaction: t }
        );
      }
      // 2. Move vacant to user1's empid and name
      await r.model.update(
        { [r.key]: userId, [r.nameField]: user1Name },
        { where: { [r.key]: targetEmpId }, transaction: t }
      );
      if (r.join) {
        await r.join.update(
          { [r.joinKey]: userId },
          { where: { [r.joinKey]: targetEmpId }, transaction: t }
        );
      }
      // 3. Move temp id to new vacant id and null name
      await r.model.update(
        { [r.key]: newVacantId, [r.nameField]: "Vacant" },
        { where: { [r.key]: tempId }, transaction: t }
      );
      if (r.join) {
        await r.join.update(
          { [r.joinKey]: newVacantId },
          { where: { [r.joinKey]: tempId }, transaction: t }
        );
      }

      // 5. Fetch updated records for accurate logging
      // After all updates, user1 is now at targetEmpId, and newVacantId is the new vacant position
      const shiftedUser = await r.model.findOne({
        where: { [r.key]: userId },
        transaction: t,
      });
      const vacantRecord = await r.model.findOne({
        where: { [r.key]: newVacantId },
        transaction: t,
      });

      let lateralShiftLog = null,
        vacancyLog = null;
      try {
        // console.log("DEBUG: before lateral_shift log");
        lateralShiftLog = await UserReplacementLog.create(
          {
            createdBy: adminId,
            userId: userId,
            replacesUserId: targetEmpId,
            action: "Lateral shift",
            oldId: targetEmpId,
            newId: userId,
            oldRole: role.toUpperCase(),
            newRole: role.toUpperCase(),
            note: `User ${userId} shifted laterally, replacing ${targetEmpId}.`,
            oldHQ: user1.HQ || user1.Hq || null,
            oldRegion: user1.REGION || user1.Region || null,
            oldZone: user1.ZONE || user1.Zone || null,
            oldManagerId:
              user1.flmId ||
              user1.slmId ||
              user1.tlmId ||
              user1.adminId ||
              null,
            oldUsername: user1[r.nameField] || null,
            oldPassword: user1.Password || user1.PASSWORD || null,
            newHQ: targetUser.HQ || targetUser.Hq || null,
            newRegion: targetUser.REGION || targetUser.Region || null,
            newZone: targetUser.ZONE || targetUser.Zone || null,
            newManagerId:
              targetUser.flmId ||
              targetUser.slmId ||
              targetUser.tlmId ||
              targetUser.adminId ||
              null,
            newUsername: targetUser[r.nameField] || null,
            newPassword: targetUser.Password || targetUser.PASSWORD || null,
            metadata: JSON.stringify({
              userId: userId,
              replaced: targetEmpId,
              vacated: newVacantId,
            }),
          },
          { transaction: t }
        );
        // console.log('DEBUG: after lateral_shift log', lateralShiftLog && lateralShiftLog.id);

        // console.log('DEBUG: before vacancy_created log');
        vacancyLog = await UserReplacementLog.create(
          {
            createdBy: adminId,
            userId: userId,
            replacesUserId: null,
            action: "Vacancy created (Shifted)",
            oldId: userId,
            newId: newVacantId,
            oldRole: role.toUpperCase(),
            newRole: null,
            note: `Position ${userId} vacated due to lateral shift to ${targetEmpId}.`,
            oldHQ: vacantRecord
              ? vacantRecord.HQ || vacantRecord.Hq || null
              : null,
            oldRegion: vacantRecord
              ? vacantRecord.REGION || vacantRecord.Region || null
              : null,
            oldZone: vacantRecord
              ? vacantRecord.ZONE || vacantRecord.Zone || null
              : null,
            oldManagerId: vacantRecord
              ? vacantRecord.flmId ||
                vacantRecord.slmId ||
                vacantRecord.tlmId ||
                vacantRecord.adminId ||
                null
              : null,
            oldUsername: null,
            oldPassword: null,
            newHQ: null,
            newRegion: null,
            newZone: null,
            newManagerId: null,
            newUsername: null,
            newPassword: null,
            metadata: JSON.stringify({
              PrevId: userId,
              NewVacantId: newVacantId,
              ShiftedTo: targetEmpId,
            }),
          },
          { transaction: t }
        );
        // console.log('DEBUG: after vacancy_created log', vacancyLog && vacancyLog.id);
      } catch (logError) {
        console.error(
          "DEBUG: Error during UserReplacementLog creation",
          logError
        );
        throw logError;
      }
    });
    return res.status(200).json({
      message: `User ${userId} shifted successfully.`,
      newVacantId: `the new vacant id for the previous position of ${userId} is ${newVacantId}`,
    });
  } catch (err) {
    if (
      err.message === "Position is filled, cannot shift the user." ||
      err.message === "User not found" ||
      err.message ===
        "Target user not found for the given role. Lateral shift is only allowed between users of the same role."
    ) {
      return res.status(400).json({ error: err.message });
    }
    console.error("Lateral shift failed:", err);
    return res
      .status(500)
      .json({ error: "Lateral shift failed", details: err.message });
  }
};

const handleResignation = async (req, res, adminId) => {
  let oldHQ = null,
    oldRegion = null,
    oldZone = null,
    oldManagerId = null;
  try {
    const { userId, role, reassignToUser } = req.body;
    // const adminId = req.user?.id || req.body.adminId;
    if (req.body.action && req.body.action.toLowerCase() === "resignation") {
      if (!userId || !role) {
        return res
          .status(400)
          .json({ error: "userId and role are required for resignation" });
      }
      const resignationMap = {
        mr: {
          model: Mr,
          key: "MRID",
          join: { model: FlmMr, key: "MRID" },
        },
        flm: {
          model: Flm,
          key: "FLMEmpID",
          join: { model: SlmFlm, key: "flmId" },
        },
        slm: {
          model: Slm,
          key: "SLMEmpID",
          join: { model: TlmSlm, key: "slmId" },
        },
        tlm: {
          model: Tlm,
          key: "TLMEmpID",
          join: { model: AdminTlm, key: "tlmId" },
        },
        admin: {
          model: Admin,
          key: "AdminId",
          join: null,
        },
      };
      const r = resignationMap[role.toLowerCase()];
      const nameFields = {
        mr: "USERNAME",
        flm: "BDMName",
        slm: "SLMName",
        tlm: "TLMName",
      };
      const nameField = nameFields[role.toLowerCase()];
      let task = null;
      if (!r)
        return res.status(400).json({ error: "Invalid role for resignation" });
      let user = await r.model.findOne({ where: { [r.key]: userId } });
      // if (!user) {
      //   // Restore user from logs/tasks if missing (omitted here for brevity)
      // }
      if (!user) {
        return res.status(400).json({
          error: `Resignation failed: ${role.toUpperCase()} with ID ${userId} does not exist or has already been vacated.`,
        });
      }
      const { v4: uuidv4 } = require("uuid");
      const rolePart = role.toLowerCase();
      const vacantId = `${userId}_vacant_${rolePart}_${uuidv4().slice(0, 6)}`; // always unique, 6 chars

      //resign with reassignment
      if (req.body.reassignToUser) {
        // Validation: Ensure reassignToUser exists in the relevant table before proceeding
        const reassignExists = await r.model.findOne({
          where: { [r.key]: req.body.reassignToUser },
        });
        if (!reassignExists) {
          return res.status(400).json({
            error: `Reassignment failed: ${role.toUpperCase()} with ID ${
              req.body.reassignToUser
            } does not exist in ${
              r.model.name
            }. Please create the user before reassigning.`,
          });
        }
        const reassignId = req.body.reassignToUser;
        try {
          await sequelize.transaction(async (t) => {
            // 1. Fetch full user record from DB to ensure all fields are present
            const dbUser = await r.model.findOne({
              where: { [r.key]: userId },
              raw: true,
              transaction: t,
            });
            // --- Populate oldUsername, oldPassword, metadata for logs ---
            let oldUsername, oldPassword;
            switch (role.toLowerCase()) {
              case "tlm":
                oldUsername = dbUser.TLMName;
                oldPassword = dbUser.Password;
                break;
              case "slm":
                oldUsername = dbUser.SLMName;
                oldPassword = dbUser.Password;
                break;
              case "flm":
                oldUsername = dbUser.BDMName;
                oldPassword = dbUser.Password;
                break;
              case "mr":
                oldUsername = dbUser.USERNAME;
                oldPassword = dbUser.PASSWORD;
                break;
              default:
                oldUsername = null;
                oldPassword = null;
            }
            const creds = await getUserCredentialsForLog(
              r.model,
              userId,
              role,
              t
            );
            const metadata = creds.metadata;
            await UserReplacementLog.create(
              {
                createdBy: adminId,
                userId: userId,
                action: "Resigned",
                reassignedToUserId: reassignId,
                oldId: userId,
                newId: reassignId,
                oldRole: role.toUpperCase(),
                newRole: null,
                oldHQ: user.HQ || user.Hq || null,
                newHQ: null,
                oldRegion: user.REGION || user.Region || null,
                newRegion: null,
                oldZone: user.ZONE || user.Zone || null,
                newZone: null,
                oldManagerId:
                  user.flmId ||
                  user.slmId ||
                  user.tlmId ||
                  user.adminId ||
                  null,
                newManagerId: null,
                oldUsername: creds.oldUsername,
                oldPassword: creds.oldPassword,
                metadata: metadata,
              },
              { transaction: t }
            );

            // 2. If reassignId exists in main table, vacate it and log
            const reassignUser = await r.model.findOne({
              where: { [r.key]: reassignId },
              transaction: t,
            });
            let reassignVacantId = null;
            let reassignOldValues = null;
            if (reassignUser) {
              reassignOldValues = { ...reassignUser.get() };
              reassignVacantId = `vacant_${rolePart}_${uuidv4().slice(0, 5)}`;
              // Vacate main table
              const nameFieldToNull = {
                mr: "USERNAME",
                flm: "BDMName",
                slm: "SLMName",
                tlm: "TLMName",
              }[role.toLowerCase()];

              // --- FLM: Use temp ID to avoid unique constraint error during swap ---
              if (role.toLowerCase() === "flm" && r.model === Flm) {
                const tempId = `temp_swap_${uuidv4().slice(0, 6)}`;
                // 1. Move reassigned FLM to temp ID
                const reassignedUserData = await Flm.findOne({
                  where: { FLMEmpID: reassignId },
                  transaction: t,
                });
                await Flm.update(
                  { FLMEmpID: tempId },
                  { where: { FLMEmpID: reassignId }, transaction: t }
                );
                // 2. Move resigning FLM to reassigned FLM's ID
                await Flm.update(
                  { FLMEmpID: reassignId, BDMName: reassignedUserData.BDMName },
                  { where: { FLMEmpID: userId }, transaction: t }
                );
                // 3. Move temp ID to vacant ID and fully vacate
                await Flm.update(
                  {
                    FLMEmpID: reassignVacantId,
                    BDMName: null,
                    Password: null,
                    HQ: null,
                    REGION: null,
                    ZONE: null,
                  },
                  { where: { FLMEmpID: tempId }, transaction: t }
                );
              } else {
                // Default: just update the ID and nullify name field
                await r.model.update(
                  { [r.key]: reassignVacantId, [nameFieldToNull]: null },
                  { where: { [r.key]: reassignId }, transaction: t }
                );
              }

              await sequelize.query(
                `UPDATE slms SET SLMEmpID = ?, SLMName = NULL WHERE SLMEmpID = ?`,
                {
                  replacements: [reassignVacantId, reassignId],
                  transaction: t,
                }
              );

              // Then verify with raw query
              const [results] = await sequelize.query(
                `SELECT SLMEmpID, SLMName FROM slms WHERE SLMEmpID = ?`,
                {
                  replacements: [reassignVacantId],
                  transaction: t,
                  type: sequelize.QueryTypes.SELECT,
                }
              );
              console.log("Raw verification:", results);

              if (results && results.SLMName !== null) {
                console.log("EMERGENCY FALLBACK: Direct connection update");
                const pool = await sequelize.connectionManager.getConnection();
                try {
                  await pool.query(
                    `UPDATE slms SET SLMName = NULL WHERE SLMEmpID = ?`,
                    [reassignVacantId]
                  );
                } finally {
                  sequelize.connectionManager.releaseConnection(pool);
                }
              }

              // Vacate join table(s)
              if (r.join) {
                // For FLM, ensure the vacant FLM row exists before updating the join table
                if (role.toLowerCase() === "flm" && r.model === Flm) {
                  const vacantFlm = await Flm.findOne({
                    where: { FLMEmpID: reassignVacantId },
                    transaction: t,
                  });
                  if (!vacantFlm) {
                    await Flm.create(
                      {
                        FLMEmpID: reassignVacantId,
                        BDMName: null,
                        Password: null,
                        HQ: null,
                        REGION: null,
                        ZONE: null,
                      },
                      { transaction: t }
                    );
                  }
                }
                await r.join.model.update(
                  { [r.join.key]: reassignVacantId },
                  { where: { [r.join.key]: reassignId }, transaction: t }
                );
              }
              // After vacating, update the reassigned user's HQ, REGION, ZONE to the resigning user's values
              // Update HQ, REGION, ZONE, and the role-specific name field
              // Fetch the name of the reassigned user (the one who will now hold the ID)
              let resigningName =
                user[nameField] ||
                user.BDMName ||
                user.SLMName ||
                user.TLMName ||
                user.USERNAME;
              const updateObj = {
                HQ: user.HQ || user.Hq || null,
                REGION: user.REGION || user.Region || null,
                ZONE: user.ZONE || user.Zone || null,
                [r.key]: reassignId,
              };

              await r.model.update(updateObj, {
                where: { [r.key]: reassignId },
                transaction: t,
              });

              // Log reassigned_user
              const reassignedCreds = await getUserCredentialsForLog(
                r.model,
                reassignId,
                role,
                t
              );
              await UserReplacementLog.create(
                {
                  createdBy: adminId,
                  userId: reassignId,
                  action: "reassigned_user",
                  reassignedToUserId: null,
                  oldId: reassignId,
                  newId: reassignVacantId,
                  oldRole: role.toUpperCase(),
                  newRole: null,
                  oldHQ: reassignOldValues.HQ || reassignOldValues.Hq || null,
                  newHQ: user.HQ || user.Hq || null,
                  oldRegion:
                    reassignOldValues.REGION ||
                    reassignOldValues.Region ||
                    null,
                  newRegion: user.REGION || user.Region || null,
                  oldZone:
                    reassignOldValues.ZONE || reassignOldValues.Zone || null,
                  newZone: user.ZONE || user.Zone || null,
                  oldManagerId:
                    reassignOldValues.flmId ||
                    reassignOldValues.slmId ||
                    reassignOldValues.tlmId ||
                    reassignOldValues.adminId ||
                    null,
                  newManagerId:
                    user.flmId ||
                    user.slmId ||
                    user.tlmId ||
                    user.adminId ||
                    null,
                  oldUsername: reassignedCreds.oldUsername,
                  oldPassword: reassignedCreds.oldPassword,
                  metadata: reassignedCreds.metadata,
                },
                { transaction: t }
              );
            }

            // 3. Fetch original fields of reassigned user, then update only allowed fields after ID update
            const reassignedOriginal = await r.model.findOne({
              where: { [r.key]: reassignVacantId },
              transaction: t,
            });

            // Update resigning user's record to take the reassigned user's ID and name field from the reassigned user
            const reassignedName =
              reassignUser[nameField] ||
              reassignUser.BDMName ||
              reassignUser.SLMName ||
              reassignUser.TLMName ||
              reassignUser.USERNAME;
            await r.model.update(
              { [r.key]: reassignId, [nameField]: reassignedName },
              { where: { [r.key]: userId }, transaction: t }
            );

            // Restore original fields for the reassigned user, and update only HQ/REGION/ZONE
            if (reassignedOriginal) {
              await r.model.update(
                {
                  USERNAME: reassignedOriginal.USERNAME,
                  PASSWORD: reassignedOriginal.PASSWORD,
                  EMAIL: reassignedOriginal.EMAIL,
                  HQ: user.HQ || user.Hq || null,
                  REGION: user.REGION || user.Region || null,
                  ZONE: user.ZONE || user.Zone || null,
                },
                { where: { [r.key]: reassignId }, transaction: t }
              );
            }

            if (r.join) {
              await r.join.model.update(
                { [r.join.key]: reassignId },
                { where: { [r.join.key]: userId }, transaction: t }
              );
            }
            // 4. Mark tasks as completed
            // let pendingTask = await Task.findOne({ where: { userId: userId, taskStatus: ['pending', 'in progress'] }, transaction: t });
            // if (pendingTask) {
            //   console.log("checking in pendingTask",pendingTask)
            //   pendingTask.status = 'completed';
            //   await pendingTask.save({ transaction: t });
            // }
          });
          return res.status(200).json({
            message: `${role.toUpperCase()} resigned and reassigned to ${reassignId}`,
            log: "Resignation and reassignment complete.",
          });
        } catch (e) {
          console.error("Resignation with reassignment failed:", e);
          return res.status(500).json({
            error: "Resignation with reassignment failed",
            details: e.message,
          });
        }
      } else {
        // Vacancy-only resignation
        try {
          await sequelize.transaction(async (t) => {
            // Fetch credentials BEFORE updating user to vacant
            const creds = await getUserCredentialsForLog(
              r.model,
              userId,
              role,
              t
            );
            // Update only the ID and name field to vacant, keep other fields unchanged
            await r.model.update(
              { [r.key]: vacantId, [nameField]: "Vacant" },
              { where: { [r.key]: userId }, transaction: t }
            );
            if (r.join) {
              await r.join.model.update(
                { [r.join.key]: vacantId },
                { where: { [r.join.key]: userId }, transaction: t }
              );
            }
            await UserReplacementLog.create(
              {
                createdBy: adminId,
                userId: userId,
                replacesUserId: null,
                action: "Resigned and Vacated",
                note: `User with ID ${userId} resigned, ID is now vacant (${vacantId}).`,
                oldId: userId,
                newId: vacantId,
                oldRole: role.toUpperCase(),
                newRole: null,
                oldHQ: user.HQ || user.Hq || null,
                newHQ: null,
                oldRegion: user.REGION || user.Region || null,
                newRegion: null,
                oldZone: user.ZONE || user.Zone || null,
                newZone: null,
                oldManagerId:
                  user.flmId ||
                  user.slmId ||
                  user.tlmId ||
                  user.adminId ||
                  null,
                newManagerId: null,
                moveSubtree: false,
                reassignedToUserId: null,
                oldUsername: creds.oldUsername,
                oldPassword: creds.oldPassword,
                metadata: creds.metadata,
              },
              { transaction: t }
            );
          });
          return res.status(200).json({
            message: `${userId} ${role.toUpperCase()} resigned successfully, ID is set to vacant.`,
            vacatedId: vacantId,
          });
        } catch (err) {
          console.error("Resignation failed:", err);
          return res
            .status(500)
            .json({ error: "Resignation failed", details: err.message });
        }
      }
    } else {
      return res.status(400).json({ error: "Invalid action for resignation" });
    }
  } catch (err) {
    console.error("Resignation handler error:", err);
    return res
      .status(500)
      .json({ error: "Resignation handler error", details: err.message });
  }
};

const handlePromotion = async (req, res, adminId) => {
  const { userId, role, targetEmpId } = req.body;
  if (!userId || !role || (role.toLowerCase() !== "tlm" && !targetEmpId)) {
    return res
      .status(400)
      .json({ error: "Missing userId, role, or targetEmpId" });
  }

  // Role mappings
  const roleMap = {
    mr: {
      model: Mr,
      key: "MRID",
      nameField: "USERNAME",
      join: FlmMr,
      joinKey: "MRID",
    },
    flm: {
      model: Flm,
      key: "FLMEmpID",
      nameField: "BDMName",
      join: SlmFlm,
      joinKey: "FLMEmpID",
    },
    slm: {
      model: Slm,
      key: "SLMEmpID",
      nameField: "SLMName",
      join: TlmSlm,
      joinKey: "SLMEmpID",
    },
    tlm: {
      model: Tlm,
      key: "TLMEmpID",
      nameField: "TLMName",
      join: AdminTlm,
      joinKey: "TLMEmpID",
    },
  };
  const r = roleMap[role.toLowerCase()];
  if (!r) return res.status(400).json({ error: "Invalid role" });

  if (role.toLowerCase() === "tlm" && targetEmpId) {
    return res.status(400).json({
      error: "TLM promotions cannot specify targetEmpId",
      note: "TLMs are promoted out of the hierarchy",
    });
  }

  // Handle TLM promotion (special case: no targetEmpId, just vacate current position)
  if (role.toLowerCase() === "tlm") {
    await sequelize.transaction(async (t) => {
      const user1 = await r.model.findOne({
        where: { [r.key]: userId },
        transaction: t,
      });
      if (!user1) throw new Error("User not found");
      const user1Name = user1[r.nameField];
      const newVacantId = `${userId}_vacant_tlm_${uuidv4().slice(0, 5)}`;
      await r.model.update(
        { [r.key]: newVacantId, [r.nameField]: "Vacant" },
        { where: { [r.key]: userId }, transaction: t }
      );
      if (r.join) {
        await r.join.update(
          { [r.joinKey]: newVacantId },
          { where: { [r.joinKey]: userId }, transaction: t }
        );
      }
      const vacantRecord = await r.model.findOne({
        where: { [r.key]: newVacantId },
        transaction: t,
      });
      // Promotion log
      await UserReplacementLog.create(
        {
          createdBy: adminId,
          userId: userId,
          replacesUserId: null,
          action: "Promotion",
          oldId: userId,
          newId: null,
          oldRole: "TLM",
          newRole: null,
          note: `TLM ${userId} promoted. Position vacated.`,
          oldHQ: user1.HQ || user1.Hq || null,
          oldRegion: user1.REGION || user1.Region || null,
          oldZone: user1.ZONE || user1.Zone || null,
          oldManagerId:
            user1.flmId || user1.slmId || user1.tlmId || user1.adminId || null,
          oldUsername: user1[r.nameField] || null,
          oldPassword: user1.Password || user1.PASSWORD || null,
          newHQ: null,
          newRegion: null,
          newZone: null,
          newManagerId: null,
          newUsername: null,
          newPassword: null,
          metadata: JSON.stringify({
            promotedTLM: userId,
            vacated: newVacantId,
          }),
        },
        { transaction: t }
      );
      // Vacancy log
      await UserReplacementLog.create(
        {
          createdBy: adminId,
          userId: userId,
          replacesUserId: null,
          action: "Vacancy created (Promoted)",
          oldId: userId,
          newId: newVacantId,
          oldRole: "TLM",
          newRole: null,
          note: `TLM position ${userId} vacated due to promotion.`,
          oldHQ: vacantRecord
            ? vacantRecord.HQ || vacantRecord.Hq || null
            : null,
          oldRegion: vacantRecord
            ? vacantRecord.REGION || vacantRecord.Region || null
            : null,
          oldZone: vacantRecord
            ? vacantRecord.ZONE || vacantRecord.Zone || null
            : null,
          oldManagerId: vacantRecord
            ? vacantRecord.flmId ||
              vacantRecord.slmId ||
              vacantRecord.tlmId ||
              vacantRecord.adminId ||
              null
            : null,
          oldUsername: null,
          oldPassword: null,
          newHQ: null,
          newRegion: null,
          newZone: null,
          newManagerId: null,
          newUsername: null,
          newPassword: null,
          metadata: JSON.stringify({
            PrevId: userId,
            NewVacantId: newVacantId,
          }),
        },
        { transaction: t }
      );
    });
    return res.status(200).json({
      message: `TLM ${userId} promoted sussefully and position vacated.`,
    });
  }

  try {
    // Enforce allowed promotion paths
    const allowedPromotions = {
      mr: "flm",
      flm: "slm",
      slm: "tlm",
      tlm: null,
    };

    if (role.toLowerCase() !== "tlm") {
      // 1. First check if promotion path is valid
      const expectedTargetRole = allowedPromotions[role.toLowerCase()];
      if (!expectedTargetRole) {
        return res.status(400).json({
          error: `${role.toUpperCase()} cannot be promoted further`,
        });
      }

      // 2. Try to find the target user in the expected role's table
      const targetR = roleMap[expectedTargetRole];
      const targetUser = await targetR.model.findOne({
        where: { [targetR.key]: targetEmpId },
      });

      if (!targetUser) {
        // Target ID doesn't exist in the expected role table
        return res.status(400).json({
          error: `Invalid promotion target: ${role.toUpperCase()} can only be promoted to ${expectedTargetRole.toUpperCase()} positions`,
          validPromotionPath: `${role.toUpperCase()} → ${expectedTargetRole.toUpperCase()}`,
        });
      }

      //       const user1Precheck = await r.model.findOne({ where: { [r.key]: userId } });
      // if (!user1Precheck) {
      //   return res.status(400).json({ error: `User ${userId} not found in ${role.toUpperCase()} table` });
      // }

      // 3. Now check if target position is vacant
      const isVacant =
        targetEmpId.startsWith("vacant_") ||
        targetUser[targetR.nameField] === null ||
        (typeof targetUser[targetR.nameField] === "string" &&
          targetUser[targetR.nameField].toLowerCase() === "vacant");

      if (!isVacant) {
        return res.status(400).json({
          error: "Target position must be vacant for promotion",
          details: `Position ${targetEmpId} is currently filled`,
        });
      } // 4. Proceed with promotion logic using correct models
      let user1, user1Name, newVacantId;
      await sequelize.transaction(async (t) => {
        // Get user1's current details
        const user1 = await r.model.findOne({
          where: { [r.key]: userId },
          transaction: t,
        });
        if (!user1) throw new Error("User not found");
        const user1Name = user1[r.nameField];
        // Use correct prefix for the role being vacated
        newVacantId = `${userId}_vacant_${role.toLowerCase()}_${uuidv4().slice(
          0,
          5
        )}`;
        // 1. Promote: update target vacant FLM (or SLM/TLM) row to new user's ID and name
        await targetR.model.update(
          { [targetR.key]: userId, [targetR.nameField]: user1Name },
          { where: { [targetR.key]: targetEmpId }, transaction: t }
        );
        if (targetR.join) {
          await targetR.join.update(
            { [targetR.joinKey]: userId },
            { where: { [targetR.joinKey]: targetEmpId }, transaction: t }
          );
        }
        // 2. Vacate current position
        await r.model.update(
          { [r.key]: newVacantId, [r.nameField]: "Vacant" },
          { where: { [r.key]: userId }, transaction: t }
        );
        if (r.join) {
          await r.join.update(
            { [r.joinKey]: newVacantId },
            { where: { [r.joinKey]: userId }, transaction: t }
          );
        }
        const vacantRecord = await r.model.findOne({
          where: { [r.key]: newVacantId },
          transaction: t,
        });
        // Promotion log
        await UserReplacementLog.create(
          {
            createdBy: adminId,
            userId: userId,
            replacesUserId: targetEmpId,
            action: "Promotion",
            oldId: targetEmpId,
            newId: userId,
            oldRole: role.toUpperCase(),
            newRole: expectedTargetRole
              ? expectedTargetRole.toUpperCase()
              : null,
            note: `User ${userId} promoted to position ${targetEmpId}.`,
            oldHQ: user1.HQ || user1.Hq || null,
            oldRegion: user1.REGION || user1.Region || null,
            oldZone: user1.ZONE || user1.Zone || null,
            oldManagerId:
              user1.flmId ||
              user1.slmId ||
              user1.tlmId ||
              user1.adminId ||
              null,
            oldUsername: user1[r.nameField] || null,
            oldPassword: user1.Password || user1.PASSWORD || null,
            newHQ: targetUser.HQ || targetUser.Hq || null,
            newRegion: targetUser.REGION || targetUser.Region || null,
            newZone: targetUser.ZONE || targetUser.Zone || null,
            newManagerId:
              targetUser.flmId ||
              targetUser.slmId ||
              targetUser.tlmId ||
              targetUser.adminId ||
              null,
            newUsername: targetUser[targetR.nameField] || null,
            newPassword: targetUser.Password || targetUser.PASSWORD || null,
            metadata: JSON.stringify({
              promotedFrom: userId,
              promotedTo: targetEmpId,
              vacated: newVacantId,
            }),
          },
          { transaction: t }
        );
        // Vacancy log
        await UserReplacementLog.create(
          {
            createdBy: adminId,
            userId: userId,
            replacesUserId: null,
            action: "Vacancy created (Promoted)",
            oldId: userId,
            newId: newVacantId,
            oldRole: role.toUpperCase(),
            newRole: null,
            note: `Position ${userId} vacated due to promotion to ${targetEmpId}.`,
            oldHQ: vacantRecord
              ? vacantRecord.HQ || vacantRecord.Hq || null
              : null,
            oldRegion: vacantRecord
              ? vacantRecord.REGION || vacantRecord.Region || null
              : null,
            oldZone: vacantRecord
              ? vacantRecord.ZONE || vacantRecord.Zone || null
              : null,
            oldManagerId: vacantRecord
              ? vacantRecord.flmId ||
                vacantRecord.slmId ||
                vacantRecord.tlmId ||
                vacantRecord.adminId ||
                null
              : null,
            oldUsername: null,
            oldPassword: null,
            newHQ: null,
            newRegion: null,
            newZone: null,
            newManagerId: null,
            newUsername: null,
            newPassword: null,
            metadata: JSON.stringify({
              PrevId: userId,
              NewVacantId: newVacantId,
            }),
          },
          { transaction: t }
        );
      });
      return res.status(200).json({
        message: `User ${userId} promoted successfully and previous position vacated.`,
      });
    }
    // else {
    //   let user1, targetUser, user1Name, newVacantId;
    //   await sequelize.transaction(async (t) => {
    //     // 1. Check if target position is vacant
    //     targetUser = await r.model.findOne({ where: { [r.key]: targetEmpId }, transaction: t });
    //     const isVacant = targetEmpId.startsWith('vacant_')
    //       || targetUser[r.nameField] === null
    //       || (typeof targetUser[r.nameField] === 'string' && targetUser[r.nameField].toLowerCase() === 'vacant');
    //     if (!targetUser || !isVacant) {
    //       throw new Error('Position is filled, cannot promote the user.');
    //     }
    //     // 2. Get user1's current details
    //     user1 = await r.model.findOne({ where: { [r.key]: userId }, transaction: t });
    //     if (!user1) throw new Error('User not found');
    //     user1Name = user1[r.nameField];
    //     // Generate new vacant id for user1's previous position
    //     newVacantId = `vacant_${role.toLowerCase()}_${uuidv4().slice(0, 5)}`;
    //     // 3. Promote: update all records with targetEmpId to user1's empid and name
    //     await r.model.update({ [r.key]: userId, [r.nameField]: user1Name }, { where: { [r.key]: targetEmpId }, transaction: t });
    //     if (r.join) {
    //       await r.join.update({ [r.joinKey]: userId }, { where: { [r.joinKey]: targetEmpId }, transaction: t });
    //     }
    //     // 4. User1's previous record becomes vacant
    //     await r.model.update({ [r.key]: newVacantId, [r.nameField]: 'Vacant' }, { where: { [r.key]: userId }, transaction: t });
    //     if (r.join) {
    //       await r.join.update({ [r.joinKey]: newVacantId }, { where: { [r.joinKey]: userId }, transaction: t });
    //     }
    //     // 5. Fetch updated records for accurate logging
    //     const promotedUser = await r.model.findOne({ where: { [r.key]: userId }, transaction: t });
    //     const vacantRecord = await r.model.findOne({ where: { [r.key]: newVacantId }, transaction: t });
    //     let promotionLog = null, vacancyLog = null;
    //     try {
    //       promotionLog = await UserReplacementLog.create({
    //         createdBy: adminId,
    //         userId: userId,
    //         replacesUserId: targetEmpId,
    //         action: 'promotion',
    //         oldId: null,
    //         newId: null,
    //         oldRole: role.toUpperCase(),
    //         newRole: role.toUpperCase(),
    //         note: `User ${userId} promoted to position ${targetEmpId}.`,
    //         oldHQ: user1.HQ || user1.Hq || null,
    //         oldRegion: user1.REGION || user1.Region || null,
    //         oldZone: user1.ZONE || user1.Zone || null,
    //         oldManagerId: user1.flmId || user1.slmId || user1.tlmId || user1.adminId || null,
    //         oldUsername: user1[r.nameField] || null,
    //         oldPassword: user1.Password || user1.PASSWORD || null,
    //         newHQ: targetUser.HQ || targetUser.Hq || null,
    //         newRegion: targetUser.REGION || targetUser.Region || null,
    //         newZone: targetUser.ZONE || targetUser.Zone || null,
    //         newManagerId: targetUser.flmId || targetUser.slmId || targetUser.tlmId || targetUser.adminId || null,
    //         newUsername: targetUser[r.nameField] || null,
    //         newPassword: targetUser.Password || targetUser.PASSWORD || null,
    //         metadata: JSON.stringify({ promotedFrom: userId, promotedTo: targetEmpId, vacated: newVacantId })
    //       }, { transaction: t });
    //     console.log('DEBUG: after promotion log', promotionLog && promotionLog.id);

    //     console.log('DEBUG: before vacancy_created log');
    //       vacancyLog = await UserReplacementLog.create({
    //         createdBy: adminId,
    //         userId: userId,
    //         replacesUserId: null,
    //         action: 'vacancy_created',
    //         oldId: userId,
    //         newId: newVacantId,
    //         oldRole: role.toUpperCase(),
    //         newRole: null,
    //         note: `Position ${userId} vacated due to promotion to ${targetEmpId}.`,
    //         oldHQ: vacantRecord ? (vacantRecord.HQ || vacantRecord.Hq || null) : null,
    //         oldRegion: vacantRecord ? (vacantRecord.REGION || vacantRecord.Region || null) : null,
    //         oldZone: vacantRecord ? (vacantRecord.ZONE || vacantRecord.Zone || null) : null,
    //         oldManagerId: vacantRecord ? (vacantRecord.flmId || vacantRecord.slmId || vacantRecord.tlmId || vacantRecord.adminId || null) : null,
    //         oldUsername: null,
    //         oldPassword: null,
    //         newHQ: null,
    //         newRegion: null,
    //         newZone: null,
    //         newManagerId: null,
    //         newUsername: null,
    //         newPassword: null,
    //         metadata: JSON.stringify({ PrevId: userId, NewVacantId: newVacantId, PromotedTo: targetEmpId })
    //       }, { transaction: t });
    //     console.log('DEBUG: after vacancy_created log', vacancyLog && vacancyLog.id);
    //     } catch (logError) {
    //     console.error('DEBUG: Error during UserReplacementLog creation', logError);
    //       throw logError;
    //     }
    //   });
    //   return res.status(200).json({ message: `User ${userId} promoted to ${targetEmpId}.` });
    // }
  } catch (err) {
    if (
      err.message === "Position is filled, cannot promote the user." ||
      err.message === "User not found"
    ) {
      return res.status(400).json({ error: err.message });
    }
    console.error("Promotion failed:", err);
    return res
      .status(500)
      .json({ error: "Promotion failed", details: err.message });
  }
};

const updateUser = async (req, res) => {
  let oldHQ = null,
    oldRegion = null,
    oldZone = null,
    oldManagerId = null;
  try {
    const { userId, role, promoteTo } = req.body;
    const adminId = req.params.adminId;
    // const adminId = req.user?.id;

    if (req.body.action) {
      const action = req.body.action.toLowerCase();

      if (action === "resignation") {
        return handleResignation(req, res, adminId);
      } else if (
        action === "lateralshift" &&
        ["mr", "flm", "slm", "tlm"].includes(role.toLowerCase())
      ) {
        return handleLateralShift(req, res, adminId);
      } else if (action === "promotion") {
        return handlePromotion(req, res, adminId);
      }
    }

    return res.status(400).json({ error: "Invalid action specified" });
  } catch (err) {
    console.error("Error in updateUser:", err);
    return res.status(500).json({ error: err.message });
  }
};

const fetchLog = async (req, res) => {
  try {
    // const adminId = req.params.adminId;
    // const logs = await UserReplacementLog.findAll({ where: { createdBy: adminId } });
    // return res.status(200).json(logs);
    // const { count, rows: logs } = await UserReplacementLog.findAndCountAll();
    const logs = await UserReplacementLog.findAll();
    const count = logs.length;
    return res.status(200).json({ total: count, logs });

    return res.status(200).json({ total: count, logs });
  } catch (error) {
    console.error("Error fetching logs:", error);
    return res.status(500).json({ error: "Failed to fetch logs" });
  }
};

const getVacantUsers = async (req, res) => {
  const { role } = req.query;

  const roleMap = {
    mr: {
      model: Mr,
      key: "MRID",
      nameField: "USERNAME",
      managerField: "flmId",
      hasRegion: true,
    },
    flm: {
      model: Flm,
      key: "FLMEmpID",
      nameField: "BDMName",
      managerField: "slmId",
      hasRegion: true,
    },
    slm: {
      model: Slm,
      key: "SLMEmpID",
      nameField: "SLMName",
      managerField: "tlmId",
      hasRegion: true,
    },
    tlm: {
      model: Tlm,
      key: "TLMEmpID",
      nameField: "TLMName",
      managerField: null,
      hasRegion: false,
    },
  };

  const r = roleMap[role?.toLowerCase()];
  if (!r) {
    return res.status(400).json({ error: "Invalid role" });
  }

  try {
    const attributes = [r.key, "HQ", "ZONE", r.nameField];
    if (r.managerField) attributes.push(r.managerField);
    if (r.hasRegion) attributes.push("REGION");

    const allUsers = await r.model.findAll({ attributes });

    const vacantUsers = allUsers.filter((user) => {
      const id = user[r.key];
      const name = user[r.nameField];
      return (
        typeof id === "string" &&
        (id.toLowerCase().startsWith("vacant_") ||
          name === null ||
          (typeof name === "string" && name.toLowerCase() === "vacant"))
      );
    });

    const response = vacantUsers.map((user) => {
      const result = {
        id: user[r.key],
        name: user[r.nameField],
        HQ: user.HQ,
        ZONE: user.ZONE,
        managerId: r.managerField ? user[r.managerField] : null,
      };
      if (r.hasRegion) result.REGION = user.REGION;
      return result;
    });

    res.status(200).json({ vacantUsers: response });
  } catch (err) {
    console.error("Error fetching vacant users:", err);
    res.status(500).json({ error: "Failed to fetch vacant users" });
  }
};

const getManagerLocation = async (req, res) => {
  try {
    const { managerId } = req.params;
    const { role } = req.query;

    const roleMap = {
      flm: { model: Flm, key: "FLMEmpID" },
      slm: { model: Slm, key: "SLMEmpID" },
      tlm: { model: Tlm, key: "TLMEmpID" },
    };

    const roleObj = roleMap[role.toLowerCase()];
    if (!roleObj) {
      return res.status(400).json({ error: "Invalid role" });
    }

    const { model, key } = roleObj;

    const manager = await model.findOne({ where: { [key]: managerId } });
    if (!manager) {
      return res.status(404).json({ error: "Manager not found" });
    }
    res.status(200).json({
      HQ: manager.HQ || manager.Hq,
      Region: manager.REGION || manager.Region,
      Zone: manager.ZONE || manager.Zone,
    });
  } catch (err) {
    console.error("Error fetching manager location:", err);
    res.status(500).json({ error: "Failed to fetch manager location" });
  }
};

const getActiveIds = async (req, res) => {
  try {
    const { role } = req.query;
    const roleMap = {
      mr: { model: Mr, key: "MRID", nameField: "USERNAME" },
      flm: { model: Flm, key: "FLMEmpID", nameField: "BDMName" },
      slm: { model: Slm, key: "SLMEmpID", nameField: "SLMName" },
      tlm: { model: Tlm, key: "TLMEmpID", nameField: "TLMName" },
    };

    const roleObj = roleMap[role.toLowerCase()];
    if (!roleObj) {
      return res.status(400).json({ error: "Invalid role" });
    }

    const { model, key, nameField } = roleObj;

    const users = await model.findAll({ attributes: [key, nameField] });

    const activeIds = users
      .filter((user) => {
        const id = user[key];
        const name = (user[nameField] || "").toLowerCase();
        return (
          id &&
          !id.startsWith("vacant_") &&
          !id.includes("_vacant_") &&
          name !== "vacant"
        );
      })
      .map((user) => user[key]);
    res.status(200).json({ ids: activeIds });
  } catch (err) {
    console.error("Error fetching active IDs:", err);
    res.status(500).json({ error: "Failed to fetch active IDs" });
  }
};

const addReservedUser = async (req, res) => {
  try {
    const { userType, empId, empName, HQ, region, zone, parentId } = req.body;
    let managerId, managerRole;

    const normalizedType = userType.trim().toLowerCase();

    if (!userType || !empId || !empName || !HQ || !zone) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    if (["slm", "flm", "mr"].includes(normalizedType) && !region) {
      return res.status(400).json({ error: "Missing required fields: region" });
    }
    if (["slm", "flm", "mr"].includes(normalizedType) && !parentId) {
      return res
        .status(400)
        .json({ error: "Missing required fields: parentId" });
    }

    if (normalizedType === "tlm") {
      // Manager is Admin, get from JWT
      const authHeader =
        req.headers["authorization"] || req.headers["Authorization"];
      if (authHeader && authHeader.startsWith("Bearer ")) {
        try {
          const token = authHeader.split(" ")[1];
          const decoded = jwt.verify(token, process.env.SECRET);
          managerId = decoded.adminId || decoded.id;
          managerRole = "admin";
        } catch (err) {
          return res.status(401).json({ message: "Invalid or expired token" });
        }
      } else {
        return res
          .status(401)
          .json({ message: "Authorization token required" });
      }
    } else if (normalizedType === "slm") {
      if (!parentId)
        return res
          .status(400)
          .json({ error: "parentId (tlmId) required for SLM" });
      managerId = parentId;
      managerRole = "tlm";
    } else if (normalizedType === "flm") {
      if (!parentId)
        return res
          .status(400)
          .json({ error: "parentId (slmId) required for FLM" });
      managerId = parentId;
      managerRole = "slm";
    } else if (normalizedType === "mr") {
      if (!parentId)
        return res
          .status(400)
          .json({ error: "parentId (flmId) required for MR" });
      managerId = parentId;
      managerRole = "flm";
    } else {
      return res.status(400).json({ error: "Invalid user type" });
    }

    const newReservedUser = await ReservedUser.create({
      userId: empId,
      role: userType,
      username: empName,
      password: "sompraz",
      HQ,
      region,
      zone,
      managerId,
      managerRole,
      status: "reserved",
    });

    // Log reserved user creation in UserReplacementLog - 2025-07-18
    let createdBy = null;
    const authHeader =
      req.headers["authorization"] || req.headers["Authorization"];
    if (authHeader && authHeader.startsWith("Bearer ")) {
      try {
        const token = authHeader.split(" ")[1];
        const decoded = jwt.verify(token, process.env.SECRET);
        createdBy = decoded.adminId || decoded.id || "admin";
      } catch (err) {
        // fallback: leave createdBy as null
      }
    }
    const roleUpper = userType.trim().toUpperCase();
    await UserReplacementLog.create({
      createdBy,
      userId: empId,
      newId: empId,
      action: "Reserved user created",
      newRole: roleUpper,
      oldUsername: empName,
      newHQ: HQ,
      newRegion: region,
      newZone: zone,
      newManagerId: managerId,
      metadata: JSON.stringify({
        userId: empId,
        role: roleUpper,
        username: empName,
        HQ,
        region,
        zone,
        managerId,
        managerRole,
        status: "reserved",
      }),
    });

    res.status(201).json({ success: true, reservedUser: newReservedUser });
  } catch (err) {
    console.error("Error adding reserved user:", err);
    res.status(500).json({ error: "Failed to add reserved user" });
  }
};

const getHQsByRole = async (req, res) => {
  try {
    const { role } = req.query;
    const roleMap = {
      mr: Mr,
      flm: Flm,
      slm: Slm,
      tlm: Tlm,
    };
    const model = roleMap[role?.toLowerCase()];
    if (!model) return res.status(400).json({ error: "Invalid role" });
    const hqs = await model.findAll({
      attributes: [["HQ", "hq"]],
      group: ["HQ"],
    });
    // console.log("Fetched HQs for role", role, ":", hqs);

    const uniqueHqs = hqs.map((row) => row.dataValues.hq).filter((hq) => !!hq);
    // console.log("Unique HQs for role", role, ":", uniqueHqs);
    res.json({ hqs: uniqueHqs });
  } catch (err) {
    console.error("Error fetching HQs:", err);
    res.status(500).json({ error: "Failed to fetch HQs" });
  }
};

const getVacantUsersByRoleAndHQ = async (req, res) => {
  try {
    const { role, hq } = req.query;
    const roleMap = {
      mr: { model: Mr, key: "MRID", nameField: "USERNAME" },
      flm: { model: Flm, key: "FLMEmpID", nameField: "BDMName" },
      slm: { model: Slm, key: "SLMEmpID", nameField: "SLMName" },
      tlm: { model: Tlm, key: "TLMEmpID", nameField: "TLMName" },
    };
    const r = roleMap[role?.toLowerCase()];
    if (!r) return res.status(400).json({ error: "Invalid role" });
    const users = await r.model.findAll({
      where: { HQ: hq },
      attributes: [r.key, r.nameField],
    });
    const vacantIds = users
      .filter((u) => {
        const id = u[r.key];
        const name = (u[r.nameField] || "").toLowerCase();
        return (
          id &&
          (id.toLowerCase().startsWith("vacant_") ||
            id.toLowerCase().includes("_vacant_") ||
            name === "vacant")
        );
      })
      .map((u) => u[r.key]);
    res.json({ vacantIds });
  } catch (err) {
    console.error("Error fetching vacant users by HQ:", err);
    res.status(500).json({ error: "Failed to fetch vacant users" });
  }
};

const getVacantUserDetailsById = async (req, res) => {
  const { role, hq, id } = req.query;
  if (!role || !hq || !id) {
    return res.status(400).json({ error: "role, hq, and id are required" });
  }
  const normalizedType = role.trim().toLowerCase();
  let Model,
    roleLabel,
    idField,
    include = [];
  if (normalizedType === "tlm") {
    Model = Tlm;
    roleLabel = "TLM";
    idField = "TLMEmpID";
    include = [
      {
        model: Admin,
        through: { attributes: [] },
        attributes: ["AdminId", "Name", "Gender", "MobileNumber"],
      },
    ];
  } else if (normalizedType === "slm") {
    Model = Slm;
    roleLabel = "SLM";
    idField = "SLMEmpID";
    include = [
      {
        model: Tlm,
        as: "tlm",
        attributes: ["TLMEmpID", "TLMName", "HQ", "ZONE"],
      },
    ];
  } else if (normalizedType === "flm") {
    Model = Flm;
    roleLabel = "FLM";
    idField = "FLMEmpID";
    include = [
      {
        model: Slm,
        as: "slms",
        through: { attributes: [] },
        attributes: ["SLMEmpID", "SLMName", "HQ", "REGION", "ZONE"],
        include: [
          {
            model: Tlm,
            as: "tlm",
            attributes: ["TLMEmpID", "TLMName", "HQ", "ZONE"],
          },
        ],
      },
    ];
  } else if (normalizedType === "mr") {
    Model = Mr;
    roleLabel = "MR";
    idField = "MRID";
    include = [
      {
        model: Flm,
        as: "flms",
        through: { attributes: [] },
        attributes: ["FLMEmpID", "BDMName", "HQ", "REGION", "ZONE"],
        include: [
          {
            model: Slm,
            as: "slms",
            through: { attributes: [] },
            attributes: ["SLMEmpID", "SLMName", "HQ", "REGION", "ZONE"],
            include: [
              {
                model: Tlm,
                as: "tlm",
                attributes: ["TLMEmpID", "TLMName", "HQ", "ZONE"],
                include: [
                  {
                    model: Admin,
                    through: { attributes: [] },
                    attributes: ["AdminId", "Name", "Gender", "MobileNumber"],
                  },
                ],
              },
            ],
          },
        ],
      },
    ];
  } else {
    return res.status(400).json({ error: "Invalid role" });
  }
  try {
    const userInstance = await Model.findOne({
      where: { [idField]: id, HQ: hq },
      include,
    });
    if (userInstance) {
      const user = userInstance.get({ plain: true });

      let hierarchy = {};
      if (normalizedType === "mr" && user.flms && user.flms.length > 0) {
        const flm = user.flms[0];
        hierarchy.flm = flm;
        if (flm.slms && flm.slms.length > 0) {
          const slm = flm.slms[0];
          hierarchy.flm.slm = slm;
          if (slm.tlm) {
            hierarchy.flm.slm.tlm = slm.tlm;
            if (slm.tlm.Admins && slm.tlm.Admins.length > 0) {
              hierarchy.flm.slm.tlm.admin = slm.tlm.Admins[0];
            }
          }
        }
      } else if (
        normalizedType === "flm" &&
        user.slms &&
        user.slms.length > 0
      ) {
        const slm = user.slms[0];
        hierarchy.slm = slm;
        if (slm.tlm) {
          hierarchy.slm.tlm = slm.tlm;
          if (slm.tlm.Admins && slm.tlm.Admins.length > 0) {
            hierarchy.slm.tlm.admin = slm.tlm.Admins[0];
          }
        }
      } else if (normalizedType === "slm" && user.tlm) {
        hierarchy.tlm = user.tlm;
        if (user.tlm.Admins && user.tlm.Admins.length > 0) {
          hierarchy.tlm.admin = user.tlm.Admins[0];
        }
      } else if (
        normalizedType === "tlm" &&
        user.Admins &&
        user.Admins.length > 0
      ) {
        hierarchy.admin = user.Admins[0];
      }
      if (hierarchy.flm && hierarchy.flm.slms) delete hierarchy.flm.slms;
      if (user.flms) delete user.flms;
      if (user.slms) delete user.slms;
      if (user.tlm) delete user.tlm;
      if (user.Admins) delete user.Admins;
      return res.status(200).json({ role: roleLabel, data: user, hierarchy });
    } else {
      return res.status(404).json({
        error: "Vacant user not found with the selected role, HQ, and ID",
      });
    }
  } catch (error) {
    console.error("error fetching vacant user details by id", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

const getReservedUserIds = async (req, res) => {
  try {
    const { role } = req.query;
    const users = await ReservedUser.findAll({
      where: { role, status: "reserved" },
      attributes: ["userId"],
    });
    res.json({ ids: users.map((u) => u.userId) });
  } catch (err) {
    console.error("Error fetching reserved user IDs:", err);
    res.status(500).json({ error: "Failed to fetch reserved user IDs" });
  }
};

const getReservedUserDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await ReservedUser.findOne({ where: { userId: id } });
    if (!user)
      return res.status(404).json({ error: "Reserved user not found" });

    let hierarchy = [];
    let currentManagerId = user.managerId;
    let currentManagerRole = user.managerRole;

    const roleMap = {
      admin: { model: Admin, key: "AdminID", label: "Admin" },
      tlm: { model: Tlm, key: "TLMEmpID", label: "TLM" },
      slm: { model: Slm, key: "SLMEmpID", label: "SLM" },
      flm: { model: Flm, key: "FLMEmpID", label: "FLM" },
    };

    while (
      currentManagerId &&
      currentManagerRole &&
      roleMap[currentManagerRole.toLowerCase()]
    ) {
      const { model, key, label } = roleMap[currentManagerRole.toLowerCase()];
      const manager = await model.findOne({
        where: { [key]: currentManagerId },
      });
      if (!manager) break;
      hierarchy.push({
        role: label,
        id: currentManagerId,
        name:
          manager.Name ||
          manager.TLMName ||
          manager.SLMName ||
          manager.BDMName ||
          manager.USERNAME ||
          "",
        HQ: manager.HQ || "",
        REGION: manager.REGION || "",
        ZONE: manager.ZONE || "",
      });
      // For Admin, stop; for others, try to fetch their manager if available
      if (currentManagerRole.toLowerCase() === "admin") break;
      // Get next manager up the chain
      if (manager.managerId && manager.managerRole) {
        currentManagerId = manager.managerId;
        currentManagerRole = manager.managerRole;
      } else {
        break;
      }
    }

    res.json({ ...user.toJSON(), hierarchy });
  } catch (err) {
    console.error("Error fetching reserved user details:", err);
    res.status(500).json({ error: "Failed to fetch reserved user details" });
  }
};

const replaceVacantWithReserved = async (req, res) => {
  // const { id } = req.params;
  const t = await ReservedUser.sequelize.transaction();
  try {
    const { vacantUserId, reservedUserId, role } = req.body;
    if (!vacantUserId || !reservedUserId || !role) {
      return res
        .status(400)
        .json({ error: "vacantUserId, reservedUserId, and role are required" });
    }
    // 1. Find reserved user
    const reservedUser = await ReservedUser.findOne({
      where: { userId: reservedUserId },
      transaction: t,
    });
    if (!reservedUser) throw new Error("Reserved user not found");
    // 2. Find main user model
    const roleMap = {
      mr: { model: Mr, key: "MRID", nameField: "USERNAME" },
      flm: { model: Flm, key: "FLMEmpID", nameField: "BDMName" },
      slm: { model: Slm, key: "SLMEmpID", nameField: "SLMName" },
      tlm: { model: Tlm, key: "TLMEmpID", nameField: "TLMName" },
    };
    const r = roleMap[role?.toLowerCase()];
    if (!r) throw new Error("Invalid role");
    // 3. Replace vacant user in main table
    const vacantUser = await r.model.findOne({
      where: { [r.key]: vacantUserId },
      transaction: t,
    });
    if (!vacantUser) throw new Error("Vacant user not found");
    // Update all fields from reservedUser
    vacantUser[r.key] = reservedUser.userId;
    vacantUser[r.nameField] = reservedUser.username;
    // vacantUser.HQ = reservedUser.HQ;
    // vacantUser.REGION = reservedUser.region;
    // vacantUser.ZONE = reservedUser.zone;
    // vacantUser.status = "added";
    await vacantUser.save({ transaction: t });
    // 4. Update associations if needed (custom logic per association)
    // TODO: Implement association updates if required
    // 5. Update reserved user's status
    reservedUser.status = "added";
    await reservedUser.save({ transaction: t });
    // 6. Log the replacement

    const roleUpper = role.trim().toUpperCase();

    await UserReplacementLog.create(
      {
        userId: reservedUser.userId,
        replacesUserId: vacantUserId,
        action: "Reserved user replacement",
        oldId: vacantUserId,
        newId: reservedUser.userId,
        oldHQ: null,
        oldRegion: null,
        oldZone: null,
        oldRole: null,
        oldManagerId: null,
        newHQ: vacantUser.HQ,
        newRegion: vacantUser.REGION,
        newZone: vacantUser.ZONE,
        newRole: roleUpper,
        newManagerId: vacantUser.flmId || vacantUser.slmId || vacantUser.tlmId,
        createdBy:
          req.body.adminId || req.query.adminId || req.params.id || "admin",
      },
      { transaction: t }
    );
    await t.commit();
    res.json({
      success: true,
      message: `Vacant user ${vacantUserId} was replaced by reserved user ${reservedUser.userId}`,
      updatedUser: vacantUser.get({ plain: true }),
      reservedUser: reservedUser.get({ plain: true }),
    });
  } catch (err) {
    await t.rollback();
    console.error("Error replacing vacant user:", err);
    res
      .status(500)
      .json({ error: err.message || "Failed to replace vacant user" });
  }
};

const getAllTlmLocations = async (req, res) => {
  try {
    const tlms = await Tlm.findAll({ attributes: ["HQ", "ZONE"], raw: true });
    const unique = [];
    for (const t of tlms) {
      if (
        t.HQ &&
        t.ZONE &&
        !unique.find((item) => item.HQ === t.HQ && item.ZONE === t.ZONE)
      ) {
        unique.push({ HQ: t.HQ, ZONE: t.ZONE });
      }
    }
    res.json({ locations: unique });
  } catch (err) {
    console.error("Error fetching all TLM locations:", err);
    res.status(500).json({ error: "Failed to fetch TLM locations" });
  }
};

const getRegionsForSlm = async (req, res) => {
  try {
    const regions = await Slm.findAll({ attributes: ["REGION"] });
    const uniqueRegions = [];
    for (const region of regions) {
      if (region.REGION && !uniqueRegions.includes(region.REGION)) {
        uniqueRegions.push(region.REGION);
      }
    }
    return res.status(200).json(uniqueRegions);
  } catch (error) {
    console.error("Error fetching regions:", error);
    return res.status(500).json({ error: "Failed to fetch regions" });
  }
};

// Map DB fields to column labels (as in FE)
const COLUMN_LABELS = {
  createdBy: "Created By",
  userId: "User ID",
  replacesUserId: "Replaces User",
  action: "Action",
  oldId: "Old ID",
  newId: "New ID",
  oldHQ: "Old HQ",
  newHQ: "New HQ",
  oldRegion: "Old Region",
  newRegion: "New Region",
  oldZone: "Old Zone",
  newZone: "New Zone",
  oldRole: "Old Role",
  newRole: "New Role",
  oldManagerId: "Old Manager",
  newManagerId: "New Manager",
  oldUsername: "Old Username",
  createdAt: "Created At",
};

function formatDate(date) {
  if (!date) return "";
  const d = new Date(date);
  if (isNaN(d)) return "";
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
}

const downloadLogsExcel = async (req, res) => {
  try {
    // Extract filters/search from query params
    const {
      action,
      oldHQ,
      newHQ,
      oldRegion,
      newRegion,
      oldZone,
      newZone,
      createdAt,
      userId,
      search,
    } = req.query;

    let where = {};
    if (action) where.action = action;
    if (oldHQ) where.oldHQ = oldHQ;
    if (newHQ) where.newHQ = newHQ;
    if (oldRegion) where.oldRegion = oldRegion;
    if (newRegion) where.newRegion = newRegion;
    if (oldZone) where.oldZone = oldZone;
    if (newZone) where.newZone = newZone;
    if (createdAt)
      where.createdAt = {
        [Op.between]: [`${createdAt} 00:00:00`, `${createdAt} 23:59:59`],
      };
    if (userId) where.userId = userId;

    if (search) {
      where[Op.or] = Object.keys(COLUMN_LABELS).map((key) => ({
        [key]: { [Op.like]: `%${search}%` },
      }));
    }

    const logs = await UserReplacementLog.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    const data = logs.map((log) => {
      const row = {};
      for (const key of Object.keys(COLUMN_LABELS)) {
        let value = log[key];
        if (key === "createdAt" && value) {
          value = formatDate(value);
        }
        row[COLUMN_LABELS[key]] = value || "";
      }
      return row;
    });

    // Add header if no data (to ensure at least one row)
    if (data.length === 0) {
      data.push(
        Object.fromEntries(Object.values(COLUMN_LABELS).map((l) => [l, ""]))
      );
    }

    // Create worksheet and workbook
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Logs");

    // Write to buffer
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    // Set headers and send
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader("Content-Disposition", "attachment; filename=logs.xlsx");
    res.send(buf);
  } catch (err) {
    console.error("Error generating Excel:", err);
    res.status(500).json({ error: "Failed to generate Excel" });
  }
};

module.exports = {
  handleAdminCreation,
  handleAdminLogin,
  handleAdminLogout,
  handleAdminGet,
  handleUpdateAdmin,
  excelDateToJSDate,
  handleExcelSheetUpload,
  handleMrData,
  handleDoctorDataUnderAdmin,
  handleDetailReportAdminPanel,
  formatTime,
  AnalyticReport,
  adminSideAnaylsisReport,
  basedFetch,
  questionsMigration,
  countDoctorsForAllMrsUnderAdmin,
  getAllUsersUnderAdmin,
  getAllUsersUnderAdminFlat,
  getUserById,
  updateUserById,
  addUser,
  deleteUser,
  deleteUserById,
  updateUser,
  fetchLog,
  getVacantUsers,
  getManagerLocation,
  getActiveIds,
  addReservedUser,
  getHQsByRole,
  getVacantUsersByRoleAndHQ,
  getReservedUserIds,
  getReservedUserDetails,
  replaceVacantWithReserved,
  getVacantUserDetailsById,
  getRegionsForSlm,
  getAllTlmLocations,
  downloadLogsExcel,
};
