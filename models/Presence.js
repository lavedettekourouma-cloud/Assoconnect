module.exports = (sequelize, DataTypes) => {
  const Presence = sequelize.define('Presence', {
    statut: {
      type: DataTypes.STRING,
      defaultValue: 'Présent' // Présent, Absent, Excusé
    },
    remarque: {
      type: DataTypes.STRING,
      allowNull: true
    }
  }, {
    tableName: 'Presences_Reunions',
    timestamps: true
  });

  return Presence;
};
