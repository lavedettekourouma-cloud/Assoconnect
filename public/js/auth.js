// auth.js - Gardien de sécurité frontend

// --- INTERCEPTEUR FETCH POUR LE TOKEN JWT ---
const originalFetch = window.fetch;
window.fetch = async function() {
    let [resource, config] = arguments;
    if(typeof resource === 'string' && resource.startsWith('/api/')) {
        const token = localStorage.getItem('token');
        if (token) {
            config = config || {};
            config.headers = config.headers || {};
            if (config.headers instanceof Headers) {
                config.headers.append('Authorization', `Bearer ${token}`);
            } else {
                config.headers['Authorization'] = `Bearer ${token}`;
            }
        }
    }
    const response = await originalFetch(resource, config);
    if (response.status === 401 || response.status === 403) {
        if (!window.location.pathname.endsWith('login.html') && !window.location.pathname.endsWith('inscription.html')) {
            localStorage.removeItem('user');
            localStorage.removeItem('token');
            window.location.href = 'login.html';
        }
    }
    return response;
};

// --- GESTION DU THÈME (Exécuté immédiatement) ---
(function() {
    const currentTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', currentTheme);
})();

document.addEventListener('DOMContentLoaded', () => {
    // 1. Vérifier si on est sur la page de connexion ou d'inscription
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    const isPublicPage = currentPage === 'login.html' || currentPage === 'inscription.html';

    // 2. Récupérer l'utilisateur connecté
    const userStr = localStorage.getItem('user');
    let user = null;

    if (userStr) {
        try {
            user = JSON.parse(userStr);
        } catch (e) {
            console.error("Session corrompue");
        }
    }

    // 3. Redirection si non connecté (et pas sur une page publique)
    if (!user && !isPublicPage) {
        window.location.href = 'login.html';
        return; // Stoppe l'exécution du reste du script
    }

    // 4. Si l'utilisateur est connecté et sur une page publique, le renvoyer à l'accueil
    if (user && isPublicPage) {
        window.location.href = 'index.html';
        return;
    }

    // 5. GESTION DES PERMISSIONS (Seulement si connecté)
    if (user) {
        const role = user.role || 'Membre'; // Rôle par défaut
        
        // --- SECRÉTAIRE ---
        if (role === 'Secrétaire') {
            // Protection URL
            if (currentPage === 'cotisations.html' || currentPage === 'finances.html') {
                alert("Accès refusé : Le Secrétaire ne gère pas les finances.");
                window.location.href = 'index.html';
                return;
            }
            // Masquer les liens du menu
            hideMenuLink('cotisations.html');
            hideMenuLink('finances.html');
        }
        
        // --- TRÉSORIER ---
        if (role === 'Trésorier') {
            // Protection URL
            if (currentPage === 'evenements.html' || currentPage === 'reunions.html' || currentPage === 'documents.html') {
                alert("Accès refusé : Le Trésorier ne gère pas l'administratif (PV, Événements).");
                window.location.href = 'index.html';
                return;
            }
            // Masquer les liens du menu
            hideMenuLink('evenements.html');
            hideMenuLink('reunions.html');
            hideMenuLink('documents.html');
        }

        // --- MEMBRE SIMPLE ---
        if (role === 'Membre') {
            // Protection URL : Rediriger vers l'espace membre si on tente d'accéder à l'interface admin
            const adminPages = ['index.html', 'membres.html', 'cotisations.html', 'finances.html', 'reunions.html', 'documents.html', 'parametres.html'];
            if (adminPages.includes(currentPage) || currentPage === '') {
                window.location.href = 'mon_profil.html';
                return;
            }
            // Remplacer complètement la sidebar pour n'afficher que les liens autorisés pour le membre
            const sidebarMenu = document.querySelector('.sidebar-menu');
            if (sidebarMenu) {
                sidebarMenu.innerHTML = `
                    <li><a href="mon_profil.html" class="${currentPage === 'mon_profil.html' ? 'active' : ''}"><i class="fa-solid fa-user"></i> Mon Espace</a></li>
                    <li><a href="messagerie.html" class="${currentPage === 'messagerie.html' ? 'active' : ''}"><i class="fa-solid fa-comments"></i> Messagerie</a></li>
                    <li><a href="login.html" id="logoutBtn"><i class="fa-solid fa-right-from-bracket"></i> Déconnexion</a></li>
                `;
            }
            
            // Masquer les boutons d'édition/ajout (classe admin-only)
            const adminElements = document.querySelectorAll('.admin-only');
            adminElements.forEach(el => el.style.display = 'none');
            
            // Ajouter un observateur pour masquer les éléments créés dynamiquement (ex: tableaux)
            const observer = new MutationObserver(() => {
                const dynamicAdminElements = document.querySelectorAll('.admin-only');
                dynamicAdminElements.forEach(el => el.style.display = 'none');
            });
            observer.observe(document.body, { childList: true, subtree: true });
        }

        // --- PRÉSIDENT ---
        // Le président voit tout, pas de restriction.

        // Mettre à jour le profil dans le header s'il existe
        const headerName = document.getElementById('headerName');
        const headerAvatar = document.getElementById('headerAvatar');
        
        if (headerName) {
            const prenom = user.prenom || '';
            const nom = user.nom || '';
            headerName.innerText = `${prenom} ${nom}`.trim() || 'Utilisateur';
            // Optionnel: On peut aussi afficher le rôle sous son nom si l'élément existait
        }
        if (headerAvatar) {
            const p = user.prenom ? user.prenom.charAt(0) : '';
            const n = user.nom ? user.nom.charAt(0) : 'U';
            headerAvatar.innerText = (p + n).toUpperCase();
        }
    }

    // Fonction utilitaire pour cacher un lien du menu
    function hideMenuLink(href) {
        const links = document.querySelectorAll(`a[href="${href}"]`);
        links.forEach(link => {
            if (link.parentElement && link.parentElement.tagName === 'LI') {
                link.parentElement.style.display = 'none';
            }
        });
    }

    // 6. Gestion du bouton de déconnexion global
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        // Enlève les événements précédents potentiels et attache le nôtre
        const newLogoutBtn = logoutBtn.cloneNode(true);
        logoutBtn.parentNode.replaceChild(newLogoutBtn, logoutBtn);
        
        newLogoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            localStorage.removeItem('user');
            localStorage.removeItem('token');
            window.location.href = 'login.html';
        });
    }

    // --- INJECTION DU BOUTON MENU MOBILE ET OVERLAY ---
    const topHeader = document.querySelector('.top-header');
    const sidebar = document.querySelector('.sidebar');
    
    if (topHeader && sidebar) {
        // Créer le bouton hamburger
        const menuBtn = document.createElement('button');
        menuBtn.className = 'mobile-menu-btn';
        menuBtn.innerHTML = '<i class="fa-solid fa-bars"></i>';
        
        // Insérer au tout début du header
        topHeader.insertBefore(menuBtn, topHeader.firstChild);
        
        // Créer l'overlay
        const overlay = document.createElement('div');
        overlay.className = 'sidebar-overlay';
        document.body.appendChild(overlay);
        
        // Gestionnaires d'événements
        menuBtn.addEventListener('click', () => {
            sidebar.classList.add('active');
            overlay.classList.add('active');
        });
        
        overlay.addEventListener('click', () => {
            sidebar.classList.remove('active');
            overlay.classList.remove('active');
        });
    }

    // --- INJECTION DU BOUTON THÈME ---
    const headerUser = document.querySelector('.header-user');
    if (headerUser) {
        const themeBtnContainer = document.createElement('div');
        themeBtnContainer.style.cursor = 'pointer';
        themeBtnContainer.style.fontSize = '1.2rem';
        themeBtnContainer.style.color = 'var(--text-muted)';
        themeBtnContainer.style.transition = 'var(--transition)';
        themeBtnContainer.style.marginRight = '1rem';
        themeBtnContainer.style.display = 'flex';
        themeBtnContainer.style.alignItems = 'center';
        
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        themeBtnContainer.innerHTML = isDark ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
        
        themeBtnContainer.addEventListener('click', () => {
            const currentTheme = document.documentElement.getAttribute('data-theme');
            const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', newTheme);
            localStorage.setItem('theme', newTheme);
            themeBtnContainer.innerHTML = newTheme === 'dark' ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
        });

        // Insérer au début du headerUser
        headerUser.insertBefore(themeBtnContainer, headerUser.firstChild);
    }

    // --- GESTION DES NOTIFICATIONS TEMPS RÉEL (Socket.io) ---
    if (typeof io !== 'undefined' && user) {
        const globalSocket = io();
        globalSocket.on('newMessage', (msg) => {
            // Ignorer si c'est notre propre message
            if (msg.auteurId === user.id) return;

            // Ajouter un badge sur le menu "Messagerie" si on n'est pas sur la page
            const currentPg = window.location.pathname.split('/').pop() || 'index.html';
            if (currentPg !== 'messagerie.html') {
                const messagerieLinks = document.querySelectorAll('a[href="messagerie.html"]');
                messagerieLinks.forEach(link => {
                    // S'il n'y a pas de badge, on le crée
                    let badge = link.querySelector('.badge.msg-badge');
                    if (!badge) {
                        badge = document.createElement('span');
                        badge.className = 'badge msg-badge';
                        badge.style.backgroundColor = 'var(--danger-color, #ef4444)';
                        badge.style.color = 'white';
                        badge.style.borderRadius = '50%';
                        badge.style.padding = '0.1rem 0.4rem';
                        badge.style.fontSize = '0.7rem';
                        badge.style.marginLeft = 'auto';
                        badge.style.fontWeight = 'bold';
                        badge.innerText = '1';
                        
                        // Assurer que le conteneur du lien est flex pour aligner le badge à droite
                        link.style.display = 'flex';
                        link.style.alignItems = 'center';
                        link.appendChild(badge);
                    } else {
                        badge.innerText = parseInt(badge.innerText) + 1;
                    }
                });
            }
        });
    }

    // --- NOTIFICATIONS GLOBALES (Cloche) ---
    const bell = document.querySelector('.notification-bell');
    if (bell && user) {
        // Créer la structure du menu déroulant
        const dropdown = document.createElement('div');
        dropdown.className = 'notification-dropdown';
        bell.appendChild(dropdown);

        // Récupérer les données
        fetch('/api/notifications', {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        })
        .then(res => res.json())
        .then(data => {
            if (data.error) return;
            
            const total = (data.unpaidCotisations || 0) + (data.recentMembers || 0);
            let badge = bell.querySelector('.badge');
            
            if (!badge) {
                badge = document.createElement('span');
                badge.className = 'badge';
                bell.appendChild(badge);
            }

            if (total > 0) {
                badge.innerText = total;
                badge.style.display = 'flex';
                
                let html = '';
                if (data.unpaidCotisations > 0) {
                    html += `
                    <div class="notif-item">
                        <div class="notif-icon-dropdown" style="background: rgba(239, 68, 68, 0.1); color: var(--danger-color);">
                            <i class="fa-solid fa-triangle-exclamation"></i>
                        </div>
                        <div>
                            <div style="font-weight: 600;">${data.unpaidCotisations} retard(s)</div>
                            <div style="font-size: 0.8rem; color: var(--text-muted);">Cotisations non payées</div>
                        </div>
                    </div>`;
                }
                if (data.recentMembers > 0) {
                    html += `
                    <div class="notif-item">
                        <div class="notif-icon-dropdown" style="background: rgba(79, 70, 229, 0.1); color: var(--primary-color);">
                            <i class="fa-solid fa-user-plus"></i>
                        </div>
                        <div>
                            <div style="font-weight: 600;">${data.recentMembers} nouveau(x)</div>
                            <div style="font-size: 0.8rem; color: var(--text-muted);">Membres récents inscrits</div>
                        </div>
                    </div>`;
                }
                dropdown.innerHTML = html;
            } else {
                badge.style.display = 'none';
                dropdown.innerHTML = '<div class="notif-item" style="justify-content: center; color: var(--text-muted);">Aucune nouvelle notification</div>';
            }
        })
        .catch(err => console.error("Erreur notifications:", err));

        // Gérer le clic pour ouvrir/fermer
        bell.addEventListener('click', (e) => {
            e.stopPropagation();
            dropdown.classList.toggle('active');
        });

        // Fermer le menu si on clique ailleurs
        document.addEventListener('click', (e) => {
            if (!bell.contains(e.target)) {
                dropdown.classList.remove('active');
            }
        });
    }
});
