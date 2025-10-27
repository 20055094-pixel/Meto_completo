// GestoreDashboard
// — Pannello utente: statistiche, preferiti, recensioni e moderazione
class DashboardManager {
  // Riceve i manager necessari per interrogare auth e ricette
  constructor(authManager, recipeManager) {
    this.authManager = authManager;
    this.recipeManager = recipeManager;
  }

  // Costruisce il DOM della dashboard personalizzata
  async renderDashboard() {
    const template = document.getElementById('dashboard-template');
    const content = template.content.cloneNode(true);

    const user = this.authManager.getCurrentUser();
    if (!user) {
      window.location.hash = '#login';
      return document.createDocumentFragment();
    }

    content.getElementById('user-name').textContent = user.name;
    content.getElementById('user-role').textContent = this.getRoleLabel(user.role);

    // Carica i vari indicatori numerici
    await this.loadStats(content, user);

    // Renderizza l'elenco dei permessi disponibili
    this.renderCapabilities(content, user);

    return content;
  }

  // Popola i blocchi numerici con preferiti, ricette e recensioni
  async loadStats(content, user) {
    try {
      // Conteggio ricette create dall'utente
      if (user.role === 'chef' || user.role === 'admin') {
        const myRecipes = await fetch('/api/users/recipes').then(r => r.json());
        content.getElementById('my-recipes-count').innerHTML = `${myRecipes.length} <small>ricette</small>`;
        content.getElementById('chef-actions').style.display = 'block';
      }

      // Conteggio ricette preferite
      const favorites = await fetch('/api/users/favorites').then(r => r.json());
      content.getElementById('favorites-count').innerHTML = `${favorites.length} <small>preferite</small>`;

      // Conteggio recensioni scritte
      const reviews = await fetch('/api/users/reviews').then(r => r.json());
      content.getElementById('reviews-count').innerHTML = `${reviews.length} <small>recensioni</small>`;

      // Se admin mostra anche il totale recensioni del sistema
      if (user.role === 'admin') {
        const allReviews = await fetch('/api/users/all-reviews').then(r => r.json());
        content.getElementById('admin-reviews-card').style.display = 'block';
        content.getElementById('all-reviews-count').innerHTML = `${allReviews.length} <small>totali</small>`;
      }

    } catch (error) {
      console.error('Errore caricamento stats:', error);
    }
  }

  // Mostra la lista di permessi abilitati per il ruolo corrente
  renderCapabilities(content, user) {
    const capabilitiesList = content.getElementById('capabilities-list');
    
    const capabilities = [
      { label: 'Visualizzare ricette', enabled: true },
      { label: 'Aggiungere ai preferiti', enabled: true },
      { label: 'Scrivere recensioni', enabled: true },
      { label: 'Creare ricette', enabled: user.role === 'chef' || user.role === 'admin' },
      { label: 'Modificare proprie ricette', enabled: user.role === 'chef' || user.role === 'admin' },
      { label: 'Eliminare proprie ricette', enabled: user.role === 'chef' || user.role === 'admin' },
      { label: 'Gestire categorie', enabled: user.role === 'admin' },
      { label: 'Gestire ingredienti', enabled: user.role === 'admin' },
      { label: 'Moderare recensioni', enabled: user.role === 'admin' },
      { label: 'Riordinare ingredienti (drag&drop)', enabled: user.role === 'admin' }
    ];

    capabilitiesList.innerHTML = '';
    
    capabilities.forEach(cap => {
      const item = document.createElement('div');
      item.className = 'capability-item' + (cap.enabled ? '' : ' disabled');
      item.innerHTML = `
        <span>${cap.label}</span>
        ${cap.enabled ? '<span style="color: #28a745; margin-left: auto;">✓</span>' : '<span style="color: #ff0000ff; margin-left: auto;">✗</span>'}
      `;
      capabilitiesList.appendChild(item);
    });

    console.log('✅ Capacità renderizzate:', capabilities.length);
  }

