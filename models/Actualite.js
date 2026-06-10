module.exports = (sequelize, DataTypes) => {
  const Actualite = sequelize.define('Actualite', {
    titre: {
      type: DataTypes.STRING,
      allowNull: false
    },
    contenu: {
      type: DataTypes.TEXT,
      allowNull: false
    },
    date: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW
    }
  }, {
    tableName: 'Actualites',
    timestamps: true
  });

  Actualite.associate = function (models) {
    // Une actualité est rédigée par un membre (auteur)
    Actualite.belongsTo(models.Membre, { foreignKey: 'auteurId', as: 'auteur' });
  };

  return Actualite;
};
