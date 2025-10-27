// app.js
// — Instradamento semplice per la SPA: legge l'hash e rende i template via UIManager/Dashboard/Admin

class CookBookApp {
  // Prepara le istanze condivise dai vari moduli della SPA
  constructor() {
    this.authManager = new AuthManager();
    this.recipeManager = new RecipeManager(this.authManager);
    this.uiManager = new UIManager(this.authManager, this.recipeManager);
    this.dashboardManager = new DashboardManager(this.authManager, this.recipeManager);
    this.adminManager = new AdminManager(this.authManager);
  }

  // Avvia i controlli di autenticazione e il routing iniziale
  async init() {
    console.log('🍳 CookBook App - Inizializzazione...');
    
    // Controlla se esiste già una sessione server-side
    await this.authManager.checkAuth();

    // Avvia la gestione della navigazione client-side
    this.setupNavigation();

    // Elabora subito la rotta corrente (hash iniziale)
    this.handleRoute();

    console.log('✅ App inizializzata!');
  }

  // Gestisce click sui link con data-route e le variazioni dell'hash
  setupNavigation() {
    // Cattura i click sui link con data-route per usare l'hash
    document.addEventListener('click', (e) => {
      if (e.target.matches('[data-route]')) {
        e.preventDefault();
        const route = e.target.getAttribute('data-route');
        window.location.hash = `#${route}`;
      }
    });

    // Riassegna il contenuto quando cambia l'hash della URL
    window.addEventListener('hashchange', () => {
      this.handleRoute();
    });
  }

  // Instradatore principale basato sull'hash della URL
  async handleRoute() {
    const hash = window.location.hash.slice(1) || 'home';
    const [route, ...params] = hash.split('/');

    console.log('📍 Route:', route, 'Params:', params);

    this.uiManager.showLoading();

    try {
      let content;
      let isDashboard = false;
      let isLogin = false;
      let isRecipeForm = false;
      let isAdminCategories = false; 
      let isAdminIngredients = false; 

      switch (route) {
        case 'home':
          content = await this.uiManager.renderHome();
          break;

        case 'recipes':
          content = await this.uiManager.renderRecipes();
          break;

        case 'recipe':
          if (params[0]) {
            content = await this.uiManager.renderRecipeDetail(params[0]);
          }
          break;

        case 'add-recipe':
          content = await this.renderRecipeForm(null);
          isRecipeForm = true;
          break;
          
        case 'edit-recipe':
          content = await this.renderRecipeForm(params[0]);
          isRecipeForm = true;
          break;

        case 'login':
          content = this.authManager.renderLoginPage();
          isLogin = true;
          break;

        case 'dashboard':
          content = await this.dashboardManager.renderDashboard();
          isDashboard = true;
          break;

        case 'admin-categories':
          content = await this.adminManager.renderCategories();
          isAdminCategories = true; 
          break;

        case 'admin-ingredients':
          content = await this.adminManager.renderIngredients();
          isAdminIngredients = true; 
          break;

        default:
          content = await this.uiManager.renderHome();
      }

      this.uiManager.renderContent(content);
      
      // Configura i listener specifici per ogni pagina DOPO il render
      if (isDashboard) {
        const user = this.authManager.getCurrentUser();
        if (user) {
          setTimeout(() => {
            this.dashboardManager.setupDashboardActions(user);
          }, 50);
        }
      }
      
      if (isLogin) {
        setTimeout(() => {
          this.authManager.setupLoginListeners();
        }, 50);
      }
      
      if (isRecipeForm) {
        setTimeout(() => {
          this.setupRecipeFormListeners(params[0] || null);
        }, 50);
      }
      
      // Configura la pagina categorie admin dopo il render
      if (isAdminCategories) {
        setTimeout(() => {
          this.adminManager.setupCategoriesListeners();
        }, 50);
      }
      
      // Configura la pagina ingredienti admin dopo il render
      if (isAdminIngredients) {
        setTimeout(() => {
          this.adminManager.setupIngredientsListeners();
        }, 50);
      }
      
    } catch (error) {
      console.error('❌ Errore routing:', error);
      document.getElementById('app').innerHTML = `<p>Errore: ${error.message}</p>`;
    }
  }

