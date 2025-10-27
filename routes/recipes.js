// routes/recipes.js
const express = require('express');
const router = express.Router();
const db = require('../database/db');

// GET /api/recipes
// — Restituisce tutte le ricette con filtri opzionali (category, difficulty, prep_time, search)
// — Arricchisce ogni ricetta con category_name e chef_name (join su categories e users)
router.get('/', async (req, res) => {
  try {
    const { category, difficulty, prep_time, search } = req.query;

    let query = db('recipes as r')
      .select(
        'r.*',
        'c.name as category_name',
        'u.name as chef_name'
      )
      .leftJoin('categories as c', 'r.category_id', 'c.id')  // join per nome categoria
      .leftJoin('users as u', 'r.chef_id', 'u.id');          // join per nome chef

    if (category) {
      query = query.where('r.category_id', category);        // filtro per categoria
    }

    if (difficulty) {
      query = query.where('r.difficulty', difficulty);       // filtro per difficoltà
    }

    if (prep_time) {
      query = query.where('r.prep_time', '<=', prep_time);   // tempo di preparazione
    }

    if (search) {
      query = query.where('r.title', 'like', `%${search}%`);
    }

    const recipes = await query.orderBy('r.created_at', 'desc'); // ricette più recenti in cima
    res.json(recipes);
  } catch (error) {
    console.error('Errore nel recupero delle ricette:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// POST /api/recipes/:id/ingredients/reorder
// — Salva l’ordine degli ingredienti (drag&drop)
// — Solo admin: richiede autenticazione e role === 'admin'
router.post('/:id/ingredients/reorder', async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: 'Non autenticato' });
  }

  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Solo gli admin possono riordinare gli ingredienti' });
  }

  const { id } = req.params;
  const { ingredientIds } = req.body;

  if (!Array.isArray(ingredientIds)) {
    return res.status(400).json({ error: 'ingredientIds deve essere un array' });
  }

  let trx;
  try {
    trx = await db.transaction();                           // transazione per consistenza

    // Verifica che la ricetta esista
    const recipe = await trx('recipes').where('id', id).first();
    if (!recipe) {
      await trx.rollback();
      return res.status(404).json({ error: 'Ricetta non trovata' });
    }

    // Aggiorna posizione per ciascun ingrediente (0..n)
    for (let i = 0; i < ingredientIds.length; i++) {
      await trx('recipe_ingredients')
        .where({
          recipe_id: id,
          ingredient_id: ingredientIds[i]
        })
        .update({ position: i });                           // nuova position in base all'ordine ricevuto
    }

    await trx.commit();                                     // conferma ordinamento
    res.json({ message: 'Ordine ingredienti aggiornato con successo' });
  } catch (error) {
    if (trx) await trx.rollback();                          // ripristina in caso di errore
    console.error('❌ Errore aggiornamento ordine ingredienti:', error);
    res.status(500).json({ error: 'Errore del server', details: error.message });
  }
});

