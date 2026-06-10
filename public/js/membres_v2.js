// Liste globale des membres
let members = [];

// Éléments du DOM
const tableBody = document.getElementById('membersTableBody');
const searchInput = document.getElementById('searchInput');
const addMemberForm = document.getElementById('addMemberForm');
const totalMembersText = document.getElementById('totalMembersText');
const filterSelect = document.getElementById('filterSelect');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');

// Variables pour l'état (Édition, Pagination, Filtrage)
let currentEditId = null;
let currentPage = 1;
const itemsPerPage = 3; // On affiche 3 membres par page
let currentFilteredData = members; // Garde en mémoire la liste filtrée


// Fonction pour générer les initiales (ex: Mamadou Camara -> MC)
function getInitials(prenom, nom) {
    return (prenom.charAt(0) + nom.charAt(0)).toUpperCase();
}

// Fonction pour définir la couleur de l'avatar en fonction de l'ID ou du nom
function getAvatarStyle(index) {
    const styles = [
        'background-color: rgba(16, 185, 129, 0.1); color: var(--secondary-color);', // Vert
        'background-color: rgba(79, 70, 229, 0.1); color: var(--primary-color);', // Bleu
        'background-color: rgba(239, 68, 68, 0.1); color: var(--danger-color);', // Rouge
        'background-color: rgba(245, 158, 11, 0.1); color: var(--warning-color);' // Orange
    ];
    return styles[index % styles.length];
}

// Fonction pour afficher la liste des membres dans le tableau
function renderTable(data) {
    tableBody.innerHTML = ''; // On vide le tableau

    // Si aucune donnée après filtrage/recherche
    if (data.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 2rem;">Aucun membre trouvé.</td></tr>';
        totalMembersText.innerText = `0 membre(s)`;
        prevBtn.disabled = true;
        nextBtn.disabled = true;
        prevBtn.style.color = 'var(--text-muted)';
        nextBtn.style.color = 'var(--text-muted)';
        return;
    }

    // Calcul de la pagination
    const totalPages = Math.ceil(data.length / itemsPerPage);

    // Sécurité si on est sur une page qui n'existe plus
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const paginatedData = data.slice(startIndex, endIndex);

    paginatedData.forEach((member, index) => {
        const initials = getInitials(member.prenom, member.nom);
        const actualIndex = members.findIndex(m => m.id === member.id);
        const avatarStyle = getAvatarStyle(actualIndex >= 0 ? actualIndex : index);

        let statusBadge = '';
        if (member.statut === 'actif') {
            statusBadge = `<span class="status-badge status-active">Actif (À jour)</span>`;
        } else {
            statusBadge = `<span class="status-badge status-inactive">En retard (Cotisation)</span>`;
        }

        let emailBtn = '';
        if (member.statut === 'inactif' && member.email) {
            emailBtn = `<button class="action-btn" title="Envoyer relance email" onclick="sendRelanceEmail(${member.id})" style="color: var(--warning-color);"><i class="fa-solid fa-paper-plane"></i></button>`;
        }

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                <div class="member-name">
                    <div class="member-avatar" style="${avatarStyle}">${initials}</div>
                    ${member.prenom} ${member.nom}
                </div>
            </td>
            <td>
                <div>${member.telephone}</div>
                <div style="font-size: 0.8rem; color: var(--text-muted);">${member.email || 'N/A'}</div>
            </td>
            <td>${member.profession || '-'}</td>
            <td>${member.sexe}</td>
            <td>${statusBadge}</td>
            <td>
                ${emailBtn}
                <button class="action-btn" title="Voir profil" onclick="viewProfile(${member.id})"><i class="fa-solid fa-eye"></i></button>
                <button class="action-btn" title="Modifier" onclick="openEditModal(${member.id})"><i class="fa-solid fa-pen"></i></button>
                <button class="action-btn delete" title="Supprimer" onclick="deleteMember(${member.id})"><i class="fa-solid fa-trash"></i></button>
            </td>
        `;
        tableBody.appendChild(tr);
    });

    // Mise à jour du texte de pagination
    const endDisplay = Math.min(endIndex, data.length);
    totalMembersText.innerText = `Affichage de ${startIndex + 1} à ${endDisplay} sur ${data.length} membres`;

    // Gestion de l'état des boutons Précédent / Suivant
    if (currentPage === 1) {
        prevBtn.disabled = true;
        prevBtn.style.color = 'var(--text-muted)';
    } else {
        prevBtn.disabled = false;
        prevBtn.style.color = 'var(--text-main)';
    }

    if (currentPage === totalPages) {
        nextBtn.disabled = true;
        nextBtn.style.color = 'var(--text-muted)';
    } else {
        nextBtn.disabled = false;
        nextBtn.style.color = 'var(--text-main)';
    }
}

// Charger les membres depuis l'API
async function fetchMembersData() {
    try {
        const response = await fetch('/api/membres');
        members = await response.json();
        applyFilters();
    } catch (err) {
        console.error("Erreur de chargement des membres:", err);
    }
}

// Ajouter / Modifier un membre
addMemberForm.addEventListener('submit', async function (e) {
    e.preventDefault();

    const memberData = {
        prenom: document.getElementById('prenom').value,
        nom: document.getElementById('nom').value,
        sexe: document.getElementById('sexe').value,
        telephone: document.getElementById('telephone').value,
        email: document.getElementById('email').value,
        profession: document.getElementById('profession').value,
        adresse: document.getElementById('adresse').value,
        role: document.getElementById('role').value,
        password: document.getElementById('password').value,
        statut: document.getElementById('statut').value
    };

    try {
        let response;
        if (currentEditId) {
            // Mode édition (PUT)
            response = await fetch(`/api/membres/${currentEditId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(memberData)
            });
        } else {
            // Mode ajout (POST)
            response = await fetch('/api/membres', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(memberData)
            });
        }

        if (response.ok) {
            alert(currentEditId ? 'Membre modifié avec succès !' : 'Membre ajouté avec succès !');
            // Fermer le modal
            document.getElementById('addMemberModal').style.display = 'none';
            // Rafraîchir les données
            fetchMembersData();
        } else {
            const errorData = await response.json();
            alert(`Erreur du serveur : ${errorData.error || 'Vérifiez les données.'}`);
        }
    } catch (err) {
        console.error(err);
        alert('Erreur réseau. Êtes-vous bien connecté sur http://localhost:3000 ? (Ne pas ouvrir le fichier HTML directement)');
    }
});