  // Registra tutti i pulsanti della dashboard (preferiti, recensioni, admin)
  setupDashboardActions(user) {
    console.log('🎯 Setup dashboard actions per utente:', user.name);
    
    // Pulsante per visualizzare i preferiti
    const viewFavBtn = document.getElementById('view-favorites');
    if (viewFavBtn) {
      console.log('✅ Bottone preferiti trovato');
      viewFavBtn.addEventListener('click', async () => {
        console.log('👆 Click su view-favorites');
        const favSection = document.getElementById('favorites-list');
        const reviewsSection = document.getElementById('my-reviews-list');
        const allReviewsSection = document.getElementById('all-reviews-list');

        if (reviewsSection) reviewsSection.style.display = 'none';
        if (allReviewsSection) allReviewsSection.style.display = 'none';

        if (favSection.style.display === 'block') {
          favSection.style.display = 'none';
          return;
        }

        favSection.style.display = 'block';
        const grid = document.getElementById('favorites-grid');
        grid.innerHTML = '';

        try {
          const response = await fetch('/api/users/favorites');
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          
          const favorites = await response.json();
          console.log('✅ Preferiti ricevuti:', favorites.length);
          
          if (favorites.length === 0) {
            grid.innerHTML = '<p style="text-align: center; padding: 2rem;">Nessun preferito ancora</p>';
          } else {
            favorites.forEach(recipe => {
              const card = this.renderFavoriteCard(recipe);
              grid.appendChild(card);
            });
          }
        } catch (error) {
          console.error('❌ Errore caricamento preferiti:', error);
          grid.innerHTML = `<p style="color: red;">Errore: ${error.message}</p>`;
        }
      });
    } else {
      console.error('❌ Bottone view-favorites NON trovato nel DOM!');
    }

    // Pulsante per visualizzare le proprie recensioni
    const viewReviewsBtn = document.getElementById('view-my-reviews');
    if (viewReviewsBtn) {
      console.log('✅ Bottone recensioni trovato');
      viewReviewsBtn.addEventListener('click', async () => {
        console.log('👆 Click su view-my-reviews');
        const favSection = document.getElementById('favorites-list');
        const reviewsSection = document.getElementById('my-reviews-list');
        const allReviewsSection = document.getElementById('all-reviews-list');

        if (favSection) favSection.style.display = 'none';
        if (allReviewsSection) allReviewsSection.style.display = 'none';

        if (reviewsSection.style.display === 'block') {
          reviewsSection.style.display = 'none';
          return;
        }

        reviewsSection.style.display = 'block';
        const container = document.getElementById('my-reviews-container');
        container.innerHTML = '';

        try {
          const response = await fetch('/api/users/reviews');
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          
          const reviews = await response.json();
          console.log('✅ Recensioni ricevute:', reviews.length);
          
          if (reviews.length === 0) {
            container.innerHTML = '<p style="text-align: center; padding: 2rem;">Nessuna recensione ancora</p>';
          } else {
            reviews.forEach(review => {
              container.appendChild(this.renderReviewCard(review, user));
            });
          }
        } catch (error) {
          console.error('❌ Errore caricamento recensioni:', error);
          container.innerHTML = `<p style="color: red;">Errore: ${error.message}</p>`;
        }
      });
    } else {
      console.error('❌ Bottone view-my-reviews NON trovato nel DOM!');
    }

    // Pulsante admin per vedere tutte le recensioni
    if (user.role === 'admin') {
      const viewAllReviewsBtn = document.getElementById('view-all-reviews');
      if (viewAllReviewsBtn) {
        console.log('✅ Bottone tutte le recensioni (admin) trovato');
        viewAllReviewsBtn.addEventListener('click', async () => {
          console.log('👆 Click su view-all-reviews');
          const favSection = document.getElementById('favorites-list');
          const reviewsSection = document.getElementById('my-reviews-list');
          const allReviewsSection = document.getElementById('all-reviews-list');

          if (favSection) favSection.style.display = 'none';
          if (reviewsSection) reviewsSection.style.display = 'none';

          if (allReviewsSection.style.display === 'block') {
            allReviewsSection.style.display = 'none';
            return;
          }

          allReviewsSection.style.display = 'block';
          const container = document.getElementById('all-reviews-container');
          container.innerHTML = '';

          try {
            const response = await fetch('/api/users/all-reviews');
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            
            const reviews = await response.json();
            console.log('✅ Tutte le recensioni ricevute:', reviews.length);
            
            if (reviews.length === 0) {
              container.innerHTML = '<p style="text-align: center; padding: 2rem;">Nessuna recensione nel sistema</p>';
            } else {
              reviews.forEach(review => {
                container.appendChild(this.renderReviewCard(review, user, true));
              });
            }
          } catch (error) {
            console.error('❌ Errore caricamento tutte le recensioni:', error);
            container.innerHTML = `<p style="color: red;">Errore: ${error.message}</p>`;
          }
        });
      }
    }
    
    console.log('✅ Dashboard actions configurate');
  }

