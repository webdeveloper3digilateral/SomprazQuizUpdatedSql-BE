module.exports = (sequelize, DataTypes) => {
  const Session = sequelize.define("Session", {
    id: {
      type: DataTypes.UUID,
      allowNull: false,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    userId: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: "AdminId or other user identifier",
    },
    userType: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "admin",
      comment: "Type of user: admin, tlm, slm, flm, mr",
    },
    token: {
      type: DataTypes.STRING(500),
      allowNull: false,
    },
    expiresAt: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    ipAddress: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    userAgent: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  }, {
    tableName: 'sessions',
    timestamps: true,
    indexes: [
      {
        fields: ['userId', 'userType'],
      },
      {
        fields: ['token'],
        unique: true,
      },
      {
        fields: ['expiresAt'],
      },
    ],
  });

  Session.associate = (models) => {
    // Optional: Add associations if needed
  };

  return Session;
};

