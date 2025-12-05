const { Flm, Slm, Tlm, LoginLogFlm, LoginLogSlm, Doctor, Mr, QuizCategory, QuestionMatrix, CategoryMatrix, QuizReportData, PlayedDoctorCategory, PlayedDoctorQuestion } = require('../models')
const { sequelize } = require('../models')
const { Sequelize } = require('sequelize');
const moment = require('moment');
const doctor = require('../models/doctor');

const bcrypt = require("bcrypt");
const SALT_ROUNDS = 10;


const slmRegister = async (req, res) => {
  try {
    const { ID, NAME, PASSWORD, HQ, ZONE, REGION } = req.body;
    const slmExists = await Slm.findOne({ where: { SLMEmpID: ID } });

    const Id = req.params.id;
    // const tlm = await Tlm.findByPk(Id);
    const tlm = await Tlm.findOne({ where: { TLMEmpID: Id } });

    if (!tlm) {
      return res.status(404).json({
        msg: "TLM not found",
        success: false
      });
    }

    if (slmExists) {
      return res.status(400).json({
        msg: "SLM already exists",
        success: false,
      });
    }

     const hashedPassword = await bcrypt.hash(PASSWORD, SALT_ROUNDS);

    const newSlm = await Slm.create({
      SLMEmpID: ID,
      SLMName: NAME,
      Password: hashedPassword,
      HQ,
      ZONE,
      REGION,
      tlmId: Id
    });

    const slmObj = newSlm.toJSON();
    delete slmObj.Password;

    return res.status(201).json({
      msg: "Slm created successfully",
      success: true,
      Slm: slmObj,
    });
  } catch (error) {
    // console.log("Error in SLM create:", error.message);
    return res.status(500).json({
      success: false,
      errMsg: error.message,
    });
  }
};

const slmLogin = async (req, res) => {
  try {
    const { ID, PASSWORD } = req.body;

    const slm = await Slm.findOne({ where: { SLMEmpID: ID } });

    if (!slm) {
      return res.status(400).json({
        msg: "Slm not Found",
        success: false,
      });
    }

      const isValid = await bcrypt.compare(PASSWORD, slm.Password);

    if (!isValid) {
      return res.status(400).json({
        msg: "Password is not correct",
        success: false,
      });
    }

    const logCount = await LoginLogSlm.count({ where: { slmEmpID: ID } });

    await LoginLogSlm.create({
      slmEmpID: ID,
      timestamp: new Date(),
      cnt: logCount + 1,
    });

    const slmData = slm.toJSON();
    delete slmData.Password;

    return res.status(200).json({
      msg: "Login Done",
      success: true,
      slm: slmData,
    });
  } catch (error) {
    const errMsg = error.message;
    // console.log("Error in slm login:", errMsg);
    return res.status(500).json({
      success: false,
      errMsg,
    });
  }
};


const HandleAllSlm = async (req, res) => {
  try {
    const allslmData = await Slm.findAll({});

    const filterSlms = allslmData.filter((data) => data.status === "Active");

    res.status(201).json(filterSlms);
  } catch (err) {
    console.log(err);
    res
      .status(501)
      .send({ message: "Failed to fetch all slm..!!", success: false });
  }
};


const slmUpdateProfile = async (req, res) => {
  try {
    const slmId = req.params.id;
    const { slmID, slmName } = req.body;

    const slmExist = await Slm.findOne({ where: { SLMEmpID: slmId } });
    if (!slmExist) {
      return res.status(404).json({ message: "Slm not found..!!", success: false });
    }

    slmExist.status = "InActive";
    await slmExist.save();

    const newSlm = await Slm.create({
      SLMEmpID: slmID || slmExist.SLMEmpID,
      SLMName: slmName || slmExist.SLMName,
      Password: slmExist.Password,
      HQ: slmExist.HQ,
      ZONE: slmExist.ZONE,
      REGION: slmExist.REGION,
      status: "Active",
      tlmId: slmExist.tlmId
    });

    return res.status(200).json({
      message: "Slm profile updated successfully",
      success: true,
      slm: newSlm,
    });

  } catch (err) {
    console.log(err);
    return res.status(501).json({
      message: "Failed to update slm profile...!!",
      success: false,
    });
  }
};

