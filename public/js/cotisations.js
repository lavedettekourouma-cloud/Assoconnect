// cotisations.js

let payments = [];
let members = [];
let currentFilteredData = [];

// Éléments du DOM
const tableBody = document.getElementById('cotisationsTableBody');
const searchInput = document.getElementById('searchCotisation');
const filterSelect = document.getElementById('filterCotisation');
const addPaymentForm = document.getElementById('addPaymentForm');
const memberSelect = document.getElementById('memberSelect');

// Formatage monétaire
function formatCurrency(amount) {
    return new Intl.NumberFormat('fr-FR').format(amount).replace(/[\s\u202F\u00A0]/g, ' ') + ' GNF';
}

// Fonction pour récupérer les initiales
function getInitials(prenom, nom) {
    if (!prenom || !nom) return "??";
    return (prenom.charAt(0) + nom.charAt(0)).toUpperCase();
}

// Remplir le menu déroulant des membres
function populateMembersSelect() {
    // Vider les options existantes sauf la première
    memberSelect.innerHTML = '<option value="">Sélectionnez un membre...</option>';

    members.forEach(m => {
        const option = document.createElement('option');
        option.value = m.id;
        option.textContent = `${m.prenom} ${m.nom}`;
        memberSelect.appendChild(option);
    });
}

