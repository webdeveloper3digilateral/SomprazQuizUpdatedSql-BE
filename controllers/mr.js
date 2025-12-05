
// const mrModel = require("../models/mr");
const nodemailer = require("nodemailer");
const xlsx = require("xlsx");
const { Sequelize, Op , fn, col, literal} = require('sequelize');
const moment = require('moment');

const { Flm, Mr, LoginLogMr, Doctor, QuizCategory, QuizReportData, Admin , Tlm, Slm, FlmMr, PlayedDoctorQuestion} = require("../models");

const bcrypt = require("bcrypt");
const SALT_ROUNDS = 10;


const createMr = async (req, res) => {
    try {
      const FLMEmpID = req.params.id;
      // console.log("flmempid:",FLMEmpID)
  
      const flm = await Flm.findOne({ 
        where: { FLMEmpID },
        attributes: ['FLMEmpID'], 
       });
        // console.log(flm)
      if (!flm) {
        return res.status(400).json({ msg: "FLM Not Found" });
      }
  
      const { USERNAME, MRID, PASSWORD, EMAIL, ROLE, HQ, REGION, ZONE, BUSINESSUNIT, DOJ } = req.body;
  
      
      const existingMr = await Mr.findOne({ where: { MRID } });
      if (existingMr) {
        return res.status(400).json({ msg: "MR already exists", MRID });
      }
  
      const mrExistEmail = await Mr.findOne({ where: { EMAIL } });
      if (mrExistEmail) {
        return res.status(400).json({ message: "MR with same email found in database..!!", success: false });
      }
  
      // 🔥 Hash password before storing
    const hashedPassword = await bcrypt.hash(PASSWORD, SALT_ROUNDS);
    
      const newMr = await Mr.create({
        USERNAME,
        MRID,
        PASSWORD:hashedPassword,
        EMAIL,
        ROLE,
        HQ,
        REGION,
        ZONE,
        BUSINESSUNIT,
        DOJ,
        flmId: FLMEmpID
      });
  
      
      await LoginLogMr.create({
        MRID: MRID,
        timestamp: new Date(),
      });
  
      
      await flm.addMr(newMr); 

        const mrObj = newMr.toJSON();
    delete mrObj.PASSWORD;
  
      return res.status(200).json({msg:"MR created successfully",newMr:mrObj});
  
    } catch (error) {
      return res.status(500).json({
        msg: "Internal Server Error",
        err: error.message,
      });
    }
  };
  

const loginMr = async (req, res) => {
    try {
      const { MRID, PASSWORD } = req.body;
  
      if (!PASSWORD || !MRID) {
        return res.status(401).json({ message: "Please fill all credentials..!!", success: false });
      }
  
      const mr = await Mr.findOne({ where: { MRID } });
  
      if (!mr) {
        return res.status(400).json({ message: "MR Not Found", success: false });
      }
  // console.log("PASSWORDDD",PASSWORD)
  // console.log("PASSWORDDD",mr.PASSWORD)
       const isValid = await bcrypt.compare(PASSWORD, mr.PASSWORD);
    if (!isValid) {
      return res.status(402).json({ message: "Incorrect credentials..!!", success: false });
    }
  
     
      await LoginLogMr.create({
        MRID: MRID,
        timestamp: new Date(),
      });
  
        const mrObj = mr.toJSON();
    delete mrObj.PASSWORD;

    return res.status(200).json({
      success: true,
      mrId: mr.id,
      MRID,
      mrName: mr.USERNAME,
      mr: mrObj,
    });
  
    } catch (error) {
      return res.status(500).json({
        msg: "Internal Server Error",
        err: error.message,
      });
    }
  };
  
const handleForgetPassword = async (req, res) => { 
  try { 
      const { MRID } = req.body;      
      const mrExist = await Mr.findOne({ where: { MRID } });

if (!mrExist) {
  return res.status(404).send({
    message: "MR Not found...!!!",
    success: false,
  });
}

const { PASSWORD, EMAIL, USERNAME } = mrExist;

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: "digilateraldev@gmail.com",
    // pass: "ohax atcp umht xked",
    pass: "vosoojqysyjencop"
  },
});

