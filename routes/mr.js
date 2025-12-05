const express = require("express")
const router = express.Router();
const multer = require('multer');

const fs = require('fs');

const upload = require("../config/multerConfig");
const { authenticateJwt } = require("../middleware/auth");


const {createMr,loginMr, handleForgetPassword, lastSyncMr,GetDoctorsByMR, handleUpload, handleAdminSideReports, handleAllMrDoctorsData, handleAllMrDoctorsDataV2,handleAllMrDoctorsDataV3, handleTopMrByDoctor, handleTopCategoryChart, handleTop20Mr, handleMrsRegion, handleGetMrById, handleMrUpdate, handleDashboardScore,handleGetDashboardScore, handleAdminMrs}
    = require("../controllers/mr");

router.post("/create-mr/:id", createMr);
router.post("/login-mr", loginMr);
router.post("/forget-mr-password", handleForgetPassword);
router.post("/mr-lastsync-status",lastSyncMr)
router.get("/get-mr-doctors/:id", GetDoctorsByMR);
router.post("/upload-sheet/:id", upload.single('file'), handleUpload);
router.get("/admin-side-reports", authenticateJwt, handleAdminSideReports); //checked
router.get("/get-all-doctor-mrs-data", authenticateJwt, handleAllMrDoctorsData);  //checked
router.get("/v2/get-all-doctor-mrs-data", authenticateJwt, handleAllMrDoctorsDataV2); //checked
router.get("/v3/get-all-doctor-mrs-data", authenticateJwt, handleAllMrDoctorsDataV3);  //checked

router.get("/top-mr-by-doctor", authenticateJwt, handleTopMrByDoctor);// all checked
router.get("/top-category-chart", authenticateJwt, handleTopCategoryChart);
router.get("/get-top-20-mrs/:adminId", authenticateJwt, handleTop20Mr);
router.get("/mr-all-region", authenticateJwt, handleMrsRegion);
router.get("/get-mr-by-id/:id", handleGetMrById);
router.put("/update-mr-details", handleMrUpdate);
router.get("/dashboard-Score", handleDashboardScore);
router.get('/getDashboard-Score',handleGetDashboardScore);
router.get("/admin-mrs/:id", authenticateJwt, handleAdminMrs);


module.exports = router
