const {Question, AnswerOption, QuestionMatrix} = require('../models')
const colors = require("colors");
const csv = require("fast-csv");
const fs = require("fs");
const path = require('path');
const { sequelize } = require('../models')
const { customAlphabet } = require("nanoid");
const nanoid = customAlphabet("ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789", 6);


const addQuestion = async (req, res) => {
    const t = await sequelize.transaction();
    try {
      const { question, category, level, answerOptions } = req.body;
  
      const newQuestion = await Question.create({
        question,
        category,
        level,
      }, { transaction: t });
  
      const updatedOptions = answerOptions.map(option => ({
        ...option,
        questionId: newQuestion.id,
      }));
  
      await AnswerOption.bulkCreate(updatedOptions, { transaction: t });
  
      await t.commit();
  
      const createdQuestion = await Question.findOne({
        where: { id: newQuestion.id },
        include: [{
            model:AnswerOption,
        as:"answerOptions"}], 
      });
  
      res.status(201).json({
        message: 'Question and answers created successfully',
        createdQuestion,
      });
    } catch (error) {
      if (t.finished !== 'commit') {
        await t.rollback();
      }
  
      console.error('Error creating question with transaction:', error);
      res.status(500).json({ error: 'Failed to create question' });
    }
  };

// modified bcoz there was some issue in FE while creating question
// const addQuestion = async (req, res) => {
//   const t = await sequelize.transaction();
//   try {
//     const { question, category, level, answerOptions } = req.body;

//     // Basic validation
//     if (!answerOptions || !Array.isArray(answerOptions) || answerOptions.length === 0) {
//       throw new Error('Answer options are required.');
//     }

//     // Make sure exactly one is marked correct
//     const correctOptions = answerOptions.filter(option => option.isCorrect);
//     if (correctOptions.length !== 1) {
//       throw new Error('Exactly one option must be marked as correct.');
//     }

//     const newQuestion = await Question.create({
//       question,
//       category,
//       level,
//     }, { transaction: t });

//     const updatedOptions = answerOptions.map(option => ({
//       // text: option.text,  // Only pick necessary fields
//       answer: option.answer,
//       isCorrect: option.isCorrect === "true",  
//       questionId: newQuestion.id,
//     }));

//     await AnswerOption.bulkCreate(updatedOptions, { transaction: t });

//     await t.commit();

//     const createdQuestion = await Question.findOne({
//       where: { id: newQuestion.id },
//       include: [{
//         model: AnswerOption,
//         as: "answerOptions"
//       }],
//     });

//     res.status(201).json({
//       message: 'Question and answers created successfully',
//       createdQuestion,
//     });
//   } catch (error) {
//     if (t.finished !== 'commit') {
//       await t.rollback();
//     }

