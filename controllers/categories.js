const { category } = require("../models");

const addCategory = async (req, res) => {
    try {
      const { name, description } = req.body;
      // console.log(Category);
  
      const existingCategory = await category.findOne({
        where: { name }, 
      });
  
      if (existingCategory) {
        return res.status(400).json({ error: "Category already exists" });
      }

      const newCategory = await category.create({
        name,
        description,
        isActive: "false"
      });

      res.status(201).json({message: "Category created successfully",
        createdCategory: newCategory});
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  };

const getCategory = async (req, res) => {
    try {
      const categories = await category.findAll();
  
      res.status(200).json(categories);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Server error" });
    }
  };


  const updateCategory = async (req, res) => {
    try {
      const { id } = req.params;
      const Category = await category.findByPk(id);
  
      if (!Category) {
        return res.status(400).json({ msg: "Category not found" });
      }
  
      const activeCategoriesCount = await category.count({ where: { isActive: 'true' } });
  
      // Check if we are trying to activate the 5th category
      if (Category.isActive === 'false' && activeCategoriesCount >= 4) {
        return res.status(400).json({ msg: "Only 4 categories can be active at a time." });
      }
  
      // Toggle the category status
      Category.isActive = Category.isActive === 'true' ? 'false' : 'true';
      await Category.save();
  
      const statusMessage = Category.isActive === 'true' ? "Activated" : "Deactivated";
      return res.status(200).json({ msg: `Category ${statusMessage}` });
  
    } catch (error) {
      console.log(error);
      res.status(500).json({ error: "Server error" });
    }
  };
  


// const updateCategory = async (req, res) => {
// try {
//     const { id } = req.params;

//     const category = await Category.findByPk(id);

//     if (!category) {
//     return res.status(400).json({ msg: "Category not found" });
//     }
    
//     // console.log('CategoryStatus',category.isActive)
//     if (category.isActive == 'false') {
//     category.isActive = 'true'
//     await category.save();
//     return res.status(200).json({ msg: "Category Activated" });
//     } else {
//         category.isActive = 'false'
//         await category.save();
//     return res.status(200).json({ msg: "Category Deactivated" });
//     }
// } catch (error) {
//     console.log(error);
//     res.status(500).json({ error: "Server error" });
// }
// };
  
const activeCategories = async (req, res) => {
  try {
    const categories = await category.findAll({ where :{isActive: "true" }});

    res.status(200).json(categories);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};


const deleteCategory = async (req, res) => {
  try {
    const categoryId = req.params.categoryId;

    // console.log("Deleting category with ID:", categoryId);

    const existingCategory = await category.findByPk(categoryId);
    if (!existingCategory) {
      return res.status(404).json({ error: "Category not found" });
    }

    const deletedCategoryData = existingCategory.toJSON();

    await existingCategory.destroy();

    res.status(200).json({
      message: "Category deleted successfully",
      deletedCategory: deletedCategoryData,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};



module.exports ={
    addCategory,
    getCategory,
    updateCategory,
    activeCategories,
    deleteCategory
}