const mailOptions = {
  // from: "digiLateralQuizPanel@gmail.com",
  from: "digilateraldev@gmail.com",
  to: EMAIL,
  subject: "Password API correctly working take your Password...",
  html: `
    <div style="border: 1px solid #000; padding: 10px; text-align: center;">
      <h3>Dear ${USERNAME}</h3>
      <p>Your password for <span style="background-color: blue; color: white; padding: 3px;">4ForSure Quiz</span> is: <strong>${PASSWORD}</strong></p>
      <p>Please keep this information secure.</p>
      <p>If you didn't request this, please ignore this email.</p>
    </div>
  `,
};

transporter.sendMail(mailOptions, (error, info) => {
  if (error) {
    console.error("Email Error:", error); 
    return res.status(500).send({
      message: "Error sending email",
      success: false,
    });
  } else {
    return res.status(200).send({
      message: "Password sent successfully",
      success: true,
    });
  }
});
} catch (err) { 
    console.log(err); return res.status(500).json({ message: "Internal Server Error", success: false }); 
} };

const lastSyncMr = async (req, res) => {
  try {
    const { mrID, lastSyncStatus } = req.body;

    const mrExist = await Mr.findOne({ where: { MRID : mrID} });
    // console.log("mrExist:",mrExist)

    if (!mrExist) {
      return res.status(404).send({ message: "MR not found..!!", success: false });
    }
     
    mrExist.lastSync = lastSyncStatus;
    await mrExist.save();

    res.status(201).send({
      message: "Last sync of MR logged successfully..",
      success: true
    });

  } catch (err) {
    console.error("Error logging lastSync:", err);
    res.status(501).send({
      message: "Failed to log last sync of MR..!!",
      success: false
    });
  }
};

