const express = require('express');
const router = express.Router();
const { flmRegister, flmLogin } = require('../controllers/flm');

router.post("/flm-create/:id", flmRegister);
router.post("/flm-login", flmLogin);

module.exports = router;
