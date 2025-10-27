// GestoreAuth
// — Stato utente + UI navbar + login/logout/registrazione (versione semplice + link OAuth)
class AuthManager {
  // Tiene traccia dello stato auth lato client
  constructor() {
    this.user = null;
    this.authenticated = false;
  }

  // Chiede al server se esiste una sessione attiva
  async checkAuth() {
    try {
      const response = await fetch('/auth/status');
      const data = await response.json();

      if (data.authenticated) {
        this.authenticated = true;
        this.user = data.user;
        this.updateNav();
      }
    } catch (error) {
      console.error('Errore controllo autenticazione:', error);
    }
  }

  // Aggiorna i link della navbar in base allo stato dell'utente
  updateNav() {
    const authLinks = document.getElementById('auth-links');
    const adminLinks = document.getElementById('admin-links');

    if (this.authenticated) {
      authLinks.innerHTML = `
        <a href="#" data-route="dashboard">Dashboard</a>
        <a href="#" id="logout-btn">Logout</a>
      `;

      // Aggiunto listener al bottone logout DOPO averlo inserito nel DOM
      setTimeout(() => {
        const logoutBtn = document.getElementById('logout-btn');
        if (logoutBtn) {
          logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            this.logout();
          });
        }
      }, 50);

      if (this.user.role === 'admin') {
        adminLinks.style.display = 'flex';
      }
    } else {
      authLinks.innerHTML = '<a href="#" data-route="login">Login</a>';
      adminLinks.style.display = 'none';
    }
  }

  // Termina la sessione sul server e ripulisce lo stato locale
  async logout() {
    try {
      await fetch('/auth/logout', { method: 'POST' });
      this.authenticated = false;
      this.user = null;
      window.location.hash = '#home';
      window.location.reload();
    } catch (error) {
      console.error('Errore logout:', error);
    }
  }

  // Restituisce il template con login/registrazione
  renderLoginPage() {
    console.log('🔐 Rendering pagina login...');
    const template = document.getElementById('login-template');
    const content = template.content.cloneNode(true);

    // Ritorna il content e aggiungi i listener DOPO l'inserimento

    return content;
  }

  // Associa gli handler a login, registrazione e toggle dei pannelli
  setupLoginListeners() {
    console.log('🎯 Setup login listeners...');

    // Form di login tradizionale (email/password)
    const simpleLoginForm = document.getElementById('simple-login-form');
    if (simpleLoginForm) {
      console.log('✅ Simple login form trovato');
      simpleLoginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        console.log('📝 Submit simple login');

        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;

        console.log('Tentativo login:', email);

        try {
          const response = await fetch('/auth/simple-login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
          });

          console.log('Response status:', response.status);
          const data = await response.json();
          console.log('Response data:', data);

          if (response.ok && data.success) {
            console.log('✅ Login riuscito!');
            this.authenticated = true;
            this.user = data.user;
            this.updateNav();
            notify.success('Login effettuato con successo!');
            window.location.hash = '#home'; 
          } else {
            console.log('❌ Login fallito:', data.error);
            notify.error(data.error || 'Credenziali non valide');
          }
        } catch (error) {
          console.error('❌ Errore login:', error);
          notify.error('Errore durante il login');
        }
      });
    } else {
      console.error('❌ Simple login form NON trovato!');
    }

    // Form di registrazione
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
      console.log('✅ Register form trovato');
      registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        console.log('📝 Submit registrazione');

        const name = document.getElementById('register-name').value;
        const email = document.getElementById('register-email').value;
        const password = document.getElementById('register-password').value;
        const role = document.getElementById('register-role').value;

        console.log('Dati registrazione:', { name, email, role });

        // Validazione client-side
        if (!name || !email || !password || !role) {
          notify.warning('Compila tutti i campi');
          return;
        }

        if (password.length < 6) {
          notify.warning('La password deve essere di almeno 6 caratteri');
          return;
        }

        try {
          const response = await fetch('/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password, role })
          });

          const data = await response.json();
          console.log('Response registrazione:', data);

          if (response.ok && data.success) {
            notify.success('Registrazione completata! Ora puoi effettuare il login.');

            // Mostra il form di login
            const loginBox = document.getElementById('login-box');
            const registerBox = document.getElementById('register-box');

            if (loginBox && registerBox) {
              loginBox.style.display = 'block';
              registerBox.style.display = 'none';
            }

            // Reset form
            registerForm.reset();
          } else {
            notify.error(data.error || 'Errore durante la registrazione');
          }
        } catch (error) {
          console.error('❌ Errore registrazione:', error);
          notify.error('Errore durante la registrazione');
        }
      });
    } else {
      console.error('❌ Register form NON trovato!');
    }

    // Pulsanti per alternare tra login e registrazione
    const showRegisterBtn = document.getElementById('show-register');
    const showLoginBtn = document.getElementById('show-login');
    const loginBox = document.querySelector('.login-box');
    const registerBox = document.getElementById('register-box');

    if (showRegisterBtn && loginBox && registerBox) {
      console.log('✅ Bottone mostra registrazione trovato');
      showRegisterBtn.addEventListener('click', (e) => {
        e.preventDefault();
        console.log('👆 Mostra form registrazione');
        loginBox.style.display = 'none';
        registerBox.style.display = 'block';
      });
    }

    if (showLoginBtn && loginBox && registerBox) {
      console.log('✅ Bottone mostra login trovato');
      showLoginBtn.addEventListener('click', (e) => {
        e.preventDefault();
        console.log('👆 Mostra form login');
        loginBox.style.display = 'block';
        registerBox.style.display = 'none';
      });
    }

    console.log('✅ Login listeners configurati');
  }

  // Torna true se c'è una sessione autenticata
  isAuthenticated() {
    return this.authenticated;
  }

  // Restituisce l'oggetto utente corrente (o null)
  getCurrentUser() {
    return this.user;
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = AuthManager;
}
