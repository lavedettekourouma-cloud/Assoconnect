// login.js

document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('loginForm');

    if (loginForm) {
        // Toggle de visibilité du mot de passe
        const toggleIcon = document.querySelector('.toggle-password');
        const passInput = document.getElementById('password');
        if (toggleIcon && passInput) {
            toggleIcon.addEventListener('click', function() {
                const type = passInput.getAttribute('type') === 'password' ? 'text' : 'password';
                passInput.setAttribute('type', type);
                this.classList.toggle('fa-eye');
                this.classList.toggle('fa-eye-slash');
            });
        }
        loginForm.addEventListener('submit', async function (e) {
            e.preventDefault(); // Empêcher le rechargement de la page

            // Récupération de l'email et du mot de passe
            const email = document.getElementById('email').value.trim();
            const password = document.getElementById('password').value;

            try {
                // Appel à l'API d'authentification
                const response = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password })
                });

                const data = await response.json();

                if (response.ok) {
                    // Succès : Enregistrement de la session et du Token
                    localStorage.setItem('token', data.token);
                    localStorage.setItem('user', JSON.stringify(data.user));
                    
                    if (data.user && data.user.role === 'Membre') {
                        window.location.href = 'mon_profil.html';
                    } else {
                        window.location.href = 'index.html';
                    }
                } else {
                    // Échec
                    alert(data.error || "Erreur de connexion.");
                }
            } catch (err) {
                console.error(err);
                alert("Impossible de se connecter au serveur.");
            }
        });
    }
});
