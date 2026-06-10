// evenements.js

let events = [];

const eventsGrid = document.getElementById('eventsGridContainer');
const addEventForm = document.getElementById('addEventForm');

function openEventModal() {
    document.getElementById('addEventModal').style.display = 'flex';
    addEventForm.reset();
}

// Fonction pour formater le mois en français court
function getMonthShort(dateObj) {
    return dateObj.toLocaleDateString('fr-FR', { month: 'short' });
}

async function fetchEvents() {
    try {
        const response = await fetch('/api/evenements');
        events = await response.json();
        renderEvents();
    } catch (err) {
        console.error("Erreur API:", err);
    }
}

function renderEvents() {
    eventsGrid.innerHTML = '';

    if (events.length === 0) {
        eventsGrid.innerHTML = `<p style="grid-column: 1 / -1; text-align: center; color: var(--text-muted); padding: 3rem;">Aucun événement programmé pour le moment.</p>`;
        return;
    }

    events.forEach(evt => {
        const dateObj = new Date(evt.date);
        const day = dateObj.getDate();
        const month = getMonthShort(dateObj);
        const time = dateObj.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

        const card = document.createElement('div');
        card.className = 'event-card';
        card.innerHTML = `
            <div class="event-header"></div>
            <div class="event-date-badge">
                <div class="day">${day}</div>
                <div class="month">${month}</div>
            </div>
            <div class="event-body">
                <h3 class="event-title">${evt.titre}</h3>
                <div class="event-meta">
                    <i class="fa-regular fa-clock"></i> ${time}
                </div>
                <div class="event-meta">
                    <i class="fa-solid fa-location-dot"></i> ${evt.lieu}
                </div>
                <p class="event-desc">${evt.description}</p>
            </div>
            <div class="event-footer">
                <span class="status-badge ${evt.statut === 'A venir' ? 'status-active' : 'status-inactive'}">${evt.statut}</span>
                <div>
                    <button class="action-btn admin-only" onclick="openParticipantsModal(${evt.id})" title="Gérer les participants" style="color: var(--primary-color);">
                        <i class="fa-solid fa-users"></i>
                    </button>
                    <button class="action-btn delete admin-only" onclick="deleteEvent(${evt.id})" title="Annuler/Supprimer">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            </div>
        `;
        eventsGrid.appendChild(card);
    });
}

addEventForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const newEvent = {
        titre: document.getElementById('titreInput').value,
        date: document.getElementById('dateInput').value,
        lieu: document.getElementById('lieuInput').value,
        description: document.getElementById('descInput').value,
        statut: 'A venir'
    };

    try {
        const response = await fetch('/api/evenements', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newEvent)
        });

        if (response.ok) {
            document.getElementById('addEventModal').style.display = 'none';
            fetchEvents();
            alert('Événement ajouté !');
        } else {
            const errData = await response.json();
            alert('Erreur du serveur : ' + (errData.error || 'Veuillez vérifier les données.'));
        }
    } catch (err) {
        console.error(err);
        alert('Erreur réseau. Le serveur est-il allumé ?');
    }
});

async function deleteEvent(id) {
    if (confirm("Supprimer cet événement ?")) {
        try {
            await fetch(`/api/evenements/${id}`, { method: 'DELETE' });
            fetchEvents();
        } catch (err) {
            console.error(err);
        }
    }
}

// --- GESTION DES PARTICIPANTS ---
const participantsModal = document.getElementById('participantsModal');
const participantsForm = document.getElementById('participantsForm');

async function openParticipantsModal(eventId) {
    document.getElementById('participantEventId').value = eventId;
    participantsModal.style.display = 'flex';
    
    const listContainer = document.getElementById('participantsList');
    listContainer.innerHTML = '<div style="text-align: center;">Chargement...</div>';

    try {
        // 1. Récupérer tous les membres
        const resMembres = await fetch('/api/membres');
        const membres = await resMembres.json();

        // 2. Récupérer les participants actuels
        const resParticipants = await fetch(`/api/evenements/${eventId}/participations`);
        const participants = await resParticipants.json();
        const participantsIds = participants.map(p => p.id);

        let html = '';
        membres.forEach(m => {
            const isChecked = participantsIds.includes(m.id) ? 'checked' : '';
            html += `
                <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.5rem 0; border-bottom: 1px solid #eee;">
                    <div><strong>${m.prenom} ${m.nom}</strong> <span style="font-size: 0.8rem; color: #888;">(${m.role})</span></div>
                    <input type="checkbox" name="membresIds" value="${m.id}" ${isChecked} style="width: 18px; height: 18px;">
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

participantsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const eventId = document.getElementById('participantEventId').value;
    
    // Récupérer toutes les cases cochées
    const checkboxes = document.querySelectorAll('input[name="membresIds"]:checked');
    const membresIds = Array.from(checkboxes).map(cb => parseInt(cb.value));

    try {
        const response = await fetch(`/api/evenements/${eventId}/participations`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ membresIds })
        });
        
        if (response.ok) {
            participantsModal.style.display = 'none';
            alert('Participants enregistrés !');
        } else {
            alert('Erreur lors de l\'enregistrement.');
        }
    } catch (err) {
        console.error(err);
        alert('Erreur réseau.');
    }
});

document.addEventListener('DOMContentLoaded', fetchEvents);
