// reunions.js

let reunions = [];

const tableBody = document.getElementById('reunionsTableBody');
const planifierForm = document.getElementById('planifierForm');
const crForm = document.getElementById('crForm');

function openPlanifierModal() {
    document.getElementById('planifierModal').style.display = 'flex';
    planifierForm.reset();
}

function openCrModal(id) {
    const reunion = reunions.find(r => r.id === id);
    if (!reunion) return;

    document.getElementById('crReunionId').value = id;
    document.getElementById('crInput').value = reunion.compte_rendu || '';
    document.getElementById('crModal').style.display = 'flex';
}

async function fetchReunions() {
    try {
        const response = await fetch('/api/reunions');
        reunions = await response.json();
        renderTable();
    } catch (err) {
        console.error("Erreur API:", err);
    }
}

function renderTable() {
    tableBody.innerHTML = '';

    if (reunions.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 2rem;">Aucune réunion programmée.</td></tr>';
        return;
    }

    reunions.forEach(r => {
        const dateObj = new Date(r.date);
        const formattedDate = dateObj.toLocaleDateString('fr-FR') + ' à ' + dateObj.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

        let statusBadge = '';
        if (r.statut === 'Planifiée') {
            statusBadge = `<span class="status-badge" style="background-color: rgba(245, 158, 11, 0.1); color: var(--warning-color);">Planifiée</span>`;
        } else if (r.statut === 'Terminée') {
            statusBadge = `<span class="status-badge status-active">Terminée</span>`;
        } else {
            statusBadge = `<span class="status-badge status-inactive">${r.statut}</span>`;
        }

        const crContent = r.compte_rendu
            ? `<button class="action-btn" style="color: var(--primary-color);" onclick="alert('Compte-rendu :\\n\\n' + \`${r.compte_rendu.replace(/`/g, "'")}\`)"><i class="fa-solid fa-file-lines"></i> Lire</button>`
            : `<span style="color: var(--text-muted); font-size: 0.85rem; font-style: italic;">En attente</span>`;

        let actionBtn = '';
        if (r.statut === 'Planifiée') {
            actionBtn = `<button class="action-btn admin-only" title="Rédiger Compte-Rendu" onclick="openCrModal(${r.id})"><i class="fa-solid fa-pen-to-square"></i> Rédiger CR</button>`;
        }
        actionBtn += ` <button class="action-btn admin-only" title="Présences / Faire l'appel" onclick="openPresencesModal(${r.id})" style="color: var(--primary-color);"><i class="fa-solid fa-user-check"></i></button>`;
        actionBtn += ` <button class="action-btn delete admin-only" title="Supprimer" onclick="deleteReunion(${r.id})"><i class="fa-solid fa-trash"></i></button>`;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="white-space: nowrap;">${formattedDate}</td>
            <td style="font-weight: 600; color: var(--text-main);">${r.titre}</td>
            <td>${statusBadge}</td>
            <td><button class="action-btn" onclick="alert('Ordre du jour :\\n\\n' + \`${r.ordre_du_jour.replace(/`/g, "'")}\`)"><i class="fa-solid fa-list"></i> Voir OJ</button></td>
            <td>${crContent}</td>
            <td>${actionBtn}</td>
        `;
        tableBody.appendChild(tr);
    });
}

// Planifier une réunion
planifierForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const newReunion = {
        titre: document.getElementById('titreInput').value,
        date: document.getElementById('dateInput').value,
        ordre_du_jour: document.getElementById('ordreDuJourInput').value,
        statut: 'Planifiée'
    };

    try {
        const response = await fetch('/api/reunions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newReunion)
        });

        if (response.ok) {
            document.getElementById('planifierModal').style.display = 'none';
            fetchReunions();
            alert('Réunion planifiée avec succès !');
        } else {
            const errData = await response.json();
            alert('Erreur du serveur : ' + (errData.error || 'Veuillez vérifier les données.'));
        }
    } catch (err) {
        console.error(err);
        alert('Erreur réseau. Le serveur est-il allumé ?');
    }
});

// Ajouter un compte rendu (Modification)
crForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const id = document.getElementById('crReunionId').value;
    const compteRenduText = document.getElementById('crInput').value;

    const updateData = {
        compte_rendu: compteRenduText,
        statut: 'Terminée' // L'ajout d'un CR termine la réunion
    };

    try {
        const response = await fetch(`/api/reunions/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updateData)
        });

        if (response.ok) {
            document.getElementById('crModal').style.display = 'none';
            fetchReunions();
            alert('Compte-rendu enregistré avec succès !');
        } else {
            const errData = await response.json();
            alert('Erreur du serveur : ' + (errData.error || 'Veuillez vérifier les données.'));
        }
    } catch (err) {
        console.error(err);
        alert('Erreur réseau. Le serveur est-il allumé ?');
    }
});

