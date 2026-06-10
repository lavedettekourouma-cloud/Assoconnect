// js/mon_profil.js

document.addEventListener('DOMContentLoaded', () => {
    chargerProfil();
    chargerCotisations();
    chargerEvenements();
    chargerActualites();
});

// 1. Charger les informations du profil
async function chargerProfil() {
    const container = document.getElementById('profil-container');
    try {
        const response = await fetch('/api/membres/me');
        if (!response.ok) throw new Error("Erreur de récupération du profil");
        
        const membre = await response.json();
        
        const statutClass = membre.statut === 'actif' ? 'status-actif' : 'status-inactif';
        const dateAdhesion = new Date(membre.createdAt).toLocaleDateString('fr-FR');

        container.innerHTML = `
            <p><strong>Nom :</strong> ${membre.nom || 'Non renseigné'}</p>
            <p><strong>Prénom :</strong> ${membre.prenom || 'Non renseigné'}</p>
            <p><strong>Email :</strong> ${membre.email || 'Non renseigné'}</p>
            <p><strong>Téléphone :</strong> ${membre.telephone || 'Non renseigné'}</p>
            <p><strong>Statut :</strong> <span class="status-badge ${statutClass}">${membre.statut === 'actif' ? 'Actif' : 'Inactif'}</span></p>
            <p><strong>Membre depuis :</strong> ${dateAdhesion}</p>
        `;
    } catch (error) {
        console.error(error);
        container.innerHTML = `<p style="color: var(--danger-color); text-align:center;">Erreur lors du chargement des informations.</p>`;
    }
}

// 2. Charger les cotisations du membre
async function chargerCotisations() {
    const tbody = document.getElementById('cotisations-tbody');
    try {
        const response = await fetch('/api/membres/me/cotisations');
        if (!response.ok) throw new Error("Erreur de récupération des cotisations");
        
        const cotisations = await response.json();
        
        if (cotisations.length === 0) {
            tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted);">Aucune cotisation trouvée.</td></tr>`;
            return;
        }

        tbody.innerHTML = '';
        cotisations.forEach(cotisation => {
            let statusBadge = '';
            if (cotisation.statut === 'Payé') {
                statusBadge = '<span class="badge badge-success">Payé</span>';
            } else if (cotisation.statut === 'En attente') {
                statusBadge = '<span class="badge badge-warning">En attente</span>';
            } else {
                statusBadge = '<span class="badge badge-danger">Retard</span>';
            }

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${new Date(cotisation.date).toLocaleDateString('fr-FR')}</td>
                <td style="font-weight: 600;">${cotisation.montant} GNF</td>
                <td>${cotisation.moisAnnee || '-'}</td>
                <td>${statusBadge}</td>
            `;
            tbody.appendChild(tr);
        });

    } catch (error) {
        console.error(error);
        tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--danger-color);">Erreur lors du chargement des cotisations.</td></tr>`;
    }
}

// 3. Charger les événements à venir (Globaux)
async function chargerEvenements() {
    const container = document.getElementById('events-container');
    try {
        const response = await fetch('/api/evenements');
        if (!response.ok) throw new Error("Erreur lors de la récupération des événements");
        
        const evenements = await response.json();
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Filtrer les événements futurs et en prendre jusqu'à 3 ou 4
        const upcomingEvents = evenements.filter(ev => new Date(ev.date) >= today)
                                         .sort((a, b) => new Date(a.date) - new Date(b.date))
                                         .slice(0, 4);

        if (upcomingEvents.length === 0) {
            container.innerHTML = `<p style="text-align: center; color: var(--text-muted);">Aucun événement à venir pour le moment.</p>`;
            return;
        }

        let html = '';
        upcomingEvents.forEach(ev => {
            const dateObj = new Date(ev.date);
            const jour = dateObj.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
            
            html += `
                <div class="event-item" style="display: flex; align-items: center; border-bottom: 1px solid var(--border-color); padding: 1rem 0;">
                    <div class="event-date" style="background-color: var(--primary-light); color: var(--primary-color); padding: 0.8rem; border-radius: 8px; text-align: center; font-weight: bold; width: 60px; margin-right: 1rem;">
                        ${jour.replace('.', '')}
                    </div>
                    <div class="event-details" style="flex: 1;">
                        <h4 style="margin: 0 0 0.3rem 0;">${ev.titre}</h4>
                        <p style="margin: 0; font-size: 0.85rem; color: var(--text-muted);">
                            <i class="fa-solid fa-location-dot"></i> ${ev.lieu} <br>
                            <i class="fa-regular fa-clock"></i> ${ev.heure}
                        </p>
                    </div>
                </div>
            `;
        });
        
        container.innerHTML = html;

    } catch (error) {
        console.error(error);
        container.innerHTML = `<p style="color: var(--danger-color); text-align:center;">Impossible de charger les événements.</p>`;
    }
}

// 4. Charger le mur d'actualités (Lecture seule)
async function chargerActualites() {
    const container = document.getElementById('actualites-container');
    if (!container) return;

    try {
        const res = await fetch('/api/actualites');
        const actus = await res.json();

        if (actus.length === 0) {
            container.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 1rem;">Aucune actualité publiée.</div>';
            return;
        }

        container.innerHTML = '';
        actus.forEach(actu => {
            const div = document.createElement('div');
            div.style.borderBottom = '1px solid var(--border-color)';
            div.style.padding = '1rem 0';
            
            const auteurNom = actu.auteur ? `${actu.auteur.prenom} ${actu.auteur.nom}` : 'Le Bureau';
            const date = new Date(actu.date).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });

            div.innerHTML = `
                <h4 style="margin: 0 0 0.5rem 0; color: var(--primary-color);">${actu.titre}</h4>
                <p style="margin: 0; font-size: 0.8rem; color: var(--text-muted);"><i class="fa-solid fa-clock"></i> Publié le ${date} par <strong>${auteurNom}</strong></p>
                <p style="margin-top: 0.8rem; font-size: 0.95rem; line-height: 1.5; white-space: pre-wrap;">${actu.contenu}</p>
            `;
            container.appendChild(div);
        });

    } catch (err) {
        container.innerHTML = '<div style="color: var(--danger-color); text-align: center;">Erreur de chargement des actualités.</div>';
    }
}

