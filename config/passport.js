// — Configura la persistenza in sessione (serialize/deserialize)
// — Registra le strategie di autenticazione (Local + Google OAuth)
// — Espone una funzione che riceve l’istanza di passport e la configura

const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const db = require('../database/db');

// Configura serialize/deserialize e strategie sull'istanza fornita
module.exports = function(passport) {

  console.log('Configurazione Passport...');

  // SERIALIZZAZIONE UTENTE
  // — Salva in sessione solo l’identificativo (user.id), non l’oggetto intero
  // — Viene chiamata una volta al termine di un login riuscito
  passport.serializeUser((user, done) => {
    done(null, user.id);
  });

  // DESERIALIZZAZIONE UTENTE
  // — Dato l’id salvato in sessione, ricarica l’oggetto utente dal DB
  // — Viene chiamata ad ogni richiesta autenticata per popolare req.user
  passport.deserializeUser(async (id, done) => {
    try {
      const user = await db('users').where('id', id).first();
      done(null, user);
    } catch (error) {
      done(error, null);
    }
  });

  // STRATEGIA LOCALE (email/password)
  // — Autentica cercando nel DB una riga con email e password corrispondenti
  // — In caso positivo restituisce l’oggetto utente; altrimenti fallisce
  passport.use(new LocalStrategy(
    { usernameField: 'email', passwordField: 'password' },
    async (email, password, done) => {
      try {
        console.log('Login attempt:', email);
        const user = await db('users').where({ email, password }).first();
        if (!user) return done(null, false, { message: 'Credenziali non valide' });

        console.log('Login riuscito:', user.email, 'Role:', user.role);
        return done(null, user);
      } catch (error) {
        return done(error);
      }
    }
  ));

  // STRATEGIA GOOGLE OAUTH (accesso federato)
  // — Se l’utente con google_id esiste: login diretto
  // — Se non esiste ma l’email esiste: collega google_id all’utente
  // — Se non esiste né google_id né email: crea un nuovo utente e prosegue
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    passport.use(new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: process.env.GOOGLE_CALLBACK_URL || '/auth/google/callback'
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          let user = await db('users').where('google_id', profile.id).first();
          if (user) return done(null, user);

          const email = profile.emails?.[0]?.value;
          if (email) {
            user = await db('users').where('email', email).first();
            if (user) {
              await db('users')
                .where('id', user.id)
                .update({ google_id: profile.id });
              return done(null, user);
            }
          }

          const [newUserId] = await db('users').insert({
            google_id: profile.id,
            name: profile.displayName,
            email: email || null,
            role: 'user'
          });

          const newUser = await db('users').where('id', newUserId).first();
          return done(null, newUser);
        } catch (error) {
          return done(error);
        }
      }
    ));
  }

  // FINE CONFIGURAZIONE
  // — Log finale per confermare l’avvenuto setup delle strategie e della sessione
  console.log('Passport configurato!');
};