// GET /api/recipes/:id
// — Restituisce il dettaglio di una ricetta
// — Include ingredienti e recensioni
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const recipe = await db('recipes as r')
      .select(
        'r.*',
        'c.name as category_name',
        'u.name as chef_name'
      )
      .leftJoin('categories as c', 'r.category_id', 'c.id')  // nome categoria
      .leftJoin('users as u', 'r.chef_id', 'u.id')           // nome chef
      .where('r.id', id)
      .first();

    if (!recipe) {
      return res.status(404).json({ error: 'Ricetta non trovata' });
    }

    // Ingredienti in ordine (position ASC)
    const ingredients = await db('recipe_ingredients as ri')
      .select('i.id', 'i.name', 'ri.quantity', 'ri.unit', 'ri.position')
      .join('ingredients as i', 'ri.ingredient_id', 'i.id')  // join per nome ingrediente
      .where('ri.recipe_id', id)
      .orderBy('ri.position', 'asc');                        // rispettare l’ordine salvato

    // Recensioni più recenti per prime (include nome autore)
    const reviews = await db('reviews as r')
      .select('r.*', 'u.name as user_name')
      .join('users as u', 'r.user_id', 'u.id')               // autore recensione
      .where('r.recipe_id', id)
      .orderBy('r.created_at', 'desc');                      // recensioni recenti in alto

    recipe.ingredients = ingredients;                        // arricchisce payload
    recipe.reviews = reviews;

    res.json(recipe);
  } catch (error) {
    console.error('Errore nel recupero della ricetta:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// POST /api/recipes
// — Crea una nuova ricetta (richiede ruolo 'chef' o 'admin')
// — Esegue validazioni e usa una transazione per ricetta + ingredienti
router.post('/', async (req, res) => {
  console.log('\n ========== INIZIO CREAZIONE RICETTA ==========');
  console.log(' POST /api/recipes - Creazione ricetta');
  console.log(' Autenticato:', req.isAuthenticated());
  console.log(' Utente completo:', JSON.stringify(req.user, null, 2));
  console.log(' Body completo:', JSON.stringify(req.body, null, 2));

  if (!req.isAuthenticated()) {
    console.log('Non autenticato - STOP');
    return res.status(401).json({ error: 'Non autenticato' });
  }

  if (req.user.role !== 'chef' && req.user.role !== 'admin') {
    console.log('Ruolo non autorizzato:', req.user.role, '- STOP');
    return res.status(403).json({ error: 'Solo chef e admin possono creare ricette' });
  }

  const {
    title,
    description,
    instructions,
    prep_time,
    cook_time,
    difficulty,
    servings,
    category_id,
    image_url,
    ingredients
  } = req.body;

  console.log('Dati estratti:');
  console.log('   - Title:', title);
  console.log('   - Instructions:', instructions?.substring(0, 50) + '...');
  console.log('   - Category ID:', category_id, 'Type:', typeof category_id);
  console.log('   - Ingredients array:', Array.isArray(ingredients));
  console.log('   - Ingredients count:', ingredients?.length);
  console.log('   - Image URL length:', image_url?.length || 0);

  // Validazione campi essenziali
  const validationErrors = [];
  if (!title) validationErrors.push('title mancante');
  if (!instructions) validationErrors.push('instructions mancanti');
  if (!category_id) validationErrors.push('category_id mancante');
  if (!ingredients) validationErrors.push('ingredients mancante');
  if (ingredients && ingredients.length === 0) validationErrors.push('ingredients vuoto');

  if (validationErrors.length > 0) {
    console.log('Validazione fallita:', validationErrors.join(', '));
    return res.status(400).json({
      error: 'Campi obbligatori mancanti',
      details: validationErrors
    });
  }

  console.log('Validazione superata');

  let trx;
  try {
    console.log('Inizio transazione database...');
    trx = await db.transaction();                            // create ricetta+ingredienti 
    console.log('Transazione iniziata');

    // Verifica esistenza categoria
    const categoryExists = await trx('categories').where('id', category_id).first();
    console.log('Categoria esistente:', !!categoryExists, categoryExists);

    if (!categoryExists) {
      await trx.rollback();
      console.log('Categoria non trovata - STOP');
      return res.status(400).json({ error: `Categoria con ID ${category_id} non trovata` });
    }

    // Dati ricetta (default per campi opzionali)
    const recipeData = {
      title,
      description: description || null,
      instructions,
      prep_time: prep_time || 30,
      cook_time: cook_time || 30,
      difficulty: difficulty || 'facile',
      servings: servings || 4,
      image_url: image_url || null,
      category_id,
      chef_id: req.user.id
    };

    console.log('Dati ricetta da inserire:', {
      ...recipeData,
      image_url: image_url ? `[${image_url.length} chars]` : null
    });

    // Inserimento ricetta
    console.log('Inserimento ricetta nel database...');
    const result = await trx('recipes').insert(recipeData);
    const recipeId = result[0];
    console.log('Ricetta inserita con ID:', recipeId);

    // Verifica che ogni ingrediente esista
    console.log('Verifica ingredienti...');
    for (let i = 0; i < ingredients.length; i++) {
      const ing = ingredients[i];
      console.log(`   Ingrediente ${i + 1}:`, ing);

      const ingredientExists = await trx('ingredients').where('id', ing.ingredient_id).first();
      if (!ingredientExists) {
        await trx.rollback();
        console.log(`Ingrediente ${ing.ingredient_id} non trovato - STOP`);
        return res.status(400).json({ error: `Ingrediente con ID ${ing.ingredient_id} non trovato` });
      }
    }

    // Inserisci mapping recipe_ingredients con position sequenziale
    const ingredientInserts = ingredients.map((ing, index) => ({
      recipe_id: recipeId,
      ingredient_id: ing.ingredient_id,
      quantity: ing.quantity,
      unit: ing.unit || 'g',
      position: index
    }));

    console.log('Ingredienti da inserire:', ingredientInserts);
    console.log('Inserimento ingredienti nel database...');
    await trx('recipe_ingredients').insert(ingredientInserts); // INSERT multipla
    console.log('Ingredienti inseriti:', ingredientInserts.length);

    console.log('Commit transazione...');
    await trx.commit();                                      // conferma tutto
    console.log('Transazione committata con successo!');
    console.log('========== FINE CREAZIONE RICETTA ==========\n');

    res.status(201).json({ id: recipeId, message: 'Ricetta creata con successo' });
  } catch (error) {
    console.error('\n❌ ========== ERRORE CREAZIONE RICETTA ==========');
    console.error('Tipo errore:', error.name);
    console.error('Messaggio:', error.message);
    console.error('Stack:', error.stack);
    console.error('Codice SQL:', error.code);
    console.error('❌ ================================================\n');

    if (trx) {
      console.log('Rollback transazione...');
      await trx.rollback();                                   // annulla inserimenti parziali
      console.log('Rollback completato');
    }

    res.status(500).json({
      error: 'Errore nel server',
      details: error.message,
      code: error.code
    });
  }
});

// POST /api/recipes/:id/review
// — Aggiunge una recensione per la ricetta indicata (1..5 stelle, commento facoltativo)
// — Richiede autenticazione ed evita duplicati per lo stesso utente
router.post('/:id/review', async (req, res) => {
  console.log('\n========== POST /api/recipes/:id/review ==========');
  console.log('Autenticato:', req.isAuthenticated());
  console.log('Utente:', req.user);
  console.log('Recipe ID:', req.params.id);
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
    // Blocca doppie recensioni dello stesso utente sulla stessa ricetta
    const existingReview = await db('reviews')
      .where({ recipe_id: id, user_id: req.user.id })
      .first();

    if (existingReview) {
      console.log('❌ Recensione già esistente:', existingReview);
      return res.status(400).json({ error: 'Hai già recensito questa ricetta' });
    }

    const [reviewId] = await db('reviews').insert({
      recipe_id: id,
      user_id: req.user.id,
      rating,
      comment: comment || null,
      created_at: db.fn.now(),     
      updated_at: db.fn.now()
    });

    console.log('✅ Recensione creata con successo', reviewId); // id inserito
    console.log('==========================================\n');

    res.status(201).json({
      message: 'Recensione aggiunta con successo',
      reviewId
    });
  } catch (error) {
    console.error('❌ Errore creazione recensione:', error);
    console.error('Stack:', error.stack);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// PUT /api/recipes/:id
// — Aggiorna una ricetta esistente (proprietario o admin)
// — Sostituisce l’elenco ingredienti se fornito (delete + insert con position)
router.put('/:id', async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: 'Non autenticato' });
  }

  const { id } = req.params;
  const {
    title,
    description,
    instructions,
    prep_time,
    cook_time,
    difficulty,
    servings,
    category_id,
    image_url,
    ingredients
  } = req.body;

  let trx;
  try {
    trx = await db.transaction();                              // evitare stati intermedi incoerenti

    const recipe = await trx('recipes').where('id', id).first();
    if (!recipe) {
      await trx.rollback();
      return res.status(404).json({ error: 'Ricetta non trovata' });
    }

    // Permessi: owner o admin
    if (recipe.chef_id !== req.user.id && req.user.role !== 'admin') {
      await trx.rollback();
      return res.status(403).json({ error: 'Non autorizzato' });
    }

    const updateData = {
      title,
      description: description || null,
      instructions,
      prep_time: prep_time || 30,
      cook_time: cook_time || 30,
      difficulty: difficulty || 'facile',
      servings: servings || 4,
      category_id
    };

    // Se image_url è presente nel body, aggiorna (consentendo null per “rimuovi immagine”)
    if (image_url !== undefined) {
      updateData.image_url = image_url || null;               // null = rimuovi immagine
    }

    await trx('recipes').where('id', id).update(updateData);   // update campi base

    // Rimpiazza gli ingredienti se l’array è fornito
    await trx('recipe_ingredients').where('recipe_id', id).del(); // pulizia vecchi ingredienti

    if (ingredients && ingredients.length > 0) {
      const ingredientInserts = ingredients.map((ing, index) => ({
        recipe_id: id,
        ingredient_id: ing.ingredient_id,
        quantity: ing.quantity,
        unit: ing.unit || 'g',
        position: index
      }));

      await trx('recipe_ingredients').insert(ingredientInserts); // inserisci nuovo set ordinato
    }

    await trx.commit();                                         // conferma modifica
    res.json({ message: 'Ricetta aggiornata con successo' });
  } catch (error) {
    if (trx) await trx.rollback();                              // ripristina tutto
    console.error('❌ Errore aggiornamento ricetta:', error);
    res.status(500).json({ error: 'Errore nel server', details: error.message });
  }
});