const GetDoctorsByMR = async (req, res) => {
  const mrId = req.params.id;

  try {
    const doctors = await Doctor.findAll({
      where: { mrReference: mrId },
      include: [
        { model: QuizCategory,
          as: 'QuizCategories',
         },  
        { model: QuizReportData,
          as: 'QuizReportData',
         } 
      ]
    });

    return res.status(200).json({ doctors });
  } catch (error) {
    console.error("Error fetching doctors by MR:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};

const handleUpload = async (req, res) => {
  try {
    const AdminId = req.params.id;
    // const admin = await Admin.findByPk(AdminId);
    const admin = await Admin.findOne({ where: { AdminId: AdminId } });

    if (!admin) {
      return res.status(400).json({ msg: "Admin Not Found" });
    }

    const workbook = xlsx.readFile(req.file.path);
    const sheetName = workbook.SheetNames[0];
    const sheetData = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName]);

    for (const row of sheetData) {
      const requiredFields = [
        'MRID',
        'MRNAME',
        'MREMAIL',
        'MRPASSWORD',
        'MRROLE',
        'MRHQ',
        'MRREGION',
        'MRZONE',
        'MRBUSSINESSUNIT',
        'MRDOJ',
        'DOCTORNAME',
        'DOCTORSCCODE',
        'DOCTORCITY',
        'DOCTORSTATE',
        'DOCTORLOCALITY'
      ];

      
      // Check for missing required fields
      const missingFields = requiredFields.filter(field => {
        const value = row[field];
        return value === undefined || value === null || value === '' || Number.isNaN(value);
      });

      if (missingFields.length > 0) {
        console.log(`Skipping row due to missing fields: ${missingFields.join(', ')}`);
        console.log('Row content:', row);
        continue; // Skip this row
      }

      // Destructure and sanitize
      const {
        MRID,
        MRNAME,
        MREMAIL,
        MRPASSWORD,
        MRROLE,
        MRHQ,
        MRREGION,
        MRZONE,
        MRBUSSINESSUNIT,
        MRDOJ,
        DOCTORNAME,
        DOCTORSCCODE,
        DOCTORCITY,
        DOCTORSTATE,
        DOCTORLOCALITY
      } = row;

      // // Sanitize SCCode (remove unwanted backticks and whitespace)
      // const cleanSCCode = typeof DOCTORSCCODE === "string" 
      //   ? DOCTORSCCODE.replace(/`/g, "").trim()
      //   : null; // Treat empty or missing SCCode as null
  
      // if (!cleanSCCode) {
      //   console.log("Skipping row due to missing or invalid SCCode.");
      //   continue; // Skip this row if SCCode is invalid
      // }

      // Convert MRDOJ if it's in Excel serial number format
      const DOJ = typeof MRDOJ === 'number'
        ? new Date((MRDOJ - 25569) * 86400 * 1000).toISOString().split('T')[0]  // Excel date serial conversion
        : new Date(MRDOJ).toISOString().split('T')[0];  

    
      const existingMr = await Mr.findOne({ where: { MRID } });

      if (existingMr) {
        await existingMr.update({
          USERNAME: MRNAME,
          PASSWORD: MRPASSWORD,
          EMAIL: MREMAIL,
          ROLE: MRROLE,
          HQ: MRHQ,
          REGION: MRREGION,
          ZONE: MRZONE,
          BUSINESSUNIT: MRBUSSINESSUNIT,
          DOJ,
        });
      } else {
        const newMr = await Mr.create({
          MRID,
          USERNAME: MRNAME,
          PASSWORD: MRPASSWORD,
          EMAIL: MREMAIL,
          ROLE: MRROLE,
          HQ: MRHQ,
          REGION: MRREGION,
          ZONE: MRZONE,
          BUSINESSUNIT: MRBUSSINESSUNIT,
          DOJ,
        });

        await admin.addMr(newMr);
      }

  
      await Doctor.create({
        doctorName: DOCTORNAME,
        scCode: DOCTORSCCODE,
        city: DOCTORCITY,
        state: DOCTORSTATE,
        locality: DOCTORLOCALITY,
        doc: new Date(),
        mrReference: MRID,
      });
    }


    return res.status(200).json({ message: "Data uploaded successfully" });

  } catch (error) {
    console.error("Upload Error:", error);
    return res.status(500).json({
      error: "Internal server error",
      err: error.message,
    });
  }
};

const handleAdminSideReports = async (req, res) => {
  try {
    const doctors = await Doctor.findAll({
      include: [
        {
          model: QuizCategory,
          as: 'QuizCategories',
        },
        {
          model: QuizReportData,
          as: 'QuizReportData',
        },
      ],
    });

    const mrs = await Mr.findAll();

    let doctorTotalsCount = doctors.length;

    let mostPlayedCategoryName = "";
    let maxTotalPoints = 0;

    let lowestPlayedCategoryName = "";
    let minTotalPoints = 120000;

    
    doctors.forEach((doctor) => {
      if (doctor.QuizCategories && Array.isArray(doctor.QuizCategories)) {
        doctor.QuizCategories.forEach((category) => {
          if (category.TotalPoints > maxTotalPoints) {
            maxTotalPoints = category.TotalPoints;
            mostPlayedCategoryName = category.categoryName;
          }

          if (category.TotalPoints < minTotalPoints) {
            minTotalPoints = category.TotalPoints;
            lowestPlayedCategoryName = category.categoryName;
          }
        });
      }
    });

    let mostLoginLogsMR = null;
    let maxLoginLogsCount = -1;

    let mostActiveMR = null;
    let maxActiveCount = -1;

    
    mrs.forEach((mr) => {
      const loginLogsCount = Array.isArray(mr.loginLogs) ? mr.loginLogs.length : 0;  
      if (loginLogsCount > maxLoginLogsCount) {
        maxLoginLogsCount = loginLogsCount;
        mostLoginLogsMR = {
          MRUSERNAME: mr.USERNAME,
          MRID: mr.MRID,
          loginLogsCount: loginLogsCount,
        };
      }
      
      const activeCount = mr.activeCount || 0;  
      if (activeCount > maxActiveCount) {
        maxActiveCount = activeCount;
        mostActiveMR = {
          MRUSERNAME: mr.USERNAME,
          MRID: mr.MRID,
          activeCount: activeCount,
        };
      }
    });

    const regionActiveCounts = {};
    mrs.forEach((mr) => {
      if (mr.REGION && mr.activeCount > 0) {
        if (!regionActiveCounts[mr.REGION]) {
          regionActiveCounts[mr.REGION] = 0;
        }
        regionActiveCounts[mr.REGION] += mr.activeCount;
      }
    });

    const topRegions = Object.entries(regionActiveCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([region, activeCount]) => ({ region, activeCount }));

    const adminReports = {
      doctors: doctors.length,
      mrs: mrs.length,
      mostPlayedCategory: mostPlayedCategoryName,
      maxTotalPoints: maxTotalPoints,
      lowestPlayedCategory: lowestPlayedCategoryName,
      minTotalPoints: minTotalPoints,
      mostLoginLogsMR: mostLoginLogsMR,
      mostActiveMR: mostActiveMR,
      topRegions: topRegions,
      totalDoctors: doctorTotalsCount,
    };

    res.json(adminReports);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};

const handleAllMrDoctorsData = async (req, res) => {
  try {
    const mrsWithDoctors = await Mr.findAll({
      include: [
        {
          model: Doctor,
          as:'Doctors',
          attributes: ['doctorId','doctorName', 'scCode', 'city', 'state'],
        },
      ],
    });

    const result = mrsWithDoctors.map((mr) => {
      const baseData = {
        MRUSERNAME: mr.USERNAME,
        MRID: mr.MRID,
        PASSWORD: mr.PASSWORD,
        EMAIL: mr.EMAIL,
        ROLE: mr.ROLE,
        HQ: mr.HQ,
        REGION: mr.REGION,
        BUSINESSUNIT: mr.BUSINESSUNIT,
        DOJ: mr.DOJ,
        LOGINLOGS: Array.isArray(mr.loginLogs) ? mr.loginLogs.length : 0, 
        doctorDetails: [], 
      };

   mr.Doctors.forEach((doc) => {
        const doctorData = {
          doctorName: doc.doctorName,
          scCode: doc.scCode || "",  
          city: doc.city || "",  
          state: doc.state || "",  
        };

        baseData.doctorDetails.push(doctorData);
      });

      return baseData; 
    });

    return res.json(result);
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ success: false, errMsg: error.message, error: 'Internal Server Error' });
  }
};

