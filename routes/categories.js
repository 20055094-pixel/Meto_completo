// routes/categories.js
// — CRUD categorie (lista pubblica, creazione/modifica/eliminazione solo admin)
const express = require('express');
const router = express.Router();
const db = require('../database/db');

// Middleware rapido che consente l'accesso solo agli amministratori
const requireAdmin = (req, res, next) => {
  if (req.isAuthenticated() && req.user.role === 'admin') {
    return next();
  }
  res.status(403).json({ error: 'Accesso riservato agli amministratori' });
};

// GET - Lista tutte le categorie
router.get('/', async (req, res) => {
  try {
    const categories = await db('categories')
      .select('*')
      .orderBy('name');
    res.json(categories);
  } catch (error) {
    console.error('Errore lista categorie:', error);
    res.status(500).json({ error: 'Errore' });
  }
});

// POST - Crea nuova categoria (solo admin)
router.post('/', requireAdmin, async (req, res) => {
  console.log('\n========== POST /api/categories ==========');
  console.log('Body ricevuto:', req.body);
  
  try {
    const { name } = req.body; 
    
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Nome categoria obbligatorio' });
    }
    
    const [id] = await db('categories').insert({
      name: name.trim(),
      created_at: new Date(),
      updated_at: new Date()
    });
    
    console.log('✅ Categoria creata con ID:', id);
    res.status(201).json({ id, message: 'Categoria creata' });
  } catch (error) {
    console.error('❌ Errore creazione categoria:', error);
    res.status(500).json({ error: 'Errore creazione categoria' });
  }
});

// PUT - Aggiorna categoria (solo admin)
router.put('/:id', requireAdmin, async (req, res) => {
  console.log('\n========== PUT /api/categories/:id ==========');
  console.log('ID:', req.params.id);
  console.log('Body:', req.body);
  
  try {
    const { name } = req.body; 
    
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Nome categoria obbligatorio' });
    }
    
    const updated = await db('categories')
      .where('id', req.params.id)
      .update({
        name: name.trim(),
        updated_at: new Date()
      });
    
    if (updated === 0) {
      return res.status(404).json({ error: 'Categoria non trovata' });
    }
    
    console.log('✅ Categoria aggiornata');
    res.json({ message: 'Categoria aggiornata' });
  } catch (error) {
    console.error('❌ Errore aggiornamento categoria:', error);
    res.status(500).json({ error: 'Errore aggiornamento categoria' });
  }
});

// DELETE - Elimina categoria (solo admin)
router.delete('/:id', requireAdmin, async (req, res) => {
  console.log('\n========== DELETE /api/categories/:id ==========');
  console.log('ID:', req.params.id);
  
  try {
    // Verifica se ci sono ricette che usano questa categoria
    const recipes = await db('recipes')
      .where('category_id', req.params.id)
      .count('id as count')
      .first();
    
    console.log('Categoria usata in', recipes.count, 'ricette');
    
    if (recipes.count > 0) {
      return res.status(400).json({ 
        error: `Impossibile eliminare: ${recipes.count} ricette usano questa categoria` 
      });
    }

    const deleted = await db('categories')
      .where('id', req.params.id)
      .delete();
    
    if (deleted === 0) {
      return res.status(404).json({ error: 'Categoria non trovata' });
    }
    
    console.log('✅ Categoria eliminata');
    res.json({ message: 'Categoria eliminata' });
  } catch (error) {
    console.error('❌ Errore eliminazione categoria:', error);
    res.status(500).json({ error: 'Errore eliminazione categoria' });
  }
});

module.exports = router;
