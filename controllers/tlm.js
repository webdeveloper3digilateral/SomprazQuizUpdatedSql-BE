const {Admin, AdminTlm, Flm,Slm,Tlm,LoginLog,LoginLogMr,LoginLogFlm, LoginLogSlm, Doctor, Mr, QuizCategory, QuestionMatrix, CategoryMatrix, QuizReportData} = require('../models')
const moment = require("moment");

const bcrypt = require("bcrypt");
const SALT_ROUNDS = 10;


const tlmRegister = async (req, res) => {
    try {
      const { ID, NAME, PASSWORD, HQ, ZONE } = req.body;
  
      const tlmExists = await Tlm.findOne({ where: { TLMEmpID: ID } });
  
      if (tlmExists) {
        return res.status(400).json({
          msg: "Tlm Already Exists",
          success: false,
        });
      }
  
    
      const adminId = req.params.id;
      const admin = await Admin.findOne({ where: { AdminId: adminId } }); 
  
      if (!admin) {
        return res.status(404).json({
          msg: "Admin not found",
          success: false,
        });
      }
  
     const hashedPassword = await bcrypt.hash(PASSWORD, SALT_ROUNDS);

    const newTlm = await Tlm.create({
      TLMEmpID: ID,
      TLMName: NAME,
      Password: hashedPassword,
      HQ,
      ZONE,
    });

    await admin.addTlm(newTlm); 

    const tlmObj = newTlm.toJSON();
    delete tlmObj.Password;

    return res.status(201).json({
      msg: "Tlm created successfully",
      success: true,
      tlm: tlmObj,
    });
    } catch (error) {
      // console.log("Error in Tlm Create:", error.message);
      return res.status(500).json({
        success: false,
        errMsg: error.message,
      });
    }
  };

const tlmLogin = async (req, res) => {
try {
    const { ID, PASSWORD } = req.body;

    const tlm = await Tlm.findOne({ where: { TLMEmpID: ID } });

    if (!tlm) {
    return res.status(400).json({
        msg: "Tlm not Found",
        success: false,
    });
    }

 const isValid = await bcrypt.compare(PASSWORD, tlm.Password);

    if (!isValid) {
      return res.status(400).json({
        msg: "Password is not correct",
        success: false,
      });
    }

    const previousLogsCount = await LoginLog.count({
      where: { tlmEmpID: tlm.TLMEmpID },
    });

    await LoginLog.create({
      tlmEmpID: tlm.TLMEmpID,
      cnt: previousLogsCount + 1,
      timestamp: new Date(),
    });

    const tlmResponse = tlm.toJSON();
    delete tlmResponse.Password;

    return res.status(200).json({
      msg: "Login Done",
      success: true,
      tlm: tlmResponse,
    });
} catch (error) {
    console.error("Error in loginTlm:", error.message);
    return res.status(500).json({
    success: false,
    errMsg: error.message,
    });
}
};
  
const tlmUpdateProfile = async (req, res) => {
    try {
      const oldTlmId = req.params.id;
      const { tlmID, tlmName } = req.body;
  
     
      const tlmExist = await Tlm.findOne({
        where: { TLMEmpID: oldTlmId },
        include: [LoginLog, Slm] 
      });
  
      if (!tlmExist) {
        return res.status(404).json({ message: "Tlm not found..!!", success: false });
      }
  
      await tlmExist.update({ status: 'InActive' });

      const newTlm = await Tlm.create({
        TLMEmpID: tlmID || tlmExist.TLMEmpID,
        TLMName: tlmName || tlmExist.TLMName,
        Password: tlmExist.Password,
        HQ: tlmExist.HQ,
        ZONE: tlmExist.ZONE,
        status: 'Active',
      });
  
      if (tlmExist.LoginLogs?.length) {
        const logsToCopy = tlmExist.LoginLogs.map(log => ({
          timestamp: log.timestamp,
          cnt: log.cnt,
          tlmEmpID: newTlm.TLMEmpID
        }));
        await LoginLog.bulkCreate(logsToCopy);
      }
  
      if (tlmExist.Slms?.length) {
        for (const slm of tlmExist.Slms) {
          await slm.update({ tlmId: newTlm.TLMEmpID }); 
        }
      }
  
      const adminTlm = await AdminTlm.findOne({ where: { tlmId: oldTlmId } });
  
      if (adminTlm) {
        await AdminTlm.create({
          adminId: adminTlm.adminId,
          tlmId: newTlm.TLMEmpID,
        });
  
       
        await AdminTlm.destroy({
          where: {
            adminId: adminTlm.adminId,
            tlmId: oldTlmId,
          },
        });
      }
  
      return res.status(200).json({
        message: "Tlm profile updated successfully",
        success: true,
        tlm: newTlm,
      });
  
    } catch (err) {
      console.error("Error updating TLM profile:", err);
      return res.status(501).json({ message: "Failed to update tlm profile...!!", success: false });
    }
  };

