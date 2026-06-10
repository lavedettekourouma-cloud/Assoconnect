const jwt = require('jsonwebtoken');

const verifyToken = (req, res, next) => {
    // Récupération du header d'autorisation
    const authHeader = req.headers['authorization'];
    if (!authHeader) {
        return res.status(401).json({ error: 'Accès refusé. Aucun token fourni.' });
    }

    // Le format attendu est "Bearer <token>"
    const token = authHeader.split(' ')[1];
    if (!token) {
        return res.status(401).json({ error: 'Accès refusé. Format du token invalide.' });
    }

    try {
        // En production, stocker la clé secrète dans un fichier .env
        const secretKey = process.env.JWT_SECRET || 'secret_temporaire_super_securise';
        const decoded = jwt.verify(token, secretKey);
        req.user = decoded; // Ajout des informations utilisateur dans l'objet de requête
        next(); // Passer au middleware ou à la route suivante
    } catch (err) {
        res.status(403).json({ error: 'Token invalide ou expiré.' });
    }
};

module.exports = verifyToken;