const formatDate = (date) => {
  const d = new Date(date);
  if (isNaN(d)) return "Date Not Available";
  const day = d.getDate().toString().padStart(2, "0");
  const month = (d.getMonth() + 1).toString().padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
};

const handleAllMrDoctorsDataV2 = async (req, res) => {
  try {
    const mrsAndDoctors = await Mr.findAll({
      attributes: [
        "USERNAME",
        "MRID",
        "PASSWORD",
        "EMAIL",
        "ROLE",
        "HQ",
        "REGION",
        "BUSINESSUNIT",
        "DOJ",
      ],
      include: [
        {
          model: Doctor,
          as: "Doctors",
          attributes: [
            "doctorName",
            "scCode",
            "city",
            "locality",
            "state",
            "doc",
          ],
          include: [
            {
              model: QuizCategory,
              as: "QuizCategories",
              attributes: ["categoryName", "TotalPoints", "doc"],
            },
          ],
        },
        {
          model: LoginLogMr,
          as: "loginLogs",
          attributes: [],
          required: false,
        },
      ],
    });


    const rows = mrsAndDoctors.map((mr) => {
      const mrData = {
        MRUSERNAME: mr.USERNAME,
        MRID: mr.MRID,
        PASSWORD: mr.PASSWORD,
        EMAIL: mr.EMAIL,
        ROLE: mr.ROLE,
        HQ: mr.HQ,
        REGION: mr.REGION,
        BUSINESSUNIT: mr.BUSINESSUNIT,
        DOJ: mr.DOJ,
        loginLogs: mr.loginLogs ? mr.loginLogs.length : 0, 
        doctorDetails: [], 
      };

      const doctors = mr.Doctors || [];
      doctors.forEach((doctor) => {
        const doctorData = {
          doctorName: doctor.doctorName,
          scCode: doctor.scCode || "",
          city: doctor.city || "",
          locality: doctor.locality || "",
          state: doctor.state || "",
          doc: doctor.doc || "Date Not Available", 
          quizCategories: [], 
          TotalCategoryPlayed: 0, 
        };

        const quizCategories = doctor.QuizCategories || [];
        doctorData.TotalCategoryPlayed = quizCategories.length; 

        quizCategories.forEach((category) => {
          doctorData.quizCategories.push({
            categoryName: category.categoryName,
            Points: category.TotalPoints || 0,
            DateOfPlayed: formatDate(category.doc),
          });
        });

        
        mrData.doctorDetails.push(doctorData);
      });

      return mrData;
    });

    return res.json(rows);
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ success: false, errMsg: error.message, error: "Internal Server Error" });
  }
};

