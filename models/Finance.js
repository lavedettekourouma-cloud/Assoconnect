module.exports = (sequelize, DataTypes) => {
  const Finance = sequelize.define('Finance', {
    type: { // 'entree' ou 'sortie'
      type: DataTypes.STRING,
      allowNull: false
    },
    libelle: {
      type: DataTypes.STRING,
      allowNull: false
    },
    categorie: { // Loyer, Evénement, Matériel, etc.
      type: DataTypes.STRING,
      allowNull: false
    },
    montant: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    date: {
      type: DataTypes.DATEONLY,
      allowNull: false
    }
  }, {
    tableName: 'Finances',
    timestamps: true
  });

  return Finance;
};
