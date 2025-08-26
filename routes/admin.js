const express = require("express");
const router = express.Router();
const multer = require('multer');
const upload = multer({ dest: 'uploads/' });


const { authenticateJwt } = require("../middleware/auth");
const { handleAdminLogoPost, handleUpdateAdminLogo } = require("../controllers/adminLogo")

const { handleAdminCreation, handleAdminLogin, handleAdminGet, handleUpdateAdmin, handleMrData, handleDoctorDataUnderAdmin, handleExcelSheetUpload, handleDetailReportAdminPanel,AnalyticReport,adminSideAnaylsisReport, basedFetch, countDoctorsForAllMrsUnderAdmin, getAllUsersUnderAdmin, getAllUsersUnderAdminFlat, getUserById, updateUserById, addUser, deleteUser, updateUser, fetchLog, getVacantUsers, getManagerLocation, getActiveIds, addReservedUser, getHQsByRole, getVacantUsersByRoleAndHQ, getReservedUserIds, getReservedUserDetails, replaceVacantWithReserved, getVacantUserDetailsById, getRegionsForSlm, getAllTlmLocations, downloadLogsExcel } = require("../controllers/admin");
// const { executePromotionTask } = require("../controllers/executePromotionTask");

router.route("/create-admin").post(handleAdminCreation);
router.route("/admin-login").post(handleAdminLogin);
router.route("/get-admin/:id").get(handleAdminGet);
router.route("/update-admin/:id").patch(handleUpdateAdmin);
router.route("/mr-data/:id").get(handleMrData); //
router.route('/v2/get/docter/name/:id').get(handleDoctorDataUnderAdmin);//

// router.route("/create-super-admin").post(authenticateJwt, handleSuperAdminCount, handleSuperAdminCreate); //
// router.route("/create-content-admin").post(authenticateJwt, handleCreateContentAdmin); //

// router.route("./create-admin-logo", upload.single('image')).post(handleAdminLogoPost);
// router.route("./update-admin-logo", upload.single('image')).put(handleUpdateAdminLogo);

router.post("/upload-excelSheet-admin/:id", upload.single('file'), handleExcelSheetUpload);
router.get("/adminPanel-detailReport/:id", handleDetailReportAdminPanel) //checked
router.get("/admin-user-usage-report", AnalyticReport); ///CHECKed
router.get("/adminSide-doctorUsage-question-report", adminSideAnaylsisReport); //checked
router.post("/based-id-fetch-data", basedFetch);
router.get('/:id/doctor-count', countDoctorsForAllMrsUnderAdmin);

//28-06
router.get('/admin/:adminId/getAllUsers',getAllUsersUnderAdmin)
router.get('/admin/:adminId/getAllUsersFlat', getAllUsersUnderAdminFlat)
router.get('/getUser/:usertype/:id', getUserById)
router.put('/updateUser/:id',updateUserById )//replace with
router.post('/addUser',addUser)
router.delete('/deleteUser/:usertype/:id',deleteUser)
// router.post('/update-user', authenticateJwt, updateUser);
router.post('/update-user/:adminId', updateUser);
router.get('/fetchLog/:adminId', fetchLog);
router.get('/getVacantUsers', getVacantUsers);

//1807
router.get('/getManagerLocation/:managerId', getManagerLocation);
router.get('/getActiveIds', getActiveIds);
router.post('/addReservedUser', addReservedUser);

//fill vacancy - 1807
router.get('/getHQsByRole', getHQsByRole);
router.get('/getVacantUsersByRoleAndHQ', getVacantUsersByRoleAndHQ);
router.get('/getVacantUserDetailsById', getVacantUserDetailsById);
router.get('/getReservedUserIds', getReservedUserIds);
router.get('/getReservedUserDetails/:id', getReservedUserDetails);
router.post('/replaceVacantWithReserved', replaceVacantWithReserved);
router.get('/getRegionsForSlm', getRegionsForSlm);
router.get('/getAllTlmLocations', getAllTlmLocations);


router.get('/downloadLogsExcel', downloadLogsExcel);

module.exports = router
