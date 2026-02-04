/**
 * Google Sheets API модуль
 * Загружает данные из публичной Google Sheets таблицы
 */

class SheetsAPI {
    constructor(spreadsheetId) {
        this.spreadsheetId = spreadsheetId;
        this.cache = new Map();
    }

    /**
     * Формирует URL для получения данных в формате JSON
     * Использует публичный endpoint Google Sheets
     */
    buildUrl(sheetName) {
        // Кодируем название листа для URL
        const encodedSheet = encodeURIComponent(sheetName);
        // Публичный API endpoint (работает для опубликованных таблиц)
        return `https://docs.google.com/spreadsheets/d/${this.spreadsheetId}/gviz/tq?tqx=out:json&sheet=${encodedSheet}`;
    }

    /**
     * Парсит ответ Google Visualization API
     * Формат ответа: google.visualization.Query.setResponse({...})
     */
    parseResponse(text) {
        // Убираем обёртку google.visualization.Query.setResponse()
        const jsonStart = text.indexOf('{');
        const jsonEnd = text.lastIndexOf('}');
        if (jsonStart === -1 || jsonEnd === -1) {
            throw new Error('Invalid response format');
        }
        const jsonStr = text.substring(jsonStart, jsonEnd + 1);
        return JSON.parse(jsonStr);
    }

    /**
     * Извлекает значение ячейки
     */
    getCellValue(cell) {
        if (!cell) return '';
        // Предпочитаем форматированное значение, если есть
        if (cell.f !== undefined) return cell.f;
        if (cell.v !== undefined) return cell.v;
        return '';
    }

    /**
     * Загружает данные из листа
     */
    async fetchSheet(sheetName) {
        // Проверяем кэш
        const cacheKey = sheetName;
        const cached = this.cache.get(cacheKey);
        if (cached && Date.now() - cached.timestamp < CONFIG.CACHE_DURATION) {
            console.log(`Using cached data for ${sheetName}`);
            return cached.data;
        }

        try {
            const url = this.buildUrl(sheetName);
            console.log(`Fetching: ${sheetName}`);

            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const text = await response.text();
            const data = this.parseResponse(text);

            // Преобразуем в массив строк
            const rows = [];
            if (data.table && data.table.rows) {
                for (const row of data.table.rows) {
                    if (row.c) {
                        const rowData = row.c.map(cell => this.getCellValue(cell));
                        rows.push(rowData);
                    }
                }
            }

            // Кэшируем результат
            this.cache.set(cacheKey, {
                timestamp: Date.now(),
                data: rows
            });

            return rows;

        } catch (error) {
            console.error(`Error fetching ${sheetName}:`, error);
            throw error;
        }
    }

    /**
     * Парсит билеты из сырых данных
     */
    parseTickets(rows) {
        const products = [];
        const cols = CONFIG.TICKETS_COLUMNS;

        // Пропускаем заголовок (первая строка)
        for (let i = 1; i < rows.length; i++) {
            const row = rows[i];
            const name = (row[cols.NAME] || '').toString().trim();

            // Пропускаем пустые строки
            if (!name) continue;

            // Получаем цены
            const b2bPrice = this.parsePrice(row[cols.B2B]);
            const b2cPrice = this.parsePrice(row[cols.B2C]);

            // Пропускаем если нет цен
            if (!b2bPrice && !b2cPrice) continue;

            products.push({
                id: i,
                name: name,
                description: (row[cols.DESCRIPTION] || '').toString().trim(),
                conditions: (row[cols.CONDITIONS] || '').toString().trim(),
                included: (row[cols.INCLUDED] || '').toString().trim(),
                ticketType: (row[cols.TYPE] || '').toString().trim().toLowerCase(),
                prices: {
                    rutwa: this.parsePrice(row[cols.RUTWA]),
                    rayna: this.parsePrice(row[cols.RAYNA]),
                    b2b: b2bPrice,
                    b2c: b2cPrice
                }
            });
        }

        return products;
    }

    /**
     * Парсит индивидуальные экскурсии
     */
    parseIndividualTours(rows) {
        const tours = [];
        const cols = CONFIG.INDIVIDUAL_COLUMNS;

        for (let i = 1; i < rows.length; i++) {
            const row = rows[i];
            const name = (row[cols.NAME] || '').toString().trim();

            if (!name) continue;

            const b2bPrice = this.parsePrice(row[cols.B2B]);
            const b2cPrice = this.parsePrice(row[cols.B2C]);

            if (!b2bPrice && !b2cPrice) continue;

            tours.push({
                id: i,
                guide: (row[cols.GUIDE] || '').toString().trim(),
                name: name,
                description: (row[cols.DESCRIPTION] || '').toString().trim(),
                conditions: (row[cols.CONDITIONS] || '').toString().trim(),
                tags: (row[cols.TAGS] || '').toString().trim(),
                location: (row[cols.LOCATION] || '').toString().trim(),
                prices: {
                    purchase: this.parsePrice(row[cols.PURCHASE]),
                    b2b: b2bPrice,
                    b2c: b2cPrice
                }
            });
        }

        return tours;
    }

    /**
     * Парсит групповые экскурсии
     */
    parseGroupTours(rows) {
        const tours = [];
        const cols = CONFIG.GROUP_COLUMNS;

        for (let i = 1; i < rows.length; i++) {
            const row = rows[i];
            const name = (row[cols.NAME] || '').toString().trim();

            if (!name) continue;

            const b2bPrice = this.parsePrice(row[cols.B2B]);
            const b2cPrice = this.parsePrice(row[cols.B2C]);

            if (!b2bPrice && !b2cPrice) continue;

            tours.push({
                id: i,
                name: name,
                description: (row[cols.DESCRIPTION] || '').toString().trim(),
                conditions: (row[cols.CONDITIONS] || '').toString().trim(),
                participantType: (row[cols.TYPE] || '').toString().trim().toLowerCase(),
                tags: (row[cols.TAGS] || '').toString().trim(),
                location: (row[cols.LOCATION] || '').toString().trim(),
                prices: {
                    purchase: this.parsePrice(row[cols.PURCHASE]),
                    b2b: b2bPrice,
                    b2c: b2cPrice
                }
            });
        }

        return tours;
    }

    /**
     * Парсит цену из строки
     */
    parsePrice(value) {
        if (!value) return null;
        const str = value.toString().replace(/[^\d.,]/g, '').replace(',', '.');
        const num = parseFloat(str);
        return isNaN(num) ? null : num;
    }

    /**
     * Очищает кэш
     */
    clearCache() {
        this.cache.clear();
    }
}

// Создаём глобальный экземпляр API
const sheetsAPI = new SheetsAPI(CONFIG.SPREADSHEET_ID);
