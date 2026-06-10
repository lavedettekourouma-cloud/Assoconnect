const bcrypt = require('bcryptjs');

module.exports = (sequelize, DataTypes) => {
  const Membre = sequelize.define('Membre', {
    prenom: {
      type: DataTypes.STRING,
      allowNull: false
    },
    nom: {
      type: DataTypes.STRING,
      allowNull: false
    },
    sexe: {
      type: DataTypes.STRING,
      allowNull: false
    },
    telephone: {
      type: DataTypes.STRING,
      allowNull: false
    },
    email: {
      type: DataTypes.STRING,
      allowNull: true
    },
    password: {
      type: DataTypes.STRING,
      allowNull: false
    },
    profession: {
      type: DataTypes.STRING,
      allowNull: true
    },
    adresse: {
      type: DataTypes.STRING,
      allowNull: true
    },
    statut: {
      type: DataTypes.STRING,
      defaultValue: 'actif'
    },
    role: {
      type: DataTypes.STRING,
      defaultValue: 'Membre', // Rôles: 'Président', 'Secrétaire', 'Trésorier', 'Membre'
      allowNull: false
    }
  }, {
    tableName: 'Membres',
    timestamps: true,
    hooks: {
      beforeCreate: async (membre) => {
        if (membre.password) {
          const salt = await bcrypt.genSalt(10);
          membre.password = await bcrypt.hash(membre.password, salt);
        }
      },
      beforeUpdate: async (membre) => {
        if (membre.changed('password')) {
          const salt = await bcrypt.genSalt(10);
          membre.password = await bcrypt.hash(membre.password, salt);
        }
      }
    }
  });

  Membre.prototype.validPassword = async function(password) {
    return await bcrypt.compare(password, this.password);
  };

  Membre.associate = function (models) {
    // Un membre a plusieurs cotisations
    Membre.hasMany(models.Cotisation, { foreignKey: 'memberId', as: 'cotisations', onDelete: 'CASCADE' });
    
    // Un membre a plusieurs entrées dans le journal
    Membre.hasMany(models.Journal, { foreignKey: 'membreId', as: 'actions', onDelete: 'CASCADE' });

    // Un membre participe à plusieurs événements
    Membre.belongsToMany(models.Evenement, { through: models.Participation, foreignKey: 'membreId', as: 'evenements' });

    // Un membre participe à plusieurs réunions
    Membre.belongsToMany(models.Reunion, { through: models.Presence, foreignKey: 'membreId', as: 'reunions' });

    // Un membre a écrit plusieurs messages (Messagerie Interne)
    Membre.hasMany(models.Message, { foreignKey: 'auteurId', as: 'messages', onDelete: 'CASCADE' });
  };

  return Membre;
};
