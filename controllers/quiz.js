const {Doctor, Quiz, Mr, QuestionMatrix, CategoryMatrix, QuizCategory, QuizReportData, PlayedDoctorQuestion, PlayedDoctorCategory} = require('../models')
const { Sequelize, Op} = require('sequelize');
const axios = require('axios')


const postDrData = async (req, res) => {
  const {
    doctorName,
    speciality,
    email,
    city,
    state,
    mrId,
    scCode,
    locality,
    pincode,
  } = req.body;

  try {
    // const mr = await Mr.findByPk(mrId);
    const mr = await Mr.findOne({ where: { MRID: mrId } });
    if (!mr) {
      return res.status(400).json({ message: "MR Not Found" });
    }

    const existingDoctor = await Doctor.findOne({ where: { scCode } });
    if (existingDoctor) {
      return res.status(400).json({ message: "Same Number is found in the database" });
    }

    const newDoctor = await Doctor.create({
      doctorName,
      speciality,
      email,
      city,
      state,
      scCode,
      locality,
      pincode,
      doc: new Date(),
      mrReference: mrId,
    });

    return res.status(201).json({
      statusCode :"201",
      message: "Doctor data inserted",
      doctorId: newDoctor.doctorId,
      mrReference: newDoctor.mrReference,
      data: newDoctor,
    });

  } catch (error) {
    console.error("Error in postDrData:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};


const getDoctorName = async (req, res) => {
  try {
    const doctors = await Doctor.findAll({
      include: [
        {
          model: Mr,
          as: 'Mr', 
          attributes: ['MRID', 'REGION', 'HQ', 'USERNAME', 'DOJ'],
        },
        {
          model: QuizCategory,
          as: 'QuizCategories',
        }
      ],
    });

    const doctorNameArray = doctors.map((doc) => {
      return {
        Id: doc.doctorId,
        doctorName: doc.doctorName,
        scCode: doc.scCode,
        city: doc.city,
        state: doc.state,
        locality: doc.locality,
        quizCategories: doc.QuizCategories || [],
        hq: doc.Mr?.HQ || null,
        mrId: doc.Mr?.MRID || null,
        region: doc.Mr?.REGION || null,
        username: doc.Mr?.USERNAME || null,
      };
    });

    return res.json(doctorNameArray);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: 'Internal Server Error', errorMessage: error.message });
  }
};

const handleUserDataById = async (req, res) => {
  const userId = req.params.userId;
  try {
    const doctor = await Doctor.findByPk(userId, {
      include: [
        {
          model: QuizReportData,
          as: 'QuizReportData', 
        }
      ],
    });

    if (!doctor) {
      return res.status(404).json({ message: "Doctor not found" });
    }

    res.json(doctor);
  } catch (error) {
    console.error("Error fetching data:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
};


const handleUserQuizSubmit = async (req, res) => {
  
  const { userId, totalPoints, categoryName, date, startTime, endTime } = req.body;
  // console.log("REQ BODY",req.body)

  const formatDate = (inputDate) => {
    if (!inputDate) return null;
    const [day, month, year] = inputDate.split("-");
    return `${year}-${month}-${day}`;
  };
  

  const formattedDate = formatDate(date);

  try {
  
    const user = await Doctor.findByPk(userId);
    if (!user) {
      return res.status(401).json({ msg: "User not found" });
    }
    // console.log("USERRRR",user)

    let [category, created] = await QuizCategory.findOrCreate({
      where: {
        doctorId: userId,
        categoryName: categoryName,
      },
      defaults: {
        isPlayed: "false",
        TotalPoints: 0,
        doc: formattedDate,
        startTime, 
        endTime     
      },
    });

    if (!created) {
      category.startTime = startTime;
      category.endTime = endTime;
    }

    if (category.isPlayed === true || category.isPlayed === "true") {
      return res.status(200).json({ msg: "Category already played" });
    }

    // 4. Update category to mark it as played
    category.isPlayed = "true";
    category.TotalPoints = totalPoints;
    category.startTime = startTime; 
    category.endTime = endTime;     
    await category.save();

    // 5. Build leaderboard
    const playedCategories = await QuizCategory.findAll({
      where: {
        categoryName,
        isPlayed: "true",
      },
      include: {
        model: Doctor,
        as: 'Doctor',
        attributes: ['doctorName'],
      },
    });

    const categoryLeaderboard = playedCategories.map((entry) => ({
      doctorName: entry.Doctor?.doctorName || 'Unknown',
      score: entry.TotalPoints,
    }));

    return res.status(200).json({
      msg: "QuizCategory updated successfully",
      categoryName,
      categoryLeaderboard,
    });

  } catch (error) {
    console.error("Error: ", error);
    return res.status(400).json({ msg: "Internal Server Error", error });
  }
};


const handleUserQuizSubmitV2 = async (req, res) => {
  try {
    const {
      userId,
      totalPoints,
      categoryName,
      quizType,
      date,
      startTime,
      endTime,
      correctPlayedQuestion,
      wrongPlayedQuestion,
      allQuestionIds
    } = req.body;
  // console.log("REQ BODY",req.body)


  const formatDate = (inputDate) => {
    if (!inputDate) return null;
    const [day, month, year] = inputDate.split("-");
    return `${year}-${month}-${day}`;
  };
  

  const formattedDate = formatDate(date);

    const user = await Doctor.findByPk(userId, {
      include: [{ model: QuizCategory, as: "QuizCategories" }]
    });
    // console.log("USERRRR",user)
    
    if (!user) {
      return res.status(401).json({ msg: "User not found" });
    }

    const timeStringToSeconds = (timeString) => {
      const [hours, minutes, seconds] = timeString.split(":").map(Number);
      return hours * 3600 + minutes * 60 + seconds;
    };

    const startInSeconds = timeStringToSeconds(startTime);
    const endInSeconds = timeStringToSeconds(endTime);
    const totalTime = endInSeconds - startInSeconds;

    let quizCategory = await QuizCategory.findOne({
      where: { categoryName, doctorId: user.doctorId }
    });

    if (!quizCategory) {
      quizCategory = await QuizCategory.create({
        categoryName,
        isPlayed: "true", 
        TotalPoints: totalPoints,
        doc: formattedDate,
        startTime,
        endTime,
        doctorId: user.doctorId
      });
    } else if (quizCategory.isPlayed === "true") {
      quizCategory.TotalPoints += totalPoints;
      // quizCategory.doc = date?.toString();
      quizCategory.doc = formattedDate;
      await quizCategory.save();
    }

    await QuizReportData.create({
      quizType,
      categoryName,
      isPlayed: "true", 
      TotalPoints: totalPoints,
      doc: formattedDate,
      startTime,
      endTime,
      totalTime,
      doctorId: user.doctorId
    });

    user.DrSpendTime += totalTime;
    await user.save();

    // const mrData = await Mr.findByPk(user.mrReference);
    const mrData = await Mr.findOne({ where: { MRID: user.mrReference } });
    if (mrData) {
      mrData.mrSpendTime += totalTime;
      mrData.activeCount += 1;
      await mrData.save();
    }

    await Promise.all([
      ...allQuestionIds.map((qid) => {
        // console.log(`Incrementing usage for questionObjId: ${qid}`);
        return QuestionMatrix.increment("usage", {
          where: { questionObjId: qid },
          // logging: console.log, 
        });
      }),
      ...correctPlayedQuestion.map((qid) => {
        // console.log(`Incrementing correctFlag for questionObjId: ${qid}`);
        return QuestionMatrix.increment("correctFlag", {
          where: { questionObjId: qid },
          // logging: console.log, 
        });
      }),
      ...wrongPlayedQuestion.map((qid) => {
        // console.log(`Incrementing wrongFlag for questionObjId: ${qid}`);
        return QuestionMatrix.increment("wrongFlag", {
          where: { questionObjId: qid },
          // logging: console.log,
        });
      }),
      ...allQuestionIds.map((qid) => {
        // console.log(`Creating PlayedDoctorQuestion for questionObjId: ${qid}`);
        return PlayedDoctorQuestion.create({
          questionObjId: qid,
          doctorName: user.doctorName,
        });
      }),
    ]);

    const categoryMatrix = await CategoryMatrix.findOne({
      where: { description: categoryName }
    });

    if (categoryMatrix) {
      const playedDoctors = categoryMatrix.playedDoctors || [];
      if (!playedDoctors.includes(user.doctorName)) {
        playedDoctors.push(user.doctorName);
        categoryMatrix.playedDoctors = playedDoctors;
        await categoryMatrix.save();
        // console.log("Updated playedDoctors array:", categoryMatrix.playedDoctors);
      } else {
        console.log("Doctor already in playedDoctors");
      }

      await categoryMatrix.increment("usage", { by: 1 });
    } else {
      // console.log("Category matrix not found for the given description:", categoryName);
      return res.status(404).json({ msg: "Category matrix not found" });
    }

    await PlayedDoctorCategory.create({
      doctorId: user.doctorId,
      categoryObjId: categoryMatrix.categoryObjId,
      datePlayed: new Date(),
    });

    const allUsers = await Doctor.findAll({
      include: {
        model: QuizCategory,
        as: "QuizCategories",
        where: {
          categoryName,
          isPlayed: "true" 
        }
      }
    });

    const categoryLeaderboard = allUsers.map((user) => ({
      doctorId: user.doctorId,
      doctorName: user.doctorName,
      score: user.QuizCategories[0]?.TotalPoints || 0
    }));

    return res.status(200).json({
      msg: "QuizCategory updated successfully",
      categoryName,
      categoryLeaderboard
    });

  } catch (error) {
    console.error("Error in handleUserQuizSubmitV2:", error);
    return res.status(400).json({ msg: "Internal Server Error", error });
  }
};



const handleLeaderBoardFilter = async (req, res) => {
  const { state, categoryName } = req.body;
  // console.log('State:', state);
// console.log('Category:', categoryName);


  try {
    if (!state || !categoryName) {
      return res.status(400).json({
        msg: "State and categoryName are required",
      });
    }

    const users = await Doctor.findAll({
      where: { state },
      include: [
        {
          model: QuizCategory,
          as: "QuizCategories",
          where: {
            categoryName,
            isPlayed: 'true'  
          },
          required: true
        }
      ]
    });

    // console.log('Users:', users);

    if (!users || users.length === 0) {
      return res.status(404).json({
        msg: "No users found for the given state and category",
      });
    }

    const categoryLeaderboard = users.map(user => ({
      doctorName: user.doctorName,
      score: user.QuizCategories[0]?.TotalPoints || 0
    }));

    return res.status(200).json({
      msg: "Leaderboard retrieved successfully",
      categoryLeaderboard,
    });
  } catch (error) {
    console.error("Error in handleLeaderBoardFilter Route: ", error);
    return res.status(500).json({
      msg: "Internal Server Error",
    });
  }
};


const handleLeaderFilterByCategoryName = async (req, res) => {
  const { categoryName, mrId } = req.params;

  try {
    if (!categoryName) {
      return res.status(400).json({ msg: "CategoryName is required" });
    }

    if (!mrId) {
      return res.status(400).json({ msg: "mrId is required" });
    }

    const doctors = await Doctor.findAll({
      where: {
        mrReference: mrId
      },
      include: [
        {
          model: QuizCategory,
          as: "QuizCategories",
          where: {
            categoryName,
            isPlayed: "true" 
          }
        }
      ]
    });

    const categoryLeaderboard = doctors.map((user) => ({
      doctorName: user.doctorName,
      state: user.state,
      score: user.QuizCategories[0]?.TotalPoints || 0
    }));

    return res.status(200).json({
      msg: "Category leaderboard retrieved successfully",
      categoryLeaderboard
    });
  } catch (error) {
    console.error("error:", error);
    return res.status(500).json({ msg: "Internal Server Error" });
  }
};

const handleUsersStateAndName = async (req, res) => {
  try {
    const doctorDetails = await Doctor.findAll( {attributes: ['doctorName', 'state', 'city'],} )
    return res.json(doctorDetails);
  } catch (error) {
    console.error(error.message);
    return res.status(500).json({ message: "Internal Server Error", error });
  }
};


const handleOnlyNameWithId = async (req, res) => {
  try {
    const { mrId } = req.body;
    const doctors = await Doctor.findAll({ where: { mrReference: mrId },
      attributes: [
        'doctorId',
        'doctorName',
        'email',
        'scCode',
        'city',
        'speciality',
        'state',
        'pincode',
      ],
     });
    if (!doctors || doctors.length === 0) {
      return res.status(404).json({
        msg: "No Doctors Found for the specified MR",
      });
    }
    //console.log({ doctors });

    return res.status(200).json(doctors);
  } catch (e) {
    console.log("error: ",e);
    return res.status(501).json({
      msg: "Error in handleOnlyNameWithId",
    });
  }
};

const handleUserCategory = async (req, res) => {
  const { userId } = req.params;

  try {
    if (!userId) {
      return res.status(401).json({
        msg: "User Id Required",
      });
    }

    const quiz = await Doctor.findByPk(userId, {
      include: [
        {
          model: QuizCategory,
          as: 'QuizCategories',
          attributes: ['categoryName', 'isPlayed', 'TotalPoints'],
        },
      ],
    });

    if (!quiz || !quiz.QuizCategories || quiz.QuizCategories.length === 0) {
      return res.status(401).json({
        msg: "No Game Category Found",
      });
    }

    const formattedCategories = quiz.QuizCategories.map(category => ({
      categoryName: category.categoryName,
      isPlayed: category.isPlayed,
      TotalPoints: category.TotalPoints,
    }));

    return res.status(200).json(formattedCategories);
  } catch (error) {
    console.error("Error in handleUserCategory:", error);
    return res.status(500).json({
      msg: "Internal Server Error",
    });
  }
};

const handleUserCategoryWithQuestion = async (req, res) => {
  const { mrId } = req.params;

  try {
    if (!mrId) {
      return res.status(401).json({
        msg: "MR ID Required",
      });
    }

    // const mr = await Mr.findByPk(mrId);
    const mr = await Mr.findOne({ where: { MRID: mrId } });

    if (!mr) {
      return res.status(401).json({
        msg: "No MR Found with this ID",
      });
    }

    let OnlyActiveCategories = [];
    try {
      // const response = await axios.get(
      //   "https://adminsomprazquiz1-2.digilateral.com/onlyactivecategories"
      // );
      // const response = await axios.get(
      //   "http://localhost:5050/api/onlyactivecategories"
      // );
      const response = await axios.get(`${process.env.BASE_URL}/api/onlyactivecategories`);
      OnlyActiveCategories = response.data;
    } catch (error) {
      console.error("Error fetching active categories:", error);
    }

    const toCamelCase = (str) =>
      str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();

    const onlyFourActiveQuestions = await Promise.all(
      OnlyActiveCategories.map(async (Category) => {
        const category = toCamelCase(Category.name);
        try {
          // const response = await axios.get(
          //   `https://adminsomprazquiz1-2.digilateral.com/api/questionsfour?category=${category}`
          // );
          const response = await axios.get(
            `${process.env.BASE_URL}/api/questionsfour?category=${category}`
          );
          return response.data;
        } catch (error) {
          console.error(`Error fetching 4 questions for ${category}:`, error);
          return null;
        }
      })
    );

    let MultipleQuestions = [];
    try {
      // const response = await axios.get(
      //   "https://adminsomprazquiz1-2.digilateral.com/api/questions"
      // );
      const response = await axios.get(
        `${process.env.BASE_URL}/api/questions`
      );
      MultipleQuestions = response.data;
    } catch (error) {
      console.error("Error fetching multiple questions:", error?.response?.status || error.message);
      return res.status(502).json({
        message: "Failed to fetch questions from external API. Please try again later.",
        OnlyActiveCategories,
        onlyFourActiveQuestions: onlyFourActiveQuestions.filter(Boolean),
        MultipleQuestions: [],
      });
    }

    return res.status(200).json({
      OnlyActiveCategories,
      onlyFourActiveQuestions: onlyFourActiveQuestions.filter(Boolean),
      MultipleQuestions,
    });
  } catch (error) {
    console.error("Internal Error:", error);
    return res.status(500).json({
      msg: "Internal Server Error",
      err: error.message,
    });
  }
};


const handleDoctorUpdate = async (req, res) => {
  try {
    const { doctorId, doctorName, city, state, email, scCode, speciality, pincode } = req.body;

    if (!doctorId) {
      return res.status(404).send({ message: "Doctor ID not found..!!", success: false });
    }

    const doctorExist = await Doctor.findByPk(doctorId);
    if (!doctorExist) {
      return res.status(404).send({ message: "Doctor not found..!!", success: false });
    }

    const formatNewValue = {
      doctorName: doctorName,
      city: city,
      state: state,
      speciality: speciality,
      email: email,
      pincode: pincode,
      scCode: scCode
    };

    await Doctor.update(formatNewValue, { where: { doctorId: doctorId } });

    const updatedDoctor = await Doctor.findByPk(doctorId, {
      include: [
        {
          model: QuizReportData,
          as: 'QuizReportData',
          // attributes:['id', 'quizType', 'categoryName', 'isPlayed', 'TotalPoints', 'doc', 'startTime', 'endTime', 'totalTime']
          attributes: { exclude: ["createdAt","updatedAt","doctorId"] }, 
          
        },
      ],
    });

    return res.status(200).send({
      message: "Doctor details updated successfully..",
      success: true,
      data: updatedDoctor,
    });

  } catch (err) {
    console.error("Error updating doctor:", err);
    res.status(500).send({ message: "Failed to update doctor details...", success: false });
  }
};

const handleDoctorStatus = async (req, res) => {
  try {
  
    const currentDate = new Date();

    const startOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
    const endOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0, 23, 59, 59, 999);

   
    const currentMonthDoctors = await Doctor.findAll({
      where: {
        doc: {
          [Op.between]: [startOfMonth, endOfMonth],
        },
      },
      attributes: { exclude: ["quizCategories"] }, 
      include: [
        {
          model: QuizReportData,
          as: 'QuizReportData',
          attributes: { exclude: ["createdAt","updatedAt","doctorId"] }, 
          // attributes:['id', 'quizType', 'categoryName', 'isPlayed', 'TotalPoints', 'doc', 'startTime', 'endTime', 'totalTime']
        },
      ],
    });


    const otherMonthDoctors = await Doctor.findAll({
      where: {
        doc: {
          [Op.lt]: startOfMonth,
        },
      },
      attributes: { exclude: ["quizCategories"] }, 
      include: [
        {
          model: QuizReportData,
          as: 'QuizReportData',
          attributes: { exclude: ["createdAt","updatedAt","doctorId"] }, 
         
        },
      ],
    });

    return res.status(200).json(
      {
        currentMonthDoctors,
        otherMonthDoctors,
      }
    );
  } catch (error) {
    const err = error.message;
    console.error(error);
    return res.status(500).json({
      msg: "Internal Server Error",
      err,
    });
  }
};


const handleAddDoctorV2 = async (req, res) => {
  const { doctorName, city, state, mrId, scCode, locality, speciality,pincode, email,date } = req.body;

  if (!scCode) {
    return res.status(400).json({ msg: "scCode is required" });
  }

  try {
    // const mr = await Mr.findByPk(mrId);
    const mr = await Mr.findOne({ where: { MRID: mrId } });
    if (!mr) {
      return res.status(400).json({ msg: "MR Not Found" });
    }

    const existingDoctor = await Doctor.findOne({ where: { scCode } });
    if (existingDoctor) {
      return res.status(400).json({ msg: "Same scCode is found in the database" });
    }

    const newDoctor = await Doctor.create({
      doctorName,
      city,
      state,
      scCode,
      locality,
      speciality,
      pincode,
      email,
      doc: date ? new Date(date) : new Date(),
      mrReference: mrId, 
    });

    return res.status(201).json({
      message: "Doctor data inserted v2",
      Id: newDoctor.doctorId, 
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};

const getAllMrObjId = async (req, res) => {
  try {
    const data = await Mr.findAll({
      attributes: ['MRID'], 
    });

    const ids = data.map(doc => doc.MRID); 

    res.status(200).json(ids);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};


module.exports = {
    postDrData,
    getDoctorName,
    handleUserDataById,
    handleUserQuizSubmit,
    handleUserQuizSubmitV2,
    handleLeaderBoardFilter,
    handleLeaderFilterByCategoryName,
    handleUsersStateAndName,
    handleOnlyNameWithId,
    handleUserCategory,
    handleUserCategoryWithQuestion,
    handleDoctorUpdate,
    handleDoctorStatus,
    handleAddDoctorV2,
    getAllMrObjId
  }