//     console.error('Error creating question with transaction:', error);
//     res.status(500).json({ error: error.message || 'Failed to create question' });
//   }
// };

  const getQuestions = async (req, res) => {
    try {
      const questions = await Question.findAll({
      include: [
        {
          model: AnswerOption,
          as: 'answerOptions', 
          attributes: ['id', 'answer', 'isCorrect']
        },
      ],
    });
      res.status(200).json(questions);
    } catch (error) {
      console.error("Error fetching questions:", error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  };

  const specificQuestions = async (req, res) => {
    try {
      const requestedCategory = req.query.category;
  
      const questions = await Question.findAll({
        where: {
          category: requestedCategory,  
        },
        order: sequelize.literal('RAND()'),  
        limit: 4,  // limit to 4 questions
        include: [
            {
              model: AnswerOption,
              as: 'answerOptions',
              attributes: ['id', 'answer', 'isCorrect'], 
            },
          ],
      });
  
      res.status(200).json(questions);
    } catch (error) {
      console.error("Error fetching questions:", error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  };

  const getQuestion = async (req, res) => {
    try {
      const question = await Question.findByPk(req.params.id, {
      //const question = await Question.findOne({ where: { id: req.params.id },
        include: [{ model: AnswerOption, as: 'answerOptions', attributes: ['id', 'answer', 'isCorrect'] }],
      });
  
      if (!question) {
        return res.status(404).json({ error: "Question not found" });
      }
  
      res.status(200).json(question);
    } catch (error) {
      console.error("Error fetching question:", error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  };

  const updatedQuestions = async (req, res) => {
    const t = await sequelize.transaction();
    try {
      const existingQuestion = await Question.findByPk(req.params.id, {
        include: [
          {
            model: AnswerOption,
            as: 'answerOptions',
            attributes: ['id', 'answer', 'isCorrect'],
          },
        ],
      });
  
      if (!existingQuestion) {
        return res.status(404).json({ error: "Question not found" });
      }
  
      // Update the question itself
      const updatedQuestion = await existingQuestion.update(req.body, { transaction: t });
  
      if (req.body.answerOptions) {
        const existingAnswerOptions = await AnswerOption.findAll({
          where: { questionId: updatedQuestion.id },
          transaction: t,
        });
  
        // Update existing answer options
        for (let i = 0; i < req.body.answerOptions.length; i++) {
          const updatedOption = req.body.answerOptions[i];
          const existingOption = existingAnswerOptions[i];
  
          if (existingOption) {
            const isCorrectValue = updatedOption.isCorrect === true || updatedOption.isCorrect === "true" ? "true" : "false";
            await existingOption.update(
              {
                answer: updatedOption.answer,
                isCorrect: isCorrectValue,
              },
              { transaction: t }
            );
          }
        }
      }
  
      await t.commit();
  
      // Reload the updated question with answer options
      const finalQuestion = await Question.findByPk(updatedQuestion.id, {
        include: [
          {
            model: AnswerOption,
            as: 'answerOptions',
            attributes: ['id', 'answer', 'isCorrect'],
          },
        ],
      });
  
      // Return the updated question and answer options
      res.status(200).json(finalQuestion);
    } catch (error) {
      if (t.finished !== 'commit') {
        await t.rollback();
      }
  
      console.error("Error updating question:", error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  };
  



  //working better
  // const updatedQuestions = async (req, res) => {
  //   const t = await sequelize.transaction();
  //   try {
  //     const existingQuestion = await Question.findByPk(req.params.id, {
  //       include: [
  //         {
  //           model: AnswerOption,
  //           as: 'answerOptions',
  //           attributes: ['id', 'answer', 'isCorrect'],
  //         },
  //       ],
  //     });
  
  //     if (!existingQuestion) {
  //       return res.status(404).json({ error: "Question not found" });
  //     }
  
  //     // Update the question itself
  //     const updatedQuestion = await existingQuestion.update(req.body, { transaction: t });
  
  //     // If answer options are provided in the request
  //     if (req.body.answerOptions) {
  //       const existingAnswerOptions = await AnswerOption.findAll({
  //         where: { questionId: updatedQuestion.id },
  //         transaction: t,
  //       });
  
  //       // Update existing answer options
  //       for (let i = 0; i < req.body.answerOptions.length; i++) {
  //         const updatedOption = req.body.answerOptions[i];
  //         const existingOption = existingAnswerOptions[i];
  
  //         if (existingOption) {
  //           const isCorrectValue = updatedOption.isCorrect === true || updatedOption.isCorrect === "true" ? "true" : "false";
  
  //           // Update the existing option
  //           await existingOption.update(
  //             {
  //               answer: updatedOption.answer,
  //               isCorrect: isCorrectValue, // Store as "true" or "false"
  //             },
  //             { transaction: t }
  //           );
  //         }
  //       }
  //     }
  
  //     // Commit the transaction
  //     await t.commit();
  
  //     // Reload the updated question with answer options
  //     const finalQuestion = await Question.findByPk(updatedQuestion.id, {
  //       include: [
  //         {
  //           model: AnswerOption,
  //           as: 'answerOptions',
  //           attributes: ['id', 'answer', 'isCorrect'],
  //         },
  //       ],
  //     });
  
  //     // Send the updated question
  //     res.status(200).json(finalQuestion);
  //   } catch (error) {
  //     if (t.finished !== 'commit') {
  //       await t.rollback();
  //     }
  
  //     console.error("Error updating question:", error);
  //     res.status(500).json({ error: "Internal Server Error" });
  //   }
  // };
  



  // const updatedQuestions = async (req, res) => {
  //   const t = await sequelize.transaction(); 
  //   try {
  //     const existingQuestion = await Question.findByPk(req.params.id, {
  //       include: [
  //         {
  //           model: AnswerOption,
  //           as: 'answerOptions',
  //           attributes: ['id', 'answer', 'isCorrect'],
  //         },
  //       ],
  //     });
  
  //     if (!existingQuestion) {
  //       return res.status(404).json({ error: "Question not found" });
  //     }
  
  //     const updatedQuestion = await existingQuestion.update(req.body, { transaction: t });
  
  //     if (req.body.answerOptions) {
  //       const existingAnswerOptions = await AnswerOption.findAll({
  //         where: { questionId: updatedQuestion.id },
  //         transaction: t,
  //       });
  
  //       // Ensure we only update existing answer options (no new creation)
  //       for (let i = 0; i < req.body.answerOptions.length; i++) {
  //         const updatedOption = req.body.answerOptions[i];
  //         const existingOption = existingAnswerOptions[i];
  
  //         // Update the existing option if it exists (no new options)
  //         if (existingOption) {

  //         // const isCorrectValue = updatedOption.isCorrect ? "true" : "false";
  //         const isCorrectValue = updatedOption.isCorrect === "true" ? "true" : "false";


  //           await existingOption.update(
  //             {
  //               answer: updatedOption.answer,
  //               isCorrect: isCorrectValue,
  //             },
  //             { transaction: t }
  //           );
  //         }
  //       }
  //     }

  //     await t.commit();
  
  //     // Reload the updated question with answer options
  //     const finalQuestion = await Question.findByPk(updatedQuestion.id, {
  //       include: [
  //         {
  //           model: AnswerOption,
  //           as: 'answerOptions',
  //           attributes: ['id', 'answer', 'isCorrect'],
  //         },
  //       ],
  //     });
  
  //     res.status(200).json(finalQuestion);
  //   } catch (error) {
  //     if (t.finished !== 'commit') {
  //       await t.rollback();
  //     }
  
  //     console.error("Error updating question:", error);
  //     res.status(500).json({ error: "Internal Server Error" });
  //   }
  // };


  const deleteQuestion = async (req, res) => {
    try {
      const questionId = req.params.id;
      
      const deletedCount = await Question.destroy({
        where: { id: questionId },
      });
      
      if (deletedCount === 0) {
        return res.status(404).json({ error: "Question not found" });
      }
  
      res.status(204).end();
    } catch (error) {
      console.error("Error deleting question:", error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  };
  
  function transformCSVData(row) {
    let question = row.Question.trim();
    const category = row.Category.trim();
    const level = row.Level.trim();
    const correctAnswer = parseInt(row.CorrectAnswer);
  
    // Trim question if too long
    if (question.length > 200) {
      console.log(`Warning: Question length exceeds 200 characters. Trimming it.`);
      question = question.substring(0, 200);
    }
  
    const options = Object.entries(row)
      .filter(([key, value]) => key.startsWith("Option"))
      .map(([key, value]) => {
        let optionValue = value.trim(); 
        const optionNumber = parseInt(key.replace("Option", ""));
        const isCorrect = optionNumber === correctAnswer;
  
        // Trim answer if too long
        if (optionValue.length > 25) {
          console.log(`Warning: Option length exceeds 25 characters. Trimming it.`);
          optionValue = optionValue.substring(0, 25);
        }
  
        return {
          answer: optionValue,
          isCorrect: isCorrect,
          // isCorrect: Boolean(isCorrect)
        };
      });
  
    return {
      question,
      category,
      level,
      answerOptions: options,
    };
  }
  

  const fileUpload = async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).send({ message: "Please upload a CSV file!" });
      }
  
      const csvData = [];
      const invalidQuestions = [];
      const filePath = path.join(__dirname, "..", "uploads", req.file.filename);
      const promises = [];
  
      fs.createReadStream(filePath)
        .pipe(csv.parse({ headers: true }))
        .on("error", (error) => {
          console.error("CSV parsing error:", error.message);
          return res.status(500).send({ message: "CSV parsing error: " + error.message });
        })
        .on("data", (row) => {
          const promise = (async () => {
            try {
              const transformedData = transformCSVData(row);
              if (transformedData) {
                // Generate shared ID
                const sharedId = nanoid();
  
                const newQuestion = await Question.create({
                  id: sharedId,
                  question: transformedData.question,
                  category: transformedData.category,
                  level: transformedData.level,
                });
  
                await QuestionMatrix.create({
                  questionObjId: sharedId,
                  question: transformedData.question,
                  category: transformedData.category,
                  level: transformedData.level,
                  usage: 0,
                  correctFlag: 0,
                  wrongFlag: 0,
                });
  
                const answerOptions = transformedData.answerOptions.map((option) => ({
                  answer: option.answer,
                  // isCorrect: option.isCorrect,
                  // isCorrect: option.isCorrect === true || option.isCorrect === "true",
                  isCorrect: option.isCorrect === true || option.isCorrect === "true" ? "true" : "false",
                  questionId: sharedId, // Link to Question.id
                }));
  
                await AnswerOption.bulkCreate(answerOptions);
  
                csvData.push(newQuestion);
              } else {
                console.log("Invalid data:", row);
                invalidQuestions.push(row.Question);
              }
            } catch (error) {
              console.log("Error while creating question:", error.message);
              invalidQuestions.push(row.Question);
            }
          })();
  
          promises.push(promise);
        })
        .on("end", async () => {
          try {
            await Promise.all(promises);
            res.status(200).send({
              message: "File uploaded successfully!",
              data: csvData,
              invalidQuestions,
            });
          } catch (error) {
            console.error("Error in processing file:", error.message);
            res.status(500).send({ message: "Error processing CSV data." });
          }
        });
    } catch (error) {
      console.error("Catch error:", error.message);
      res.status(500).send({
        message: "Could not upload the file: " + req.file?.originalname,
      });
    }
  };
  
  module.exports = {
    addQuestion,
    getQuestions,
    specificQuestions,
    getQuestion,
    updatedQuestions,
    deleteQuestion,
    fileUpload
  }