const handleAllMrDoctorsDataV3 = async (req, res) => {
  try {
    const mrsAndDoctors = await Mr.findAll({
      include: [
        {
          model: LoginLogMr,
          as: 'loginLogs',
          required: false, 
          attributes: [],
        },
        {
          model: Doctor,
          required: false,
          as:'Doctors',
          include: [
            {
              model: QuizCategory,
              required: false,
              as:'QuizCategories'
            },
          ],
        },
      ],
      attributes: {
        include: [
          [
            
            Sequelize.fn("COUNT", Sequelize.col("loginLogs.id")),
            "LOGINLOGS",
          ],
        ],
      },
      group: [
        "Mr.MRID",
        "Doctors.doctorId",
        "Doctors->QuizCategories.id", 
      ],
    });

    const rows = mrsAndDoctors.map((mr) => {
      const mrData = {
        MRUSERNAME: mr.USERNAME,
        MRID: mr.MRID,
        PASSWORD: mr.PASSWORD,
        EMAIL: mr.EMAIL,
        ROLE: mr.ROLE,
        HQ: mr.HQ,
        REGION: mr.REGION,
        BUSINESSUNIT: mr.BUSINESSUNIT,
        DOJ: mr.DOJ,
        loginLogs: mr.get("LOGINLOGS") || 0, 
        doctorDetails: [], 
      };

  
  const doctorsData = mr.Doctors?.map((doctor) => {
    const quizCategories = doctor.QuizCategories || [];

    
    const categoryData = quizCategories.map((category) => ({
      categoryName: category.categoryName,
      Points: category.TotalPoints || 0,
      DateOfPlayed: category.doc
        ? formatDate(new Date(category.doc))
        : "Date Not Available",
    }));

   
    const totalCategoryPlayed = categoryData.length;

    
    const totalPointsInCategory = categoryData.reduce(
      (sum, c) => sum + c.Points,
      0
    );

    return {
      doctorName: doctor.doctorName,
      scCode: doctor.scCode || "",
      city: doctor.city || "",
      locality: doctor.locality || "",
      state: doctor.state || "",
      doc: doctor.doc || "Date Not Available", 
      quizCategories: categoryData,
      totalCategoryPlayed,
      totalPointsInCategory,
    };
  });

  
  mrData.doctorDetails = doctorsData;

  return mrData;
    });

    return res.json(rows);
  } catch (error) {
    console.error(error);
    const errMsg = error.message;
    return res.status(500).json({
      success: false,
      errMsg,
      error: "Internal Server Error",
    });
  }
};


const handleTopMrByDoctor = async (req, res) => {
  try {
    const result = await Mr.findAll({
      attributes: [
        'MRID',
        'USERNAME',
        [
          Sequelize.literal(`
            (SELECT COUNT(*)
             FROM quizreportdata AS qrd
             INNER JOIN doctors AS d ON d.doctorId = qrd.doctorId
             WHERE d.mrReference = Mr.MRID) 
          `),
          'doctorCount'
        ]
      ],
      include: [
        {
          model: Doctor,
          as: 'Doctors',
          attributes: [],
          required: false 
        }
      ],
      group: ['Mr.MRID', 'Mr.USERNAME'],
      order: [[Sequelize.literal('doctorCount'), 'DESC']],
      limit: 5,
      raw: true
    });

    return res.json(result);
  } catch (error) {
    console.log("Error in handleTopMrByDoctor");
    return res.status(500).json({
      msg: "Internal Server Error",
      err: error.message
    });
  }
};


const handleTopCategoryChart = async (req, res) => {
  try {
    const result = await QuizReportData.findAll({
      attributes: [
        [Sequelize.fn('COUNT', Sequelize.col('categoryName')), 'Count'],  
        'categoryName',
      ],
      include: [
        {
          model: Doctor,
          as: 'Doctor',  
          include: [
            {
              model: Mr,
              as: 'Mr',  
              attributes: [],
            },
          ],
          attributes: [],
        },
      ],
      group: ['categoryName'],  
      order: [[Sequelize.fn('COUNT', Sequelize.col('categoryName')), 'DESC']],  
      raw: true,
    });

    return res.json(result);
  } catch (error) {
    console.log('Error in handleTopCategoryChart', error);
    return res.status(500).json({
      msg: 'Internal Server Error',
      err: error.message,
    });
  }
};





