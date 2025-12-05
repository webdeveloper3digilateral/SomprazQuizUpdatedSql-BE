const express = require("express");
const router = express.Router();
const multer = require('multer');
// const upload = multer({ dest: 'uploads/' });
const upload = require("../config/multerConfig");



const { authenticateJwt } = require("../middleware/auth");
const { handleAdminLogoPost, handleUpdateAdminLogo } = require("../controllers/adminLogo")

const { handleAdminCreation, handleAdminLogin, handleAdminLogout, handleAdminGet, handleUpdateAdmin, handleMrData, handleDoctorDataUnderAdmin, handleExcelSheetUpload, handleDetailReportAdminPanel,AnalyticReport,adminSideAnaylsisReport, basedFetch, countDoctorsForAllMrsUnderAdmin, getAllUsersUnderAdmin, getAllUsersUnderAdminFlat, getUserById, updateUserById, addUser, deleteUser, updateUser, fetchLog, getVacantUsers, getManagerLocation, getActiveIds, addReservedUser, getHQsByRole, getVacantUsersByRoleAndHQ, getReservedUserIds, getReservedUserDetails, replaceVacantWithReserved, getVacantUserDetailsById, getRegionsForSlm, getAllTlmLocations, downloadLogsExcel } = require("../controllers/admin");
// const { executePromotionTask } = require("../controllers/executePromotionTask");


// router.route("/create-super-admin").post(authenticateJwt, handleSuperAdminCount, handleSuperAdminCreate); //
// router.route("/create-content-admin").post(authenticateJwt, handleCreateContentAdmin); //

// router.route("./create-admin-logo", upload.single('image')).post(handleAdminLogoPost);
// router.route("./update-admin-logo", upload.single('image')).put(handleUpdateAdminLogo);



router.route("/create-admin").post(handleAdminCreation);
router.route("/admin-login").post(handleAdminLogin);
router.route("/admin-logout").post(authenticateJwt, handleAdminLogout);
router.route("/get-admin/:id").get(authenticateJwt, handleAdminGet);
router.route("/update-admin/:id").patch(authenticateJwt, handleUpdateAdmin);
router.route("/mr-data/:id").get(authenticateJwt, handleMrData); 
router.route('/v2/get/docter/name/:id').get(authenticateJwt, handleDoctorDataUnderAdmin);
router.post("/upload-excelSheet-admin/:id", authenticateJwt, upload.single('file'), handleExcelSheetUpload);
router.get("/adminPanel-detailReport/:id", authenticateJwt, handleDetailReportAdminPanel);
router.get("/admin-user-usage-report", authenticateJwt, AnalyticReport); 
router.get("/adminSide-doctorUsage-question-report", authenticateJwt, adminSideAnaylsisReport);
router.post("/based-id-fetch-data", authenticateJwt, basedFetch);
router.get('/:id/doctor-count', authenticateJwt, countDoctorsForAllMrsUnderAdmin);

//28-06
router.get('/admin/:adminId/getAllUsers', authenticateJwt, getAllUsersUnderAdmin)
router.get('/admin/:adminId/getAllUsersFlat', authenticateJwt, getAllUsersUnderAdminFlat)
router.get('/getUser/:usertype/:id', authenticateJwt, getUserById)
router.put('/updateUser/:id', authenticateJwt, updateUserById )//replace with
router.post('/addUser', authenticateJwt, addUser)
router.delete('/deleteUser/:usertype/:id', authenticateJwt, deleteUser)
// router.post('/update-user', authenticateJwt, updateUser);
router.post('/update-user/:adminId', authenticateJwt, updateUser);
router.get('/fetchLog/:adminId', authenticateJwt, fetchLog);
router.get('/getVacantUsers', authenticateJwt, getVacantUsers);

//1807
router.get('/getManagerLocation/:managerId', authenticateJwt, getManagerLocation);
router.get('/getActiveIds', authenticateJwt, getActiveIds);
router.post('/addReservedUser', authenticateJwt, addReservedUser);

//fill vacancy - 1807
router.get('/getHQsByRole', authenticateJwt, getHQsByRole);
router.get('/getVacantUsersByRoleAndHQ', authenticateJwt, getVacantUsersByRoleAndHQ);
router.get('/getVacantUserDetailsById', authenticateJwt, getVacantUserDetailsById);
router.get('/getReservedUserIds', authenticateJwt, getReservedUserIds);
router.get('/getReservedUserDetails/:id', authenticateJwt, getReservedUserDetails);
router.post('/replaceVacantWithReserved', authenticateJwt, replaceVacantWithReserved);
router.get('/getRegionsForSlm', authenticateJwt, getRegionsForSlm);
router.get('/getAllTlmLocations', authenticateJwt, getAllTlmLocations);


router.get('/downloadLogsExcel', authenticateJwt, downloadLogsExcel);

module.exports = router
