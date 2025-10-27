// routes/auth.js
// — Espone le rotte di autenticazione: status, login, registrazione, Google OAuth, logout
// — Integra Passport con la sessione Express e usa Knex per accedere alla tabella users

const express = require('express');
const router = express.Router();
const passport = require('passport');
const db = require('../database/db');


// GET /auth/status
// — Restituisce se l’utente è autenticato
// — Se loggato, invia info essenziali (id, name, email, role) per la UI
router.get('/status', (req, res) => {
  if (req.isAuthenticated()) {
    res.json({
      authenticated: true,
      user: {
        id: req.user.id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role
      }
    });
  } else {
    res.json({ authenticated: false });
  }
});

// POST /auth/simple-login
// — Autenticazione “locale” (email/password) senza passare da passport.authenticate
// — In caso di match, crea la sessione con req.login e ritorna i dati utente
router.post('/simple-login', async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await db('users').where({ email, password }).first();

    if (!user) {
      return res.status(401).json({ error: 'Credenziali non valide' });
    }

    // Crea la sessione → innesca serializeUser(user.id)
    req.login(user, (err) => {
      if (err) {
        return res.status(500).json({ error: 'Errore durante il login' });
      }

      res.json({
        success: true,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        }
      });
    });
  } catch (error) {
    console.error('Errore login:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// POST /auth/register
// — Registra un nuovo utente (name, email, password, role) con validazioni base
// — Per un uso avanzato preferire password hashate (qui in chiaro per semplicità)
router.post('/register', async (req, res) => {
  const { name, email, password, role } = req.body;

  // Validazione server-side 
  if (!name || !email || !password || !role) {
    return res.status(400).json({ error: 'Tutti i campi sono obbligatori' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'La password deve essere di almeno 6 caratteri' });
  }
  if (!['user', 'chef'].includes(role)) {
    return res.status(400).json({ error: 'Ruolo non valido' });
  }

  try {
    // Email già presente?
    const existingUser = await db('users').where({ email }).first();
    if (existingUser) {
      return res.status(409).json({ error: 'Email già registrata' });
    }

    // Inserimento nuovo utente
    const [userId] = await db('users').insert({
      name,
      email,
      password, 
      role,
      created_at: db.fn.now(),
      updated_at: db.fn.now()
    });

    res.status(201).json({
      success: true,
      message: 'Registrazione completata con successo',
      userId
    });
  } catch (error) {
    console.error('Errore durante la registrazione:', error);
    res.status(500).json({ error: 'Errore del server durante la registrazione' });
  }
});

// GET /auth/google
// — Avvia il flusso OAuth con Google
// — Richiede accesso a profilo ed email
router.get('/google',
  passport.authenticate('google', { scope: ['profile', 'email'] })
);

// GET /auth/google/callback
// — Gestisce il ritorno da Google: se ok, la sessione è attiva
// — In caso di fallimento, redirect alla pagina di login
router.get('/google/callback',
  passport.authenticate('google', { failureRedirect: '/login' }),
  (req, res) => {
    res.redirect('/#home'); 
  }
);

// POST /auth/logout
// — Chiude la sessione corrente (req.logout) e risponde con success:true
// — Dopo il logout, /auth/status tornerà authenticated:false
router.post('/logout', (req, res) => {
  req.logout((err) => {
    if (err) {
      return res.status(500).json({ error: 'Errore durante il logout' });
    }
    res.json({ success: true });
  });
});

module.exports = router;