// Supprimer une réunion
async function deleteReunion(id) {
    if (confirm("Êtes-vous sûr de vouloir supprimer cette réunion ? (Cette action est irréversible)")) {
        try {
            await fetch(`/api/reunions/${id}`, { method: 'DELETE' });
            fetchReunions();
        } catch (err) {
            console.error(err);
        }
    }
}

// --- GESTION DES PRÉSENCES ---
const presencesModal = document.getElementById('presencesModal');
const presencesForm = document.getElementById('presencesForm');

async function openPresencesModal(reunionId) {
    document.getElementById('presenceReunionId').value = reunionId;
    presencesModal.style.display = 'flex';
    
    const listContainer = document.getElementById('presencesList');
    listContainer.innerHTML = '<div style="text-align: center;">Chargement...</div>';

    try {
        // 1. Récupérer tous les membres
        const resMembres = await fetch('/api/membres');
        const membres = await resMembres.json();

        // 2. Récupérer les présences actuelles
        const resPresences = await fetch(`/api/reunions/${reunionId}/presences`);
        const presences = await resPresences.json();
        
        // Créer un dictionnaire des présences par ID membre pour retrouver le statut
        const presencesMap = {};
        presences.forEach(p => {
            // Dans Sequelize, via "belongsToMany", les infos de la table de jointure sont souvent dans p.Presence
            presencesMap[p.id] = p.Presence ? p.Presence.statut : 'Présent'; 
        });

        let html = '';
        membres.forEach(m => {
            const currentStatut = presencesMap[m.id] || 'Présent'; // Par défaut Présent pour faciliter la saisie
            
            html += `
                <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.5rem 0; border-bottom: 1px solid #eee;">
                    <div><strong>${m.prenom} ${m.nom}</strong> <span style="font-size: 0.8rem; color: #888;">(${m.role})</span></div>
                    <div style="display: flex; gap: 0.5rem;">
                        <label style="font-size: 0.85rem; display: flex; align-items: center; gap: 0.25rem; cursor: pointer;">
                            <input type="radio" name="statut_${m.id}" value="Présent" ${currentStatut === 'Présent' ? 'checked' : ''}> Présent
                        </label>
                        <label style="font-size: 0.85rem; display: flex; align-items: center; gap: 0.25rem; cursor: pointer;">
                            <input type="radio" name="statut_${m.id}" value="Absent" ${currentStatut === 'Absent' ? 'checked' : ''}> Absent
                        </label>
                        <label style="font-size: 0.85rem; display: flex; align-items: center; gap: 0.25rem; cursor: pointer;">
                            <input type="radio" name="statut_${m.id}" value="Excusé" ${currentStatut === 'Excusé' ? 'checked' : ''}> Excusé
                        </label>
                        <input type="hidden" class="membre-presence-id" value="${m.id}">
                    </div>
                </div>
            `;
        });
        
        if (membres.length === 0) {
            html = '<p>Aucun membre trouvé dans la base.</p>';
        }

        listContainer.innerHTML = html;
    } catch (err) {
        console.error(err);
        listContainer.innerHTML = '<div style="color: red;">Erreur de chargement.</div>';
    }
}

presencesForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const reunionId = document.getElementById('presenceReunionId').value;
    
    // Récupérer toutes les valeurs
    const memberInputs = document.querySelectorAll('.membre-presence-id');
    const presencesData = [];
    
    memberInputs.forEach(input => {
        const mId = input.value;
        const statutInput = document.querySelector(`input[name="statut_${mId}"]:checked`);
        if (statutInput) {
            presencesData.push({ membreId: mId, statut: statutInput.value });
        }
    });

    try {
        const response = await fetch(`/api/reunions/${reunionId}/presences`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ presencesData })
        });
        
        if (response.ok) {
            presencesModal.style.display = 'none';
            alert('Présences enregistrées !');
        } else {
            alert('Erreur lors de l\'enregistrement.');
        }
    } catch (err) {
        console.error(err);
        alert('Erreur réseau.');
    }
});

document.addEventListener('DOMContentLoaded', fetchReunions);
