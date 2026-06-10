module.exports = (sequelize, DataTypes) => {
  const Reunion = sequelize.define('Reunion', {
    titre: {
      type: DataTypes.STRING,
      allowNull: false
    },
    date: {
      type: DataTypes.DATE,
      allowNull: false
    },
    ordre_du_jour: {
      type: DataTypes.TEXT,
      allowNull: false
    },
    compte_rendu: {
      type: DataTypes.TEXT,
      allowNull: true // Peut être vide tant que la réunion n'est pas passée
    },
    statut: {
      type: DataTypes.STRING,
      defaultValue: 'Planifiée' // 'Planifiée', 'Terminée', 'Annulée'
    }
  }, {
    tableName: 'Reunions',
    timestamps: true
  });

  Reunion.associate = function (models) {
    Reunion.belongsToMany(models.Membre, { through: models.Presence, foreignKey: 'reunionId', as: 'presences' });
  };

  return Reunion;
};
