module.exports = (sequelize, DataTypes) => {
  const Cotisation = sequelize.define('Cotisation', {
    type: {
      type: DataTypes.STRING,
      allowNull: false // Mensuelle, Annuelle, Adhésion, etc.
    },
    montant: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    date: {
      type: DataTypes.DATEONLY,
      allowNull: true
    },
    statut: {
      type: DataTypes.STRING,
      defaultValue: 'Payé'
    }
  }, {
    tableName: 'Cotisations',
    timestamps: true
  });

  Cotisation.associate = function (models) {
    // Une cotisation appartient à un membre
    Cotisation.belongsTo(models.Membre, { foreignKey: 'memberId', as: 'membre' });
  };

  return Cotisation;
};
