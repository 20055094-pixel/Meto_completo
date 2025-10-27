// GestoreNotifiche
// — Sistema di notifiche a comparsa che sostituisce gli alert
class NotificationManager {
    // Prepara il container delle notifiche al caricamento
    constructor() {
        this.container = null;
        this.init();
    }

    // Crea il nodo DOM che ospiterà i toast
    init() {
        // Crea container per le notifiche
        this.container = document.createElement('div');
        this.container.id = 'notification-container';
        this.container.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            z-index: 10000;
            display: flex;
            flex-direction: column;
            gap: 10px;
            pointer-events: none;
        `;
        document.body.appendChild(this.container);
    }

    // Mostra un toast parametrico con messaggio, tipo e durata
    show(message, type = 'info', duration = 3000) {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.style.cssText = `
            background: ${this.getColor(type)};
            color: white;
            padding: 1rem 1.5rem;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
            font-weight: 500;
            min-width: 250px;
            max-width: 400px;
            pointer-events: auto;
            cursor: pointer;
            animation: slideIn 0.3s ease;
            display: flex;
            align-items: center;
            gap: 10px;
        `;

        const icon = this.getIcon(type);
        notification.innerHTML = `
            <span style="font-size: 1.2rem;">${icon}</span>
            <span style="flex: 1;">${message}</span>
            <span style="opacity: 0.7; font-size: 1.2rem;">✕</span>
        `;

        this.container.appendChild(notification);

        // Animazione entrata
        notification.style.animation = 'slideIn 0.3s ease';

        // Chiusura al click
        notification.addEventListener('click', () => {
            this.remove(notification);
        });

        // Auto-rimozione dopo duration
        if (duration > 0) {
            setTimeout(() => {
                this.remove(notification);
            }, duration);
        }
    }

    // Nasconde gradualmente un toast e lo rimuove dal DOM
    remove(notification) {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => {
            notification.remove();
        }, 300);
    }

    // Restituisce il colore associato al tipo di messaggio
    getColor(type) {
        const colors = {
            success: '#28a745',
            error: '#dc3545',
            warning: '#ffc107',
            info: '#17a2b8'
        };
        return colors[type] || colors.info;
    }

    // Restituisce l'emoji di supporto per ogni stato
    getIcon(type) {
        const icons = {
            success: '✅',
            error: '❌',
            warning: '⚠️',
            info: 'ℹ️'
        };
        return icons[type] || icons.info;
    }

    // Scorciatoia per notifiche di successo
    success(message, duration = 3000) {
        this.show(message, 'success', duration);
    }

    // Scorciatoia per notifiche di errore
    error(message, duration = 4000) {
        this.show(message, 'error', duration);
    }

    // Scorciatoia per notifiche di avviso
    warning(message, duration = 3500) {
        this.show(message, 'warning', duration);
    }

    // Scorciatoia per messaggi informativi
    info(message, duration = 3000) {
        this.show(message, 'info', duration);
    }

    // Mostra un piccolo modal di conferma con callback
    confirm(message, onConfirm, onCancel) {
        const overlay = document.createElement('div');
        overlay.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0,0,0,0.5);
            z-index: 10001;
            display: flex;
            align-items: center;
            justify-content: center;
            animation: fadeIn 0.2s ease;
        `;

        const modal = document.createElement('div');
        modal.style.cssText = `
            background: white;
            padding: 2rem;
            border-radius: 12px;
            box-shadow: 0 10px 40px rgba(0,0,0,0.3);
            max-width: 400px;
            width: 90%;
            animation: scaleIn 0.2s ease;
        `;

        modal.innerHTML = `
            <h3 style="margin: 0 0 1rem 0; color: #333;">Conferma</h3>
            <p style="margin: 0 0 1.5rem 0; color: #666; line-height: 1.5;">${message}</p>
            <div style="display: flex; gap: 10px; justify-content: flex-end;">
                <button id="cancel-btn" style="padding: 0.6rem 1.2rem; border: 2px solid #ddd; background: white; color: #666; border-radius: 6px; cursor: pointer; font-weight: 600;">
                    Annulla
                </button>
                <button id="confirm-btn" style="padding: 0.6rem 1.2rem; border: none; background: #667eea; color: white; border-radius: 6px; cursor: pointer; font-weight: 600;">
                    Conferma
                </button>
            </div>
        `;

        overlay.appendChild(modal);
        document.body.appendChild(overlay);

        const confirmBtn = modal.querySelector('#confirm-btn');
        const cancelBtn = modal.querySelector('#cancel-btn');

        const close = () => {
            overlay.style.animation = 'fadeOut 0.2s ease';
            setTimeout(() => overlay.remove(), 200);
        };

        confirmBtn.addEventListener('click', () => {
            close();
            if (onConfirm) onConfirm();
        });

        cancelBtn.addEventListener('click', () => {
            close();
            if (onCancel) onCancel();
        });

        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                close();
                if (onCancel) onCancel();
            }
        });
    }
}

// Istanza globale
const notify = new NotificationManager();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = NotificationManager;
}
