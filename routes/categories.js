const express = require('express');
const router = express.Router();
const { authenticateJwt } = require('../middleware/auth');
const { addCategory, getCategory, updateCategory, deleteCategory, activeCategories } = require('../controllers/categories');


router.post("/categories", authenticateJwt, addCategory);
router.get("/allcategories", getCategory );
router.put("/updatecategory/:id", authenticateJwt, updateCategory);
router.get("/onlyactivecategories", activeCategories);
router.delete("/categories/:categoryId", authenticateJwt, deleteCategory);


module.exports = router