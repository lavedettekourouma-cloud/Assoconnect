// parametres.js

document.addEventListener('DOMContentLoaded', () => {
    // 1. Initialisation des données utilisateur
    const userStr = localStorage.getItem('user');
    let user = null;
    if (userStr) {
        try {
            user = JSON.parse(userStr);
            const nomComplet = `${user.prenom || ''} ${user.nom || ''}`.trim();
            document.getElementById('profNom').value = nomComplet || 'Utilisateur';
            if (user.email) document.getElementById('profEmail').value = user.email;
            if (user.role) document.getElementById('profRole').value = user.role;
            
            // Mettre à jour l'avatar du profil
            const p = user.prenom ? user.prenom.charAt(0) : '';
            const n = user.nom ? user.nom.charAt(0) : 'U';
            document.getElementById('profileAvatar').innerText = (p + n).toUpperCase();
        } catch (e) {
            console.error("Session corrompue", e);
        }
    }

    // Gestion de la Déconnexion (Si clic sur le bouton)
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            // Nettoyage optionnel du localStorage si on stockait une session
            // localStorage.clear();
            // La redirection est gérée par le href="login.html" du lien
        });
    }

    // 2. Gestion des Onglets (Tabs)
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            // Retirer la classe active des boutons
            tabBtns.forEach(b => b.classList.remove('active'));
            // Cacher tous les contenus directement avec JS (plus sûr que CSS si cache)
            tabContents.forEach(c => {
                c.classList.remove('active');
                c.style.display = 'none';
            });

            // Ajouter la classe active au bouton cliqué
            btn.classList.add('active');

            // Afficher le contenu correspondant directement avec JS
            const targetId = `tab-${btn.getAttribute('data-tab')}`;
            const targetContent = document.getElementById(targetId);
            if(targetContent) {
                targetContent.classList.add('active');
                targetContent.style.display = 'block';
            }
        });
    });

    // 3. Soumission du Profil
    document.getElementById('formProfil').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        if (!user) return;
        if (user.id === 0) {
            alert("Le compte Administrateur par défaut ne peut pas être modifié. Veuillez vous connecter avec un vrai compte.");
            return;
        }

        const nomComplet = document.getElementById('profNom').value.trim();
        const email = document.getElementById('profEmail').value.trim();
        const telephone = document.getElementById('profTelephone').value.trim();

        const parts = nomComplet.split(' ');
        const prenom = parts[0];
        const nom = parts.slice(1).join(' ') || ' ';

        try {
            const response = await fetch(`/api/membres/${user.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prenom, nom, email, telephone })
            });

            if (response.ok) {
                const updatedUser = await response.json();
                localStorage.setItem('user', JSON.stringify(updatedUser));
                user = updatedUser; // Mettre à jour la variable locale
                
                document.getElementById('headerName').innerText = nomComplet;
                const p = updatedUser.prenom ? updatedUser.prenom.charAt(0) : '';
                const n = updatedUser.nom ? updatedUser.nom.charAt(0) : 'U';
                const initiales = (p + n).toUpperCase();
                document.getElementById('headerAvatar').innerText = initiales;
                document.getElementById('profileAvatar').innerText = initiales;

                alert('Votre profil a été mis à jour avec succès.');
            } else {
                alert('Erreur lors de la mise à jour.');
            }
        } catch (err) {
            console.error(err);
            alert('Impossible de contacter le serveur.');
        }
    });

    // 4. Soumission de l'Association
    document.getElementById('formAssociation').addEventListener('submit', (e) => {
        e.preventDefault();
        // Simulation de mise à jour
        alert("Les paramètres de l'association ont été enregistrés.");
    });

    // 5. Soumission de la Sécurité
    document.getElementById('formSecurite').addEventListener('submit', async (e) => {
        e.preventDefault();
        const ancien = document.getElementById('secAncien').value;
        const nouveau = document.getElementById('secNouveau').value;
        const confirmer = document.getElementById('secConfirmer').value;

        if (!user) return;
        if (user.id === 0) {
            alert("Le compte Administrateur par défaut ne peut pas être modifié. Veuillez vous connecter avec un vrai compte.");
            return;
        }

        if (ancien !== user.password) {
            alert("L'ancien mot de passe est incorrect.");
            return;
        }

        if (nouveau !== confirmer) {
            alert("Les mots de passe ne correspondent pas.");
            return;
        }

        if (nouveau.length < 6) {
            alert("Le nouveau mot de passe doit faire au moins 6 caractères.");
            return;
        }

        try {
            const response = await fetch(`/api/membres/${user.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password: nouveau })
            });

            if (response.ok) {
                const updatedUser = await response.json();
                localStorage.setItem('user', JSON.stringify(updatedUser));
                user = updatedUser; // Mettre à jour la variable locale
                alert('Votre mot de passe a été modifié avec succès.');
                document.getElementById('formSecurite').reset();
            } else {
                alert('Erreur lors de la mise à jour du mot de passe.');
            }
        } catch (err) {
            console.error(err);
            alert('Impossible de contacter le serveur.');
        }
    });

    // 6. Basculer l'affichage du mot de passe
    const togglePasswordBtns = document.querySelectorAll('.toggle-password');
    togglePasswordBtns.forEach(btn => {
        btn.addEventListener('click', function () {
            // Trouver l'input correspondant (le précédent frère)
            const input = this.previousElementSibling;
            if (input && input.tagName === 'INPUT') {
                const type = input.getAttribute('type') === 'password' ? 'text' : 'password';
                input.setAttribute('type', type);
                
                // Basculer l'icône
                this.classList.toggle('fa-eye');
                this.classList.toggle('fa-eye-slash');
            }
        });
    });
});
