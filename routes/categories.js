const express = require('express');
const router = express.Router();
const { addCategory, getCategory, updateCategory, deleteCategory, activeCategories } = require('../controllers/categories');


router.post("/categories",addCategory);
router.get("/allcategories",getCategory );
router.put("/updatecategory/:id",updateCategory);
router.get("/onlyactivecategories", activeCategories);
router.delete("/categories/:categoryId", deleteCategory);


module.exports = router