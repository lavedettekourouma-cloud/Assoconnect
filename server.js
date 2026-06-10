require('dotenv').config();
const express = require('express');
const path = require('path');
const fs = require('fs');
const db = require('./models');
const multer = require('multer');

// Configuration Multer pour le stockage des documents
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'uploads/documents');
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + '-' + file.originalname.replace(/\s+/g, '_'));
    }
});
const upload = multer({ storage: storage });

const app = express();
const http = require('http');
const socketIo = require('socket.io');

const server = http.createServer(app);
const io = socketIo(server);
app.set('io', io);

// Gestion des connexions Socket.io
io.on('connection', (socket) => {
    console.log('Nouveau client connecté via Socket.io');
    socket.on('disconnect', () => {
        console.log('Client déconnecté');
    });
});

const PORT = process.env.PORT || 3000;

// Middlewares
app.use(express.json()); // Pour analyser le corps des requêtes en JSON
app.use(express.urlencoded({ extended: true }));

// Servir les fichiers statiques du frontend (HTML, CSS, JS)
app.use(express.static(path.join(__dirname, 'public')));

// Importation JWT et Middleware
const jwt = require('jsonwebtoken');
const verifyToken = require('./middlewares/auth');

// ==========================================
// UTILITAIRE - JOURNALISATION
// ==========================================
async function logAction(action, details, membreId = null) {
    try {
        await db.Journal.create({ action, details, membreId });
    } catch (err) {
        console.error("Erreur d'écriture dans le journal :", err);
    }
}

// ==========================================
// ROUTES API - AUTHENTIFICATION
// ==========================================