const getDoctorName = async (req, res) => {
try {
    const tlmId = req.params.id;

    const tlmExist = await Tlm.findOne({
    where: { TLMEmpID: tlmId },
    include: [
        {
        model: Slm,
        as:'slms',
        include: [
            {
            model: Flm,
            as:'flms',
            include: [
                {
                model: Mr,
                as:'mrs',
                include: [
                    {
                    model: Doctor,
                    as:'Doctors',
                    include: [
                        {
                            model:QuizCategory,
                            as:'QuizCategories'
                    }], 
                    },
                ],
                },
            ],
            },
        ],
        },
    ],
    });

    // console.log("TLMMMM",tlmExist)
    if (!tlmExist) {
    return res
        .status(404)
        .json({ message: "TLM not found..!!", success: false });
    }

    const reportDocs = [];

   
    for (const slm of tlmExist.slms || []) {
    // console.log("SLMMMM",slm)
    for (const flm of slm.flms || []) {
    // console.log("FLMMMM",flm)
        for (const mr of flm.mrs || []) {
        for (const doctor of mr.Doctors || []) {
            for (const quizCategory of doctor.QuizCategories || []) {
            reportDocs.push({
                mrId: mr.MRID,
                username: mr.USERNAME,
                hq: mr.HQ,
                region: mr.REGION,
                doctorName: doctor.doctorName,
                scCode: doctor.scCode,
                quizCategories: [quizCategory],
            });
            }
        }
        }
    }
    }

    return res.status(200).json(reportDocs);
} catch (error) {
    console.error("Error in getDoctorName:", error);
    return res
    .status(500)
    .json({ message: "Internal Server Error", errorMessage: error.message });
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
  
const tlmSideAnalysisReport = async (req, res) => {
  try {
    const tlmId = req.params.id;

    // const tlmExist = await Tlm.findByPk(tlmId, {
    //   include: {
    //     model: Slm,
    //     as: 'slms',
    //     include: {
    //       model: Flm,
    //       as:'flms',
    //       include: {
    //         model: Mr,
    //         as: 'mrs',
    //         include: {
    //           model: Doctor,
    //           as: 'Doctors',
    //           include: {
    //             model: QuizReportData,
    //             as: 'QuizReportData'
    //           }
    //         }
    //       }
    //     }
    //   }
    // });
    const tlmExist = await Tlm.findOne({
      where: { TLMEmpID: tlmId },
      include: {
        model: Slm,
        as: 'slms',
        include: {
          model: Flm,
          as:'flms',
          include: {
            model: Mr,
            as: 'mrs',
            include: {
              model: Doctor,
              as: 'Doctors',
              include: {
                model: QuizReportData,
                as: 'QuizReportData'
              }
            }
          }
        }
      }
    }); 

    if (!tlmExist) {
      return res.status(404).json({ message: "TLM not found..!!", success: false });
    }


    const questionData = await QuestionMatrix.findAll();
    const categoryData = await CategoryMatrix.findAll();

    const userReport = [];
    const questionReport = [];
    const categoryReport = [];

    // for (const slm of tlmExist.Slms) {
    //   for (const flm of slm.flms) {
    //     for (const mr of flm.mrs) {
    //       for (const doctor of mr.Doctors) {
    //         for (const playedDetail of doctor.QuizReportData || []) {
    //           userReport.push({
    //             MrName: mr.USERNAME || "",
    //             MrCode: mr.MRID || "",
    //             MrEmail: mr.EMAIL || "",
    //             MrHq: mr.HQ || "",
    //             MrRegion: mr.REGION || "",
    //             MrZone: mr.ZONE || "",
    //             MrCreatedOn: moment(mr.DOJ).format("DD-MM-YYYY") || "",
    //             MrLastSync: mr.lastSync || "",
    //             MrTimeSpend: formatTime(mr.mrSpendTime || 0),
    //             DrName: doctor.doctorName || "",
    //             DrCode: doctor.scCode || "",
    //             DrEmail: doctor.email || "",
    //             Drspeciality: doctor.speciality || "",
    //             DrState: doctor.state || "",
    //             DrCity: doctor.city || "",
    //             DrPinCode: doctor.pincode || "",
    //             DrCreatedOn: moment(doctor.doc).format("DD-MM-YYYY") || "",
    //             DrPlayedQuizType: playedDetail.quizType,
    //             DrPlayedCategory: playedDetail.categoryName,
    //             DrPoints: playedDetail.TotalPoints,
    //             DrPlayedDate: playedDetail.doc || "",
    //             DrStartPlayTime: playedDetail.startTime || "",
    //             DrEndPlayTime: playedDetail.endTime || "",
    //             DrTimeSpend: formatTime(playedDetail.totalTime || 0),
    //           });
    //         }
    //       }
    //     }
    //   }
    // }
    for (const slm of tlmExist.slms || []) {
      for (const flm of slm.flms || []) {
        for (const mr of flm.mrs || []) {
          // console.log('mr',mr)
          for (const doctor of mr.Doctors || []) {
            for (const quiz of doctor.QuizReportData || []) {
              // console.log('usage',mr.USERNAME)
              userReport.push({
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
    
                DrPlayedQuizType: quiz.quizType,
                DrPlayedCategory: quiz.categoryName,
                DrPoints: quiz.TotalPoints,
                DrPlayedDate: quiz.doc || "",
                DrStartPlayTime: quiz.startTime || "",
                DrEndPlayTime: quiz.endTime || "",
                DrTimeSpend: formatTime(quiz.totalTime || 0),
              });
              // console.log('usage',userReport)
            }
          }
        }
      }
    }

    for (const question of questionData) {
      const usage = question.usage || 0;
      const rightCount = question.correctFlag || 0;
      const accuracy = usage > 0 ? Math.round((rightCount / usage) * 100) : 0;

      questionReport.push({
        questionId: question.questionObjId || "",
        question: question.question || "",
        category: question.category || "",
        NoAttempted: usage,
        userPlayedCount: question.playedDoctors?.length || 0,
        rightCount: rightCount,
        accuracy: accuracy + "%",
      });
    }

    for (const category of categoryData) {
      categoryReport.push({
        categoryObjId: category.categoryObjId || "",
        categoryName: category.name || "",
        categoryDescription: category.description || "",
        categoryIsActive: category.isActive || false,
        categoryUsage: category.usage || "",
        userPlayedCount: category.playedDoctors?.length || "",
      });
    }
    // console.log(userReport)

    res.status(201).json({ userReport, questionReport, categoryReport });

  } catch (err) {
    console.error(err);
    res.status(501).json({ message: "Failed to load report..!!", success: false });
  }
};

const handleDetailReportTlmPanel = async (req, res) => {
  try {
    const tlmId = req.params.id;

    if (!tlmId) {
      return res.status(404).send({ message: "Tlm ID not found...!!", success: false });
    }

    // const tlmExist = await Tlm.findByPk(tlmId, {
    //   include: {
    // });
    const tlmExist = await Tlm.findOne({
      where: { TLMEmpID: tlmId },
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
              include: {
                model: QuizCategory,
                as: "QuizCategories"
              }
            }
          }
        }
      }
    });

    if (!tlmExist) {
      return res.status(404).send({ message: "Tlm not found..!!!", success: false });
    }

    const detailPatientlist = [];

    for (const slm of tlmExist.slms || []) {
      for (const flm of slm.flms || []) {
        for (const mrs of flm.mrs || []) {
          const baseReport = {
            TID: tlmExist.TLMEmpID,
            TNAME: tlmExist.TLMName,
            THQ: tlmExist.HQ,
            TZONE: tlmExist.ZONE,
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
            MDOJ: moment(mrs.DOJ).format("DD-MM-YYYY") || "",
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
            for (const doctor of mrs.Doctors) {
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
              const reportWithDoctor = { ...baseReport, ...doctorInfo };

              if (doctor.QuizCategories && doctor.QuizCategories.length > 0) {
                for (const quiz of doctor.QuizCategories) {
                  detailPatientlist.push({
                    ...reportWithDoctor,
                    QUIZ_CATEGORY_NAME: quiz.categoryName,
                    QUIZ_IS_PLAYED: quiz.isPlayed,
                    QUIZ_TOTAL_POINTS: quiz.TotalPoints,
                    QUIZ_DOC: quiz.doc,
                    QUIZ_START_TIME: quiz.startTime,
                    QUIZ_END_TIME: quiz.endTime,
                  });
                }
              } else {
                detailPatientlist.push(reportWithDoctor);
              }
            }
          } else {
            detailPatientlist.push(baseReport);
          }
        }
      }
    }

    res.status(201).json(detailPatientlist);
  } catch (error) {
    console.error(error);
    res.status(500).send({ message: "Internal Server Error", success: false });
  }
};

