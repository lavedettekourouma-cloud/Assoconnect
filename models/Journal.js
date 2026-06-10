module.exports = (sequelize, DataTypes) => {
  const Journal = sequelize.define('Journal', {
    action: {
      type: DataTypes.TEXT,
      allowNull: false
    },
    date: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW
    },
    details: {
      type: DataTypes.TEXT,
      allowNull: true
    }
  }, {
    tableName: 'Journaux',
    timestamps: true
  });

  Journal.associate = function (models) {
    Journal.belongsTo(models.Membre, { foreignKey: 'membreId', as: 'utilisateur' });
  };

  return Journal;
};