// Ouvrir le modal d'ajout (réinitialiser l'état)
function openAddModal() {
    currentEditId = null;
    addMemberForm.reset();
    document.getElementById('password').placeholder = 'Par défaut';
    document.getElementById('password').setAttribute('required', 'true'); // Obligatoire en création
    document.getElementById('modalSubmitBtn').innerText = 'Ajouter le membre';
    document.getElementById('modalTitleText').innerText = 'Nouveau Membre';
    document.getElementById('addMemberModal').style.display = 'flex';
}

// Fonction pour éditer un membre
function openEditModal(id) {
    const member = members.find(m => m.id === id);
    if (!member) return;

    currentEditId = id;

    // Pré-remplir les champs
    document.getElementById('prenom').value = member.prenom;
    document.getElementById('nom').value = member.nom;
    document.getElementById('sexe').value = member.sexe;
    document.getElementById('telephone').value = member.telephone;
    document.getElementById('email').value = member.email || '';
    document.getElementById('profession').value = member.profession || '';
    document.getElementById('adresse').value = member.adresse || '';
    document.getElementById('role').value = member.role || 'Membre';
    document.getElementById('password').value = ''; // Laisser vide par sécurité
    document.getElementById('password').placeholder = 'Laissez vide pour conserver l\'actuel';
    document.getElementById('password').removeAttribute('required'); // Pas obligatoire en modif
    document.getElementById('statut').value = member.statut || 'actif';

    // Changer le texte du modal
    document.getElementById('modalSubmitBtn').innerText = 'Enregistrer les modifications';
    document.getElementById('modalTitleText').innerText = 'Modifier Membre';

    // Afficher le modal
    document.getElementById('addMemberModal').style.display = 'flex';
}

// Fonction pour voir le profil
function viewProfile(id) {
    const member = members.find(m => m.id === id);
    if (!member) return;

    const initials = getInitials(member.prenom, member.nom);
    const index = members.indexOf(member);
    const avatarStyle = getAvatarStyle(index);

    document.getElementById('viewAvatar').innerText = initials;
    document.getElementById('viewAvatar').style = `width: 60px; height: 60px; font-size: 1.5rem; ${avatarStyle}`;
    document.getElementById('viewName').innerText = `${member.prenom} ${member.nom}`;
    document.getElementById('viewStatus').innerHTML = member.statut === 'actif' ? '<span class="status-badge status-active">Actif</span>' : '<span class="status-badge status-inactive">Inactif</span>';

    document.getElementById('viewPhone').innerText = member.telephone;
    document.getElementById('viewEmail').innerText = member.email || 'Non renseigné';
    document.getElementById('viewProfession').innerText = member.profession || 'Non renseignée';
    document.getElementById('viewAddress').innerText = member.adresse || 'Non renseignée';
    document.getElementById('viewSexe').innerText = member.sexe === 'H' ? 'Homme' : 'Femme';

    document.getElementById('viewProfileModal').style.display = 'flex';
}

