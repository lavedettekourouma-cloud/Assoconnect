// inscription.js

document.addEventListener('DOMContentLoaded', () => {
    const inscriptionForm = document.getElementById('inscriptionForm');

    if (inscriptionForm) {
        // Logique pour afficher/masquer le mot de passe
        const togglePassword = document.getElementById('togglePassword');
        const passwordInput = document.getElementById('password');

        if (togglePassword && passwordInput) {
            togglePassword.addEventListener('click', function () {
                const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
                passwordInput.setAttribute('type', type);
                this.classList.toggle('fa-eye');
                this.classList.toggle('fa-eye-slash');
            });
        }

        inscriptionForm.addEventListener('submit', async function (e) {
            e.preventDefault(); // Empêcher le comportement par défaut (rechargement de page)

            // 1. Récupération des valeurs saisies
            const prenom = document.getElementById('prenom').value.trim();
            const nom = document.getElementById('nom').value.trim();
            const sexe = document.getElementById('sexe').value;
            const telephone = document.getElementById('telephone').value.trim();
            const email = document.getElementById('email').value.trim();
            const password = document.getElementById('password').value;
            const profession = document.getElementById('profession').value.trim();
            const adresse = document.getElementById('adresse').value.trim();

            // 2. Création du nouvel objet membre
            const newMember = {
                prenom, nom, sexe, telephone, email, password, profession, adresse, statut: 'actif'
            };

            try {
                // 3. Envoi au backend (nouvelle route Auth)
                const response = await fetch('/api/auth/register', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(newMember)
                });

                if (response.ok) {
                    // 4. Message de succès et redirection
                    alert(`Félicitations ${prenom} ! Votre inscription a été enregistrée avec succès.`);
                    window.location.href = 'login.html';
                } else {
                    const errorData = await response.json();
                    alert(`Erreur lors de l'inscription : ${errorData.error}`);
                }
            } catch (err) {
                console.error(err);
                alert("Impossible de contacter le serveur.");
            }
        });
    }
});
