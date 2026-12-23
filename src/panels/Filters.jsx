import { useState, useEffect } from 'react';
import { router } from '../routes';
import { API_URL } from '../api';

// Список районов города
const DEFAULT_DISTRICTS = [
  'Весь город',
  'Ленинский район',
  'Свердловский район',
  'Дзержинский район',
  'Мотовилихинский район',
  'Индустриальный район',
  'Кировский район',
  'Орджоникидзевский район',
];

// Список категорий вещей
const CATEGORIES = [
  'Все вещи',
  'Техника',
  'Инструменты',
  'Спорт',
  'Отдых',
  'Для дома',
];

// Названия месяцев и дней недели
const MONTHS_NOMINATIVE = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
];

const MONTHS_GENITIVE = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

const WEEKDAYS_SHORT = ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС'];

// Максимальная цена для ползунка
const MAX_PRICE = 2000;

// Убираем часы и минуты из даты
function clearTime(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

// Переводим строку "2026-12-14" в объект Date
function parseDateString(str) {
  if (!str) return null;
  const parts = str.split('-');
  if (parts.length !== 3) return null;
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
}

// Переводим объект Date в строку "2026-12-14"
function toDateString(dateObj) {
  if (!dateObj) return '';
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Красиво пишем дату для плашки: "14 декабря"
function formatDateLabel(dateObj) {
  if (!dateObj) return 'Не выбрано';
  const day = dateObj.getDate();
  const month = MONTHS_GENITIVE[dateObj.getMonth()];
  return `${day} ${month}`;
}
export const Filters = (props) => {
  const today = clearTime(new Date());
  const userCity = localStorage.getItem('user_city') || 'Пермь';

  const [districtsList, setDistrictsList] = useState(DEFAULT_DISTRICTS);

  useEffect(() => {
    fetch(`${API_URL}/api/districts?city=${encodeURIComponent(userCity)}`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          const names = data.map((d) =>
            d.name.endsWith('район') ? d.name : `${d.name} район`
          );
          setDistrictsList(['Весь город', ...names]);
        }
      })
      .catch(() => {});
  }, [userCity]);
  // Читаем ранее сохранённые фильтры из памяти вкладки
  let saved = null;
  try {
    saved = JSON.parse(sessionStorage.getItem('catalog_filters'));
  } catch (error) {
    saved = null;
  }
  const savedDistrict = localStorage.getItem('user_district');
  const myDistrict = savedDistrict
    ? (savedDistrict.endsWith('район') ? savedDistrict : `${savedDistrict} район`)
    : (districtsList[1] || 'Ленинский район');

  
  let startDistrict = 'Весь город';
  if (saved && saved.district) {
    startDistrict = saved.district;
  }

  let startPriceFrom = 0;
  if (saved && typeof saved.priceFrom === 'number') {
    startPriceFrom = saved.priceFrom;
  }

  let startPriceTo = MAX_PRICE;
  if (saved && typeof saved.priceTo === 'number') {
    startPriceTo = saved.priceTo;
  }

  let startCategory = 'Все вещи';
  if (saved && saved.category) {
    startCategory = saved.category;
  }

  let startHighRating = false;
  if (saved && saved.highRatingOnly) {
    startHighRating = true;
  }

  // Начальные даты из сохранённых фильтров
  const initialStart = saved && saved.dateStart ? parseDateString(saved.dateStart) : null;
  const initialEnd = saved && saved.dateEnd ? parseDateString(saved.dateEnd) : null;

  // Состояния формы фильтров и встроенного календаря
  const [district, setDistrict] = useState(startDistrict);
  const [priceFrom, setPriceFrom] = useState(startPriceFrom);
  const [priceTo, setPriceTo] = useState(startPriceTo);
  const [startDate, setStartDate] = useState(initialStart);
  const [endDate, setEndDate] = useState(initialEnd);
  const [isCalendarOpen, setIsCalendarOpen] = useState(true);
  const [currentMonthDate, setCurrentMonthDate] = useState(
    new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [category, setCategory] = useState(startCategory);
  const [highRatingOnly, setHighRatingOnly] = useState(startHighRating);

  // Изменение минимальной цены
  function handleMinPriceChange(value) {
    const num = Number(value) || 0;
    if (num > priceTo) {
      setPriceFrom(priceTo);
    } else if (num < 0) {
      setPriceFrom(0);
    } else {
      setPriceFrom(num);
    }
  }

  // Изменение максимальной цены
  function handleMaxPriceChange(value) {
    const num = Number(value) || 0;
    if (num < priceFrom) {
      setPriceTo(priceFrom);
    } else if (num > MAX_PRICE) {
      setPriceTo(MAX_PRICE);
    } else {
      setPriceTo(num);
    }
  }

  // Клик по дню во встроенном календаре
  function handleSelectDate(dateObj) {
    if (!dateObj) return;
    const clickedTime = dateObj.getTime();
    if (clickedTime < today.getTime()) return;

    if (!startDate || (startDate && endDate)) {
      setStartDate(dateObj);
      setEndDate(null);
      return;
    }

    if (clickedTime < startDate.getTime()) {
      setStartDate(dateObj);
      return;
    }

    setEndDate(dateObj);
  }

  // Строим сетку дней для выбранного месяца в календаре
  const year = currentMonthDate.getFullYear();
  const month = currentMonthDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

  const emptyCellsBefore = (firstDay.getDay() + 6) % 7;
  const daysInMonth = lastDay.getDate();

  const calendarCells = [];
  for (let i = 0; i < emptyCellsBefore; i++) {
    calendarCells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    calendarCells.push(new Date(year, month, day));
  }

  const isPrevDisabled = year === today.getFullYear() && month <= today.getMonth();

  function handlePrevMonth() {
    if (!isPrevDisabled) {
      setCurrentMonthDate(new Date(year, month - 1, 1));
    }
  }

  function handleNextMonth() {
    setCurrentMonthDate(new Date(year, month + 1, 1));
  }

  // Применяем фильтры и возвращаемся назад (в каталог или на карту)
  function handleApplyFilters() {
    const filtersData = {
      district,
      priceFrom,
      priceTo,
      dateStart: toDateString(startDate),
      dateEnd: toDateString(endDate || startDate),
      category,
      highRatingOnly,
    };
    if (district && district !== 'Весь город') {
      localStorage.setItem('user_district', district);
    }
    sessionStorage.setItem('catalog_filters', JSON.stringify(filtersData));

    const returnPath = localStorage.getItem('filters_return_to') || '/catalog';
    router.navigate(returnPath);
  }

  // Сбрасываем все настройки в исходное состояние
  function handleResetFilters() {
    setDistrict('Весь город');
    setPriceFrom(0);
    setPriceTo(MAX_PRICE);
    setStartDate(null);
    setEndDate(null);
    setCategory('Все вещи');
    setHighRatingOnly(false);
    sessionStorage.removeItem('catalog_filters');
  }

  // Проценты для сиреневой полосы между бегунками цены
  const leftPercent = Math.round((priceFrom / MAX_PRICE) * 100);
  const widthPercent = Math.round(((priceTo - priceFrom) / MAX_PRICE) * 100);
  return (
    <div id={props.id} className="catalog-layout">
      <main className="catalog-scroll-area filters-page-scroll">
        <div className="catalog-content">
          {/* Заголовок экрана */}
          <header className="filters-header">
            {/* Кнопка возврата и заголовок в одну строку */}
            <div className="filters-header-row">
              <button
                type="button"
                className="back-btn filters-back-btn"
                onClick={() => {
                  const returnPath = localStorage.getItem('filters_return_to') || '/catalog';
                  router.navigate(returnPath);
                }}
              >
                ‹
              </button>
              <h1>Фильтры</h1>
            </div>
            <p>Настройте поиск, чтобы найти нужное быстрее</p>
          </header>

          {/* Секция выбора района */}
          <section className="filter-section">
            <label htmlFor="districtSelect" className="filter-section-title">
              Район поиска
            </label>

            <div className="select-wrapper">
              <select
                id="districtSelect"
                className="filter-select"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
              >
                {districtsList.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <span className="select-arrow">⌄</span>
            </div>

            <div className="filter-pills-row">
              <button
                type="button"
                className={`filter-chip ${district === myDistrict ? 'active' : ''}`}
                onClick={() => setDistrict(myDistrict)}
              >
                Рядом со мной ({myDistrict.replace(' район', '')})
              </button>
              <button
                type="button"
                className={`filter-chip ${district === 'Весь город' ? 'active' : ''}`}
                onClick={() => setDistrict('Весь город')}
              >
                Весь город
              </button>
            </div>
          </section>

          {/* Секция диапазона цены */}
          <section className="filter-section">
            <span className="filter-section-title">Цена аренды в день</span>

            <div className="price-inputs-row">
              <div className="price-box">
                <span className="price-prefix">от</span>
                <input
                  type="number"
                  className="price-input"
                  value={priceFrom}
                  onChange={(e) => handleMinPriceChange(e.target.value)}
                />
                <span className="price-currency">₽</span>
              </div>

              <div className="price-box">
                <span className="price-prefix">до</span>
                <input
                  type="number"
                  className="price-input"
                  value={priceTo}
                  onChange={(e) => handleMaxPriceChange(e.target.value)}
                />
                <span className="price-currency">₽</span>
              </div>
            </div>

            <div className="range-slider-wrapper">
              <div className="range-track-bg" />
              <div
                className="range-track-active"
                style={{
                  left: `${leftPercent}%`,
                  width: `${widthPercent}%`,
                }}
              />
              <input
                type="range"
                min="0"
                max={MAX_PRICE}
                step="50"
                className="range-thumb-input"
                value={priceFrom}
                onChange={(e) => handleMinPriceChange(e.target.value)}
              />
              <input
                type="range"
                min="0"
                max={MAX_PRICE}
                step="50"
                className="range-thumb-input"
                value={priceTo}
                onChange={(e) => handleMaxPriceChange(e.target.value)}
              />
            </div>

            <p className="filter-hint">
              Бесплатные вещи и аренда по договорённости тоже учитываются
            </p>
          </section>
          {/* Секция выбора дат со встроенным календарём */}
          <section className="filter-section">
            <div className="filter-dates-header">
              <span className="filter-section-title">Когда нужна вещь</span>
              {(startDate || endDate) && (
                <button
                  type="button"
                  className="filter-clear-dates"
                  onClick={() => {
                    setStartDate(null);
                    setEndDate(null);
                  }}
                >
                  Очистить
                </button>
              )}
            </div>

            <div className="dates-row">
              <div
                className={`date-box ${startDate ? 'active' : ''}`}
                onClick={() => setIsCalendarOpen(!isCalendarOpen)}
              >
                <span className="date-box-label">Начало аренды</span>
                <span className="date-box-value">
                  {formatDateLabel(startDate)}
                </span>
              </div>

              <div
                className={`date-box ${endDate ? 'active' : ''}`}
                onClick={() => setIsCalendarOpen(!isCalendarOpen)}
              >
                <span className="date-box-label">Конец аренды</span>
                <span className="date-box-value">
                  {formatDateLabel(endDate || startDate)}
                </span>
              </div>
            </div>

            {isCalendarOpen && (
              <div className="item-calendar-card filter-calendar-card">
                <div className="item-calendar-top">
                  <span className="item-calendar-month">
                    {MONTHS_NOMINATIVE[month]} {year}
                  </span>

                  <div className="item-calendar-arrows">
                    <button
                      type="button"
                      className="item-cal-arrow"
                      disabled={isPrevDisabled}
                      onClick={handlePrevMonth}
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      className="item-cal-arrow"
                      onClick={handleNextMonth}
                    >
                      ›
                    </button>
                  </div>
                </div>

                <div className="item-calendar-weekdays">
                  {WEEKDAYS_SHORT.map((dayName) => (
                    <div key={dayName} className="item-calendar-weekday">
                      {dayName}
                    </div>
                  ))}
                </div>

                <div className="item-calendar-grid">
                  {calendarCells.map((dateObj, index) => {
                    if (!dateObj) {
                      return <div key={`empty-${index}`} className="item-cal-cell empty" />;
                    }

                    const time = dateObj.getTime();
                    const isPast = time < today.getTime();
                    const isToday = time === today.getTime();
                    const isStart = startDate && time === startDate.getTime();
                    const isEnd = endDate && time === endDate.getTime();
                    const isInRange =
                      startDate &&
                      endDate &&
                      time > startDate.getTime() &&
                      time < endDate.getTime();

                    let cellClass = 'item-cal-cell';
                    if (isPast) cellClass += ' past';
                    if (isToday) cellClass += ' today';
                    if (isStart || isEnd || isInRange) cellClass += ' selected';

                    return (
                      <button
                        key={time}
                        type="button"
                        disabled={isPast}
                        className={cellClass}
                        onClick={() => handleSelectDate(dateObj)}
                      >
                        {dateObj.getDate()}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Секция категорий */}
          <section className="filter-section">
            <span className="filter-section-title">Категория</span>

            <div className="categories-wrap">
              {CATEGORIES.map((catName) => (
                <button
                  key={catName}
                  type="button"
                  className={`filter-chip ${category === catName ? 'active' : ''}`}
                  onClick={() => setCategory(catName)}
                >
                  {catName}
                </button>
              ))}
            </div>
          </section>

          {/* Переключатель высокого рейтинга */}
          <section className="filter-section">
            <div
              className="rating-toggle-card"
              onClick={() => setHighRatingOnly(!highRatingOnly)}
            >
              <div className="rating-toggle-text">
                <strong>Рейтинг 4,8 и выше</strong>
                <span>Показывать только проверенных владельцев</span>
              </div>

              <button
                type="button"
                className={`lime-switch ${highRatingOnly ? 'on' : ''}`}
              >
                <span className="lime-switch-thumb" />
              </button>
            </div>
          </section>

          {/* Кнопки применить и сбросить */}
          <div className="filters-actions">
            <button
              type="button"
              className="btn-apply-filters"
              onClick={handleApplyFilters}
            >
              Показать вещи
            </button>

            <button
              type="button"
              className="btn-reset-filters"
              onClick={handleResetFilters}
            >
              Сбросить фильтры
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
