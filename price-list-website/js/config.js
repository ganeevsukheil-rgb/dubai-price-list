/**
 * Конфигурация сайта прайс-листа
 *
 * ВАЖНО: Для работы сайта таблица должна быть опубликована:
 * 1. Откройте Google Sheets
 * 2. Файл > Опубликовать в интернете
 * 3. Выберите "Вся таблица" и "Веб-страница"
 * 4. Нажмите "Опубликовать"
 */

const CONFIG = {
    // ID таблицы Google Sheets (из URL)
    SPREADSHEET_ID: '1DbFzaLDYJezl6VwMwlQt-elFVl-uf85SjxRiUfbmqeY',

    // Названия листов в таблице
    SHEETS: {
        TICKETS: 'БИЛЕТЫ',
        INDIVIDUAL: 'ИНДИВИДУАЛЬНЫЕ ЭКСКУРСИИ',
        GROUP: 'ГРУППОВЫЕ ЭКСКУРСИИ (ABSEA)'
    },

    // Маппинг колонок для листа БИЛЕТЫ (индексы 0-based)
    TICKETS_COLUMNS: {
        NAME: 0,           // A - Название
        DESCRIPTION: 3,    // D - Описание
        CONDITIONS: 6,     // G - Условия
        INCLUDED: 9,       // J - Что включено
        TYPE: 12,          // M - Тип билета (взр/дет)
        RUTWA: 15,         // P - Закупка RUTWA
        RAYNA: 18,         // S - Закупка RAYNA
        B2B: 21,           // V - B2B цена
        B2C: 24            // Y - B2C цена
    },

    // Маппинг колонок для листа ИНДИВИДУАЛЬНЫЕ ЭКСКУРСИИ
    INDIVIDUAL_COLUMNS: {
        GUIDE: 0,          // A - Гид
        NAME: 3,           // D - Экскурсия
        DESCRIPTION: 6,    // G - Описание
        CONDITIONS: 9,     // J - Условия
        PURCHASE: 12,      // M - Закупочная
        B2B: 15,           // P - B2B
        B2C: 18,           // S - B2C
        TAGS: 21,          // V - Метки
        LOCATION: 24       // Y - Локация
    },

    // Маппинг колонок для листа ГРУППОВЫЕ ЭКСКУРСИИ
    GROUP_COLUMNS: {
        NAME: 0,           // A - Экскурсия
        DESCRIPTION: 3,    // D - Описание
        CONDITIONS: 6,     // G - Условия
        TYPE: 9,           // J - Тип участника (взр/дет)
        PURCHASE: 12,      // M - Закупочная
        B2B: 15,           // P - B2B
        B2C: 18,           // S - B2C
        TAGS: 21,          // V - Метки
        LOCATION: 24       // Y - Локация
    },

    // Режим цен по умолчанию
    DEFAULT_PRICE_MODE: 'b2c',

    // Кэширование (в миллисекундах) - 5 минут
    CACHE_DURATION: 5 * 60 * 1000,

    // Валюта
    CURRENCY: 'AED'
};

// Экспорт для использования в других модулях
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CONFIG;
}
