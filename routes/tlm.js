const express = require("express");
const router = express.Router();
const multer = require("multer");
const {
  tlmRegister,
  tlmLogin,
  tlmSideAnalysisReport,
  getDoctorName,
  handleDetailReportTlmPanel,
  handleTLMSideReports,
  handleTop20MrUnderTlm,
  tlmUpdateProfile,
  HandleAllTlm
} = require("../controllers/tlm");



router.post("/tlm-create/:id", tlmRegister);
router.post("/tlm-login", tlmLogin);
router.put("/tlm-update-profile/:id", tlmUpdateProfile);
router.get("/tlmSide-doctor-report/:id", getDoctorName);//checked
router.get("/tlmSide-doctorUsage-question-report/:id", tlmSideAnalysisReport);// checked

router.get("/tlmSide-detail-report/:id", handleDetailReportTlmPanel); // all checked
router.get("/tlm-side-dashboard-reports/:id", handleTLMSideReports);
router.get("/tlm-top-20-mr-reports/:id", handleTop20MrUnderTlm);
router.get("/tlm-get-active", HandleAllTlm);



module.exports = router;
