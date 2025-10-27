// routes/reviews.js
// — Modifica/Eliminazione recensioni (permessi: autore o admin)
const express = require('express');
const router = express.Router();
const db = require('../database/db');

// PUT - Modifica recensione
router.put('/:id', async (req, res) => {
  console.log('\n========== PUT /api/reviews/:id ==========');
  console.log('Autenticato:', req.isAuthenticated());
  console.log('Utente:', req.user);
  console.log('Review ID:', req.params.id);
  console.log('Dati ricevuti:', req.body);

  if (!req.isAuthenticated()) {
    console.log('❌ Non autenticato');
    return res.status(401).json({ error: 'Non autenticato' });
  }

  const { id } = req.params;
  const { rating, comment } = req.body;

  if (!rating || rating < 1 || rating > 5) {
    console.log('❌ Valutazione non valida:', rating);
    return res.status(400).json({ error: 'Valutazione non valida' });
  }

  try {
    const review = await db('reviews').where('id', id).first();
    
    if (!review) {
      console.log('❌ Recensione non trovata');
      return res.status(404).json({ error: 'Recensione non trovata' });
    }

    console.log('Recensione trovata:', review);

    if (review.user_id !== req.user.id && req.user.role !== 'admin') {
      console.log('❌ Non autorizzato - User ID:', req.user.id, 'Review User ID:', review.user_id);
      return res.status(403).json({ error: 'Non autorizzato' });
    }

    await db('reviews').where('id', id).update({
      rating,
      comment: comment || null
    });

    console.log('✅ Recensione aggiornata con successo');
    console.log('Nuovi valori - Rating:', rating, 'Comment:', comment);
    console.log('==========================================\n');

    res.json({ message: 'Recensione aggiornata con successo' });
  } catch (error) {
    console.error('❌ Errore aggiornamento recensione:', error);
    console.error('Stack:', error.stack);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// DELETE - Elimina recensione
router.delete('/:id', async (req, res) => {
  console.log('\n========== DELETE /api/reviews/:id ==========');
  console.log('Autenticato:', req.isAuthenticated());
  console.log('Utente:', req.user);
  console.log('Review ID:', req.params.id);

  if (!req.isAuthenticated()) {
    console.log('❌ Non autenticato');
    return res.status(401).json({ error: 'Non autenticato' });
  }

  const { id } = req.params;

  try {
    const review = await db('reviews').where('id', id).first();
    
    if (!review) {
      console.log('❌ Recensione non trovata');
      return res.status(404).json({ error: 'Recensione non trovata' });
    }

    console.log('Recensione trovata:', review);

    if (review.user_id !== req.user.id && req.user.role !== 'admin') {
      console.log('❌ Non autorizzato - User ID:', req.user.id, 'Review User ID:', review.user_id);
      return res.status(403).json({ error: 'Non autorizzato' });
    }

    await db('reviews').where('id', id).del();
    
    console.log('✅ Recensione eliminata con successo');
    console.log('==========================================\n');

    res.json({ message: 'Recensione eliminata con successo' });
  } catch (error) {
    console.error('❌ Errore eliminazione recensione:', error);
    console.error('Stack:', error.stack);
    res.status(500).json({ error: 'Errore del server' });
  }
});

module.exports = router;
