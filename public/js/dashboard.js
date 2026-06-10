// dashboard.js

document.addEventListener('DOMContentLoaded', () => {
    updateDashboardStats();
    chargerActualitesAdmin();
});

// Formatage monétaire
function formatCurrency(amount) {
    return new Intl.NumberFormat('fr-FR').format(amount) + ' GNF';
}

// Fonction pour mettre à jour les statistiques du tableau de bord
async function updateDashboardStats() {
    try {
        // Récupérer toutes les données nécessaires via la nouvelle route consolidée
        const res = await fetch('/api/dashboard');
        const data = await res.json();

        if (data.error) {
            console.error("Erreur API Dashboard:", data.error);
            return;
        }

        const { stats, upcomingEvents, notifications } = data;

        // --- 1. STATS DES MEMBRES ---
        document.getElementById('kpi-total-members').innerText = stats.totalMembers || '0';
        document.getElementById('kpi-active-members').innerText = `${stats.activeMembers || 0} actif(s) / ${stats.inactiveMembers || 0} inactif(s)`;

        // --- 2. STATS FINANCIÈRES (KPIs) ---
        document.getElementById('kpi-solde').innerText = formatCurrency(stats.tresorerieNette || 0);
        document.getElementById('kpi-cotisations').innerText = formatCurrency(stats.totalCotisations || 0);
        document.getElementById('kpi-depenses-dashboard').innerText = formatCurrency(stats.totalDepenses || 0);

        // --- DESSINER LE GRAPHIQUE DES MEMBRES ---
        const ctxMembers = document.getElementById('membersChart');
        if (ctxMembers) {
            new Chart(ctxMembers, {
                type: 'doughnut',
                data: {
                    labels: ['Actifs', 'Inactifs'],
                    datasets: [{
                        data: [stats.activeMembers || 0, stats.inactiveMembers || 0],
                        backgroundColor: ['#10B981', '#EF4444'],
                        borderWidth: 0
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { position: 'bottom' }
                    }
                }
            });
        }

        // --- DESSINER LE GRAPHIQUE FINANCIER (Réel) ---
        const ctxFinance = document.getElementById('financeChart');
        if (ctxFinance && stats.monthlyData) {
            const currentMonth = new Date().getMonth();
            const labels = [];
            const dataRecettes = [];
            const dataDepenses = [];
            const monthNames = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];

            for (let i = 5; i >= 0; i--) {
                let m = currentMonth - i;
                if (m < 0) m += 12; // Gérer le passage à l'année précédente
                labels.push(monthNames[m]);
                dataRecettes.push(stats.monthlyData.recettes[m] || 0);
                dataDepenses.push(stats.monthlyData.depenses[m] || 0);
            }

            new Chart(ctxFinance, {
                type: 'bar',
                data: {
                    labels: labels,
                    datasets: [
                        {
                            label: 'Recettes',
                            data: dataRecettes,
                            backgroundColor: '#4F46E5',
                            borderRadius: 4
                        },
                        {
                            label: 'Dépenses',
                            data: dataDepenses,
                            backgroundColor: '#F59E0B',
                            borderRadius: 4
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: { beginAtZero: true }
                    },
                    plugins: {
                        legend: { position: 'bottom' }
                    }
                }
            });
        }

        // --- AFFICHAGE DYNAMIQUE DES ÉVÉNEMENTS ---
        const eventsContainer = document.getElementById('events-container');
        if (eventsContainer && Array.isArray(upcomingEvents)) {
            if (upcomingEvents.length === 0) {
                eventsContainer.innerHTML = '<div style="padding: 1rem; text-align: center; color: var(--text-muted);">Aucun événement à venir.</div>';
            } else {
                eventsContainer.innerHTML = '';
                const monthNames = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
                
                upcomingEvents.forEach(e => {
                    const d = new Date(e.date);
                    const day = String(d.getDate()).padStart(2, '0');
                    const month = monthNames[d.getMonth()];
                    const time = d.toLocaleTimeString('fr-FR', {hour: '2-digit', minute:'2-digit'});

                    eventsContainer.innerHTML += `
                        <div class="list-item">
                            <div class="item-date">
                                <span class="day">${day}</span>
                                <span class="month">${month}</span>
                            </div>
                            <div class="item-content">
                                <h4>${e.titre}</h4>
                                <p><i class="fa-solid fa-location-dot"></i> ${e.lieu} - ${time}</p>
                            </div>
                        </div>
                    `;
                });
            }
        }

        // --- AFFICHAGE DYNAMIQUE DES NOTIFICATIONS ---
        const notificationsContainer = document.getElementById('notifications-container');
        const badge = document.querySelector('.notification-bell .badge');
        if (notificationsContainer && notifications) {
            let notificationsHTML = '';
            let notifCount = 0;

            // 1. Alertes Cotisations en retard
            if (notifications.unpaidCotisations > 0) {
                notifCount++;
                notificationsHTML += `
                    <div class="list-item">
                        <div class="notif-icon"><i class="fa-solid fa-triangle-exclamation"></i></div>
                        <div class="item-content">
                            <h4>${notifications.unpaidCotisations} cotisations en retard</h4>
                            <p>Certains membres n'ont pas encore régularisé leur situation.</p>
                        </div>
                    </div>
                `;
            }

            // 2. Alertes Nouveaux membres
            if (notifications.recentMembers > 0) {
                notifCount++;
                notificationsHTML += `
                    <div class="list-item">
                        <div class="notif-icon" style="background: rgba(79, 70, 229, 0.1); color: var(--primary-color);">
                            <i class="fa-solid fa-user-plus"></i>
                        </div>
                        <div class="item-content">
                            <h4>${notifications.recentMembers} nouveaux inscrits</h4>
                            <p>Des membres ont rejoint l'association récemment (ce mois-ci).</p>
                        </div>
                    </div>
                `;
            }

            if (notificationsHTML === '') {
                notificationsContainer.innerHTML = '<div style="padding: 1rem; text-align: center; color: var(--text-muted); font-size: 0.9rem;">Aucune nouvelle notification.</div>';
                if (badge) badge.style.display = 'none';
            } else {
                notificationsContainer.innerHTML = notificationsHTML;
                if (badge) {
                    badge.style.display = 'flex';
                    badge.innerText = notifCount;
                }
            }
        }

    } catch (err) {
        console.error("Erreur de chargement des stats dashboard", err);
    }
}

// Fonction pour effacer les notifications
function clearNotifications() {
    const container = document.getElementById('notifications-container');
    container.innerHTML = '<div style="padding: 1rem; text-align: center; color: var(--text-muted); font-size: 0.9rem;">Aucune nouvelle notification.</div>';

    // Mettre la cloche à zéro
    const badge = document.querySelector('.notification-bell .badge');
    if (badge) {
        badge.style.display = 'none';
    }
}

// ==========================================
// MUR D'ACTUALITÉS (ADMIN)
// ==========================================

document.addEventListener('DOMContentLoaded', () => {
    chargerActualitesAdmin();

    const formActu = document.getElementById('form-actualite');
    if (formActu) {
        formActu.addEventListener('submit', async (e) => {
            e.preventDefault();
            const titre = document.getElementById('actu-titre').value;
            const contenu = document.getElementById('actu-contenu').value;
            
            try {
                const res = await fetch('/api/actualites', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ titre, contenu })
                });
                if (!res.ok) throw new Error("Erreur de publication");
                
                formActu.reset();
                chargerActualitesAdmin();
            } catch (err) {
                alert(err.message);
            }
        });
    }
});

