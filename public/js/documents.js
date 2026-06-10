// documents.js

document.addEventListener('DOMContentLoaded', () => {
    fetchDocuments();

    const documentForm = document.getElementById('documentForm');
    if (documentForm) {
        documentForm.addEventListener('submit', async function (e) {
            e.preventDefault();
            
            const submitBtn = document.getElementById('submitBtn');
            const originalText = submitBtn.innerText;
            submitBtn.innerText = 'Upload en cours...';
            submitBtn.disabled = true;

            const formData = new FormData(this);

            try {
                const response = await fetch('/api/documents', {
                    method: 'POST',
                    body: formData // On n'utilise pas JSON.stringify ici, FormData gère le Content-Type automatiquement pour les fichiers
                });

                if (response.ok) {
                    alert('Document uploadé avec succès !');
                    closeModal();
                    this.reset();
                    fetchDocuments();
                } else {
                    const errorData = await response.json();
                    alert(`Erreur : ${errorData.error}`);
                }
            } catch (err) {
                console.error(err);
                alert("Impossible de contacter le serveur.");
            } finally {
                submitBtn.innerText = originalText;
                submitBtn.disabled = false;
            }
        });
    }
});

// Récupérer et afficher les documents
async function fetchDocuments() {
    try {
        const response = await fetch('/api/documents');
        const documents = await response.json();
        const tbody = document.getElementById('documentsTableBody');
        
        tbody.innerHTML = '';
        
        if (documents.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: #6B7280;">Aucun document n'a été trouvé.</td></tr>`;
            return;
        }

        documents.forEach(doc => {
            // Déterminer l'icône selon l'extension
            let iconClass = "fa-file-pdf";
            let iconColorClass = "";
            const fileName = doc.fichier_nom.toLowerCase();
            
            if (fileName.endsWith('.doc') || fileName.endsWith('.docx')) {
                iconClass = "fa-file-word";
                iconColorClass = "word";
            } else if (fileName.endsWith('.xls') || fileName.endsWith('.xlsx')) {
                iconClass = "fa-file-excel";
                iconColorClass = "excel";
            } else if (fileName.endsWith('.png') || fileName.endsWith('.jpg') || fileName.endsWith('.jpeg')) {
                iconClass = "fa-file-image";
                iconColorClass = "image";
            }

            // Formater la taille
            const sizeKB = Math.round(doc.taille / 1024);
            const sizeFormatted = sizeKB > 1024 ? (sizeKB / 1024).toFixed(2) + ' MB' : sizeKB + ' KB';
            
            const dateStr = new Date(doc.createdAt).toLocaleDateString('fr-FR');

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="text-align: center;"><i class="fa-solid ${iconClass} type-icon ${iconColorClass}"></i></td>
                <td>
                    <div style="font-weight: 600; color: var(--text-main);">${doc.titre}</div>
                    <div style="font-size: 0.8rem; color: var(--text-muted);">${doc.description || ''}</div>
                </td>
                <td><span class="status-badge" style="background: rgba(79, 70, 229, 0.1); color: var(--primary-color);">${doc.categorie}</span></td>
                <td>${sizeFormatted}</td>
                <td>${dateStr}</td>
                <td>
                    <button class="action-btn" onclick="downloadDocument(${doc.id}, '${doc.fichier_nom.replace(/'/g, "\\'")}')" title="Télécharger"><i class="fa-solid fa-download"></i></button>
                    <button class="action-btn delete admin-only" onclick="deleteDocument(${doc.id})" title="Supprimer"><i class="fa-solid fa-trash"></i></button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (err) {
        console.error('Erreur lors de la récupération des documents', err);
    }
}

// Supprimer un document
async function deleteDocument(id) {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce document définitivement ?')) return;

    try {
        const response = await fetch(`/api/documents/${id}`, { method: 'DELETE' });
        if (response.ok) {
            fetchDocuments();
        } else {
            const data = await response.json();
            alert('Erreur: ' + data.error);
        }
    } catch (err) {
        console.error(err);
        alert('Impossible de supprimer le document.');
    }
}

// Gestion du modal
function openModal() {
    document.getElementById('documentModal').style.display = 'flex';
}

function closeModal() {
    document.getElementById('documentModal').style.display = 'none';
}

// Télécharger un document de manière sécurisée (avec JWT via auth.js)
async function downloadDocument(id, fileName) {
    try {
        const response = await fetch(`/api/documents/download/${id}`);
        if (!response.ok) {
            const data = await response.json();
            throw new Error(data.error || 'Erreur lors du téléchargement');
        }
        
        // Récupérer le blob binaire
        const blob = await response.blob();
        
        // Créer un lien temporaire pour forcer le téléchargement
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        
        // Nettoyage
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
    } catch (err) {
        console.error(err);
        alert('Impossible de télécharger le document : ' + err.message);
    }
}
