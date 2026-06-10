module.exports = (sequelize, DataTypes) => {
  const Document = sequelize.define('Document', {
    titre: {
      type: DataTypes.STRING,
      allowNull: false
    },
    categorie: {
      type: DataTypes.STRING, // Ex: 'PV', 'Rapport Financier', 'Statuts', 'Autre'
      allowNull: false
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    fichier_nom: {
      type: DataTypes.STRING,
      allowNull: false
    },
    fichier_chemin: {
      type: DataTypes.STRING,
      allowNull: false
    },
    taille: {
      type: DataTypes.INTEGER, // En octets
      allowNull: true
    }
  }, {
    tableName: 'Documents',
    timestamps: true
  });

  return Document;
};
