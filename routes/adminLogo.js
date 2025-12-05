const express = require("express");
const router = express.Router();
const multer = require("multer");
const {
  handleAdminLogoPost,
  handleUpdateAdminLogo,
  getLogoById,
} = require("../controllers/adminLogo");

const upload = require("../config/multerConfig");

// const storage = multer.diskStorage({
//   destination: "./uploads",
//   filename: function (req, file, cb) {
//     const trimmedOriginalname = file.originalname.replace(/\s+/g, "");
//     const finalFilename = `${Date.now()}-${trimmedOriginalname}`;
//     cb(null, finalFilename);
//   },
// });
// const upload = multer({ storage });


router.post("/create-admin-logo", upload.single("image"), handleAdminLogoPost);
router.put("/update-admin-logo/:id", upload.single("image"), handleUpdateAdminLogo);
router.get("/get-logo/:id", getLogoById);

module.exports = router;
