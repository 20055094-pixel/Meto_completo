// routes/ingredients.js
// — CRUD ingredienti (lista pubblica, gestione solo admin)
const express = require('express');
const router = express.Router();
const db = require('../database/db');

// Middleware che blocca ogni richiesta non proveniente da un admin
const requireAdmin = (req, res, next) => {
  console.log('\n========== requireAdmin middleware ==========');
  console.log('Autenticato:', req.isAuthenticated());
  console.log('User:', req.user);
  console.log('==========================================\n');
  
  if (req.isAuthenticated() && req.user.role === 'admin'){
    return next();
  }
  res.status(403).json({ error: 'Accesso riservato agli amministratori' });
};

// GET - Ottieni tutti gli ingredienti
router.get('/', async (req, res) => {
  try {
    const ingredients = await db('ingredients').select('*').orderBy('name');
    res.json(ingredients);
  } catch (error) {
    console.error('❌ Errore caricamento ingredienti:', error);
    res.status(500).json({ error: 'Errore caricamento ingredienti' });
  }
});

// POST - Crea nuovo ingrediente (solo admin)
router.post('/', requireAdmin, async (req, res) => {
  console.log('\n========== POST /api/ingredients ==========');
  console.log('Body ricevuto:', req.body);
  
  try {
    const { name } = req.body;
    
    // Validazione
    if (!name || !name.trim()) {
      console.log('❌ Nome mancante o vuoto');
      return res.status(400).json({ error: 'Nome ingrediente obbligatorio' });
    }
    
    // Verifica duplicati
    const existing = await db('ingredients')
      .where('name', name.trim())
      .first();
    
    if (existing) {
      console.log('❌ Ingrediente già esistente:', name);
      return res.status(409).json({ error: 'Ingrediente già esistente' });
    }
    
    const [id] = await db('ingredients').insert({
      name: name.trim(),
      created_at: db.fn.now(),
      updated_at: db.fn.now()
    });
    
    console.log('✅ Ingrediente creato con ID:', id);
    console.log('==========================================\n');
    
    res.status(201).json({ 
      id, 
      message: 'Ingrediente creato con successo' 
    });
  } catch (error) {
    console.error('❌ Errore creazione ingrediente:', error);
    console.error('Stack:', error.stack);
    res.status(500).json({ 
      error: 'Errore del server', 
      details: error.message 
    });
  }
});

// PUT - Aggiorna ingrediente (solo admin)
router.put('/:id', requireAdmin, async (req, res) => {
  console.log('\n========== PUT /api/ingredients/:id ==========');
  console.log('ID:', req.params.id);
  console.log('Body:', req.body);
  
  try {
    const { name } = req.body;
    
    // Validazione
    if (!name || !name.trim()) {
      console.log('❌ Nome mancante o vuoto');
      return res.status(400).json({ error: 'Nome ingrediente obbligatorio' });
    }
    
    // Verifica che l'ingrediente esista
    const exists = await db('ingredients')
      .where('id', req.params.id)
      .first();
    
    if (!exists) {
      console.log('❌ Ingrediente non trovato');
      return res.status(404).json({ error: 'Ingrediente non trovato' });
    }
    
    // Verifica duplicati (escluso l'ingrediente stesso)
    const duplicate = await db('ingredients')
      .where('name', name.trim())
      .whereNot('id', req.params.id)
      .first();
    
    if (duplicate) {
      console.log('❌ Nome già in uso');
      return res.status(409).json({ error: 'Nome già in uso' });
    }
    
    const updated = await db('ingredients')
      .where('id', req.params.id)
      .update({
        name: name.trim(),
        updated_at: db.fn.now()
      });
    
    if (updated === 0) {
      return res.status(404).json({ error: 'Ingrediente non trovato' });
    }
    
    console.log('✅ Ingrediente aggiornato');
    console.log('==========================================\n');
    
    res.json({ message: 'Ingrediente aggiornato con successo' });
  } catch (error) {
    console.error('❌ Errore aggiornamento ingrediente:', error);
    console.error('Stack:', error.stack);
    res.status(500).json({ 
      error: 'Errore del server', 
      details: error.message 
    });
  }
});

// DELETE - Elimina ingrediente (solo admin)
router.delete('/:id', requireAdmin, async (req, res) => {
  console.log('\n========== DELETE /api/ingredients/:id ==========');
  console.log('ID:', req.params.id);
  
  try {
    // Verifica se ci sono ricette che usano questo ingrediente
    const usage = await db('recipe_ingredients')
      .where('ingredient_id', req.params.id)
      .count('id as count')
      .first();
    
    console.log('Ingrediente usato in', usage.count, 'ricette');
    
    if (usage.count > 0) {
      return res.status(400).json({ 
        error: `Impossibile eliminare: ${usage.count} ricette usano questo ingrediente` 
      });
    }

    const deleted = await db('ingredients')
      .where('id', req.params.id)
      .delete();
    
    if (deleted === 0) {
      return res.status(404).json({ error: 'Ingrediente non trovato' });
    }
    
    console.log('✅ Ingrediente eliminato');
    console.log('==========================================\n');
    
    res.json({ message: 'Ingrediente eliminato con successo' });
  } catch (error) {
    console.error('❌ Errore eliminazione ingrediente:', error);
    console.error('Stack:', error.stack);
    res.status(500).json({ 
      error: 'Errore del server', 
      details: error.message 
    });
  }
});

module.exports = router;
