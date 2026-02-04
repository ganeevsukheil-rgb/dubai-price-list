class IndividualToursApp {
    constructor() {
        this.tours = [];
        this.filteredTours = [];
        this.priceMode = CONFIG.DEFAULT_PRICE_MODE;
        this.searchQuery = '';
        this.init();
    }

    async init() {
        this.bindEvents();
        this.restorePriceMode();
        await this.loadData();
    }

    bindEvents() {
        document.querySelectorAll('.toggle-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.setPriceMode(e.target.dataset.mode);
            });
        });

        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.searchQuery = e.target.value.toLowerCase();
                this.filterTours();
            });
        }

        const modal = document.getElementById('productModal');
        if (modal) {
            modal.addEventListener('click', (e) => {
                if (e.target === modal || e.target.classList.contains('modal-close')) {
                    this.closeModal();
                }
            });
        }

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closeModal();
            }
        });
    }

    restorePriceMode() {
        const saved = localStorage.getItem('priceMode');
        if (saved && (saved === 'b2c' || saved === 'b2b')) {
            this.priceMode = saved;
            this.updateToggleButtons();
        }
    }

    setPriceMode(mode) {
        this.priceMode = mode;
        localStorage.setItem('priceMode', mode);
        this.updateToggleButtons();
        this.renderTours();
    }

    updateToggleButtons() {
        document.querySelectorAll('.toggle-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.mode === this.priceMode);
        });
    }

    async loadData() {
        const grid = document.getElementById('productsGrid');

        try {
            grid.innerHTML = `
                <div class="loading">
                    <div class="spinner"></div>
                    <p>Загрузка индивидуальных экскурсий...</p>
                </div>
            `;

            const rows = await sheetsAPI.fetchSheet(CONFIG.SHEETS.INDIVIDUAL);
            this.tours = sheetsAPI.parseIndividualTours(rows);

            console.log(`Loaded ${this.tours.length} individual tours`);

            this.filterTours();

        } catch (error) {
            console.error('Error loading data:', error);
            grid.innerHTML = `
                <div class="error-message">
                    <h3>Не удалось загрузить данные</h3>
                    <p>Проверьте подключение к интернету или попробуйте позже</p>
                    <button class="retry-btn" onclick="location.reload()">Попробовать снова</button>
                </div>
            `;
        }
    }

    filterTours() {
        let filtered = this.tours;

        if (this.searchQuery) {
            filtered = filtered.filter(t =>
                t.name.toLowerCase().includes(this.searchQuery) ||
                (t.description && t.description.toLowerCase().includes(this.searchQuery)) ||
                (t.guide && t.guide.toLowerCase().includes(this.searchQuery))
            );
        }

        this.filteredTours = filtered;
        this.renderTours();
    }

    renderTours() {
        const grid = document.getElementById('productsGrid');
        if (!grid) return;

        if (this.filteredTours.length === 0) {
            grid.innerHTML = `
                <div class="no-results">
                    <div class="no-results-icon">?</div>
                    <h3>Ничего не найдено</h3>
                    <p>Попробуйте изменить поисковый запрос</p>
                </div>
            `;
            return;
        }

        grid.innerHTML = this.filteredTours.map(tour => this.renderTourCard(tour)).join('');

        grid.querySelectorAll('.product-card').forEach((card, index) => {
            card.addEventListener('click', () => {
                this.showTourDetails(this.filteredTours[index]);
            });
        });
    }

    renderTourCard(tour) {
        const price = tour.prices[this.priceMode];

        return `
            <div class="product-card">
                <div class="product-card-header">
                    <h3>${this.escapeHtml(tour.name)}</h3>
                    ${tour.guide ? `<span class="product-badge">${this.escapeHtml(tour.guide)}</span>` : ''}
                </div>
                <div class="product-card-body">
                    ${tour.description ? `<p class="product-description">${this.escapeHtml(tour.description)}</p>` : ''}
                    ${tour.conditions ? `<div class="product-conditions">${this.escapeHtml(tour.conditions)}</div>` : ''}
                </div>
                <div class="product-card-footer">
                    <div class="price-row">
                        <span class="price-label">Цена</span>
                        <span class="price-value">${this.formatPrice(price)}<span class="currency">${CONFIG.CURRENCY}</span></span>
                    </div>
                </div>
            </div>
        `;
    }

    showTourDetails(tour) {
        const modal = document.getElementById('productModal');
        const body = document.getElementById('modalBody');
        if (!modal || !body) return;

        const price = tour.prices[this.priceMode];

        body.innerHTML = `
            <div class="modal-header">
                <h2>${this.escapeHtml(tour.name)}</h2>
                ${tour.guide ? `<span class="modal-badge">${this.escapeHtml(tour.guide)}</span>` : ''}
            </div>

            ${tour.description ? `
                <div class="modal-section">
                    <h4>Описание</h4>
                    <p>${this.escapeHtml(tour.description)}</p>
                </div>
            ` : ''}

            ${tour.conditions ? `
                <div class="modal-section">
                    <h4>Условия</h4>
                    <p>${this.escapeHtml(tour.conditions)}</p>
                </div>
            ` : ''}

            ${tour.location ? `
                <div class="modal-section">
                    <h4>Локация</h4>
                    <p>${this.escapeHtml(tour.location)}</p>
                </div>
            ` : ''}

            <div class="modal-section">
                <h4>Цена (${this.priceMode.toUpperCase()})</h4>
                <div class="modal-prices">
                    <div class="modal-price-row">
                        <span class="modal-price-label">За экскурсию</span>
                        <span class="modal-price-value">${this.formatPrice(price)} ${CONFIG.CURRENCY}</span>
                    </div>
                </div>
            </div>
        `;

        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    closeModal() {
        const modal = document.getElementById('productModal');
        if (modal) {
            modal.classList.remove('active');
            document.body.style.overflow = '';
        }
    }

    formatPrice(price) {
        if (price === null || price === undefined) return '—';
        return price.toLocaleString('ru-RU');
    }

    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.individualToursApp = new IndividualToursApp();
});