const handleTop20Mr = async (req, res) => {
  try {
    const adminId = req.params.adminId;

	  const admin = await Admin.findOne({
  where: { AdminId: adminId },
  include: [{
    model: Tlm,
    as: 'Tlms',
    include: [{
      model: Slm,
      as: 'slms',
      include: [{
        model: Flm,
        as: 'flms',
        include: [{
          model: Mr,
          as: 'mrs',
          attributes: ['MRID']
        }]
      }]
    }]
  }]
});
   


	  if (!admin) {
      return res.status(404).json({ msg: "Admin not found" });
    }


    // Use correct property names based on aliases: Tlms, slms, flms, mrs
    const mrIds = admin.Tlms?.flatMap(tlm =>
      tlm.slms?.flatMap(slm =>
        slm.flms?.flatMap(flm =>
          flm.mrs?.map(mr => mr.MRID) || []
        ) || []
      ) || []
    ) || [];

//     console.log("Tlms", admin.Tlms?.length);
// console.log("Slms", admin.Tlms?.[0]?.Slms?.length);
// console.log("flms", admin.Tlms?.[0]?.Slms?.[0]?.flms?.length);
// console.log("mrs", admin.Tlms?.[0]?.Slms?.[0]?.flms?.[0]?.mrs);


    if (mrIds.length === 0) {
      return res.status(404).json({ msg: "No MR records found for this admin" });
    }

    const top20MRs = await Mr.findAll({
      where: {
        MRID: {
          [Op.in]: mrIds
        }
      },
      attributes: [
        'MRID', 'USERNAME', 'ZONE', 'REGION', 'HQ', 'activeCount',
        [Sequelize.literal('(SELECT COUNT(*) FROM quizreportdata AS qrd INNER JOIN doctors AS d ON d.doctorId = qrd.doctorId WHERE d.mrReference = Mr.MRID)'), 'totalDoctors']
      ],
      include: [
        {
          model: Doctor,
          as: 'Doctors',
          required: false,
          include: [
            {
              model: QuizReportData,
              as: 'QuizReportData',
              required: false,
              attributes: []
            }
          ],
          attributes: []
        }
      ],
      group: ['Mr.MRID'],
      order: [[Sequelize.literal('totalDoctors'), 'DESC']],
      limit: 20
    });

    

    return res.json(top20MRs);
  } catch (error) {
    console.error("Error in handleTop20Mr", error);
    return res.status(500).json({
      msg: "Internal Server Error",
      err: error.message,
    });
  }
};



















const handleMrsRegion = async (req, res) => {
  try {
    const regions = await Mr.findAll({
      attributes: ['REGION', 'MRID'],
      raw: true,
    });

    const seen = new Set();
    const uniqueRegions = regions.filter((entry) => {
      if (!seen.has(entry.REGION)) {
        seen.add(entry.REGION);
        return true;
      }
      return false;
    });

    return res.json(uniqueRegions);
  }  catch (error) {
    console.error(error);
    const err = error.message;
    res.status(500).json({
      error: "Internal server error",
      err,
    });
  }
};

const handleGetMrById = async (req, res) => {
  try {
    // const mr = await Mr.findByPk(req.params.id);
    const mr = await Mr.findOne({ where: { MRID: req.params.id } });

    if (!mr) {
      return res.status(404).json({
        error: "Mr record not found",
      });
    }

    return res.status(200).json(mr);
  } catch (error) {
    console.error(error);
    const err = error.message;
    res.status(500).json({
      error: "Internal server error",
      err,
    });
  }
};

const handleMrUpdate = async (req, res) => {
  try {
    const { id, ...mr } = req.body;

    const [updatedRowCount] = await Mr.update(mr, {
      where: { MRID: id },
    });

    if (updatedRowCount === 0) {
      return res.status(404).json({ error: "MR record not found" });
    }


    const updatedMr = await Mr.findOne({ where: { MRID: id } });

    if (!updatedMr) {
      return res.status(404).json({ error: "Updated MR record not found" });
    }

    const MR = updatedMr.toJSON();
    delete MR.PASSWORD;

    return res.status(200).json({msg:"MR updated", MR});
  } catch (error) {
    console.error(error);
    const err = error.message;
    res.status(500).json({
      error: "Internal server error",
      err,
    });
  }
};

