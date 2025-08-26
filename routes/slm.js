const express = require('express');
const router = express.Router();

const { slmRegister, slmLogin, HandleAllSlm, slmUpdateProfile, handleSLMSideReports, handleTop20MrUnderSlm, slmSideAnalysisReport, handleDetailReportSlmPanel, getDoctorName } = require('../controllers/slm');

router.post("/slm-create/:id", slmRegister);
router.post("/slm-login", slmLogin);
router.get("/slm-get-active", HandleAllSlm);
router.put("/slm-update-profile/:id", slmUpdateProfile);

router.get("/slm-side-dashboard-reports/:id", handleSLMSideReports);
router.get("/slm-top-20-mr-reports/:id", handleTop20MrUnderSlm);
router.get("/slmSide-doctorUsage-question-report/:id", slmSideAnalysisReport); //checekd
router.get("/slmSide-detail-report/:id", handleDetailReportSlmPanel); //checked 
router.get("/slmSide-doctor-report/:id", getDoctorName);//checked 


module.exports = router;

