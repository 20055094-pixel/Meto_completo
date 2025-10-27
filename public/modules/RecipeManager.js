// GestoreRicette
// — Incapsula le chiamate API per ricette/ingredienti/categorie e rende le card
class RecipeManager {
  // Salva riferimenti ai manager e cache locali per filtri
  constructor(authManager) {
    this.authManager = authManager;
    this.categories = [];
    this.ingredients = [];
  }

  // Scarica tutte le categorie e le memorizza
  async loadCategories() {
    console.log('📥 Caricamento categorie...');
    try {
      const res = await fetch('/api/categories');
      this.categories = await res.json();
      console.log('✅ Categorie caricate:', this.categories.length);
      return this.categories;
    } catch (error) {
      console.error('❌ Errore caricamento categorie:', error);
      return [];
    }
  }

  // Recupera l'elenco ingredienti per form e drag&drop
  async loadIngredients() {
    console.log('📥 Caricamento ingredienti...');
    try {
      const res = await fetch('/api/ingredients');
      this.ingredients = await res.json();
      console.log('✅ Ingredienti caricati:', this.ingredients.length);
      return this.ingredients;
    } catch (error) {
      console.error('❌ Errore caricamento ingredienti:', error);
      return [];
    }
  }

  // Chiama l'API delle ricette applicando eventuali filtri
  async loadRecipes(filters = {}) {
    console.log('📥 Caricamento ricette con filtri:', filters);
    
    const params = new URLSearchParams();
    if (filters.category) params.append('category', filters.category);
    if (filters.difficulty) params.append('difficulty', filters.difficulty);
    if (filters.prep_time) params.append('prep_time', filters.prep_time);
    if (filters.search) params.append('search', filters.search);

    const url = `/api/recipes?${params}`;
    console.log('🌐 URL richiesta:', url);
    
    try {
      const res = await fetch(url);
      
      if (!res.ok) {
        console.error('❌ Errore HTTP:', res.status, res.statusText);
        throw new Error(`Errore caricamento ricette: ${res.status}`);
      }
      
      const recipes = await res.json();
      console.log('✅ Ricette ricevute:', recipes.length);
      console.log('Dettaglio ricette:', recipes.map(r => ({ id: r.id, title: r.title })));
      
      return recipes;
    } catch (error) {
      console.error('❌ Errore fetch ricette:', error);
      throw error;
    }
  }

  // Ottiene il dettaglio di una singola ricetta
  async loadRecipe(id) {
    console.log('📥 Caricamento ricetta ID:', id);
    const res = await fetch(`/api/recipes/${id}`);
    if (!res.ok) throw new Error('Ricetta non trovata');
    const recipe = await res.json();
    console.log('✅ Ricetta caricata:', recipe.title);
    return recipe;
  }

  // Invia al server una nuova ricetta con ingredienti
  async createRecipe(recipeData) {
    console.log('📝 Creazione ricetta:', recipeData.title);
    const res = await fetch('/api/recipes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(recipeData)
    });

    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.error || 'Errore creazione ricetta');
    }

    return await res.json();
  }

  // Aggiorna una ricetta esistente identificata da id
  async updateRecipe(id, recipeData) {
    console.log('✏️ Aggiornamento ricetta ID:', id);
    const res = await fetch(`/api/recipes/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(recipeData)
    });

    if (!res.ok) throw new Error('Errore aggiornamento ricetta');
    return await res.json();
  }

  // Elimina definitivamente una ricetta
  async deleteRecipe(id) {
    console.log('🗑️ Eliminazione ricetta ID:', id);
    const res = await fetch(`/api/recipes/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Errore eliminazione ricetta');
    return await res.json();
  }

  // Aggiunge la ricetta ai preferiti dell'utente loggato
  async addToFavorites(recipeId) {
    console.log('❤️ Aggiunta preferito ID:', recipeId);
    const res = await fetch(`/api/recipes/${recipeId}/favorite`, {
      method: 'POST'
    });

    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.error || 'Errore aggiunta preferito');
    }

    return await res.json();
  }

  // Rimuove la ricetta dai preferiti
  async removeFromFavorites(recipeId) {
    console.log('🗑️ Rimozione preferito ID:', recipeId);
    const res = await fetch(`/api/recipes/${recipeId}/favorite`, {
      method: 'DELETE'
    });

    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.error || 'Errore rimozione preferito');
    }

    return await res.json();
  }

  // Invia una recensione composta da voto e commento
  async submitReview(recipeId, rating, comment) {
    console.log('⭐ Invio recensione per ricetta:', recipeId);
    const res = await fetch(`/api/recipes/${recipeId}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating, comment })
    });

    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.error || 'Errore invio recensione');
    }

    return await res.json();
  }

  // Aggiorna una recensione già esistente
  async updateReview(reviewId, rating, comment) {
    const res = await fetch(`/api/reviews/${reviewId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating, comment })
    });

    if (!res.ok) throw new Error('Errore aggiornamento recensione');
    return await res.json();
  }

  // Cancella una recensione definita dall'id
  async deleteReview(reviewId) {
    const res = await fetch(`/api/reviews/${reviewId}`, {
      method: 'DELETE'
    });

    if (!res.ok) throw new Error('Errore eliminazione recensione');
    return await res.json();
  }

  // Costruisce il markup della card ricetta
  renderRecipeCard(recipe) {
    console.log('🎴 Rendering card per:', recipe.title);
    
    const card = document.createElement('div');
    card.className = 'recipe-card';
    card.style.cursor = 'pointer'; 

    card.innerHTML = `
      <img src="${recipe.image_url || this.getPlaceholderImage()}" 
           alt="${recipe.title}"
           onerror="this.src='${this.getPlaceholderImage()}'">
      <div class="recipe-card-content">
        <h3>${recipe.title}</h3>
        <div class="recipe-meta">
          <span>${recipe.category_name || 'Senza categoria'}</span>
          <span>${recipe.prep_time || 0} min</span>
          <span>${recipe.difficulty || 'media'}</span>
        </div>
      </div>
    `;
    
    card.addEventListener('click', () => {
      console.log('👆 Click su ricetta:', recipe.id);
      window.location.hash = `#recipe/${recipe.id}`;
    });
    
    return card;
  }

  // Piccolo SVG grigio usato come immagine di ripiego
  getPlaceholderImage() {
    return 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="400" height="300"%3E%3Crect fill="%23ddd" width="400" height="300"%2F%3E%3C%2Fsvg%3E';
  }

  // Salva lato server il nuovo ordine degli ingredienti (admin)
  async reorderIngredients(recipeId, ingredientIds) {
    console.log('🔄 Riordinamento ingredienti per ricetta:', recipeId);
    console.log('Nuovo ordine:', ingredientIds);
    
    const res = await fetch(`/api/recipes/${recipeId}/ingredients/reorder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ingredientIds })
    });

    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.error || 'Errore riordinamento ingredienti');
    }
    
    const result = await res.json();
    console.log('✅ Ordine salvato:', result);
    return result;
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = RecipeManager;
}