// ==========================================
// LOGIQUE D'ÉDITION DU PROFIL
// ==========================================

function ouvrirModalEdit() {
    const userStr = localStorage.getItem('user');
    if (!userStr) return;
    const user = JSON.parse(userStr);
    
    document.getElementById('editEmail').value = user.email || '';
    document.getElementById('editTelephone').value = user.telephone || '';
    document.getElementById('editAdresse').value = user.adresse || '';
    document.getElementById('editPassword').value = ''; // Toujours vide par sécurité
    
    document.getElementById('editProfilModal').style.display = 'flex';
}

function fermerModalEdit() {
    document.getElementById('editProfilModal').style.display = 'none';
}

// Gérer la soumission du formulaire
const editForm = document.getElementById('editProfilForm');
if (editForm) {
    editForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const btn = e.target.querySelector('button[type="submit"]');
        const originalText = btn.innerText;
        btn.disabled = true;
        btn.innerText = 'Enregistrement...';
        
        const email = document.getElementById('editEmail').value.trim();
        const telephone = document.getElementById('editTelephone').value.trim();
        const adresse = document.getElementById('editAdresse').value.trim();
        const password = document.getElementById('editPassword').value;
        
        const bodyData = { email, telephone, adresse };
        if (password) {
            bodyData.password = password;
        }
        
        try {
            const response = await fetch('/api/membres/me', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(bodyData)
            });
            
            if (!response.ok) {
                const errData = await response.json();
                throw new Error(errData.error || "Erreur lors de la mise à jour");
            }
            
            const data = await response.json();
            
            // Mettre à jour le localStorage
            let user = JSON.parse(localStorage.getItem('user'));
            user = { ...user, ...data.user };
            localStorage.setItem('user', JSON.stringify(user));
            
            // Rafraîchir l'affichage
            chargerProfil();
            
            // Mettre à jour le header
            const headerName = document.getElementById('headerName');
            if (headerName) {
                headerName.innerText = `${user.prenom || ''} ${user.nom || ''}`.trim() || 'Utilisateur';
            }
            
            fermerModalEdit();
            alert("Profil mis à jour avec succès !");
            
        } catch (error) {
            alert(error.message);
        } finally {
            btn.disabled = false;
            btn.innerText = originalText;
        }
    });
}

// Fermer la modale si on clique en dehors
window.onclick = function(event) {
    const modal = document.getElementById('editProfilModal');
    if (event.target == modal) {
        fermerModalEdit();
    }
}