  // Restituisce il template del form ricetta precompilato se serve
  async renderRecipeForm(recipeId = null) {
    console.log('📝 Rendering form ricetta, ID:', recipeId);
    
    if (!this.authManager.isAuthenticated()) {
      window.location.hash = '#login';
      return document.createDocumentFragment();
    }

    const user = this.authManager.getCurrentUser();
    if (user.role !== 'chef' && user.role !== 'admin') {
      notify.error('Solo chef e admin possono creare ricette');
      window.location.hash = '#recipes';
      return document.createDocumentFragment();
    }

    const template = document.getElementById('recipe-form-template');
    const content = template.content.cloneNode(true);

    // Carica le categorie per popolare la select
    await this.recipeManager.loadCategories();
    const categorySelect = content.getElementById('category');
    this.recipeManager.categories.forEach(cat => {
      const option = document.createElement('option');
      option.value = cat.id;
      option.textContent = cat.name;
      categorySelect.appendChild(option);
    });

    // Recupera gli ingredienti disponibili
    await this.recipeManager.loadIngredients();

    // Configura la gestione ingredienti direttamente nel template
    this.setupIngredientsManagementInTemplate(content);

    // Precompila i campi se si sta modificando una ricetta
    if (recipeId) {
      content.getElementById('form-title').textContent = 'Modifica Ricetta';
      await this.loadRecipeForEdit(content, recipeId);
    }

    console.log('✅ Form template preparato (senza listener)');
    
    return content;
  }

  // Inserisce la prima riga ingredienti dentro al template clonato
  setupIngredientsManagementInTemplate(content) {
    const container = content.getElementById('ingredients-container');
    
    // Aggiungi la prima riga direttamente nel template
    const row = this.createIngredientRow();
    container.appendChild(row);
  }

  // Crea la singola riga con select ingrediente, quantità e unità
  createIngredientRow() {
    const row = document.createElement('div');
    row.className = 'ingredient-row';
    row.innerHTML = `
      <select class="ingredient-select" required>
        <option value="">Seleziona ingrediente</option>
        ${this.recipeManager.ingredients.map(ing => 
          `<option value="${ing.id}">${ing.name}</option>`
        ).join('')}
      </select>
      <input type="number" class="ingredient-quantity" placeholder="Quantità" required min="0" step="0.01">
      <select class="ingredient-unit" required>
        <option value="g">g</option>
        <option value="kg">kg</option>
        <option value="ml">ml</option>
        <option value="l">l</option>
        <option value="cucchiaio">cucchiaio</option>
        <option value="cucchiaino">cucchiaino</option>
        <option value="q.b.">q.b.</option>
      </select>
      <button type="button" class="btn-danger remove-ingredient">❌</button>
    `;

    row.querySelector('.remove-ingredient').addEventListener('click', () => {
      row.remove();
    });

    return row;
  }

