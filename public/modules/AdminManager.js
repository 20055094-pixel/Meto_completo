// GestoreAdmin
// — Pagine di amministrazione per categorie e ingredienti (operazioni CRUD e interfaccia)
class AdminManager {
  // Riceve l'AuthManager per verificare i privilegi
  constructor(authManager) {
    this.authManager = authManager;
  }

  // Verifica che l'utente corrente sia un admin
  checkAdminAccess() {
    const user = this.authManager.getCurrentUser();
    if (!user || user.role !== 'admin') {
      notify.error('Accesso negato: solo amministratori');
      window.location.hash = '#home';
      return false;
    }
    return true;
  }

  // Ritorna il template della pagina categorie se l'utente è admin
  async renderCategories() {
    if (!this.checkAdminAccess()) return document.createDocumentFragment();

    const template = document.getElementById('admin-categories-template');
    const content = template.content.cloneNode(true);

    
    return content;
  }

  // Collega i pulsanti della pagina categorie (form, lista, ecc.)
  setupCategoriesListeners() {
    console.log('🎯 Setup categories listeners...');
    
    const addCategoryBtn = document.getElementById('add-category-btn');
    if (addCategoryBtn) {
      console.log('✅ Bottone aggiungi categoria trovato');
      addCategoryBtn.addEventListener('click', () => {
        console.log('➕ Click su aggiungi categoria');
        this.showCategoryForm();
      });
    } else {
      console.error('❌ Bottone add-category-btn NON trovato!');
    }

    const categoryForm = document.getElementById('category-form-element');
    if (categoryForm) {
      console.log('✅ Form categoria trovato');
      categoryForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        console.log('📤 Submit form categoria');
        await this.saveCategory();
      });
    }

    const cancelBtn = document.getElementById('cancel-category');
    if (cancelBtn) {
      console.log('✅ Bottone annulla categoria trovato');
      cancelBtn.addEventListener('click', () => {
        console.log('❌ Annullamento form categoria');
        this.hideCategoryForm();
      });
    }
    
    this.loadCategoriesList();
    
    console.log('✅ Categories listeners configurati');
  }

  // Mostra il form popolato per creare o modificare una categoria
  showCategoryForm(category = null) {
    console.log('📝 Mostra form categoria, edit:', !!category);
    
    const form = document.getElementById('category-form');
    const title = document.getElementById('category-form-title');
    const nameInput = document.getElementById('category-name');
    const idInput = document.getElementById('category-id');

    if (!form || !title || !nameInput || !idInput) {
      console.error('❌ Elementi form categoria non trovati!');
      return;
    }

    form.style.display = 'block';
    
    if (category) {
      title.textContent = 'Modifica Categoria';
      nameInput.value = category.name;
      idInput.value = category.id;
    } else {
      title.textContent = 'Nuova Categoria';
      nameInput.value = '';
      idInput.value = '';
    }

    nameInput.focus();
  }

  // Nasconde e resetta il form categoria
  hideCategoryForm() {
    const form = document.getElementById('category-form');
    const formElement = document.getElementById('category-form-element');
    
    if (form) form.style.display = 'none';
    if (formElement) formElement.reset();
  }

  // Crea o aggiorna una categoria via API
  async saveCategory() {
    const id = document.getElementById('category-id').value;
    const name = document.getElementById('category-name').value;

    if (!name.trim()) {
      notify.warning('Nome obbligatorio');
      return;
    }

    try {
      const url = id ? `/api/categories/${id}` : '/api/categories';
      const method = id ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() })
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error);
      }

      notify.success(id ? 'Categoria aggiornata!' : 'Categoria creata!');
      this.hideCategoryForm();
      await this.loadCategoriesList();
    } catch (error) {
      notify.error(error.message);
    }
  }

  // Rende tutte le categorie disponibili popolando la lista admin
  async loadCategoriesList() {
    // Cerca nel DOM renderizzato, non nel template
    const list = document.getElementById('categories-list');
    if (!list) {
      console.error('❌ Element categories-list non trovato nel DOM!');
      return;
    }
    
    console.log('📥 Caricamento categorie...');
    list.innerHTML = '<p>Caricamento...</p>';

    try {
      const res = await fetch('/api/categories');
      const categories = await res.json();
      
      console.log('✅ Categorie ricevute:', categories.length);
      
      list.innerHTML = '';
      
      if (categories.length === 0) {
        list.innerHTML = '<p>Nessuna categoria</p>';
        return;
      }

      categories.forEach(cat => {
        const card = document.createElement('div');
        card.className = 'admin-card';
        card.innerHTML = `
          <div>
            <h3>${cat.name}</h3>
          </div>
          <div class="admin-card-actions">
            <button class="btn-warning edit-cat" data-id="${cat.id}">Modifica</button>
            <button class="btn-danger delete-cat" data-id="${cat.id}">Elimina</button>
          </div>
        `;

        card.querySelector('.edit-cat').addEventListener('click', () => {
          this.showCategoryForm(cat);
        });

        card.querySelector('.delete-cat').addEventListener('click', async () => {
          notify.confirm(`Eliminare "${cat.name}"?`, async () => {
            await this.deleteCategory(cat.id);
            await this.loadCategoriesList();
          });
        });

        list.appendChild(card);
      });
      
      console.log('✅ Categorie renderizzate nel DOM');
    } catch (error) {
      console.error('❌ Errore caricamento categorie:', error);
      list.innerHTML = `<p>Errore: ${error.message}</p>`;
    }
  }

  // Elimina una categoria previa conferma
  async deleteCategory(id) {
    try {
      const res = await fetch(`/api/categories/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error);
      }
      notify.success('Categoria eliminata!');
    } catch (error) {
      notify.error(error.message);
    }
  }

  // Ritorna il template della pagina ingredienti se l'utente è admin
  async renderIngredients() {
    if (!this.checkAdminAccess()) return document.createDocumentFragment();

    const template = document.getElementById('admin-ingredients-template');
    const content = template.content.cloneNode(true);

    return content;
  }

  // Collega i pulsanti della pagina ingredienti (form, lista, ecc.)
  setupIngredientsListeners() {
    console.log('🎯 Setup ingredients listeners...');
    
    const addIngredientBtn = document.getElementById('add-ingredient-btn');
    if (addIngredientBtn) {
      console.log('✅ Bottone aggiungi ingrediente trovato');
      addIngredientBtn.addEventListener('click', () => {
        console.log('➕ Click su aggiungi ingrediente');
        this.showIngredientForm();
      });
    } else {
      console.error('❌ Bottone add-ingredient-btn NON trovato!');
    }

    const ingredientForm = document.getElementById('ingredient-form-element');
    if (ingredientForm) {
      console.log('✅ Form ingrediente trovato');
      ingredientForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        console.log('📤 Submit form ingrediente');
        await this.saveIngredient();
      });
    }

    const cancelBtn = document.getElementById('cancel-ingredient');
    if (cancelBtn) {
      console.log('✅ Bottone annulla ingrediente trovato');
      cancelBtn.addEventListener('click', () => {
        console.log('❌ Annullamento form ingrediente');
        this.hideIngredientForm();
      });
    }
    
    this.loadIngredientsList();
    
    console.log('✅ Ingredients listeners configurati');
  }

  // Mostra il form ingrediente già compilato se si sta modificando
  showIngredientForm(ingredient = null) {
    console.log('📝 Mostra form ingrediente, edit:', !!ingredient);
    
    const form = document.getElementById('ingredient-form');
    const title = document.getElementById('ingredient-form-title');
    const nameInput = document.getElementById('ingredient-name');
    const idInput = document.getElementById('ingredient-id');

    if (!form || !title || !nameInput || !idInput) {
      console.error('❌ Elementi form ingrediente non trovati!');
      return;
    }

    form.style.display = 'block';
    
    if (ingredient) {
      title.textContent = 'Modifica Ingrediente';
      nameInput.value = ingredient.name;
      idInput.value = ingredient.id;
    } else {
      title.textContent = 'Nuovo Ingrediente';
      nameInput.value = '';
      idInput.value = '';
    }

    nameInput.focus();
  }

  // Chiude e resetta il form ingrediente
  hideIngredientForm() {
    const form = document.getElementById('ingredient-form');
    const formElement = document.getElementById('ingredient-form-element');
    
    if (form) form.style.display = 'none';
    if (formElement) formElement.reset();
  }

  // Crea o aggiorna un ingrediente via API
  async saveIngredient() {
    const id = document.getElementById('ingredient-id').value;
    const name = document.getElementById('ingredient-name').value;

    if (!name.trim()) {
      notify.warning('Nome obbligatorio');
      return;
    }

    try {
      const url = id ? `/api/ingredients/${id}` : '/api/ingredients';
      const method = id ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() })
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error);
      }

      notify.success(id ? 'Ingrediente aggiornato!' : 'Ingrediente creato!');
      this.hideIngredientForm();
      await this.loadIngredientsList();
    } catch (error) {
      notify.error(error.message);
    }
  }

  // Popola la lista ingredienti lato admin leggendo dal server
  async loadIngredientsList() {
    const list = document.getElementById('ingredients-list');
    if (!list) {
      console.error('❌ Element ingredients-list non trovato nel DOM!');
      return;
    }
    
    console.log('📥 Caricamento ingredienti...');
    list.innerHTML = '<p>Caricamento...</p>';

    try {
      const res = await fetch('/api/ingredients');
      const ingredients = await res.json();
      
      console.log('✅ Ingredienti ricevuti:', ingredients.length);
      
      list.innerHTML = '';
      
      if (ingredients.length === 0) {
        list.innerHTML = '<p>Nessun ingrediente</p>';
        return;
      }

      ingredients.forEach(ing => {
        const card = document.createElement('div');
        card.className = 'admin-card';
        card.innerHTML = `
          <div>
            <h3>${ing.name}</h3>
          </div>
          <div class="admin-card-actions">
            <button class="btn-warning edit-ing" data-id="${ing.id}">Modifica</button>
            <button class="btn-danger delete-ing" data-id="${ing.id}">Elimina</button>
          </div>
        `;

        card.querySelector('.edit-ing').addEventListener('click', () => {
          this.showIngredientForm(ing);
        });

        card.querySelector('.delete-ing').addEventListener('click', async () => {
          notify.confirm(`Eliminare "${ing.name}"?`, async () => {
            await this.deleteIngredient(ing.id);
            await this.loadIngredientsList();
          });
        });

        list.appendChild(card);
      });
      
      console.log('✅ Ingredienti renderizzati nel DOM');
    } catch (error) {
      console.error('❌ Errore caricamento ingredienti:', error);
      list.innerHTML = `<p>Errore: ${error.message}</p>`;
    }
  }

  // Rimuove un ingrediente selezionato
  async deleteIngredient(id) {
    try {
      const res = await fetch(`/api/ingredients/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error);
      }
      notify.success('Ingrediente eliminato!');
    } catch (error) {
      notify.error(error.message);
    }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = AdminManager;
}
