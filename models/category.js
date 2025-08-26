const { customAlphabet } = require('nanoid');
const nanoid = customAlphabet('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', 6); // 6-char ID

module.exports = (sequelize, DataTypes) => {
  const Category = sequelize.define('category', {
    id: {
      type: DataTypes.STRING(6),
      allowNull: false,
      primaryKey: true,
      unique: true,
      // defaultValue: nanoid()
      defaultValue: () => nanoid()
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    description: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    isActive: {
      type: DataTypes.STRING,
    },
  }, {
    tableName: 'categories',
    timestamps: true,
  });

  // 🔁 Hook for unique ID generation before creation
  // Category.beforeCreate(async (category) => {
  //   let unique = false;
  //   let attempt = 0;

  //   while (!unique && attempt < 10) {
  //     const tempId = nanoid(); // Generate a new ID using nanoid
  //     const exists = await Category.findOne({ where: { id: tempId } }); // Check if it already exists
  //     if (!exists) {
  //       category.id = tempId; // Set the generated ID if it's unique
  //       unique = true;
  //     }
  //     attempt++;
  //   }

  //   if (!unique) {
  //     throw new Error('Could not generate a unique Category ID');
  //   }
  // });

  return Category;
};
