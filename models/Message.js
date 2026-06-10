module.exports = (sequelize, DataTypes) => {
  const Message = sequelize.define('Message', {
    contenu: {
      type: DataTypes.TEXT,
      allowNull: false
    },
    auteurId: {
      type: DataTypes.INTEGER,
      allowNull: false
    }
  }, {
    tableName: 'Messages',
    timestamps: true
  });

  Message.associate = function (models) {
    // Un message appartient à un membre
    Message.belongsTo(models.Membre, { foreignKey: 'auteurId', as: 'auteur' });
  };

  return Message;
};