// DELETE /api/recipes/:id
// — Elimina una ricetta (proprietario o admin)
router.delete('/:id', async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: 'Non autenticato' });
  }

  const { id } = req.params;

  let trx;
  
  try {
    // Prima verifica permessi SENZA transazione
    const recipe = await db('recipes').where('id', id).first();
    
    if (!recipe) {
      return res.status(404).json({ error: 'Ricetta non trovata' });
    }

    if (recipe.chef_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Non autorizzato' });
    }

    // Ora inizia la transazione per l'eliminazione
    trx = await db.transaction();

    // Elimina ingredienti associati
    await trx('recipe_ingredients').where('recipe_id', id).del();
    console.log('✅ Ingredienti della ricetta eliminati');

    // Elimina recensioni associate
    await trx('reviews').where('recipe_id', id).del();
    console.log('✅ Recensioni della ricetta eliminate');

    // Elimina preferiti associati
    await trx('favorites').where('recipe_id', id).del();
    console.log('✅ Preferiti della ricetta eliminati');

    // Elimina la ricetta
    await trx('recipes').where('id', id).del();
    console.log('✅ Ricetta eliminata');

    // Conferma transazione
    await trx.commit();
    
    res.json({ message: 'Ricetta eliminata con successo' });
  } catch (error) {
    // Annulla transazione in caso di errore
    if (trx) await trx.rollback();
    
    console.error('❌ Errore eliminazione ricetta:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});
// POST /api/recipes/:id/favorite
// — Aggiunge la ricetta ai preferiti dell’utente autenticato
// — Evita duplicati per (user_id, recipe_id)
router.post('/:id/favorite', async (req, res) => {
  console.log('\n========== POST /api/recipes/:id/favorite ==========');
  console.log('Autenticato:', req.isAuthenticated());
  console.log('Utente:', req.user);
  console.log('Ricetta ID:', req.params.id);

  if (!req.isAuthenticated()) {
    console.log('Non autenticato');
    return res.status(401).json({ error: 'Non autenticato' });
  }

  const { id } = req.params;

  try {
    // Evita duplicati (controllo applicativo)
    const existing = await db('favorites')
      .where({ user_id: req.user.id, recipe_id: id })
      .first();

    console.log('Preferito già esistente?', !!existing);
    if (existing) {
      return res.status(409).json({ error: 'Ricetta già nei preferiti', alreadyExists: true });
    }

    await db('favorites').insert({
      user_id: req.user.id,
      recipe_id: id
    });

    console.log('Preferito aggiunto con successo');
    console.log('==========================================\n');

    res.json({ message: 'Ricetta aggiunta ai preferiti' });
  } catch (error) {
    console.error('❌ Errore aggiunta ai preferiti:', error);
    console.error('Stack:', error.stack);
    res.status(500).json({ error: 'Errore del server', details: error.message });
  }
});

// DELETE /api/recipes/:id/favorite
// — Rimuove la ricetta dai preferiti dell’utente autenticato
// — Se non esiste, risponde 404
router.delete('/:id/favorite', async (req, res) => {
  console.log('\n========== DELETE /api/recipes/:id/favorite ==========');
  console.log('Autenticato:', req.isAuthenticated());
  console.log('Utente:', req.user);
  console.log('Ricetta ID:', req.params.id);

  if (!req.isAuthenticated()) {
    console.log('Non autenticato');
    return res.status(401).json({ error: 'Non autenticato' });
  }

  const { id } = req.params;

  try {
    const deleted = await db('favorites')
      .where({
        user_id: req.user.id,
        recipe_id: id
      })
      .del();     

    console.log('Righe eliminate:', deleted);

    if (deleted === 0) {
      console.log('Preferito non trovato');
      return res.status(404).json({ error: 'Preferito non trovato' });
    }

    console.log('Preferito rimosso con successo');
    console.log('==========================================\n');

    res.json({ message: 'Ricetta rimossa dai preferiti' });
  } catch (error) {
    console.error('❌ Errore rimozione dai preferiti:', error);
    console.error('Stack:', error.stack);
    res.status(500).json({ error: 'Errore del server', details: error.message });
  }
});

module.exports = router;