  // Genera la card HTML di una recensione con pulsanti azione
  renderReviewCard(review, currentUser, showUserInfo = false) {
    const div = document.createElement('div');
    div.className = 'admin-card';
    
    const stars = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
    
    // Formatta la data
  const reviewDate = new Date(review.created_at);
  const formattedDate = reviewDate.toLocaleDateString('it-IT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
  

    div.innerHTML = `
      <div>
        <h3>${review.recipe_title}</h3>
        ${showUserInfo ? `<p><strong>Autore:</strong> ${review.user_name} (${review.user_email})</p>` : ''}
        <p><strong>Valutazione:</strong> <span class="stars">${stars}</span></p>
        <p><strong>Commento:</strong> ${review.comment || '<em>Nessun commento</em>'}</p>
        <small>${new Date(review.created_at).toLocaleDateString()}</small>
      </div>
      <div class="admin-card-actions">
        <button class="btn-warning edit-review" data-review-id="${review.id}">Modifica</button>
        <button class="btn-danger delete-review" data-review-id="${review.id}">Elimina</button>
      </div>
    `;

    div.querySelector('.edit-review').addEventListener('click', () => {
      this.editReview(review);
    });

    div.querySelector('.delete-review').addEventListener('click', async () => {
      notify.confirm('Eliminare questa recensione?', async () => {
        try {
          await this.recipeManager.deleteReview(review.id);
          
          div.style.transition = 'all 0.3s ease';
          div.style.opacity = '0';
          div.style.transform = 'scale(0.8)';
          
          setTimeout(() => {
            div.remove();
            
            const container = showUserInfo ? 
              document.getElementById('all-reviews-container') : 
              document.getElementById('my-reviews-container');
            
            if (container && container.children.length === 0) {
              container.innerHTML = '<p style="text-align: center; padding: 2rem;">Nessuna recensione</p>';
            }
          }, 300);
          
          if (showUserInfo) {
            this.updateAllReviewsCount();
          } else {
            this.updateMyReviewsCount();
          }
          
          notify.success('Recensione eliminata con successo');
        } catch (error) {
          console.error('❌ Errore eliminazione:', error);
          notify.error('Errore: ' + error.message);
        }
      });
    });

    return div;
  }

  // Permette di modificare una recensione direttamente dalla dashboard
  async editReview(review) {
    // Richiedi nuova valutazione con validazione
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

    try {
        await this.recipeManager.updateReview(review.id, newRating, newComment);
        notify.success('Recensione aggiornata!');
        location.reload();
    } catch (error) {
        notify.error('Errore: ' + error.message);
    }
  }

  // Genera la card compatta di una ricetta preferita
  renderFavoriteCard(recipe) {
    console.log('🎴 Rendering favorite card per:', recipe.title);
    
    const card = document.createElement('div');
    card.className = 'recipe-card';
    card.style.position = 'relative';
    card.style.cursor = 'pointer';

    
    card.innerHTML = `
      <img src="${recipe.image_url || this.recipeManager.getPlaceholderImage()}" 
           alt="${recipe.title}"
           onerror="this.src='${this.recipeManager.getPlaceholderImage()}'">
      <div class="recipe-card-content">
        <h3>${recipe.title}</h3>
        <div class="recipe-meta">
          <span>${recipe.category_name || 'Senza categoria'}</span>
          <span>${recipe.prep_time || 0} min</span>
          <span>${recipe.difficulty || 'media'}</span>
        </div>
      </div>
      <button class="remove-favorite-btn" data-recipe-id="${recipe.id}" title="Rimuovi dai preferiti">
        ❌
      </button>
    `;
    
    card.addEventListener('click', (e) => {
      // Evita il redirect se clicchi sul bottone rimuovi
      if (e.target.classList.contains('remove-favorite-btn')) {
        return;
      }
      console.log('👆 Click su ricetta:', recipe.id);
      window.location.hash = `#recipe/${recipe.id}`;
    });
    
    const removeBtn = card.querySelector('.remove-favorite-btn');
    removeBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      console.log('🗑️ Rimozione preferito:', recipe.id);
      
      notify.confirm(`Rimuovere "${recipe.title}" dai preferiti?`, async () => {
        try {
          await this.recipeManager.removeFromFavorites(recipe.id);
          console.log('✅ Preferito rimosso');
          
          card.style.transition = 'all 0.3s ease';
          card.style.opacity = '0';
          card.style.transform = 'scale(0.8)';
          
          setTimeout(() => {
            card.remove();
            
            const grid = document.getElementById('favorites-grid');
            if (grid && grid.children.length === 0) {
              grid.innerHTML = '<p style="text-align: center; padding: 2rem;">Nessun preferito</p>';
            }
          }, 300);
          
          this.updateFavoritesCount();
        } catch (error) {
          console.error('❌ Errore rimozione preferito:', error);
          notify.error('Errore: ' + error.message);
        }
      });
    });
    
