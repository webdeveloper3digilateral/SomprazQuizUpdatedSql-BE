const express = require('express');
const { fileUpload, addQuestion, getQuestions, specificQuestions, getQuestion, updatedQuestions, deleteQuestion } = require('../controllers/question');
const router = express.Router();
const upload = require('../config/multerCsvConfig')
const { authenticateJwt } = require('../middleware/auth');

router.post("/createquestions", authenticateJwt, addQuestion);
router.get("/questions", getQuestions);
router.get("/questionsfour", specificQuestions);
router.get("/getquestion/:id", authenticateJwt, getQuestion);
router.put("/updatequestions/:id", authenticateJwt, updatedQuestions);
router.delete("/delquestions/:id", authenticateJwt, deleteQuestion);
router.post("/upload-csv-file", authenticateJwt, upload.single("file"), fileUpload);


module.exports = router