// Rendre le tableau
function renderPayments(data) {
    tableBody.innerHTML = '';

    if (data.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 2rem;">Aucune cotisation trouvée.</td></tr>';
        return;
    }

    data.forEach(payment => {
        // Avec Sequelize, le membre est inclus dans payment.membre
        const member = payment.membre || members.find(m => m.id == payment.memberId) || { prenom: "Inconnu", nom: "", id: 0 };
        const initials = getInitials(member.prenom, member.nom);

        let statusBadge = payment.statut === 'Payé'
            ? `<span class="status-badge status-active">Payé</span>`
            : `<span class="status-badge status-inactive">En retard</span>`;

        // Bouton d'action
        let actionBtn = payment.statut === 'Payé'
            ? `<button class="action-btn" title="Télécharger le reçu" onclick="downloadReceipt(${payment.id})"><i class="fa-solid fa-download"></i> Reçu PDF</button>`
            : `<button class="action-btn delete" title="Envoyer un rappel" onclick="sendReminder(${payment.id})"><i class="fa-solid fa-bell"></i> Rappel</button>`;

        // Ajout du bouton supprimer
        actionBtn += ` <button class="action-btn delete" title="Supprimer" onclick="deletePayment(${payment.id})"><i class="fa-solid fa-trash"></i></button>`;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                <div class="member-name">
                    <div class="member-avatar" style="background-color: rgba(79, 70, 229, 0.1); color: var(--primary-color);">${initials}</div>
                    ${member.prenom} ${member.nom}
                </div>
            </td>
            <td style="font-weight: 600;">${formatCurrency(payment.montant)}</td>
            <td>${payment.type}</td>
            <td>${payment.date ? new Date(payment.date).toLocaleDateString('fr-FR') : '-'}</td>
            <td>${statusBadge}</td>
            <td>${actionBtn}</td>
        `;
        tableBody.appendChild(tr);
    });
}

// Charger les données depuis l'API
async function fetchData() {
    try {
        const [resMembres, resCotisations] = await Promise.all([
            fetch('/api/membres'),
            fetch('/api/cotisations')
        ]);

        members = await resMembres.json();
        payments = await resCotisations.json();

        populateMembersSelect();
        applyFilters();
    } catch (err) {
        console.error("Erreur de chargement", err);
    }
}

// Ajouter un paiement
addPaymentForm.addEventListener('submit', async function (e) {
    e.preventDefault();

    const memberId = document.getElementById('memberSelect').value;
    const type = document.getElementById('typeSelect').value;
    const montant = document.getElementById('montantInput').value;
    const date = document.getElementById('dateInput').value;

    const newPayment = {
        memberId: parseInt(memberId),
        type,
        montant: parseInt(montant),
        date,
        statut: "Payé" // Si on enregistre, c'est que c'est payé
    };

    try {
        await fetch('/api/cotisations', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newPayment)
        });

        document.getElementById('addPaymentModal').style.display = 'none';
        addPaymentForm.reset();
        fetchData(); // Recharger les données

        alert('Paiement enregistré avec succès !');
    } catch (err) {
        console.error(err);
        alert('Erreur lors de l\'enregistrement.');
    }
});

// Supprimer un paiement
window.deletePayment = async function (id) {
    if (confirm("Êtes-vous sûr de vouloir annuler/supprimer ce paiement ?")) {
        try {
            await fetch(`/api/cotisations/${id}`, { method: 'DELETE' });
            fetchData();
        } catch (err) {
            console.error(err);
            alert("Erreur lors de la suppression.");
        }
    }
}

// Filtrage
function applyFilters() {
    const term = searchInput.value.toLowerCase();
    const filterType = filterSelect.value;

    currentFilteredData = payments.filter(p => {
        // Recherche sur le nom du membre
        const member = members.find(m => m.id == p.memberId) || { prenom: "", nom: "" };
        const fullName = `${member.prenom} ${member.nom}`.toLowerCase();

        const matchesSearch = fullName.includes(term) || (p.date && p.date.includes(term));
        const matchesType = (filterType === 'tous') ? true : p.type.includes(filterType);

        return matchesSearch && matchesType;
    });

    renderPayments(currentFilteredData);
}

searchInput.addEventListener('keyup', applyFilters);
filterSelect.addEventListener('change', applyFilters);

// Télécharger le reçu en PDF
window.downloadReceipt = function (id) {
    const payment = payments.find(p => p.id === id);
    if (!payment) return;

    const member = members.find(m => m.id == payment.memberId) || { prenom: "Inconnu", nom: "" };

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    doc.setFontSize(22);
    doc.setTextColor(79, 70, 229);
    doc.text("Reçu de Cotisation", 105, 20, null, null, "center");

    doc.setFontSize(12);
    doc.setTextColor(0, 0, 0);
    doc.text(`N° de reçu : ${payment.id}`, 14, 40);
    doc.text(`Date d'édition : ${new Date().toLocaleDateString('fr-FR')}`, 140, 40);

    doc.text("Informations du Membre :", 14, 60);
    doc.setFont(undefined, 'bold');
    doc.text(`${member.prenom} ${member.nom}`, 14, 70);
    doc.setFont(undefined, 'normal');

    doc.text("Détails du paiement :", 14, 90);
    doc.autoTable({
        startY: 100,
        head: [['Motif de la cotisation', 'Date de paiement', 'Montant']],
        body: [
            [payment.type, new Date(payment.date).toLocaleDateString('fr-FR'), formatCurrency(payment.montant)]
        ],
        theme: 'grid',
        headStyles: { fillColor: [79, 70, 229] }
    });

    doc.text("L'association vous remercie pour votre contribution.", 105, 150, null, null, "center");

    doc.save(`Recu_Cotisation_${member.prenom}_${member.nom}.pdf`);
}

// Envoyer un rappel par email
window.sendReminder = async function (id) {
    const payment = payments.find(p => p.id === id);
    if (!payment) return;

    const member = members.find(m => m.id == payment.memberId);
    if (!member) return;
    if (!member.email) {
        alert("Ce membre n'a pas d'adresse email enregistrée.");
        return;
    }

    try {
        const response = await fetch(`/api/membres/${member.id}/relance`, {
            method: 'POST'
        });
        
        if (response.ok) {
            const data = await response.json();
            alert(`Un email de relance a été envoyé à ${member.prenom} ${member.nom}.`);
            console.log("Lien de prévisualisation Ethereal : ", data.previewUrl);
        } else {
            const errData = await response.json();
            alert(`Erreur : ${errData.error || "Impossible d'envoyer l'email."}`);
        }
    } catch (err) {
        console.error(err);
        alert("Erreur réseau lors de l'envoi de la relance.");
    }
}

// Initialisation
document.addEventListener('DOMContentLoaded', () => {
    fetchData();
});

// --- FONCTIONS D'EXPORT (EXCEL ET PDF) ---
window.exportToExcel = function() {
    if (currentFilteredData.length === 0) {
        alert("Aucune donnée à exporter.");
        return;
    }
    
    const exportData = currentFilteredData.map(p => {
        const member = members.find(m => m.id == p.memberId) || { prenom: "Inconnu", nom: "" };
        return {
            "Membre": `${member.prenom} ${member.nom}`,
            "Montant (GNF)": p.montant,
            "Type": p.type,
            "Date de Paiement": p.date ? new Date(p.date).toLocaleDateString('fr-FR') : '-',
            "Statut": p.statut
        };
    });

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Cotisations");
    
    XLSX.writeFile(workbook, "Cotisations_Association.xlsx");
};

window.exportToPDF = function() {
    if (currentFilteredData.length === 0) {
        alert("Aucune donnée à exporter.");
        return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.text("Liste des Cotisations", 14, 22);

    const columns = [
        { header: 'Membre', dataKey: 'membre' },
        { header: 'Montant (GNF)', dataKey: 'montant' },
        { header: 'Type', dataKey: 'type' },
        { header: 'Date de Paiement', dataKey: 'date' },
        { header: 'Statut', dataKey: 'statut' }
    ];

    const rows = currentFilteredData.map(p => {
        const member = members.find(m => m.id == p.memberId) || { prenom: "Inconnu", nom: "" };
        return {
            membre: `${member.prenom} ${member.nom}`,
            montant: new Intl.NumberFormat('fr-FR').format(p.montant).replace(/[\s\u202F\u00A0]/g, ' '),
            type: p.type,
            date: p.date ? new Date(p.date).toLocaleDateString('fr-FR') : '-',
            statut: p.statut
        };
    });

    doc.autoTable({
        columns: columns,
        body: rows,
        startY: 30,
        theme: 'grid',
        headStyles: { fillColor: [79, 70, 229] }
    });

    doc.save("Cotisations_Association.pdf");
};
