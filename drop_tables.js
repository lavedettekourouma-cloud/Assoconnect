const db = require('./models');

db.sequelize.query('SET FOREIGN_KEY_CHECKS = 0')
  .then(() => db.sequelize.query('DROP TABLE IF EXISTS Participations_Evenements'))
  .then(() => db.sequelize.query('DROP TABLE IF EXISTS Presences_Reunions'))
  .then(() => db.sequelize.query('DROP TABLE IF EXISTS Presences'))
  .then(() => db.sequelize.query('SET FOREIGN_KEY_CHECKS = 1'))
  .then(() => {
    console.log("Tables supprimées avec succès, prêtes à être recréées proprement !");
    process.exit(0);
  })
  .catch(err => {
    console.error("Erreur :", err);
    process.exit(1);
  });
