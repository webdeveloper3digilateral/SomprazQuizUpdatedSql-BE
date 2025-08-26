const express = require("express")
const router = express.Router();
const multer = require('multer');

const fs = require('fs');

const upload = multer({ dest: 'uploads/' });

const {createMr,loginMr, handleForgetPassword, lastSyncMr,GetDoctorsByMR, handleUpload, handleAdminSideReports, handleAllMrDoctorsData, handleAllMrDoctorsDataV2,handleAllMrDoctorsDataV3, handleTopMrByDoctor, handleTopCategoryChart, handleTop20Mr, handleMrsRegion, handleGetMrById, handleMrUpdate, handleDashboardScore,handleGetDashboardScore, handleAdminMrs}
    = require("../controllers/mr");

router.post("/create-mr/:id", createMr);
router.post("/login-mr", loginMr);
router.post("/forget-mr-password", handleForgetPassword);
router.post("/mr-lastsync-status",lastSyncMr)
router.get("/get-mr-doctors/:id", GetDoctorsByMR);
router.post("/upload-sheet/:id", upload.single('file'), handleUpload);
router.get("/admin-side-reports", handleAdminSideReports); //checked
router.get("/get-all-doctor-mrs-data", handleAllMrDoctorsData);  //checked
router.get("/v2/get-all-doctor-mrs-data", handleAllMrDoctorsDataV2); //checked
router.get("/v3/get-all-doctor-mrs-data", handleAllMrDoctorsDataV3);  //checked

router.get("/top-mr-by-doctor", handleTopMrByDoctor);// all checked
router.get("/top-category-chart", handleTopCategoryChart);
router.get("/get-top-20-mrs/:adminId", handleTop20Mr);
router.get("/mr-all-region", handleMrsRegion);
router.get("/get-mr-by-id/:id", handleGetMrById);
router.put("/update-mr-details", handleMrUpdate);
router.get("/dashboard-Score", handleDashboardScore);
router.get('/getDashboard-Score',handleGetDashboardScore);
router.get("/admin-mrs/:id", handleAdminMrs);


module.exports = router
