// finances.js

let transactions = [];
let payments = [];

// Variables globales
let currentPage = 1;
const itemsPerPage = 5;
let currentFilteredData = [];

// Éléments du DOM
const tableBody = document.getElementById('transactionsTableBody');
const searchInput = document.getElementById('searchTransaction');
const filterSelect = document.getElementById('filterType');
const totalTransactionsText = document.getElementById('totalTransactionsText');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const addTransactionForm = document.getElementById('addTransactionForm');

// Formatage monétaire
function formatCurrency(amount) {
    return new Intl.NumberFormat('fr-FR').format(amount).replace(/[\s\u202F\u00A0]/g, ' ') + ' GNF';
}

// Ouvrir/Fermer la modale
function openTransactionModal() {
    document.getElementById('addTransactionModal').style.display = 'flex';
    addTransactionForm.reset();
}

// Charger les données depuis l'API
async function fetchData() {
    try {
        const [resFinances, resCotisations] = await Promise.all([
            fetch('/api/finances'),
            fetch('/api/cotisations')
        ]);

        transactions = await resFinances.json();
        payments = await resCotisations.json();

        applyFilters();
        updateKPIs();
    } catch (err) {
        console.error("Erreur API:", err);
    }
}

// Mettre à jour les KPIs (Trésorerie, Entrées, Dépenses)
function updateKPIs() {
    // 1. Calcul des cotisations (Seulement celles payées)
    const totalCotisations = payments
        .filter(p => p.statut === 'Payé')
        .reduce((sum, p) => sum + parseInt(p.montant), 0);

    // 2. Calcul des autres entrées et dépenses (depuis finances)
    let totalAutresEntrees = 0;
    let totalDepenses = 0;

    transactions.forEach(t => {
        if (t.type === 'entree') totalAutresEntrees += parseInt(t.montant);
        if (t.type === 'sortie') totalDepenses += parseInt(t.montant);
    });

    const totalEntreesGlobal = totalCotisations + totalAutresEntrees;
    const tresorerieNette = totalEntreesGlobal - totalDepenses;

    // Mise à jour de l'affichage
    document.getElementById('kpi-tresorerie').innerText = formatCurrency(tresorerieNette);
    document.getElementById('kpi-entrees').innerText = formatCurrency(totalEntreesGlobal);
    document.getElementById('kpi-depenses').innerText = formatCurrency(totalDepenses);
}