  // Registra gli handler del form una volta che è stato montato nel DOM
  setupRecipeFormListeners(recipeId) {
    console.log('🎯 Setup listener form ricetta, ID:', recipeId);
    
    // Anteprima immagine scelta dal file input
    const imageInput = document.getElementById('recipe-image');
    const imagePreview = document.getElementById('image-preview');
    const previewImg = document.getElementById('preview-img');

    if (imageInput) {
      console.log('✅ Image input trovato');
      imageInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
          console.log('📷 File immagine selezionato:', file.name);
          const reader = new FileReader();
          reader.onload = (e) => {
            previewImg.src = e.target.result;
            imagePreview.style.display = 'block';
          };
          reader.readAsDataURL(file);
        }
      });
    }

    // Pulsante per aggiungere una nuova riga di ingredienti
    const addIngredientBtn = document.getElementById('add-ingredient');
    if (addIngredientBtn) {
      console.log('✅ Bottone aggiungi ingrediente trovato');
      addIngredientBtn.addEventListener('click', () => {
        console.log('➕ Aggiunta nuova riga ingrediente');
        const container = document.getElementById('ingredients-container');
        const row = this.createIngredientRow();
        container.appendChild(row);
      });
    } else {
      console.error('❌ Bottone add-ingredient NON trovato!');
    }

    // Invio del form per creare/aggiornare la ricetta
    const recipeForm = document.getElementById('recipe-form');
    if (recipeForm) {
      console.log('✅ Form ricetta trovato');
      recipeForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        console.log('📤 Submit form ricetta');
        await this.saveRecipe(recipeId);
      });
    } else {
      console.error('❌ Form ricetta NON trovato!');
    }

    // Pulsante per annullare la compilazione
    const cancelBtn = document.getElementById('cancel-form');
    if (cancelBtn) {
      console.log('✅ Bottone annulla trovato');
      cancelBtn.addEventListener('click', () => {
        console.log('❌ Annullamento form');
        window.history.back();
      });
    }
    
    console.log('✅ Listener form configurati');
  }

  // Popola il form con i dati esistenti quando si modifica una ricetta
  async loadRecipeForEdit(content, recipeId) {
    try {
      const recipe = await this.recipeManager.loadRecipe(recipeId);

      content.getElementById('title').value = recipe.title;
      content.getElementById('description').value = recipe.description || '';
      content.getElementById('category').value = recipe.category_id;
      content.getElementById('difficulty').value = recipe.difficulty;
      content.getElementById('prep-time').value = recipe.prep_time;
      content.getElementById('cook-time').value = recipe.cook_time;
      content.getElementById('servings').value = recipe.servings;
      content.getElementById('instructions').value = recipe.instructions;

      if (recipe.image_url) {
        content.getElementById('preview-img').src = recipe.image_url;
        content.getElementById('image-preview').style.display = 'block';
      }

      // Ripristina tutte le righe ingredienti con i dati salvati
      const container = content.getElementById('ingredients-container');
      container.innerHTML = '';
      
      recipe.ingredients.forEach(ing => {
        const row = document.createElement('div');
        row.className = 'ingredient-row';
        row.innerHTML = `
          <select class="ingredient-select" required>
            ${this.recipeManager.ingredients.map(i => 
              `<option value="${i.id}" ${i.id === ing.id ? 'selected' : ''}>${i.name}</option>`
            ).join('')}
          </select>
          <input type="number" class="ingredient-quantity" value="${ing.quantity}" required min="0" step="0.01">
          <select class="ingredient-unit" required>
            <option value="g" ${ing.unit === 'g' ? 'selected' : ''}>g</option>
            <option value="kg" ${ing.unit === 'kg' ? 'selected' : ''}>kg</option>
            <option value="ml" ${ing.unit === 'ml' ? 'selected' : ''}>ml</option>
            <option value="l" ${ing.unit === 'l' ? 'selected' : ''}>l</option>
            <option value="cucchiaio" ${ing.unit === 'cucchiaio' ? 'selected' : ''}>cucchiaio</option>
            <option value="cucchiaino" ${ing.unit === 'cucchiaino' ? 'selected' : ''}>cucchiaino</option>
            <option value="q.b." ${ing.unit === 'q.b.' ? 'selected' : ''}>q.b.</option>
          </select>
          <button type="button" class="btn-danger remove-ingredient">❌</button>
        `;

        row.querySelector('.remove-ingredient').addEventListener('click', () => {
          row.remove();
        });

        container.appendChild(row);
      });

    } catch (error) {
      notify.error('Errore caricamento ricetta: ' + error.message);
      window.location.hash = '#recipes';
    }
  }

  // Raccoglie i dati dal form e chiama le API di creazione/aggiornamento
  async saveRecipe(recipeId = null) {
    console.log('💾 Salvataggio ricetta, ID:', recipeId);
    
    // Cerca elementi nel DOM renderizzato
    const formData = {
      title: document.getElementById('title').value,
      description: document.getElementById('description').value,
      category_id: parseInt(document.getElementById('category').value),
      difficulty: document.getElementById('difficulty').value,
      prep_time: parseInt(document.getElementById('prep-time').value),
      cook_time: parseInt(document.getElementById('cook-time').value),
      servings: parseInt(document.getElementById('servings').value),
      instructions: document.getElementById('instructions').value
    };

    console.log('📋 Dati form:', formData);

    // Gestione dell'immagine (base64 dalla preview oppure esistente)
    const previewImg = document.getElementById('preview-img');
    if (previewImg && previewImg.src && previewImg.src.startsWith('data:')) {
      formData.image_url = previewImg.src;
      console.log('🖼️ Immagine inclusa (base64)');
    } else if (recipeId) {
      const recipe = await this.recipeManager.loadRecipe(recipeId);
      formData.image_url = recipe.image_url;
      console.log('🖼️ Mantenuta immagine esistente');
    }

    // Serializza le righe ingrediente visibili nel form
    const ingredientRows = document.querySelectorAll('.ingredient-row');
    formData.ingredients = [];
    
    console.log('🥕 Righe ingredienti trovate:', ingredientRows.length);
    
    ingredientRows.forEach((row, index) => {
      const ingredient_id = parseInt(row.querySelector('.ingredient-select').value);
      const quantity = parseFloat(row.querySelector('.ingredient-quantity').value);
      const unit = row.querySelector('.ingredient-unit').value;

      console.log(`  Ingrediente ${index + 1}:`, { ingredient_id, quantity, unit });

      if (ingredient_id && quantity) {
        formData.ingredients.push({ ingredient_id, quantity, unit });
      }
    });

    if (formData.ingredients.length === 0) {
      console.error('❌ Nessun ingrediente valido');
      notify.warning('Aggiungi almeno un ingrediente');
      return;
    }

    console.log('✅ Ingredienti validi:', formData.ingredients.length);

    try {
      if (recipeId) {
        console.log('✏️ Aggiornamento ricetta...');
        await this.recipeManager.updateRecipe(recipeId, formData);
        notify.success('Ricetta aggiornata con successo!');
      } else {
        console.log('➕ Creazione nuova ricetta...');
        await this.recipeManager.createRecipe(formData);
        notify.success('Ricetta creata con successo!');
      }

      console.log('✅ Operazione completata, redirect a #recipes');
      window.location.hash = '#recipes';
    } catch (error) {
      console.error('❌ Errore salvataggio:', error);
      notify.error('Errore: ' + error.message);
    }
  }
}

// Avvio dell'app una volta che il DOM è pronto
document.addEventListener('DOMContentLoaded', () => {
  const app = new CookBookApp();
  app.init();
});
