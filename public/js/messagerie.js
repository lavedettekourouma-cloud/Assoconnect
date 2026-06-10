// messagerie.js

let currentUser = null;
let lastMessageCount = 0; // Pour savoir si on doit scroller vers le bas
let isUserScrolling = false;
let socket = null;
let lastDateDisplayed = '';

document.addEventListener('DOMContentLoaded', () => {
    // Récupérer l'utilisateur connecté depuis localStorage
    const userStr = localStorage.getItem('user');
    if (userStr) {
        currentUser = JSON.parse(userStr);
    } else {
        window.location.href = 'login.html';
        return;
    }

    const chatMessages = document.getElementById('chatMessages');
    const chatForm = document.getElementById('chatForm');
    const messageInput = document.getElementById('messageInput');

    // Ajustement de la hauteur du textarea automatiquement
    messageInput.addEventListener('input', function() {
        this.style.height = 'auto';
        this.style.height = (this.scrollHeight) + 'px';
        if (this.value.trim() === '') {
            this.style.height = '24px';
        }
    });

    // Envoyer via la touche Entrée (sans maj)
    messageInput.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            chatForm.dispatchEvent(new Event('submit'));
        }
    });

    // Détecter si l'utilisateur scrolle vers le haut pour éviter l'auto-scroll
    chatMessages.addEventListener('scroll', () => {
        const isAtBottom = chatMessages.scrollHeight - chatMessages.scrollTop <= chatMessages.clientHeight + 50;
        isUserScrolling = !isAtBottom;
    });

    // Charger les messages initialement
    fetchMessages(true);

    // Mettre en place la connexion Socket.io au lieu du Polling
    socket = io();

    socket.on('newMessage', (msg) => {
        appendMessage(msg, chatMessages);
        if (!isUserScrolling) {
            chatMessages.scrollTop = chatMessages.scrollHeight;
        }
    });

    socket.on('deletedMessage', (data) => {
        const row = document.getElementById(`msg-${data.id}`);
        if (row) {
            row.remove();
        }
    });

    // Gérer l'envoi d'un message
    chatForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const contenu = messageInput.value.trim();
        if (!contenu) return;

        const sendBtn = document.getElementById('sendBtn');
        sendBtn.disabled = true;
        messageInput.disabled = true;

        try {
            const token = localStorage.getItem('token');
            const response = await fetch('/api/messages', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ contenu })
            });

            if (response.ok) {
                messageInput.value = '';
                messageInput.style.height = '24px';
                // Le message sera affiché via l'événement Socket.io 'newMessage'
            } else {
                const err = await response.json();
                alert("Erreur lors de l'envoi : " + err.error);
            }
        } catch (error) {
            console.error("Erreur réseau", error);
            alert("Erreur de connexion au serveur.");
        } finally {
            sendBtn.disabled = false;
            messageInput.disabled = false;
            messageInput.focus();
        }
    });
});

async function fetchMessages(forceScroll = false) {
    try {
        const token = localStorage.getItem('token');
        const response = await fetch('/api/messages', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (!response.ok) throw new Error('Erreur réseau');

        const messages = await response.json();
        const chatMessages = document.getElementById('chatMessages');

        // Si aucun nouveau message et qu'on a déjà affiché, on ne fait rien
        if (!forceScroll && messages.length === lastMessageCount) {
            return;
        }

        // Si c'est le premier chargement et qu'il n'y a pas de message
        if (messages.length === 0) {
            chatMessages.innerHTML = '<div style="text-align: center; color: var(--text-muted); margin-top: 2rem;">Aucun message pour le moment. Soyez le premier à écrire !</div>';
            return;
        }

        chatMessages.innerHTML = '';
        messages.forEach(msg => {
            appendMessage(msg, chatMessages);
        });

        // Scroller en bas si forcé, ou s'il y a un nouveau message et qu'on ne scrollait pas en haut
        if (forceScroll || (!isUserScrolling && messages.length > lastMessageCount)) {
            chatMessages.scrollTop = chatMessages.scrollHeight;
        }

        lastMessageCount = messages.length;

    } catch (err) {
        console.error("Erreur chargement messages :", err);
    }
}

function appendMessage(msg, container) {
    const msgDate = new Date(msg.createdAt);
    const dateStr = msgDate.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    const timeStr = msgDate.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

    // Afficher le séparateur de date si on change de jour
    if (dateStr !== lastDateDisplayed) {
        const separator = document.createElement('div');
        separator.style.textAlign = 'center';
        separator.style.margin = '1rem 0';
        separator.innerHTML = `<span style="background: #e5e7eb; color: #4b5563; font-size: 0.75rem; padding: 0.2rem 0.8rem; border-radius: 12px;">${dateStr}</span>`;
        container.appendChild(separator);
        lastDateDisplayed = dateStr;
    }

    const isMe = msg.auteurId === currentUser.id;
    const canDelete = isMe || currentUser.role === 'Président' || currentUser.role === 'Administrateur';
    const senderName = isMe ? 'Vous' : `${msg.auteur.prenom} ${msg.auteur.nom} (${msg.auteur.role})`;

    const row = document.createElement('div');
    row.className = `message-row ${isMe ? 'me' : 'other'}`;
    row.id = `msg-${msg.id}`;

    let deleteBtnHtml = '';
    if (canDelete) {
        deleteBtnHtml = `<button class="btn-delete-msg" onclick="deleteMessage(${msg.id})" title="Supprimer le message"><i class="fa-solid fa-trash"></i></button>`;
    }

    row.innerHTML = `
        <div class="message-bubble">
            <div class="message-sender" style="display: flex; justify-content: space-between; align-items: center;">
                <span>${senderName}</span>
                ${deleteBtnHtml}
            </div>
            <div class="message-content">${msg.contenu.replace(/\n/g, '<br>')}</div>
            <div class="message-time">${timeStr}</div>
        </div>
    `;
    container.appendChild(row);
}

async function deleteMessage(id) {
    if (!confirm("Voulez-vous vraiment supprimer ce message ?")) return;
    
    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`/api/messages/${id}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (!response.ok) {
            const err = await response.json();
            alert("Erreur lors de la suppression : " + err.error);
        }
    } catch (err) {
        console.error("Erreur réseau", err);
        alert("Erreur de connexion au serveur.");
    }
}


