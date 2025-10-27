// database/db.js
// — Configurazione Knex + SQLite (file ricette.db)
// — Espone l'istanza `db` per le query e `initDatabase()` per piccole migrazioni
const knex = require('knex');
const path = require('path');

const db = knex({
  client: 'sqlite3',
  connection: {
    filename: process.env.DB_PATH || path.join(__dirname, 'ricette.db')
  },
  useNullAsDefault: true
});

// Migrazione leggera: assicura la colonna `position` per l'ordinamento ingredienti
async function ensurePositionColumn() {
  try {
    const hasPosition = await db.schema.hasColumn('recipe_ingredients', 'position');
    if (hasPosition) return;

    console.log('📝 Aggiunta colonna position...');
    await db.schema.alterTable('recipe_ingredients', (table) => {
      table.integer('position').defaultTo(0);
    });

    console.log('✅ Colonna position aggiunta!');
    console.log('🔄 Inizializzazione posizioni...');
    const recipes = await db('recipes').select('id');

    for (const recipe of recipes) {
      const ingredients = await db('recipe_ingredients')
        .where('recipe_id', recipe.id)
        .select('ingredient_id')
        .orderBy('ingredient_id');

      for (let i = 0; i < ingredients.length; i++) {
        await db('recipe_ingredients')
          .where({ recipe_id: recipe.id, ingredient_id: ingredients[i].ingredient_id })
          .update({ position: i });
      }
    }

    console.log('✅ Posizioni inizializzate per', recipes.length, 'ricette!');
  } catch (error) {
    console.error('❌ Errore durante la migrazione:', error);
  }
}

// Entry point richiamato all'avvio per assicurare la colonna position
async function initDatabase() {
  await ensurePositionColumn();
  return true;
}

module.exports = db;
module.exports.initDatabase = initDatabase;
