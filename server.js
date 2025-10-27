// server.js
// — Punto di ingresso dell'applicazione
// - Carica configurazioni e dipendenze
// - Configura middleware (CORS, parser, statici)
// - Gestisce sessioni e Passport (autenticazione)
// - Monta le REST API
// - Abilita la route jolly per la SPA (routing lato client)
// - Inizializza il DB e avvia il server HTTP

require('dotenv').config(); //carica.env

const express = require('express');               
const session = require('express-session');       
const passport = require('passport');             
const cors = require('cors');                     
const path = require('path');                     
const db = require('./database/db');             
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware base
// - cors(): abilita richieste da domini diversi
// - limite aumentato per supportare immagini come Data URL
// - express.static('public'): serve file statici (index.html, app.js, styles.css)
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.static('public'));

// SESSIONE
// - memorizza sul client un ID
// - Passport si aggancia alla sessione: dopo il login salva un identificativo
//   e lo ricostruisce a ogni richiesta
app.use(session({
  // Chiave usata per firmare il cookie di sessione (NON è una password utente!)
  secret: process.env.SESSION_SECRET || 'ricette-secret-key-2024',

  // Evita di risalvare la sessione se non è cambiata
  resave: false,

  // Non creare sessioni "vuote" per visite anonime che non ne hanno bisogno
  saveUninitialized: false,

  cookie: { 
    secure: false,          
    httpOnly: true,         
    maxAge: 24 * 60 * 60 * 1000 // Scadenza: 24 ore
  }
}));

// PASSPORT
// - carica le strategie (Local/Google OAuth) e serialize/deserialize
// - initialize(): abilita Passport sulle richieste
// - session(): integra Passport con Express-session
require('./config/passport')(passport);
app.use(passport.initialize());
app.use(passport.session());

// REST API
// - Ogni modulo in /routes esporta un router Express dedicato
// - Le query al DB passano tramite ./database/db (Knex)
app.use('/auth',           require('./routes/auth'));
app.use('/api/recipes',    require('./routes/recipes'));     
app.use('/api/categories', require('./routes/categories'));  
app.use('/api/ingredients',require('./routes/ingredients')); 
app.use('/api/users',      require('./routes/users'));       
app.use('/api/reviews',    require('./routes/reviews'));     

// ROUTE DI FALLBACK
// - Qualsiasi GET non gestita sopra torna index.html per evitare 404 sui path SPA
app.get('*', (req, res) => {
  // NB: path assoluto per compatibilità cross-platform
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// AVVIO SERVER
// - Se va tutto bene, mette il server in ascolto
// - Se fallisce, termina il processo con codice 1
async function startServer() {
  try {
    await db.initDatabase();
    console.log('✅ Database inizializzato');
    
    // Avvio HTTP
    app.listen(PORT, () => {
      console.log(`🚀 Server avviato su http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('❌ Errore avvio server:', error);
    process.exit(1);
  }
}

// Avvia la procedura di inizializzazione
startServer();