app.post('/api/auth/register', async (req, res) => {
    try {
        const nouveauMembre = await db.Membre.create(req.body);
        res.status(201).json({ message: 'Membre créé avec succès' });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        // Pour l'Admin par défaut (Backdoor de test, configurable via .env)
        const adminEmail = process.env.ADMIN_EMAIL || 'admin';
        const adminPassword = process.env.ADMIN_PASSWORD || 'admin';
        
        if (email === adminEmail && password === adminPassword) {
            const secretKey = process.env.JWT_SECRET || 'secret_temporaire_super_securise';
            const adminToken = jwt.sign({ id: 0, role: 'Président' }, secretKey, { expiresIn: '24h' });
            return res.json({ 
                token: adminToken, 
                user: { id: 0, nom: 'Admin', prenom: 'Super', email: email, role: 'Président' } 
            });
        }

        const membre = await db.Membre.findOne({ where: { email } });
        if (!membre) {
            return res.status(401).json({ error: 'Email ou mot de passe incorrect.' });
        }
        
        const validPassword = await membre.validPassword(password);
        if (!validPassword) {
            return res.status(401).json({ error: 'Email ou mot de passe incorrect.' });
        }

        const secretKey = process.env.JWT_SECRET || 'secret_temporaire_super_securise';
        const token = jwt.sign({ id: membre.id, role: membre.role }, secretKey, { expiresIn: '24h' });
        
        const { password: pwd, ...userWithoutPassword } = membre.toJSON();
        res.json({ token, user: userWithoutPassword });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// PROTECTION GLOBALE DES ROUTES API
// ==========================================
app.use('/api', (req, res, next) => {
    // Ne pas protéger les routes d'authentification
    if (req.path.startsWith('/auth')) {
        return next();
    }
    // Appliquer la vérification du token pour toutes les autres requêtes /api
    verifyToken(req, res, next);
});

// ==========================================
// ROUTES API - TABLEAU DE BORD (DASHBOARD)
// ==========================================
app.get('/api/dashboard', async (req, res) => {
    try {
        const { Op } = db.Sequelize;

        // 1. Statistiques des Membres
        const totalMembers = await db.Membre.count();
        const activeMembers = await db.Membre.count({ where: { statut: 'actif' } });
        const inactiveMembers = totalMembers - activeMembers;

        // 2. Statistiques Financières (Cotisations et Finances)
        const cotisations = await db.Cotisation.findAll();
        const finances = await db.Finance.findAll();

        let totalCotisations = 0;
        let totalAutresEntrees = 0;
        let totalDepenses = 0;

        const monthlyData = {
            recettes: Array(12).fill(0),
            depenses: Array(12).fill(0)
        };

        // Calculer les finances
        finances.forEach(t => {
            const amount = parseInt(t.montant);
            const date = new Date(t.date);
            const monthIndex = date.getMonth(); 
            if (t.type === 'entree') {
                totalAutresEntrees += amount;
                if (!isNaN(monthIndex)) monthlyData.recettes[monthIndex] += amount;
            } else if (t.type === 'sortie') {
                totalDepenses += amount;
                if (!isNaN(monthIndex)) monthlyData.depenses[monthIndex] += amount;
            }
        });

        // Calculer les cotisations
        cotisations.forEach(c => {
            if (c.statut === 'Payé') {
                totalCotisations += parseInt(c.montant);
                const date = new Date(c.datePaiement || c.createdAt);
                const monthIndex = date.getMonth();
                if (!isNaN(monthIndex)) monthlyData.recettes[monthIndex] += parseInt(c.montant);
            }
        });

        const totalEntreesGlobal = totalCotisations + totalAutresEntrees;
        const tresorerieNette = totalEntreesGlobal - totalDepenses;

        // 3. Événements à venir (Les 3 prochains)
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const upcomingEvents = await db.Evenement.findAll({
            where: {
                date: {
                    [Op.gte]: today
                }
            },
            order: [['date', 'ASC']],
            limit: 3
        });

        // 4. Notifications & Alertes
        const unpaidCotisationsCount = await db.Cotisation.count({
            where: { statut: { [Op.ne]: 'Payé' } }
        });

        const oneMonthAgo = new Date();
        oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
        const recentMembersCount = await db.Membre.count({
            where: {
                createdAt: {
                    [Op.gte]: oneMonthAgo
                }
            }
        });

        res.json({
            stats: {
                totalMembers,
                activeMembers,
                inactiveMembers,
                totalCotisations,
                totalDepenses,
                tresorerieNette,
                monthlyData
            },
            upcomingEvents,
            notifications: {
                unpaidCotisations: unpaidCotisationsCount,
                recentMembers: recentMembersCount
            }
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});
// Route pour récupérer uniquement les notifications (pour toutes les pages)
app.get('/api/notifications', verifyToken, async (req, res) => {
    try {
        const unpaidCotisationsCount = await db.Cotisation.count({
            where: { statut: { [Op.ne]: 'Payé' } }
        });

        const oneMonthAgo = new Date();
        oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
        const recentMembersCount = await db.Membre.count({
            where: {
                createdAt: { [Op.gte]: oneMonthAgo }
            }
        });

        res.json({
            unpaidCotisations: unpaidCotisationsCount,
            recentMembers: recentMembersCount
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// ROUTES API - MEMBRES
// ==========================================

// Récupérer le profil du membre connecté
app.get('/api/membres/me', async (req, res) => {
    try {
        const membre = await db.Membre.findByPk(req.user.id);
        if (!membre) return res.status(404).json({ error: 'Membre non trouvé' });
        const { password, ...userWithoutPassword } = membre.toJSON();
        res.json(userWithoutPassword);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Récupérer les cotisations du membre connecté
app.get('/api/membres/me/cotisations', async (req, res) => {
    try {
        const cotisations = await db.Cotisation.findAll({
            where: { memberId: req.user.id },
            order: [['date', 'DESC']]
        });
        res.json(cotisations);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Mettre à jour le profil du membre connecté
app.put('/api/membres/me', async (req, res) => {
    try {
        const membre = await db.Membre.findByPk(req.user.id);
        if (!membre) return res.status(404).json({ error: 'Membre non trouvé' });

        const { email, telephone, adresse, password } = req.body;
        
        if (email !== undefined) membre.email = email;
        if (telephone !== undefined) membre.telephone = telephone;
        if (adresse !== undefined) membre.adresse = adresse;
        
        // Si un nouveau mot de passe est fourni, le mettre à jour.
        // Le hook beforeUpdate dans models/Membre.js va le hacher automatiquement lors du save().
        if (password && password.trim() !== '') {
            membre.password = password;
        }
        
        await membre.save(); // On utilise save() pour déclencher les hooks Sequelize
        
        // Renvoyer les infos mises à jour (sans le mot de passe haché)
        const { password: pwd, ...userWithoutPassword } = membre.toJSON();
        res.json({ message: 'Profil mis à jour', user: userWithoutPassword });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// Récupérer tous les membres
app.get('/api/membres', async (req, res) => {
    try {
        const membres = await db.Membre.findAll({
            order: [['createdAt', 'DESC']]
        });
        res.json(membres);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Ajouter un membre
app.post('/api/membres', async (req, res) => {
    try {
        const nouveauMembre = await db.Membre.create(req.body);
        logAction('Nouveau membre', `Ajout de ${nouveauMembre.prenom} ${nouveauMembre.nom}`);
        res.status(201).json(nouveauMembre);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// Modifier un membre
app.put('/api/membres/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const membre = await db.Membre.findByPk(id);
        
        if (membre) {
            // Si le mot de passe est vide, on ne le modifie pas
            if (!req.body.password || req.body.password.trim() === '') {
                delete req.body.password;
            }
            
            await membre.update(req.body);
            res.json(membre);
        } else {
            res.status(404).json({ error: 'Membre non trouvé' });
        }
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// Supprimer un membre
app.delete('/api/membres/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const deleted = await db.Membre.destroy({ where: { id } });
        if (deleted) {
            logAction('Suppression', `Suppression du membre ID ${id}`);
            res.status(204).send();
        } else {
            res.status(404).json({ error: 'Membre non trouvé' });
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// ROUTES API - COTISATIONS
// ==========================================

app.get('/api/cotisations', async (req, res) => {
    try {
        const cotisations = await db.Cotisation.findAll({
            include: [{ model: db.Membre, as: 'membre' }],
            order: [['date', 'DESC']]
        });
        res.json(cotisations);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/cotisations', async (req, res) => {
    try {
        const nouvelleCotisation = await db.Cotisation.create(req.body);
        res.status(201).json(nouvelleCotisation);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

app.delete('/api/cotisations/:id', async (req, res) => {
    try {
        const deleted = await db.Cotisation.destroy({ where: { id: req.params.id } });
        if (deleted) res.status(204).send();
        else res.status(404).json({ error: 'Cotisation non trouvée' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// ROUTES API - FINANCES (TRANSACTIONS)
// ==========================================

app.get('/api/finances', async (req, res) => {
    try {
        const finances = await db.Finance.findAll({
            order: [['date', 'DESC']]
        });
        res.json(finances);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/finances', async (req, res) => {
    try {
        const nouvelleFinance = await db.Finance.create(req.body);
        res.status(201).json(nouvelleFinance);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

app.delete('/api/finances/:id', async (req, res) => {
    try {
        const deleted = await db.Finance.destroy({ where: { id: req.params.id } });
        if (deleted) res.status(204).send();
        else res.status(404).json({ error: 'Transaction non trouvée' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// ROUTES API - ÉVÉNEMENTS
// ==========================================

app.get('/api/evenements', async (req, res) => {
    try {
        const evenements = await db.Evenement.findAll({
            order: [['date', 'ASC']]
        });
        res.json(evenements);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/evenements', async (req, res) => {
    try {
        const nouvelEvenement = await db.Evenement.create(req.body);
        res.status(201).json(nouvelEvenement);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

app.delete('/api/evenements/:id', async (req, res) => {
    try {
        const deleted = await db.Evenement.destroy({ where: { id: req.params.id } });
        if (deleted) res.status(204).send();
        else res.status(404).json({ error: 'Événement non trouvé' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// ROUTES API - RÉUNIONS
// ==========================================

app.get('/api/reunions', async (req, res) => {
    try {
        const reunions = await db.Reunion.findAll({
            order: [['date', 'DESC']]
        });
        res.json(reunions);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/reunions', async (req, res) => {
    try {
        const nouvelleReunion = await db.Reunion.create(req.body);
        res.status(201).json(nouvelleReunion);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

app.put('/api/reunions/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const [updated] = await db.Reunion.update(req.body, { where: { id } });
        if (updated) {
            const updatedReunion = await db.Reunion.findByPk(id);
            res.json(updatedReunion);
        } else {
            res.status(404).json({ error: 'Réunion non trouvée' });
        }
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

app.delete('/api/reunions/:id', async (req, res) => {
    try {
        const deleted = await db.Reunion.destroy({ where: { id: req.params.id } });
        if (deleted) res.status(204).send();
        else res.status(404).json({ error: 'Réunion non trouvée' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// ROUTES API - PARTICIPATIONS (ÉVÉNEMENTS)
// ==========================================
app.get('/api/evenements/:id/participations', async (req, res) => {
    try {
        const evenement = await db.Evenement.findByPk(req.params.id, {
            include: [{ model: db.Membre, as: 'participants' }]
        });
        if (!evenement) return res.status(404).json({ error: 'Événement non trouvé' });
        res.json(evenement.participants);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/evenements/:id/participations', async (req, res) => {
    try {
        const { membresIds } = req.body;
        const evenement = await db.Evenement.findByPk(req.params.id);
        if (!evenement) return res.status(404).json({ error: 'Événement non trouvé' });
        
        await evenement.setParticipants(membresIds);
        logAction('Participations', `Mise à jour participants pour l'événement ${evenement.titre}`);
        res.json({ message: 'Participations mises à jour' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// ROUTES API - PRÉSENCES (RÉUNIONS)
// ==========================================
app.get('/api/reunions/:id/presences', async (req, res) => {
    try {
        const reunion = await db.Reunion.findByPk(req.params.id, {
            include: [{ model: db.Membre, as: 'presences' }]
        });
        if (!reunion) return res.status(404).json({ error: 'Réunion non trouvée' });
        res.json(reunion.presences);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/reunions/:id/presences', async (req, res) => {
    try {
        const { presencesData } = req.body; 
        const reunion = await db.Reunion.findByPk(req.params.id);
        if (!reunion) return res.status(404).json({ error: 'Réunion non trouvée' });

        await db.Presence.destroy({ where: { reunionId: req.params.id } });
        
        const presencesToCreate = presencesData.map(p => ({
            reunionId: req.params.id,
            membreId: p.membreId,
            statut: p.statut || 'Présent'
        }));
        
        await db.Presence.bulkCreate(presencesToCreate);
        logAction('Présences', `Appel fait pour la réunion ${reunion.titre}`);
        res.json({ message: 'Présences enregistrées' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// ROUTES API - ACTUALITÉS (MUR)
// ==========================================

app.get('/api/actualites', async (req, res) => {
    try {
        const actualites = await db.Actualite.findAll({
            include: [{ model: db.Membre, as: 'auteur', attributes: ['prenom', 'nom'] }],
            order: [['date', 'DESC']]
        });
        res.json(actualites);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/actualites', async (req, res) => {
    try {
        const { titre, contenu } = req.body;
        const nouvelleActu = await db.Actualite.create({
            titre,
            contenu,
            auteurId: req.user.id
        });
        res.status(201).json(nouvelleActu);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

app.delete('/api/actualites/:id', async (req, res) => {
    try {
        const deleted = await db.Actualite.destroy({ where: { id: req.params.id } });
        if (deleted) res.status(204).send();
        else res.status(404).json({ error: 'Actualité non trouvée' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// ROUTES API - JOURNAUX (HISTORIQUE)
// ==========================================
app.get('/api/journaux', async (req, res) => {
    try {
        const journaux = await db.Journal.findAll({
            include: [{ model: db.Membre, as: 'utilisateur', attributes: ['prenom', 'nom'] }],
            order: [['date', 'DESC']],
            limit: 50
        });
        res.json(journaux);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// ROUTES API - DOCUMENTS
// ==========================================

app.get('/api/documents', async (req, res) => {
    try {
        const documents = await db.Document.findAll({
            order: [['createdAt', 'DESC']]
        });
        res.json(documents);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/documents', upload.single('fichier'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'Aucun fichier uploadé.' });
        }
        
        const documentData = {
            titre: req.body.titre,
            categorie: req.body.categorie,
            description: req.body.description,
            fichier_nom: req.file.originalname,
            fichier_chemin: 'uploads/documents/' + req.file.filename,
            taille: req.file.size
        };
        
        const nouveauDocument = await db.Document.create(documentData);
        res.status(201).json(nouveauDocument);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

app.get('/api/documents/download/:id', async (req, res) => {
    try {
        const document = await db.Document.findByPk(req.params.id);
        if (!document) {
            return res.status(404).json({ error: 'Document non trouvé' });
        }
        
        const filePath = path.join(__dirname, document.fichier_chemin);
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ error: 'Fichier physique introuvable' });
        }
        
        res.download(filePath, document.fichier_nom);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/documents/:id', async (req, res) => {
    try {
        const document = await db.Document.findByPk(req.params.id);
        if (!document) {
            return res.status(404).json({ error: 'Document non trouvé' });
        }
        
        // Supprimer le fichier physiquement (à partir de la racine du projet)
        const filePath = path.join(__dirname, document.fichier_chemin);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
        
        await document.destroy();
        res.status(204).send();
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// ROUTES API - EMAILS (NODEMAILER)
// ==========================================
const nodemailer = require('nodemailer');

app.post('/api/membres/:id/relance', async (req, res) => {
    try {
        const membre = await db.Membre.findByPk(req.params.id);
        if (!membre) {
            return res.status(404).json({ error: 'Membre non trouvé' });
        }
        if (!membre.email) {
            return res.status(400).json({ error: "Le membre n'a pas d'adresse email enregistrée." });
        }

        // Créer un compte de test Ethereal
        let testAccount = await nodemailer.createTestAccount();

        // Configurer le transporteur SMTP
        let transporter = nodemailer.createTransport({
            host: "smtp.ethereal.email",
            port: 587,
            secure: false, 
            auth: {
                user: testAccount.user, 
                pass: testAccount.pass, 
            },
        });

        // Envoi de l'email
        let info = await transporter.sendMail({
            from: '"Bureau de l\'Association" <admin@association.com>',
            to: membre.email,
            subject: "Rappel : Cotisation en retard",
            text: `Bonjour ${membre.prenom},\n\nSauf erreur de notre part, il semble que vous ayez un retard dans le paiement de votre cotisation. Merci de régulariser la situation au plus vite.\n\nCordialement,\nLe Bureau`,
            html: `<b>Bonjour ${membre.prenom},</b><br><br>Sauf erreur de notre part, il semble que vous ayez un retard dans le paiement de votre cotisation.<br>Merci de régulariser la situation au plus vite.<br><br><i>Cordialement,<br>Le Bureau</i>`
        });

        console.log("=========================================");
        console.log("📧 EMAIL DE RELANCE ENVOYÉ !");
        console.log("Destinataire : %s", membre.email);
        console.log("Aperçu de l'email (Cliquez sur le lien) : %s", nodemailer.getTestMessageUrl(info));
        console.log("=========================================");

        res.json({ message: 'Email envoyé avec succès', previewUrl: nodemailer.getTestMessageUrl(info) });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Erreur lors de l'envoi de l'email" });
    }
});

// ==========================================
// ROUTES API - MESSAGERIE INTERNE
// ==========================================

// 1. Récupérer tous les messages
app.get('/api/messages', verifyToken, async (req, res) => {
    try {
        const messages = await db.Message.findAll({
            include: [{
                model: db.Membre,
                as: 'auteur',
                attributes: ['id', 'prenom', 'nom', 'role']
            }],
            order: [['createdAt', 'ASC']]
        });
        res.json(messages);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 2. Envoyer un nouveau message
app.post('/api/messages', verifyToken, async (req, res) => {
    try {
        const { contenu } = req.body;
        if (!contenu || contenu.trim() === '') {
            return res.status(400).json({ error: 'Le message ne peut pas être vide' });
        }

        const nouveauMessage = await db.Message.create({
            contenu: contenu.trim(),
            auteurId: req.user.id
        });

        // Recharger le message avec les informations de l'auteur pour le renvoyer
        const messageComplet = await db.Message.findByPk(nouveauMessage.id, {
            include: [{
                model: db.Membre,
                as: 'auteur',
                attributes: ['id', 'prenom', 'nom', 'role']
            }]
        });

        // Émettre l'événement newMessage à tous les clients connectés
        req.app.get('io').emit('newMessage', messageComplet);

        res.status(201).json(messageComplet);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// 3. Supprimer un message
app.delete('/api/messages/:id', verifyToken, async (req, res) => {
    try {
        const message = await db.Message.findByPk(req.params.id);
        if (!message) {
            return res.status(404).json({ error: 'Message non trouvé' });
        }
        
        // Vérifier les permissions (seul l'auteur ou un rôle supérieur peut supprimer)
        if (message.auteurId !== req.user.id && req.user.role !== 'Président' && req.user.role !== 'Administrateur') {
            return res.status(403).json({ error: 'Vous n\'êtes pas autorisé à supprimer ce message' });
        }

        await message.destroy();
        
        // Informer tous les clients de la suppression
        req.app.get('io').emit('deletedMessage', { id: req.params.id });
        
        res.status(204).send();
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// DÉMARRAGE DU SERVEUR
// ==========================================

// Importer les tâches planifiées (Cron)
require('./cron');

// Synchronisation de la base de données puis démarrage
db.sequelize.sync({ alter: true }) // 'alter: true' modifie les tables existantes sans supprimer les données
    .then(() => {
        console.log('Les tables ont été synchronisées avec succès !');
        server.listen(PORT, () => {
            console.log(`Le serveur tourne sur http://localhost:${PORT}`);
        });
    })
    .catch((err) => {
        console.error('Erreur lors de la synchronisation de la base de données :', err);
    });