async function chargerActualitesAdmin() {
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
            
            const auteurNom = actu.auteur ? `${actu.auteur.prenom} ${actu.auteur.nom}` : 'Utilisateur supprimé';
            const date = new Date(actu.date).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });

            div.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                    <div>
                        <h4 style="margin: 0 0 0.5rem 0;">${actu.titre}</h4>
                        <p style="margin: 0; font-size: 0.85rem; color: var(--text-muted);">Publié le ${date} par <strong>${auteurNom}</strong></p>
                    </div>
                    <button class="btn btn-danger" style="padding: 0.3rem 0.6rem; font-size: 0.8rem;" onclick="supprimerActualite(${actu.id})"><i class="fa-solid fa-trash"></i></button>
                </div>
                <p style="margin-top: 0.8rem; white-space: pre-wrap;">${actu.contenu}</p>
            `;
            container.appendChild(div);
        });

    } catch (err) {
        container.innerHTML = '<div style="color: var(--danger-color); text-align: center;">Erreur de chargement.</div>';
    }
}

async function supprimerActualite(id) {
    if (!confirm("Voulez-vous vraiment supprimer cette actualité ?")) return;
    try {
        const res = await fetch(`/api/actualites/${id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error("Erreur lors de la suppression");
        chargerActualitesAdmin();
    } catch (err) {
        alert(err.message);
    }
}

