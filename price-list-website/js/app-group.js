class GroupToursApp {
    constructor() {
        this.products = [];
        this.filteredProducts = [];
        this.priceMode = CONFIG.DEFAULT_PRICE_MODE;
        this.currentCategory = 'all';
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
                this.filterProducts();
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
            if (e.key === 'Escape') this.closeModal();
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
        this.renderProducts();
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
                    <p>Загрузка групповых экскурсий...</p>
                </div>
            `;
            const rows = await sheetsAPI.fetchSheet(CONFIG.SHEETS.GROUP);
            this.products = sheetsAPI.parseGroupTours(rows);
            console.log(`Loaded ${this.products.length} group tours`);
            this.groupProducts();
            this.extractCategories();
            this.filterProducts();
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

    groupProducts() {
        const grouped = new Map();
        for (const product of this.products) {
            const key = product.name;
            if (!grouped.has(key)) {
                grouped.set(key, {
                    name: product.name,
                    description: product.description,
                    conditions: product.conditions,
                    adult: null,
                    child: null
                });
            }
            const group = grouped.get(key);
            if (product.participantType.includes('взрослый') || product.participantType.includes('adult')) {
                group.adult = product.prices;
            } else if (product.participantType.includes('детский') || product.participantType.includes('child')) {
                group.child = product.prices;
            } else {
                if (!group.adult) group.adult = product.prices;
            }
        }
        this.groupedProducts = Array.from(grouped.values());
    }

    extractCategories() {
        const categories = new Set(['all']);
        for (const product of this.groupedProducts) {
            const name = product.name.toLowerCase();
            if (name.includes('safari') || name.includes('сафари') || name.includes('desert')) {
                categories.add('safari');
            } else if (name.includes('city') || name.includes('город') || name.includes('tour')) {
                categories.add('city');
            } else if (name.includes('cruise') || name.includes('круиз') || name.includes('dhow')) {
                categories.add('cruises');
            } else if (name.includes('abu dhabi') || name.includes('абу-даби')) {
                categories.add('abudhabi');
            }
        }
        this.renderCategoryFilters(categories);
    }

    renderCategoryFilters(categories) {
        const container = document.getElementById('categoryFilters');
        if (!container) return;
        const labels = {
            'all': 'Все',
            'safari': 'Сафари',
            'city': 'Городские',
            'cruises': 'Круизы',
            'abudhabi': 'Абу-Даби'
        };
        container.innerHTML = '';
        categories.forEach(cat => {
            const btn = document.createElement('button');
            btn.className = 'filter-btn' + (cat === this.currentCategory ? ' active' : '');
            btn.dataset.category = cat;
            btn.textContent = labels[cat] || cat;
            btn.addEventListener('click', () => this.setCategory(cat));
            container.appendChild(btn);
        });
    }

    setCategory(category) {
        this.currentCategory = category;
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.category === category);
        });
        this.filterProducts();
    }

    filterProducts() {
        let filtered = this.groupedProducts;
        if (this.searchQuery) {
            filtered = filtered.filter(p =>
                p.name.toLowerCase().includes(this.searchQuery) ||
                (p.description && p.description.toLowerCase().includes(this.searchQuery))
            );
        }
        if (this.currentCategory !== 'all') {
            filtered = filtered.filter(p => {
                const name = p.name.toLowerCase();
                switch (this.currentCategory) {
                    case 'safari':
                        return name.includes('safari') || name.includes('сафари') || name.includes('desert');
                    case 'city':
                        return name.includes('city') || name.includes('город') || name.includes('tour');
                    case 'cruises':
                        return name.includes('cruise') || name.includes('круиз') || name.includes('dhow');
                    case 'abudhabi':
                        return name.includes('abu dhabi') || name.includes('абу-даби');
                    default:
                        return true;
                }
            });
        }
        this.filteredProducts = filtered;
        this.renderProducts();
    }

    renderProducts() {
        const grid = document.getElementById('productsGrid');
        if (!grid) return;
        if (this.filteredProducts.length === 0) {
            grid.innerHTML = `
                <div class="no-results">
                    <div class="no-results-icon">🔍</div>
                    <h3>Ничего не найдено</h3>
                    <p>Попробуйте изменить поисковый запрос или фильтры</p>
                </div>
            `;
            return;
        }
        grid.innerHTML = this.filteredProducts.map(product => this.renderProductCard(product)).join('');
        grid.querySelectorAll('.product-card').forEach((card, index) => {
            card.addEventListener('click', () => {
                this.showProductDetails(this.filteredProducts[index]);
            });
        });
    }

    renderProductCard(product) {
        const priceKey = this.priceMode;
        const adultPrice = product.adult ? product.adult[priceKey] : null;
        const childPrice = product.child ? product.child[priceKey] : null;
        return `
            <div class="product-card">
                <div class="product-card-header">
                    <h3>${this.escapeHtml(product.name)}</h3>
                </div>
                <div class="product-card-body">
                    ${product.description ? `<p class="product-description">${this.escapeHtml(product.description)}</p>` : ''}
                    ${product.conditions ? `<div class="product-conditions">${this.escapeHtml(product.conditions)}</div>` : ''}
                </div>
                <div class="product-card-footer">
                    ${adultPrice !== null ? `
                        <div class="price-row">
                            <span class="price-label">Взрослый</span>
                            <span class="price-value">${this.formatPrice(adultPrice)}<span class="currency">${CONFIG.CURRENCY}</span></span>
                        </div>
                    ` : ''}
                    ${childPrice !== null ? `
                        <div class="price-row">
                            <span class="price-label">Детский</span>
                            <span class="price-value">${this.formatPrice(childPrice)}<span class="currency">${CONFIG.CURRENCY}</span></span>
                        </div>
                    ` : ''}
                    ${!adultPrice && !childPrice ? `
                        <div class="price-row">
                            <span class="price-label">Цена</span>
                            <span class="price-value">По запросу</span>
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    }

    showProductDetails(product) {
        const modal = document.getElementById('productModal');
        const body = document.getElementById('modalBody');
        if (!modal || !body) return;
        const priceKey = this.priceMode;
        body.innerHTML = `
            <div class="modal-header">
                <h2>${this.escapeHtml(product.name)}</h2>
            </div>
            ${product.description ? `
                <div class="modal-section">
                    <h4>Описание</h4>
                    <p>${this.escapeHtml(product.description)}</p>
                </div>
            ` : ''}
            ${product.conditions ? `
                <div class="modal-section">
                    <h4>Условия</h4>
                    <p>${this.escapeHtml(product.conditions)}</p>
                </div>
            ` : ''}
            <div class="modal-section">
                <h4>Цены (${this.priceMode.toUpperCase()})</h4>
                <div class="modal-prices">
                    ${product.adult ? `
                        <div class="modal-price-row">
                            <span class="modal-price-label">Взрослый</span>
                            <span class="modal-price-value">${this.formatPrice(product.adult[priceKey])} ${CONFIG.CURRENCY}</span>
                        </div>
                    ` : ''}
                    ${product.child ? `
                        <div class="modal-price-row">
                            <span class="modal-price-label">Детский</span>
                            <span class="modal-price-value">${this.formatPrice(product.child[priceKey])} ${CONFIG.CURRENCY}</span>
                        </div>
                    ` : ''}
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
    window.groupToursApp = new GroupToursApp();
});
