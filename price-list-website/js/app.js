/**
 * Главное приложение - страница Билеты
 */

class TicketsApp {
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
        // Переключатель B2C/B2B
        document.querySelectorAll('.toggle-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.setPriceMode(e.target.dataset.mode);
            });
        });

        // Поиск
        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.searchQuery = e.target.value.toLowerCase();
                this.filterProducts();
            });
        }

        // Закрытие модального окна
        const modal = document.getElementById('productModal');
        if (modal) {
            modal.addEventListener('click', (e) => {
                if (e.target === modal || e.target.classList.contains('modal-close')) {
                    this.closeModal();
                }
            });
        }

        // Закрытие по Escape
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
            // Показываем загрузку
            grid.innerHTML = `
                <div class="loading">
                    <div class="spinner"></div>
                    <p>Загрузка прайс-листа...</p>
                </div>
            `;

            // Загружаем данные
            const rows = await sheetsAPI.fetchSheet(CONFIG.SHEETS.TICKETS);
            this.products = sheetsAPI.parseTickets(rows);

            console.log(`Loaded ${this.products.length} tickets`);

            // Группируем по названию (объединяем взрослый/детский)
            this.groupProducts();

            // Извлекаем категории
            this.extractCategories();

            // Применяем фильтры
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
        // Группируем билеты по названию
        const grouped = new Map();

        for (const product of this.products) {
            const key = product.name;
            if (!grouped.has(key)) {
                grouped.set(key, {
                    name: product.name,
                    description: product.description,
                    conditions: product.conditions,
                    included: product.included,
                    adult: null,
                    child: null
                });
            }

            const group = grouped.get(key);
            if (product.ticketType.includes('взрослый') || product.ticketType.includes('adult')) {
                group.adult = product.prices;
            } else if (product.ticketType.includes('детский') || product.ticketType.includes('child')) {
                group.child = product.prices;
            } else {
                // Если тип не указан, считаем универсальным
                if (!group.adult) group.adult = product.prices;
            }
        }

        this.groupedProducts = Array.from(grouped.values());
    }

    extractCategories() {
        // Пока используем простую категоризацию по ключевым словам
        const categories = new Set(['all']);

        for (const product of this.groupedProducts) {
            const name = product.name.toLowerCase();
            if (name.includes('museum') || name.includes('музей')) {
                categories.add('museums');
            } else if (name.includes('park') || name.includes('парк') || name.includes('aqua')) {
                categories.add('parks');
            } else if (name.includes('observation') || name.includes('tower') || name.includes('view')) {
                categories.add('observation');
            } else if (name.includes('cruise') || name.includes('круиз') || name.includes('yacht')) {
                categories.add('cruises');
            }
        }

        this.renderCategoryFilters(categories);
    }

    renderCategoryFilters(categories) {
        const container = document.getElementById('categoryFilters');
        if (!container) return;

        const labels = {
            'all': 'Все',
            'museums': 'Музеи',
            'parks': 'Парки',
            'observation': 'Смотровые',
            'cruises': 'Круизы'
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

        // Фильтр по поиску
        if (this.searchQuery) {
            filtered = filtered.filter(p =>
                p.name.toLowerCase().includes(this.searchQuery) ||
                (p.description && p.description.toLowerCase().includes(this.searchQuery))
            );
        }

        // Фильтр по категории
        if (this.currentCategory !== 'all') {
            filtered = filtered.filter(p => {
                const name = p.name.toLowerCase();
                switch (this.currentCategory) {
                    case 'museums':
                        return name.includes('museum') || name.includes('музей');
                    case 'parks':
                        return name.includes('park') || name.includes('парк') || name.includes('aqua');
                    case 'observation':
                        return name.includes('observation') || name.includes('tower') || name.includes('view');
                    case 'cruises':
                        return name.includes('cruise') || name.includes('круиз') || name.includes('yacht');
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

        // Добавляем обработчики кликов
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

            ${product.included ? `
                <div class="modal-section">
                    <h4>Что включено</h4>
                    <p>${this.escapeHtml(product.included)}</p>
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
                            <span class="modal-price-label">Взрослый билет</span>
                            <span class="modal-price-value">${this.formatPrice(product.adult[priceKey])} ${CONFIG.CURRENCY}</span>
                        </div>
                    ` : ''}
                    ${product.child ? `
                        <div class="modal-price-row">
                            <span class="modal-price-label">Детский билет</span>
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

// Запускаем приложение
document.addEventListener('DOMContentLoaded', () => {
    window.ticketsApp = new TicketsApp();
});
