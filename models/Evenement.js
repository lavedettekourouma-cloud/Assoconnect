module.exports = (sequelize, DataTypes) => {
  const Evenement = sequelize.define('Evenement', {
    titre: {
      type: DataTypes.STRING,
      allowNull: false
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    date: {
      type: DataTypes.DATE,
      allowNull: false
    },
    lieu: {
      type: DataTypes.STRING,
      allowNull: false
    },
    statut: {
      type: DataTypes.STRING,
      defaultValue: 'A venir' // 'A venir', 'Terminé', 'Annulé'
    }
  }, {
    tableName: 'Evenements',
    timestamps: true
  });

  Evenement.associate = function (models) {
    Evenement.belongsToMany(models.Membre, { through: models.Participation, foreignKey: 'evenementId', as: 'participants' });
  };

  return Evenement;
};
