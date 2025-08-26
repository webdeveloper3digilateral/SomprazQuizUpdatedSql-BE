const express = require('express');
const { fileUpload, addQuestion, getQuestions, specificQuestions, getQuestion, updatedQuestions, deleteQuestion } = require('../controllers/question');
const router = express.Router();
const upload = require('../config/multerConfig')

router.post("/createquestions", addQuestion);
router.get("/questions",getQuestions);
router.get("/questionsfour",specificQuestions);
router.get("/getquestion/:id",getQuestion);
router.put("/updatequestions/:id", updatedQuestions);
router.delete("/delquestions/:id", deleteQuestion);
router.post("/upload-csv-file",upload.single("file"),fileUpload);


module.exports = router