// Rendre le tableau
function renderTable(data) {
    tableBody.innerHTML = '';

    if (data.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 2rem;">Aucune transaction trouvée.</td></tr>';
        totalTransactionsText.innerText = `0 transaction`;
        prevBtn.disabled = true;
        nextBtn.disabled = true;
        prevBtn.style.color = 'var(--text-muted)';
        nextBtn.style.color = 'var(--text-muted)';
        return;
    }

    // Pagination
    const totalPages = Math.ceil(data.length / itemsPerPage);
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const paginatedData = data.slice(startIndex, endIndex);

    paginatedData.forEach(t => {
        // Style selon le type
        const isEntree = t.type === 'entree';
        const color = isEntree ? 'var(--secondary-color)' : 'var(--danger-color)';
        const prefix = isEntree ? '+' : '-';
        const typeBadge = isEntree
            ? `<span style="color: white; background-color: var(--secondary-color); padding: 0.2rem 0.5rem; border-radius: var(--radius-sm); font-size: 0.75rem;">Entrée</span>`
            : `<span style="color: white; background-color: var(--danger-color); padding: 0.2rem 0.5rem; border-radius: var(--radius-sm); font-size: 0.75rem;">Sortie</span>`;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${t.date ? new Date(t.date).toLocaleDateString('fr-FR') : '-'}</td>
            <td style="font-weight: 500;">${t.libelle} <br><div style="margin-top: 5px;">${typeBadge}</div></td>
            <td>${t.categorie}</td>
            <td style="font-weight: 600; color: ${color};">${prefix} ${formatCurrency(t.montant)}</td>
            <td><button class="action-btn" title="Télécharger justificatif" onclick="downloadJustificatif(${t.id})"><i class="fa-solid fa-file-invoice"></i></button></td>
            <td>
                <button class="action-btn delete" title="Supprimer" onclick="deleteTransaction(${t.id})"><i class="fa-solid fa-trash"></i></button>
            </td>
        `;
        tableBody.appendChild(tr);
    });

    // Mise à jour de la pagination
    const endDisplay = Math.min(endIndex, data.length);
    totalTransactionsText.innerText = `Affichage de ${startIndex + 1} à ${endDisplay} sur ${data.length} transactions`;

    prevBtn.disabled = currentPage === 1;
    prevBtn.style.color = currentPage === 1 ? 'var(--text-muted)' : 'var(--text-main)';

    nextBtn.disabled = currentPage === totalPages;
    nextBtn.style.color = currentPage === totalPages ? 'var(--text-muted)' : 'var(--text-main)';
}

// Filtrer et rechercher
function applyFilters() {
    const term = searchInput.value.toLowerCase();
    const typeFilter = filterSelect.value;

    // On trie d'abord par date (plus récent en haut)
    let sortedData = [...transactions].sort((a, b) => new Date(b.date) - new Date(a.date));

    currentFilteredData = sortedData.filter(t => {
        const matchesSearch = t.libelle.toLowerCase().includes(term) || t.categorie.toLowerCase().includes(term);
        const matchesType = typeFilter === 'tous' || t.type === typeFilter;
        return matchesSearch && matchesType;
    });

    currentPage = 1;
    renderTable(currentFilteredData);
}

// Ajouter une transaction
addTransactionForm.addEventListener('submit', async function (e) {
    e.preventDefault();

    const typeFlux = document.querySelector('input[name="typeFlux"]:checked').value;
    const libelle = document.getElementById('libelleInput').value;
    const categorie = document.getElementById('categorieSelect').value;
    const montant = document.getElementById('montantInput').value;
    const date = document.getElementById('dateInput').value;

    const newTransaction = {
        type: typeFlux,
        libelle,
        categorie,
        montant: parseInt(montant),
        date
    };

    try {
        await fetch('/api/finances', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newTransaction)
        });

        document.getElementById('addTransactionModal').style.display = 'none';
        addTransactionForm.reset();

        fetchData();
        alert('Transaction enregistrée avec succès !');
    } catch (err) {
        console.error(err);
        alert('Erreur lors de l\'enregistrement.');
    }
});

// Supprimer une transaction
window.deleteTransaction = async function (id) {
    if (confirm("Êtes-vous sûr de vouloir annuler cette transaction ? (Ceci impactera votre trésorerie globale)")) {
        try {
            await fetch(`/api/finances/${id}`, { method: 'DELETE' });
            fetchData();
        } catch (err) {
            console.error(err);
            alert('Erreur lors de la suppression.');
        }
    }
}

// Écouteurs d'événements
searchInput.addEventListener('keyup', applyFilters);
filterSelect.addEventListener('change', applyFilters);

prevBtn.addEventListener('click', () => {
    if (currentPage > 1) {
        currentPage--;
        renderTable(currentFilteredData);
    }
});

nextBtn.addEventListener('click', () => {
    const totalPages = Math.ceil(currentFilteredData.length / itemsPerPage);
    if (currentPage < totalPages) {
        currentPage++;
        renderTable(currentFilteredData);
    }
});

// Initialisation au chargement
document.addEventListener('DOMContentLoaded', () => {
    fetchData();
});

// --- FONCTIONS D'EXPORT (EXCEL ET PDF) ---
function exportToExcel() {
    if (currentFilteredData.length === 0) {
        alert("Aucune donnée à exporter.");
        return;
    }
    
    const exportData = currentFilteredData.map(t => ({
        "Date": t.date ? new Date(t.date).toLocaleDateString('fr-FR') : '',
        "Type": t.type === 'entree' ? 'Entrée' : 'Sortie',
        "Libellé": t.libelle,
        "Catégorie": t.categorie,
        "Montant (GNF)": t.type === 'entree' ? t.montant : -t.montant
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Finances");
    
    XLSX.writeFile(workbook, "Finances_Association.xlsx");
}

function exportToPDF() {
    if (currentFilteredData.length === 0) {
        alert("Aucune donnée à exporter.");
        return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.text("Rapport Financier", 14, 22);

    const columns = [
        { header: 'Date', dataKey: 'date' },
        { header: 'Type', dataKey: 'type' },
        { header: 'Libellé', dataKey: 'libelle' },
        { header: 'Catégorie', dataKey: 'categorie' },
        { header: 'Montant (GNF)', dataKey: 'montant' }
    ];

    const rows = currentFilteredData.map(t => ({
        date: t.date ? new Date(t.date).toLocaleDateString('fr-FR') : '',
        type: t.type === 'entree' ? 'Entrée' : 'Sortie',
        libelle: t.libelle,
        categorie: t.categorie,
        montant: (t.type === 'entree' ? '+' : '-') + new Intl.NumberFormat('fr-FR').format(t.montant).replace(/[\s\u202F\u00A0]/g, ' ')
    }));

    doc.autoTable({
        columns: columns,
        body: rows,
        startY: 30,
        theme: 'grid',
        headStyles: { fillColor: [79, 70, 229] }
    });

    doc.save("Finances_Association.pdf");
}

// Télécharger un justificatif individuel (PDF)
window.downloadJustificatif = function (id) {
    const t = transactions.find(tx => tx.id === id);
    if (!t) return;

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    const isEntree = t.type === 'entree';
    const color = isEntree ? [16, 185, 129] : [239, 68, 68]; // Vert ou Rouge
    
    doc.setFontSize(22);
    doc.setTextColor(color[0], color[1], color[2]);
    doc.text("Attestation de Transaction", 105, 20, null, null, "center");

    doc.setFontSize(12);
    doc.setTextColor(0, 0, 0);
    doc.text(`N° de référence : TX-${t.id}`, 14, 40);
    doc.text(`Date de l'opération : ${new Date(t.date).toLocaleDateString('fr-FR')}`, 130, 40);
    doc.text(`Édité le : ${new Date().toLocaleDateString('fr-FR')}`, 130, 50);

    doc.text("Détails de l'opération :", 14, 70);
    doc.autoTable({
        startY: 80,
        head: [['Type', 'Catégorie', 'Libellé', 'Montant']],
        body: [
            [isEntree ? 'Recette (+)' : 'Dépense (-)', t.categorie, t.libelle, formatCurrency(t.montant)]
        ],
        theme: 'grid',
        headStyles: { fillColor: color }
    });

    doc.text("Document généré automatiquement par AssoConnect.", 105, 150, null, null, "center");

    doc.save(`Justificatif_TX_${t.id}.pdf`);
}