// Supprimer un membre
async function deleteMember(id) {
    if (confirm("Êtes-vous sûr de vouloir supprimer ce membre ?")) {
        try {
            await fetch(`/api/membres/${id}`, { method: 'DELETE' });
            fetchMembersData();
        } catch (err) {
            console.error(err);
            alert("Erreur lors de la suppression.");
        }
    }
}

// Envoyer un email de relance
async function sendRelanceEmail(id) {
    if (confirm("Voulez-vous envoyer un email de relance de cotisation à ce membre ?")) {
        try {
            const response = await fetch(`/api/membres/${id}/relance`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' }
            });
            const data = await response.json();
            
            if (response.ok) {
                alert("Email envoyé avec succès !\n\nCeci est un environnement de test, vous pouvez voir l'aperçu de l'email dans la console de votre terminal (ou regardez l'URL renvoyée).");
                console.log("Aperçu de l'email :", data.previewUrl);
            } else {
                alert(`Erreur : ${data.error}`);
            }
        } catch (err) {
            console.error(err);
            alert("Erreur lors de l'envoi de l'email.");
        }
    }
}

// Fonction globale pour appliquer la recherche ET le filtrage
function applyFilters() {
    const searchTerm = searchInput.value.toLowerCase();
    const filterValue = filterSelect.value;

    currentFilteredData = members.filter(m => {
        // Condition de recherche
        const fullName = `${m.prenom} ${m.nom}`.toLowerCase();
        const matchesSearch = fullName.includes(searchTerm) || (m.email && m.email.toLowerCase().includes(searchTerm));

        // Condition de filtrage par statut
        let matchesFilter = true;
        if (filterValue !== 'tous') {
            matchesFilter = (m.statut === filterValue);
        }

        return matchesSearch && matchesFilter;
    });

    currentPage = 1; // On revient à la page 1 à chaque nouveau filtre
    renderTable(currentFilteredData);
}

// Écouteurs pour la recherche et le filtre
searchInput.addEventListener('keyup', applyFilters);
filterSelect.addEventListener('change', applyFilters);

// Écouteurs pour la pagination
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

// Affichage initial au chargement de la page
document.addEventListener('DOMContentLoaded', () => {
    fetchMembersData();
});

// --- FONCTIONS D'EXPORT (EXCEL ET PDF) ---
function exportToExcel() {
    if (currentFilteredData.length === 0) {
        alert("Aucune donnée à exporter.");
        return;
    }
    
    // Préparer les données pour SheetJS
    const exportData = currentFilteredData.map(m => ({
        "Prénom": m.prenom,
        "Nom": m.nom,
        "Sexe": m.sexe,
        "Téléphone": m.telephone,
        "Email": m.email || '',
        "Profession": m.profession || '',
        "Adresse": m.adresse || '',
        "Rôle": m.role || 'Membre',
        "Statut": m.statut === 'actif' ? 'Actif' : 'Inactif'
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Membres");
    
    XLSX.writeFile(workbook, "Membres_Association.xlsx");
}

function exportToPDF() {
    if (currentFilteredData.length === 0) {
        alert("Aucune donnée à exporter.");
        return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    // Titre
    doc.setFontSize(18);
    doc.text("Liste des Membres", 14, 22);

    // Préparer les colonnes et lignes pour autotable
    const columns = [
        { header: 'Prénom', dataKey: 'prenom' },
        { header: 'Nom', dataKey: 'nom' },
        { header: 'Téléphone', dataKey: 'tel' },
        { header: 'Rôle', dataKey: 'role' },
        { header: 'Statut', dataKey: 'statut' }
    ];

    const rows = currentFilteredData.map(m => ({
        prenom: m.prenom,
        nom: m.nom,
        tel: m.telephone,
        role: m.role || 'Membre',
        statut: m.statut === 'actif' ? 'Actif' : 'Inactif'
    }));

    doc.autoTable({
        columns: columns,
        body: rows,
        startY: 30,
        theme: 'grid',
        headStyles: { fillColor: [79, 70, 229] } // Couleur primaire
    });

    doc.save("Membres_Association.pdf");
}

