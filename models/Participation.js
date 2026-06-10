module.exports = (sequelize, DataTypes) => {
  const Participation = sequelize.define('Participation', {
    statut: {
      type: DataTypes.STRING,
      defaultValue: 'Inscrit'
    }
  }, {
    tableName: 'Participations_Evenements',
    timestamps: true
  });

  return Participation;
};