const handleTLMSideReports = async (req, res) => {
  try {
    const tlmId = req.params.id;

    // const tlm = await Tlm.findByPk(tlmId, {
    //   include: {
    //     model: Slm,
    //     as: 'slms',
    //     include: {
    //       model: Flm,
    //       as:'flms',
    //       include: {
    //         model: Mr,
    //         as:'mrs',
    //         include: [
    //           {
    //             model: Doctor,
    //             as:'Doctors',
    //             include: [
    //               {
    //                 model:QuizCategory,
    //                 as:'QuizCategories'
    //           }],
    //           },
    //           {
    //             model: LoginLogMr,
    //             as:'loginLogs'
    //           },
    //         ],
    //       },
    //     },
    //   },
    // });
    const tlm = await Tlm.findOne({
      where: { TLMEmpID: tlmId },
      include: {
        model: Slm,
        as: 'slms',
        include: {
          model: Flm,
          as:'flms',
          include: {
            model: Mr,
            as:'mrs',
            include: [
              {
                model: Doctor,
                as:'Doctors',
                include: [
                  {
                    model:QuizCategory,
                    as:'QuizCategories'
              }],
              },
              {
                model: LoginLogMr,
                as:'loginLogs'
              },
            ],
          },
        },
      },
    });

    if (!tlm) {
      return res.status(404).json({ message: "TLM not found", success: false });
    }

    const allDoctors = [];
    const allMrs = [];

    for (const slm of tlm.Slms) {
      for (const flm of slm.flms) {
        for (const mr of flm.mrs) {
          allMrs.push(mr);
          for (const doctor of mr.Doctors) {
            allDoctors.push(doctor);
          }
        }
      }
    }

    let mostPlayedCategoryName = "";
    let maxTotalPoints = 0;

    let lowestPlayedCategoryName = "";
    let minTotalPoints = Infinity;

    for (const doctor of allDoctors) {
      for (const category of doctor.QuizCategories) {
        if (category.TotalPoints > maxTotalPoints) {
          maxTotalPoints = category.TotalPoints;
          mostPlayedCategoryName = category.categoryName;
        }

        if (category.TotalPoints < minTotalPoints) {
          minTotalPoints = category.TotalPoints;
          lowestPlayedCategoryName = category.categoryName;
        }
      }
    }

    let mostLoginLogsMR = null;
    let maxLoginLogsCount = -1;

    let mostActiveMR = null;
    let maxActiveCount = -1;

    const regionActiveCounts = {};

    for (const mr of allMrs) {
      // const loginLogsCount = mr.LoginLogs.length;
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

      if (mr.REGION && mr.activeCount > 0) {
        regionActiveCounts[mr.REGION] = (regionActiveCounts[mr.REGION] || 0) + mr.activeCount;
      }
    }

    const topRegions = Object.entries(regionActiveCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([region, activeCount]) => ({ region, activeCount }));

    const tlmReports = {
      doctors: allDoctors.length,
      mrs: allMrs.length,
      mostPlayedCategory: mostPlayedCategoryName,
      maxTotalPoints: maxTotalPoints,
      lowestPlayedCategory: lowestPlayedCategoryName,
      minTotalPoints: minTotalPoints === Infinity ? 0 : minTotalPoints,
      mostLoginLogsMR,
      mostActiveMR,
      topRegions,
      totalDoctors: allDoctors.length,
    };

    return res.json(tlmReports);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};

const handleTop20MrUnderTlm = async (req, res) => {
  try {
    const tlmId = req.params.id;

    // const tlm = await Tlm.findByPk(tlmId, {
    //   include: {
    //     model: Slm,
    //     as: 'slms',
    //     include: {
    //       model: Flm,
    //       as: 'flms',
    //       include: {
    //         model: Mr,
    //         as: 'mrs',
    //       },
    //     },
    //   },
    // });
    const tlm = await Tlm.findOne({
      where: { TLMEmpID: tlmId },
      include: {
        model: Slm,
        as: 'slms',
        include: {
          model: Flm,
          as: 'flms',
          include: {
            model: Mr,
            as: 'mrs',
          },
        },
      },
    });

    if (!tlm) {
      return res.status(404).json({ msg: "TLM not found" });
    }

    const mrIds = [];

    for (const slm of tlm.Slms || []) {
      for (const flm of slm.flms || []) {
        for (const mr of flm.mrs || []) {
          mrIds.push(mr.id);
        }
      }
    }

    if (mrIds.length === 0) {
      return res.json([]);
    }

    const top20MRS = await Mr.findAll({
      where: { id: mrIds },
      attributes: [
        'id',
        'USERNAME',
        'ZONE',
        'REGION',
        'HQ',
        'activeCount',
        [Sequelize.fn('COUNT', Sequelize.col('QuizReportData.id')), 'totalDoctors'],
      ],
      include: [
        {
          model: QuizReportData,
          as: 'quizReports', 
          attributes: [],
        },
      ],
      group: ['Mr.id'],
      order: [['activeCount', 'DESC']],
      limit: 20,
      raw: true,
    });

    res.json(top20MRS);
  } catch (error) {
    console.error("Error in handleTop20Mr", error);
    return res.status(500).json({
      msg: "Internal Server Error",
      err: error.message,
    });
  }
};
  
const HandleAllTlm = async (req, res) => {
  try {
    const activeTlms = await Tlm.findAll({
      where: {
        status: 'Active',
      },
      include: [
        {
          model: LoginLog,
          as: 'LoginLogs', 
        },
      ],
    });

    res.status(200).json(activeTlms);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      message: "Failed to fetch all TLMs",
      success: false,
    });
  }
};

module.exports = {
    tlmRegister,
    tlmLogin,
    tlmUpdateProfile,
    getDoctorName,
    tlmSideAnalysisReport,
    handleDetailReportTlmPanel,
    handleTLMSideReports,
    handleTop20MrUnderTlm,
    HandleAllTlm
  };
  