const handleDashboardScore = async (req, res) => {
  try {
   
    const quizCategories = await QuizCategory.findAll({
      include: [
        {
          model: Doctor,  
          attributes: ['doctorName'],
          as:'Doctor'
        },
      ],
    });

    
    const categoryData = {};

    
    quizCategories.forEach((quizCategory) => {
      // console.log("quizCategory",quizCategory.Doctor); 
      // const doctorName = quizCategory.Doctor.name;  
      const doctorName = quizCategory.Doctor?.doctorName || "Unknown Doctor";
      const { categoryName, TotalPoints } = quizCategory; 

      
      if (!categoryData[categoryName]) {
        categoryData[categoryName] = [];
      }

      categoryData[categoryName].push({
        doctorName,
        doctorId: quizCategory.Doctor?.doctorId,
        TotalPoints,
      });
    });

    
    Object.keys(categoryData).forEach((category) => {
      categoryData[category].sort((a, b) => {
        if (b.TotalPoints === a.TotalPoints) {
          return a.doctorName.localeCompare(b.doctorName);
        }
        return b.TotalPoints - a.TotalPoints;
      });
    });

    return res.status(200).json({
      success: true,
      data: categoryData,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: 'An error occurred while fetching the quiz data.',
    });
  }
};

const handleGetDashboardScore = async (req, res) => {
  try {
    const { State } = req.body; 

      const doctors = await Doctor.findAll({
      where: { state: State }, 
      include: [
        {
          model: QuizCategory,
          attributes: ['categoryName', 'TotalPoints', 'doc'],  
          as:'QuizCategories'
        },
      ],
    });

    const categoryData = {};

    doctors.forEach((doctor) => {
      doctor.QuizCategories.forEach((category) => {
        const doctorName = doctor.doctorName; 
        const { categoryName, TotalPoints } = category; 

        if (!categoryData[categoryName]) {
          categoryData[categoryName] = [];
        }

        categoryData[categoryName].push({
          doctorName,
          TotalPoints,
        });
      });
    });

    Object.keys(categoryData).forEach((category) => {
      categoryData[category].sort((a, b) => {
        if (b.TotalPoints === a.TotalPoints) {
          return a.doctorName.localeCompare(b.doctorName); 
        }
        return b.TotalPoints - a.TotalPoints; 
      });
    });

    
    return res.status(200).json({
      success: true,
      data: categoryData,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: 'An error occurred while fetching the quiz data.',
    });
  }
};

const handleAdminMrs = async (req, res) => {
  try {
    const adminId = req.params.id;
    // const admin = await Admin.findByPk(adminId, {
    const admin = await Admin.findOne({ where: { AdminId: adminId },
      where: { AdminId: adminId },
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
                      include: [
                        {
                          model: FlmMr,
                          as: "FlmMrForMr",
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

    if (!admin) {
      return res.status(404).json({ msg: "Admin not found" });
    }

    const mrResponse = [];
    admin.Tlms.forEach((tlm) => {
      tlm.Slms.forEach((slm) => {
        slm.flms.forEach((flm) => {
          flm.mrs.forEach((mr) => {
            mrResponse.push({
              USERNAME: mr.USERNAME,
              MRID: mr.MRID,
              PASSWORD: mr.PASSWORD,
              EMAIL: mr.EMAIL,
              ROLE: mr.ROLE,
              HQ: mr.HQ,
              REGION: mr.REGION,
              ZONE: mr.ZONE,
              BUSINESSUNIT: mr.BUSINESSUNIT,
              DOJ: mr.DOJ,
              lastSync: mr.lastSync,
              mrSpendTime: mr.mrSpendTime,
              activeCount: mr.activeCount,
            });
          });
        });
      });
    });

    return res.json(mrResponse);

  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Internal server error",
      err: error.message,
    });
  }
};

  module.exports = 
  {createMr, loginMr , handleForgetPassword, lastSyncMr, GetDoctorsByMR, handleUpload, handleAdminSideReports, handleAllMrDoctorsData, handleAllMrDoctorsDataV2, handleAllMrDoctorsDataV3, handleTopMrByDoctor, handleTopCategoryChart, handleTop20Mr, handleMrsRegion, handleGetMrById, handleMrUpdate, handleDashboardScore, handleGetDashboardScore,handleAdminMrs, }
