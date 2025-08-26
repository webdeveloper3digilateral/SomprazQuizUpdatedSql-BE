module.exports = (sequelize, DataTypes) => {
  const UserReplacementLog = sequelize.define('UserReplacementLog', {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false,
    },
    createdBy: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    userId: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    replacesUserId: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    action: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    reassignedToUserId: {
      type: DataTypes.STRING,
      allowNull: true,
    },    
    oldId: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    newId: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    oldHQ: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    newHQ: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    oldRegion: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    newRegion: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    oldZone: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    newZone: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    oldRole: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    newRole: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    oldManagerId: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    newManagerId: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    oldUsername: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    oldPassword: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    metadata: {
      type: DataTypes.TEXT, // or DataTypes.JSON if supported by your DB
      allowNull: true,
    },
    // moveSubtree: {
    //   type: DataTypes.BOOLEAN,
    //   defaultValue: false,
    // },
  }, {
    timestamps: true,
    tableName: 'userreplacementlogs',
  });

  return UserReplacementLog;
};
