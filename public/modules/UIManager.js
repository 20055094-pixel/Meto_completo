// GestoreUI
// — Gestisce le viste pubbliche: home, elenco ricette, dettaglio e riordino ingredienti
class UIManager {
    // Salva i manager per poter interrogare API e stato auth
    constructor(authManager, recipeManager) {
        this.authManager = authManager;
        this.recipeManager = recipeManager;
    }

    // Renderizza la home prendendo alcune ricette in evidenza
    async renderHome() {
        const template = document.getElementById('home-template');
        const content = template.content.cloneNode(true);

        const grid = content.getElementById('featured-recipes-grid');
        const recipes = await this.recipeManager.loadRecipes();

        recipes.forEach(recipe => {
            grid.appendChild(this.recipeManager.renderRecipeCard(recipe));
        });

        return content;
    }

    // Disegna la pagina elenco ricette con filtri client-side
    async renderRecipes() {
        console.log('🎨 Rendering pagina ricette...');
        const template = document.getElementById('recipes-template');
        const content = template.content.cloneNode(true);

        const categoryFilter = content.querySelector('#category-filter');
        const difficultyFilter = content.querySelector('#difficulty-filter');
        const prepTimeFilter = content.querySelector('#prep-time-filter');
        const searchFilter = content.querySelector('#search-filter');
        const recipesGrid = content.querySelector('#recipes-grid');

        // Carica le categorie per alimentare il filtro
        await this.recipeManager.loadCategories();
        if (categoryFilter) {
            this.recipeManager.categories.forEach(cat => {
                const option = document.createElement('option');
                option.value = cat.id;
                option.textContent = cat.name;
                categoryFilter.appendChild(option);
            });
            console.log('✅ Categorie aggiunte al filtro:', this.recipeManager.categories.length);
        } else {
            console.warn('⚠️ Impossibile trovare il filtro categoria nel template');
        }

        // Mostra il pulsante di aggiunta ricetta a chef e admin
        const user = this.authManager.getCurrentUser();
        if (user && (user.role === 'chef' || user.role === 'admin')) {
            const authActions = content.querySelector('#authenticated-actions');
            const addRecipeBtn = content.querySelector('#add-recipe-btn');
            if (authActions) authActions.style.display = 'block';
            addRecipeBtn?.addEventListener('click', () => {
                window.location.hash = '#add-recipe';
            });
        }

        const readFilters = () => ({
            category: categoryFilter ? categoryFilter.value : '',
            difficulty: difficultyFilter ? difficultyFilter.value : '',
            prep_time: prepTimeFilter ? prepTimeFilter.value : '',
            search: searchFilter ? searchFilter.value.trim() : ''
        });

        const applyFilters = async () => {
            if (!recipesGrid) {
                console.error('❌ Grid non trovata nel template per il rendering delle ricette');
                return;
            }

            const filters = readFilters();
            console.log('🔍 === INIZIO APPLY FILTERS ===', filters);
            recipesGrid.innerHTML = '<p style="text-align: center; padding: 2rem;">⏳ Caricamento ricette...</p>';

            try {
                const recipes = await this.recipeManager.loadRecipes(filters);
                recipesGrid.innerHTML = '';

                if (recipes.length === 0) {
                    recipesGrid.innerHTML = '<p style="text-align: center; padding: 2rem; color: #666;">Nessuna ricetta trovata</p>';
                } else {
                    recipes.forEach((recipe, index) => {
                        console.log(`  ${index + 1}. Rendering card: ${recipe.title}`);
                        const card = this.recipeManager.renderRecipeCard(recipe);
                        recipesGrid.appendChild(card);
                    });
                    console.log('✅ Tutte le card renderizzate!');
                }
            } catch (error) {
                console.error('❌ Errore caricamento ricette:', error);
                recipesGrid.innerHTML = `<p style="text-align: center; padding: 2rem; color: #dc3545;">Errore: ${error.message}</p>`;
            }

            console.log('🔍 === FINE APPLY FILTERS ===');
        };

        // Tasto invio sulla barra di ricerca
        if (searchFilter) {
            searchFilter.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    console.log('⌨️ Invio premuto sulla barra di ricerca');
                    e.preventDefault(); // Previene il submit del form se esiste
                    applyFilters();
                }
            });
        }

        content.querySelector('#apply-filters')?.addEventListener('click', () => {
            console.log('👆 Click su Applica Filtri');
            applyFilters();
        });

        content.querySelector('#clear-filters')?.addEventListener('click', () => {
            console.log('👆 Click su Cancella Filtri');
            if (categoryFilter) categoryFilter.value = '';
            if (difficultyFilter) difficultyFilter.value = '';
            if (prepTimeFilter) prepTimeFilter.value = '';
            if (searchFilter) searchFilter.value = '';
            applyFilters();
        });

        await applyFilters();

        return content;
    }

    // Mostra il dettaglio di una ricetta, ingredienti e recensioni
    async renderRecipeDetail(id) {
        const template = document.getElementById('recipe-detail-template');
        const content = template.content.cloneNode(true);

        try {
            const recipe = await this.recipeManager.loadRecipe(id);

            // Fill recipe data
            content.getElementById('recipe-title').textContent = recipe.title;
            content.getElementById('recipe-description').textContent = recipe.description || '';
            content.getElementById('recipe-chef').textContent = `${recipe.chef_name || 'Chef'}`;
            content.getElementById('recipe-category').textContent = recipe.category_name || 'Categoria';
            content.getElementById('recipe-difficulty').textContent = `${recipe.difficulty || 'media'}`;
            content.getElementById('recipe-image').src = recipe.image_url || this.recipeManager.getPlaceholderImage();
            content.getElementById('prep-time').textContent = recipe.prep_time || 0;
            content.getElementById('cook-time').textContent = recipe.cook_time || 0;
            content.getElementById('servings').textContent = recipe.servings || 0;
            content.getElementById('instructions').innerHTML = recipe.instructions.replace(/\n/g, '<br>');

            // Ingredienti
            const ingredientsList = content.getElementById('ingredients-list');
            const user = this.authManager.getCurrentUser();
            const isAdmin = user?.role === 'admin';

            recipe.ingredients.forEach(ing => {
                const div = document.createElement('div');
                div.className = 'ingredient-item';
                div.textContent = `${ing.quantity} ${ing.unit} ${ing.name}`; 

                if (isAdmin) {
                    div.draggable = true;
                    div.dataset.ingredientId = ing.id;
                    div.style.cursor = 'move';

                    this.setupDragAndDrop(div, ingredientsList, recipe.id);
                } else {
                    div.style.cursor = 'default';
                }

                ingredientsList.appendChild(div);
            });

            if (isAdmin) {
                const adminHint = document.createElement('p');
                adminHint.style.color = '#667eea';
                adminHint.style.fontSize = '0.9rem';
                adminHint.style.marginTop = '1rem';
                adminHint.style.fontStyle = 'italic';
                adminHint.innerHTML = '<strong>Admin:</strong> Trascina gli ingredienti per riordinarli';
                ingredientsList.parentElement.appendChild(adminHint);
            }

            // Reviews
            this.renderReviews(content, recipe);

            // Actions
            if (this.authManager.isAuthenticated()) {
                content.getElementById('favorite-btn').style.display = 'block';
                content.getElementById('favorite-btn').addEventListener('click', async () => {
                    try {
                        await this.recipeManager.addToFavorites(recipe.id);
                        notify.success('Ricetta aggiunta ai preferiti!');
                    } catch (error) {
                        notify.error(error.message);
                    }
                });

                content.getElementById('add-review').style.display = 'block';
                this.setupReviewForm(content, recipe.id);
            }

            if (user && (recipe.chef_id === user.id || user.role === 'admin')) {
                content.getElementById('recipe-owner-actions').style.display = 'flex';
                content.getElementById('edit-recipe-btn').addEventListener('click', () => {
                    window.location.hash = `#edit-recipe/${recipe.id}`;
                });
                content.getElementById('delete-recipe-btn').addEventListener('click', async () => { 
                    notify.confirm('Sei sicuro di voler eliminare questa ricetta?', async () => {
                        try {
                            await this.recipeManager.deleteRecipe(recipe.id);
                            notify.success('Ricetta eliminata con successo!');
                            window.location.hash = '#recipes';
                        } catch (error) {
                            notify.error('Errore eliminazione: ' + error.message);
                        }
                    });
                });
            }

        } catch (error) {
            content.innerHTML = `<p>Errore: ${error.message}</p>`;
        }

        return content;
    }

    // Abilita il drag&drop sugli ingredienti per gli admin
    setupDragAndDrop(item, container, recipeId) {
        console.log('🎯 Setup drag&drop per ingrediente:', item.dataset.ingredientId);

        item.addEventListener('dragstart', (e) => {
            console.log('🚀 Drag start:', item.textContent);
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/html', item.innerHTML);
            item.classList.add('dragging');
        });

        item.addEventListener('dragend', () => {
            console.log('🛑 Drag end');
            item.classList.remove('dragging');
            container.querySelectorAll('.ingredient-item').forEach(i => {
                i.classList.remove('drag-over');
            });
        });

        item.addEventListener('dragover', (e) => {
            e.preventDefault();
            const dragging = container.querySelector('.dragging');
            if (dragging && dragging !== item) {
                item.classList.add('drag-over');
            }
        });

        item.addEventListener('dragleave', () => {
            item.classList.remove('drag-over');
        });

        item.addEventListener('drop', async (e) => {
            e.preventDefault();
            const dragging = container.querySelector('.dragging');

            if (dragging && dragging !== item) {
                console.log('📦 Drop - Riordinamento...');

                const allItems = [...container.querySelectorAll('.ingredient-item[draggable="true"]')];
                const dragIndex = allItems.indexOf(dragging);
                const dropIndex = allItems.indexOf(item);

                console.log('Spostamento da posizione', dragIndex, 'a', dropIndex);

                if (dragIndex < dropIndex) {
                    item.parentNode.insertBefore(dragging, item.nextSibling);
                } else {
                    item.parentNode.insertBefore(dragging, item);
                }

                const newOrder = [...container.querySelectorAll('.ingredient-item[draggable="true"]')]
                    .map(i => {
                        const id = parseInt(i.dataset.ingredientId);
                        console.log('  - Ingrediente ID:', id);
                        return id;
                    });

                console.log('💾 Nuovo ordine da salvare:', newOrder);
                console.log('📝 Recipe ID:', recipeId);

                try {
                    // Passa recipeId E ingredientIds
                    await this.recipeManager.reorderIngredients(recipeId, newOrder);
                    console.log('✅ Ordine salvato con successo!');

                    // Feedback visivo
                    const successMsg = document.createElement('div');
                    successMsg.textContent = '✅ Ordine salvato!';
                    successMsg.style.cssText = 'position: fixed; top: 20px; right: 20px; background: #28a745; color: white; padding: 1rem 2rem; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.2); z-index: 9999; font-weight: bold;';
                    document.body.appendChild(successMsg);

                    setTimeout(() => {
                        successMsg.style.transition = 'opacity 0.3s';
                        successMsg.style.opacity = '0';
                        setTimeout(() => successMsg.remove(), 300);
                    }, 2000);

                } catch (error) {
                    console.error('❌ Errore salvataggio ordine:', error);
                    console.error('Stack:', error.stack);
                    alert('Errore nel salvataggio dell\'ordine: ' + error.message);
                    // Ricarica la pagina per ripristinare l'ordine originale
                    location.reload();
                }
            }

            item.classList.remove('drag-over');
        });
    }

    // Popola la sezione recensioni e mostra eventuali azioni
    renderReviews(content, recipe) {
        const reviewsList = content.getElementById('reviews-list');
        const user = this.authManager.getCurrentUser();

        if (recipe.reviews.length === 0) {
            reviewsList.innerHTML = '<p>Nessuna recensione ancora</p>';
            return;
        }

        recipe.reviews.forEach(review => {
            const div = document.createElement('div');
            div.className = 'review-item';

            const stars = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
            const canEdit = user && (review.user_id === user.id || user.role === 'admin');

            // Formatta la data correttamente
            const reviewDate = new Date(review.created_at);
            const formattedDate = reviewDate.toLocaleDateString('it-IT', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });

            div.innerHTML = `
        <div class="review-header">
          <strong>${review.user_name}</strong>
          <span class="stars">${stars}</span>
        </div>
        <p>${review.comment || ''}</p>
        <small>${new Date(review.created_at).toLocaleDateString()}</small>
        ${canEdit ? `
          <button class="btn-warning edit-review" data-review-id="${review.id}">Modifica</button>
          <button class="btn-danger delete-review" data-review-id="${review.id}">Elimina</button>
        ` : ''}
      `;

            if (canEdit) {
                div.querySelector('.edit-review').addEventListener('click', () => {
                    this.showEditReviewDialog(review);
                });
                div.querySelector('.delete-review').addEventListener('click', async () => {
                    notify.confirm('Eliminare questa recensione?', async () => {
                        await this.recipeManager.deleteReview(review.id);
                        location.reload();
                    });
                });
            }

            reviewsList.appendChild(div);
        });
    }

    // Gestisce l'invio della recensione dal dettaglio ricetta
    setupReviewForm(content, recipeId) {
        const form = content.getElementById('review-form');
        if (!form) {
            console.error('❌ Form recensione non trovato nel template');
            return;
        }

        const stars = form.querySelectorAll('.star');
        let selectedRating = 0;

        stars.forEach((star, index) => {
            star.addEventListener('click', () => {
                selectedRating = index + 1;
                stars.forEach((s, i) => {
                    s.classList.toggle('active', i < selectedRating);
                });
            });
        });

        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            console.log('📝 Invio recensione - Rating selezionato:', selectedRating);

            if (selectedRating === 0) {
                notify.warning('Seleziona una valutazione (clicca sulle stelle)');
                return;
            }

            const commentField = document.getElementById('review-comment');
            const comment = commentField ? commentField.value : '';

            console.log('Commento:', comment);

            try {
                await this.recipeManager.submitReview(recipeId, selectedRating, comment);
                notify.success('Recensione inviata con successo!');
                location.reload();
            } catch (error) {
                console.error('❌ Errore invio recensione:', error);
                notify.error('Errore: ' + error.message);
            }
        });
    }

    // Dialog minimale per modificare recensioni esistenti
    showEditReviewDialog(review) {
        // Richiedi nuova valutazione
        let newRating = null;
        
        while (newRating === null) {
            const input = prompt(`Nuova valutazione (1-5):`, review.rating);
            
            // Se l'utente annulla, esci
            if (input === null) {
                return;
            }
            
            // Converti in numero
            const rating = parseInt(input);
            
            // Validazione
            if (isNaN(rating)) {
                notify.error('Devi inserire un numero valido');
                continue;
            }
            
            if (rating < 1 || rating > 5) {
                notify.error('La valutazione deve essere un numero tra 1 e 5');
                continue;
            }
            
            newRating = rating;
        }

        const newComment = prompt('Nuovo commento:', review.comment || '');
        
        // Se l'utente annulla il commento, esci
        if (newComment === null) {
            return;
        }

        this.recipeManager.updateReview(review.id, newRating, newComment)
            .then(() => {
                notify.success('Recensione aggiornata!');
                location.reload();
            })
            .catch(err => notify.error('Errore: ' + err.message));
    }

    // Placeholder veloce mentre le viste vengono generate
    showLoading() {
        document.getElementById('app').innerHTML = '';
    }

    // Inietta il contenuto renderizzato nel contenitore principale
    renderContent(content) {
        const app = document.getElementById('app');
        app.innerHTML = '';
        app.appendChild(content);
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = UIManager;
}