    return card;
  }

  // Rilegge e aggiorna il contatore dei preferiti
  async updateFavoritesCount() {
    try {
      const response = await fetch('/api/users/favorites');
      if (response.ok) {
        const favorites = await response.json();
        const counter = document.getElementById('favorites-count');
        if (counter) {
          counter.innerHTML = `${favorites.length} <small>preferite</small>`;
        }
      }
    } catch (error) {
      console.error('Errore aggiornamento contatore:', error);
    }
  }

  // Aggiorna il numero di recensioni personali visibile in dashboard
  async updateMyReviewsCount() {
    try {
      const response = await fetch('/api/users/reviews');
      if (response.ok) {
        const reviews = await response.json();
        const counter = document.getElementById('reviews-count');
        if (counter) {
          counter.innerHTML = `${reviews.length} <small>recensioni</small>`;
        }
      }
    } catch (error) {
      console.error('Errore aggiornamento contatore recensioni:', error);
    }
  }

  // Aggiorna il totale recensioni mostrato agli admin
  async updateAllReviewsCount() {
    try {
      const response = await fetch('/api/users/all-reviews');
      if (response.ok) {
        const reviews = await response.json();
        const counter = document.getElementById('all-reviews-count');
        if (counter) {
          counter.innerHTML = `${reviews.length} <small>totali</small>`;
        }
      }
    } catch (error) {
      console.error('Errore aggiornamento contatore tutte le recensioni:', error);
    }
  }

  // Mappa i ruoli tecnici in etichette UI più leggibili
  getRoleLabel(role) {
    const labels = {
      'user': 'Cliente',
      'chef': 'Chef',
      'admin': 'Amministratore'
    };
    return labels[role] || role;
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = DashboardManager;
}