const handleSLMSideReports = async (req, res) => {
  try {
    const slmId = req.params.id;

    // const slmExist = await Slm.findByPk(slmId, {
    const slmExist = await Slm.findOne({
      where: { SLMEmpID: slmId },
      include: [
        {
          model: Flm,
          as: 'flms',
          include: [
            {
              model: Mr,
              as: 'mrs',
              include: [
                {
                  model: Doctor,
                  as: 'Doctors',
                  include: [
                    {
                      model: QuizCategory,
                      as: 'QuizCategories',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });



    if (!slmExist) {
      return res
        .status(404)
        .json({ message: "SLM not found..!!", success: false });
    }

    const fetchDoctors = [];
    const fetchMrs = [];

    for (const flm of slmExist.flms) {
      for (const mr of flm.mrs) {
        fetchMrs.push(mr);
        for (const doctor of mr.Doctors) {
          fetchDoctors.push(doctor);
        }
      }
    }

    const doctors = fetchDoctors;
    const mrs = fetchMrs;

    const doctorTotalsCount = doctors.length;

    let mostPlayedCategoryName = "";
    let maxTotalPoints = 0;

    let lowestPlayedCategoryName = "";
    let minTotalPoints = 120000;

    doctors.forEach((doctor) => {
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
    });

    let mostLoginLogsMR = null;
    let maxLoginLogsCount = -1;

    let mostActiveMR = null;
    let maxActiveCount = -1;

    mrs.forEach((mr) => {
      const loginLogsCount = mr.loginLogs?.length || 0;

      if (loginLogsCount > maxLoginLogsCount) {
        maxLoginLogsCount = loginLogsCount;
        mostLoginLogsMR = {
          USERNAME: mr.USERNAME,
          MRID: mr.MRID,
          loginLogsCount: loginLogsCount,
        };
      }

      if (mr.activeCount > maxActiveCount) {
        maxActiveCount = mr.activeCount;
        mostActiveMR = {
          USERNAME: mr.USERNAME,
          MRID: mr.MRID,
          activeCount: mr.activeCount,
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

    const slmReports = {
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

    res.json(slmReports);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

const handleTop20MrUnderSlm = async (req, res) => {
  try {
    const SLMEmpID = req.params.id;

    const sql = `
      SELECT m.MRID, m.USERNAME, m.ZONE, m.REGION, m.HQ, m.activeCount
      FROM MRs m
      WHERE m.flmId IN (
        SELECT f.FLMEmpID 
        FROM Flms f
        WHERE f.slmId = :slmId
      )
    `;

    const mrs = await sequelize.query(sql, {
      replacements: { slmId: SLMEmpID },
      type: Sequelize.QueryTypes.SELECT
    });

    if (!mrs || mrs.length === 0) {
      return res.status(404).json({ msg: "No MRs found for the SLM" });
    }

    // console.log(mrs);

    const enrichedMRs = await Promise.all(
      mrs.map(async (mr) => {
        const doctorCount = await Doctor.count({
          where: { mrReference: mr.MRID },
        });

        return {
          MRID: mr.MRID,
          USERNAME: mr.USERNAME,
          ZONE: mr.ZONE,
          REGION: mr.REGION,
          HQ: mr.HQ,
          activeCount: mr.activeCount || 0,
          totalDoctors: doctorCount,
        };
      })
    );


    const top20MRS = enrichedMRs
      .sort((a, b) => b.activeCount - a.activeCount)  // Sort by activeCount in descending order
      .slice(0, 20);  // Take the top 20 MRs

    res.send(top20MRS);
  } catch (error) {
    // console.log("Error in handleTop20Mr", error);
    return res.status(500).json({
      msg: "Internal Server Error",
      err: error.message,
    });
  }
};

function formatTime(totalSeconds) {
  if (!totalSeconds || isNaN(totalSeconds)) return '00:00:00';

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (num) => String(num).padStart(2, '0');

  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

const slmSideAnalysisReport = async (req, res) => {
  try {
    const slmId = req.params.id;

    // const slmExist = await Slm.findByPk(slmId, {
    const slmExist = await Slm.findOne({
      where: { SLMEmpID: slmId },
      include: {
        model: Flm,
        as: 'flms',
        include: {
          model: Mr,
          as: 'mrs',
        },
      },
    });

    if (!slmExist) {
      return res.status(404).send({ message: 'SLM not found..!!', success: false });
    }

    const [questionData, categoryData, playedDoctorQuestionsData, playedDoctorCategoriesData] = await Promise.all([
      QuestionMatrix.findAll(),
      CategoryMatrix.findAll(),
      PlayedDoctorQuestion.findAll(),
      PlayedDoctorCategory.findAll(),
    ]);

    const userDetails = await Doctor.findAll({
      include: { model: Mr, as: 'Mr' }
    });

    const doctorsWithQuizData = await Doctor.findAll({
      include: [
        { model: QuizReportData, as: 'QuizReportData' },
        { model: PlayedDoctorQuestion, as: 'PlayedDoctorQuestions' },
        { model: PlayedDoctorCategory, as: 'PlayedDoctorCategories' },
      ]
    });

    const userReport = [];
    const questionReport = [];
    const categoryReport = [];

    for (const flmData of slmExist.flms) {
      for (const mr of flmData.mrs) {
        const doctorsUnderMr = userDetails.filter(
          (doc) => doc.mrReference && doc.mrReference.id === mr.id
        );

        for (const doctor of doctorsUnderMr) {
          const doctorData = doctorsWithQuizData.find(d => d.doctorId === doctor.doctorId) || {};
          const { QuizReportData = [], PlayedDoctorQuestions = [], PlayedDoctorCategories = [] } = doctorData;

          for (const playedDetail of QuizReportData) {
            userReport.push({
              MrName: mr.USERNAME || '',
              MrCode: mr.MRID || '',
              MrEmail: mr.EMAIL || '',
              MrHq: mr.HQ || '',
              MrRegion: mr.REGION || '',
              MrZone: mr.ZONE || '',
              MrCreatedOn: moment(mr.DOJ).format('DD-MM-YYYY'),
              MrLastSync: mr.lastSync || '',
              MrTimeSpend: formatTime(mr.mrSpendTime || 0),

              DrName: doctor.doctorName || '',
              DrCode: doctor.scCode || '',
              DrEmail: doctor.email || '',
              DrSpeciality: doctor.speciality || '',
              DrState: doctor.state || '',
              DrCity: doctor.city || '',
              DrPinCode: doctor.pincode || '',
              DrCreatedOn: moment(doctor.doc).format('DD-MM-YYYY'),
              DrPlayedQuizType: playedDetail.quizType || '',
              DrPlayedCategory: playedDetail.categoryName || '',
              DrPoints: playedDetail.TotalPoints || 0,
              DrPlayedDate: playedDetail.doc || '',
              DrStartPlayTime: playedDetail.startTime || '',
              DrEndPlayTime: playedDetail.endTime || '',
              DrTimeSpend: formatTime(playedDetail.totalTime || 0),
            });
          }

          for (const question of PlayedDoctorQuestions) {
            const matchedQuestion = questionData.find(q => q.questionObjId === question.questionObjId);
            questionReport.push({
              questionId: question.questionObjId || '',
              question: matchedQuestion?.question || '',
              questionCategory: matchedQuestion?.category || '',
              questionPoints: matchedQuestion?.points || 0,
              doctorId: doctor.doctorId,
              doctorName: doctor.doctorName,
            });
          }

          for (const category of PlayedDoctorCategories) {
            const matchedCategory = categoryData.find(c => c.categoryObjId === category.categoryObjId);
            categoryReport.push({
              categoryObjId: matchedCategory?.categoryObjId || '',
              categoryName: matchedCategory?.name || '',
              doctorId: doctor.doctorId,
              doctorName: doctor.doctorName,
              doctorCategoryPoints: matchedCategory?.points || 0,
            });
          }
        }
      }
    }

    for (const allQuestion of questionData) {
      const usage = allQuestion.usage || 0;
      const rightCount = allQuestion.correctFlag || 0;
      const accuracy = usage > 0 ? Math.round((rightCount / usage) * 100) : 0;
      const playedMatches = playedDoctorQuestionsData.filter(q => q.questionObjId === allQuestion.questionObjId);

      questionReport.push({
        questionId: allQuestion.questionObjId,
        question: allQuestion.question,
        category: allQuestion.category,
        NoAttempted: usage,
        userPlayedCount: playedMatches.length,
        rightCount,
        accuracy: `${accuracy}%`,
      });
    }

    for (const allCategory of categoryData) {
      const playedMatches = playedDoctorCategoriesData.filter(c => c.categoryObjId === allCategory.categoryObjId);

      categoryReport.push({
        categoryObjId: allCategory.categoryObjId,
        categoryName: allCategory.name,
        categoryDescription: allCategory.description,
        categoryIsActive: allCategory.isActive,
        categoryUsage: allCategory.usage || 0,
        userPlayedCount: playedMatches.length,
      });
    }

    res.status(201).json({ userReport, questionReport, categoryReport });
  } catch (err) {
    console.log(err);
    res.status(501).send({ message: 'Failed to load report..!!', success: false });
  }
};

const handleDetailReportSlmPanel = async (req, res) => {
  try {
    const slmId = req.params.id;

    if (!slmId) {
      return res.status(404).send({ message: "SLM ID not found...!!", success: false });
    }

    // const slmExist = await Slm.findByPk(slmId, {
    const slmExist = await Slm.findOne({
      where: { SLMEmpID: slmId },
      include: [
        {
          model: Flm,
          as: 'flms',
          include: [
            {
              model: Mr,
              as: 'mrs',
              include: [
                {
                  model: Doctor,
                  as: 'Doctors',
                  include: [
                    {
                      model: QuizCategory,
                      as: 'QuizCategories',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });

    // console.log("slmExist",slmExist)

    if (!slmExist) {
      return res.status(401).send({ message: "SLM not found..!!!", success: false });
    }


    const detailPatientlist = [];


    if (slmExist.flms && slmExist.flms.length > 0) {
      // console.log("slmExist",slmExist)
      slmExist.flms.forEach(flm => {
        if (flm.mrs && flm.mrs.length > 0) {
          flm.mrs.forEach(mrs => {
            const report = {
              SID: slmExist.SLMEmpID,
              SNAME: slmExist.SLMName,
              SHQ: slmExist.HQ,
              SREGION: slmExist.REGION,
              SZONE: slmExist.ZONE,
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
              MDOJ: moment(mrs.DOJ, "DD/MM/YYYY").format("DD-MM-YYYY") || "",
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
              mrs.Doctors.forEach(doctor => {
                const doctorInfo = {
                  DNAME: doctor.doctorName || "",
                  DNUMBER: doctor.scCode || "",
                  DEMAIL: doctor.email || "",
                  DSPEC: doctor.speciality || "",
                  DCITY: doctor.city || "",
                  DSTATE: doctor.state || "",
                  DLOCALITY: doctor.locality || "",
                  DPINCODE: doctor.pincode || "",
                  DDOC: moment(doctor.doc).format("DD-MM-YYYY") || "",
                };
                const reportWithDoctor = { ...report, ...doctorInfo };


                if (doctor.QuizCategories && doctor.QuizCategories.length > 0) {
                  doctor.QuizCategories.forEach(quizCategory => {
                    const quizCategoryInfo = {
                      QUIZ_CATEGORY_NAME: quizCategory.categoryName,
                      QUIZ_IS_PLAYED: quizCategory.isPlayed,
                      QUIZ_TOTAL_POINTS: quizCategory.TotalPoints,
                      QUIZ_DOC: quizCategory.doc,
                      QUIZ_START_TIME: quizCategory.startTime,
                      QUIZ_END_TIME: quizCategory.endTime,
                    };
                    const reportWithQuiz = {
                      ...reportWithDoctor,
                      ...quizCategoryInfo,
                    };
                    detailPatientlist.push(reportWithQuiz);
                  });
                } else {
                  detailPatientlist.push(reportWithDoctor);
                }
              });
            } else {
              detailPatientlist.push(report);
            }
          });
        }
      });
    }

    res.status(201).json(detailPatientlist);
  } catch (error) {
    console.error(error);
    res.status(500).send({ message: "Internal Server Error", success: false });
  }
};

const getDoctorName = async (req, res) => {
  try {
    const slmId = req.params.id;

    // const slmExist = await Slm.findByPk(slmId, {
    const slmExist = await Slm.findOne({
      where: { SLMEmpID: slmId },
      include: [
        {
          model: Flm,
          as: 'flms',
          include: [
            {
              model: Mr,
              as: 'mrs',
              include: [
                {
                  model: Doctor,
                  as: 'Doctors',
                  include: [
                    {
                      model: QuizCategory,
                      as: 'QuizCategories',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });

    if (!slmExist) {
      return res
        .status(404)
        .send({ message: "SLM not found..!!", success: false });
    }

    const reportDocs = [];

    for (const flm of slmExist.flms) {
      for (const mr of flm.mrs) {
        for (const doctor of mr.Doctors) {
          for (const quizCategory of doctor.QuizCategories) {
            const report = {
              mrId: mr.MRID,
              username: mr.USERNAME,
              hq: mr.HQ,
              region: mr.REGION,
              doctorName: doctor.doctorName,
              scCode: doctor.scCode,
              quizCategories: [
                {
                  categoryName: quizCategory.categoryName,
                  isPlayed: quizCategory.isPlayed,
                  totalPoints: quizCategory.TotalPoints,
                  doc: quizCategory.doc,
                  startTime: quizCategory.startTime,
                  endTime: quizCategory.endTime,
                  id: quizCategory.id
                },
              ],
            };
            reportDocs.push(report);
          }
        }
      }
    }

    res.status(201).json(reportDocs);
  } catch (error) {
    console.error(error);
    const errorMessage = error.message;
    return res
      .status(500)
      .json({ message: "Internal Server Error", errorMessage });
  }
};




module.exports = { slmRegister, slmLogin, HandleAllSlm, slmUpdateProfile, handleSLMSideReports, handleTop20MrUnderSlm, slmSideAnalysisReport, handleDetailReportSlmPanel, getDoctorName }
