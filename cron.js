const cron = require('node-cron');
const db = require('./models');
const nodemailer = require('nodemailer');
const { Op } = require('sequelize');

// Configuration du transporteur d'email Ethereal (Pour le test)
let transporter;
nodemailer.createTestAccount((err, account) => {
    if (err) {
        console.error('Erreur lors de la création du compte Ethereal', err);
        return;
    }
    transporter = nodemailer.createTransport({
        host: account.smtp.host,
        port: account.smtp.port,
        secure: account.smtp.secure,
        auth: {
            user: account.user,
            pass: account.pass
        }
    });
    console.log("Service d'email automatique prêt.");
});

// Tâche exécutée tous les 1er du mois à 8h00 pour relancer les cotisations manquantes
cron.schedule('0 8 1 * *', async () => {
    console.log('[CRON] Vérification des cotisations manquantes pour le mois précédent...');
    if (!transporter) return;

    try {
        // 1. Récupérer tous les membres actifs
        const membresActifs = await db.Membre.findAll({
            where: { statut: 'actif' }
        });

        const oneMonthAgo = new Date();
        oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
        
        let relancesEnvoyees = 0;

        for (const membre of membresActifs) {
            // 2. Vérifier s'il y a un paiement de cotisation (réussi) dans les 30 derniers jours
            const cotisationRecente = await db.Cotisation.findOne({
                where: {
                    memberId: membre.id,
                    statut: 'Payé',
                    date: {
                        [Op.gte]: oneMonthAgo
                    }
                }
            });

            // 3. Si aucune cotisation n'est trouvée, le membre est considéré en retard
            if (!cotisationRecente && membre.email) {
                const mailOptions = {
                    from: '"Bureau de l\'Association" <admin@association.com>',
                    to: membre.email,
                    subject: 'Rappel : Cotisation mensuelle attendue',
                    text: `Bonjour ${membre.prenom},\n\nSauf erreur de notre part, nous n'avons pas de trace de votre paiement de cotisation pour le mois précédent.\n\nLe bon fonctionnement de l'association repose sur la régularité des cotisations. Merci de régulariser la situation au plus vite.\n\nCordialement,\nLe Bureau.`
                };

                const info = await transporter.sendMail(mailOptions);
                console.log(`[CRON] Relance envoyée à ${membre.email} - Preview URL: ${nodemailer.getTestMessageUrl(info)}`);
                relancesEnvoyees++;
            }
        }
        
        console.log(`[CRON] Fin de la tâche. ${relancesEnvoyees} email(s) de relance envoyé(s).`);

    } catch (err) {
        console.error('[CRON] Erreur lors de la tâche automatique:', err);
    }
});

console.log("Tâches automatisées (Cron) chargées avec succès.");

