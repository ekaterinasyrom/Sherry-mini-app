import { useState, useEffect } from 'react';
import { router } from '../routes';
import { API_URL } from '../api';
import { ITEM_PLACEHOLDER } from '../utils/placeholder';

// Список всех вещей в каталоге
const ITEMS_LIST = [];

// Сколько карточек показывать за один раз и список категорий
const PAGE_STEP = 6;
const CATEGORIES = ['Все вещи', 'Техника', 'Инструменты', 'Спорт', 'Отдых', 'Для дома'];

// Приветствие по времени суток
function getGreetingText() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Доброе утро';
  if (hour >= 12 && hour < 18) return 'Добрый день';
  if (hour >= 18 && hour < 23) return 'Добрый вечер';
  return 'Доброй ночи';
}

// Достаём число из строки с ценой
function getPriceNumber(priceText) {
  if (!priceText || priceText === 'Бесплатно') return 0;
  if (priceText === 'По договорённости') return null;
  const numbers = priceText.replace(/\D/g, '');
  if (numbers) {
    return Number(numbers);
  }
  return 0;
}

export const Catalog = (props) => {
  // Читаем сохранённые фильтры из памяти вкладки
  let savedFilters = null;
  try {
    savedFilters = JSON.parse(sessionStorage.getItem('catalog_filters'));
  } catch (error) {
    savedFilters = null;
  }

  let startCategory = 'Все вещи';
  if (savedFilters && savedFilters.category) {
    startCategory = savedFilters.category;
  }

  // Основные состояния страницы
  const [selectedCategory, setSelectedCategory] = useState(startCategory);
  const [searchText, setSearchText] = useState('');
  const [shownCount, setShownCount] = useState(PAGE_STEP);
  const [favoriteIds, setFavoriteIds] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('favorite_ids'));
      return Array.isArray(saved) ? saved : [];
    } catch (error) {
      return [];
    }
  });
  const [items, setItems] = useState(ITEMS_LIST);

  useEffect(() => {
    async function loadFeed() {
      try {
        const res = await fetch(`${API_URL}/api/items/feed`);
        if (res.ok) {
          const data = await res.json();
          {
            const formatted = data.map((item) => ({
              id: item.id,
              ownerId: item.owner_vk_id,
              ownerName: item.owner_name,
              title: item.title,
              description: item.description,
              category: item.category_name || 'Другое',
              district: (item.district_name || 'Ленинский').replace(/\s*район$/i, '').trim(),
              price:
                item.reward_type === 'free'
                  ? 'Бесплатно'
                  : item.reward_type === 'symbolic'
                  ? 'По договорённости'
                  : `${item.price_per_day} ₽ / день`,
              rate: Number(item.owner_rating ?? 0).toFixed(1),
              image:
                item.photos && item.photos.length > 0
                  ? item.photos[0].startsWith('http')
                    ? item.photos[0]
                    : `${API_URL}${item.photos[0]}`
                  : 'ITEM_PLACEHOLDER',
            }));
            setItems(formatted);
          }
        }
      } catch (e) {
        console.log('Сервер недоступен:', e);
      }
    }
    loadFeed();
    const token = localStorage.getItem('vk_token');
    if (token) {
      fetch(`${API_URL}/api/users/me/favorites`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((favIds) => {
          if (Array.isArray(favIds)) {
            setFavoriteIds(favIds);
            localStorage.setItem('favorite_ids', JSON.stringify(favIds));
          }
        })
        .catch(() => {});
    }
  }, []);

  // Данные пользователя из localStorage
    // Данные пользователя из VK Bridge (fetchedUser) или localStorage
  const vkUser = props.fetchedUser;
  const firstName =
    (vkUser && vkUser.first_name) ||
    (localStorage.getItem('user_name') || 'Ангелина').trim().split(' ')[0];

  const userCity =
    (vkUser && vkUser.city && vkUser.city.title) ||
    localStorage.getItem('user_city') ||
    'Пермь';

  const savedAvatar =
    (vkUser && (vkUser.photo_200 || vkUser.photo_100)) ||
    localStorage.getItem('user_avatar') ||
    '';

  let userAvatar = '/icons/profile.png';
  if (savedAvatar && !savedAvatar.includes('unsplash.com')) {
    userAvatar = savedAvatar;
  }


  // Считаем новые заявки для колокольчика
  let unreadNotifications = 0;
  try {
    const savedNotifs = JSON.parse(localStorage.getItem('notifications_list'));
    if (Array.isArray(savedNotifs)) {
      unreadNotifications = savedNotifs.filter((item) => item.unread).length;
    }
  } catch (error) {
    unreadNotifications = 0;
  }


  // Добавляем или убираем вещь из избранного
  async function handleToggleFavorite(itemId) {
    const isAlreadyFav = favoriteIds.includes(itemId);
    const updated = isAlreadyFav
      ? favoriteIds.filter((id) => id !== itemId)
      : [...favoriteIds, itemId];

    setFavoriteIds(updated);
    localStorage.setItem('favorite_ids', JSON.stringify(updated));

    const token = localStorage.getItem('vk_token');
    if (token) {
      try {
        await fetch(`${API_URL}/api/users/me/favorites/${itemId}`, {
          method: isAlreadyFav ? 'DELETE' : 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch (e) {
        console.log('Ошибка обновления избранного:', e);
      }
    }
  }


  // Открываем страницу карточки товара
  function handleOpenItem(item) {
    sessionStorage.setItem('selected_item', JSON.stringify(item));
    router.navigate('/item');
  }

  // Переключаем категорию
  function handleCategoryClick(newCategory) {
    setSelectedCategory(newCategory);
    setShownCount(PAGE_STEP);

    if (savedFilters) {
      const updatedFilters = { ...savedFilters, category: newCategory };
      sessionStorage.setItem('catalog_filters', JSON.stringify(updatedFilters));
    }
  }

  // Поиск по названию
  function handleSearchInput(e) {
    setSearchText(e.target.value);
    setShownCount(PAGE_STEP);
  }

  // Кнопка "Загрузить ещё"
  function handleShowMore() {
    setShownCount(shownCount + PAGE_STEP);
  }

  // Фильтруем список товаров по категории и настройкам из фильтров
  const filteredBySettings = items.filter((item) => {
    if (selectedCategory !== 'Все вещи' && item.category !== selectedCategory) {
      return false;
    }

    if (savedFilters) {
      if (savedFilters.district && savedFilters.district !== 'Весь город') {
        const districtName = savedFilters.district.replace(' район', '').trim();
        if (item.district !== districtName) {
          return false;
        }
      }

      const itemPrice = getPriceNumber(item.price);
      if (itemPrice !== null) {
        if (itemPrice < savedFilters.priceFrom || itemPrice > savedFilters.priceTo) {
          return false;
        }
      }


      if (savedFilters.highRatingOnly && Number(item.rate) < 4.8) {
        return false;
      }

      if (savedFilters.dateStart && Array.isArray(item.bookedRanges)) {
        const filterStart = savedFilters.dateStart;
        const filterEnd = savedFilters.dateEnd || savedFilters.dateStart;
        const isBusy = item.bookedRanges.some(
          (range) => filterStart <= range.end && filterEnd >= range.start
        );
        if (isBusy) {
          return false;
        }
      }
    }

    return true;
  });

  // Фильтруем по строке поиска
  const query = searchText.trim().toLowerCase();
  const finalItems = filteredBySettings.filter((item) =>
    item.title.toLowerCase().includes(query)
  );

  const visibleItems = finalItems.slice(0, shownCount);
  const hasMore = shownCount < finalItems.length;
  return (
    <div id={props.id} className="catalog-layout">
      <main className="catalog-scroll-area">
        <div className="catalog-content">
          {/* Шапка с приветствием и аватаром */}
          <header className="catalog-header-block">
            <div className="header-info">
              <h1>
                {getGreetingText()}, {firstName}
              </h1>
              <p>{userCity}</p>
            </div>
            <img
              src={userAvatar}
              alt={firstName}
              className="header-avatar"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = ITEM_PLACEHOLDER;
              }}
            />
          </header>

          {/* Строка поиска и кнопка фильтров */}
          <div className="search-row">
            <div className="search-input-wrapper">
              <img
                src="/search.png"
                alt="Поиск"
                className="search-icon-img"
              />
              <input
                type="text"
                placeholder="Что хотите арендовать?"
                className="main-search-input"
                value={searchText}
                onChange={handleSearchInput}
              />
            </div>
            <button
              type="button"
              className="filter-btn"
              onClick={() => {
                localStorage.setItem('filters_return_to', '/catalog');
                router.navigate('/filters');
              }}
            >
              <img
                src="/filter.png"
                alt="Фильтры"
                className="btn-icon-img"
              />
            </button>
          </div>

          {/* Промо-баннер */}
          <div className="promo-banner solid-lime">
            <h2>
              Зачем покупать,
              <br />
              если можно арендовать?
            </h2>
            <p>Для планов, хобби и маленьких открытий</p>
          </div>

          {/* Лента категорий */}
          <div className="filters-scroll">
            {CATEGORIES.map((categoryName) => (
              <button
                key={categoryName}
                type="button"
                className={`filter-chip ${selectedCategory === categoryName ? 'active' : ''}`}
                onClick={() => handleCategoryClick(categoryName)}
              >
                {categoryName}
              </button>
            ))}
          </div>

          {/* Секция карточек товаров */}
          <div className="nearby-section">
            <div className="section-title-row">
              <h3>Находки рядом</h3>
              <button
                type="button"
                className="map-link"
                onClick={() => {
                  localStorage.setItem('map_search', searchText);
                  localStorage.setItem('map_filter', selectedCategory);
                  router.navigate('/map');
                }}
              >
                <img
                  src="/pin.png"
                  alt="Карта"
                  className="btn-icon-img"
                />
                Карта
              </button>
            </div>

            {filteredBySettings.length === 0 ? (
              <div className="empty-state">
                <p>По выбранным фильтрам ничего не найдено.</p>
              </div>
            ) : finalItems.length === 0 ? (
              <div className="empty-state">
                <p>Извините, ничего не найдено.</p>
              </div>
            ) : (
              <>
                <div className="items-grid">
                  {visibleItems.map((item) => {
                    const isFavorite = favoriteIds.includes(item.id);
                    const heartSrc = isFavorite ? '/heart-choose.png' : '/heart.png';

                    return (
                      <div
                        key={item.id}
                        className="item-card"
                        style={{ cursor: 'pointer' }}
                        onClick={() => handleOpenItem(item)}
                      >
                        <div className="item-image-wrapper shadow-volume">
                          <img
                            src={item.image}
                            alt={item.title}
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = ITEM_PLACEHOLDER;
                            }}
                          />
                          <button
                            type="button"
                            className={`heart-icon shadow-sm ${isFavorite ? 'active' : ''}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleFavorite(item.id);
                            }}
                          >
                            <img
                              src={heartSrc}
                              alt="В избранное"
                              className="heart-icon-img"
                            />
                          </button>
                        </div>

                        <div className="item-details">
                          <h4>{item.title}</h4>
                          <p className="item-location">{item.district}</p>
                          <div className="item-footer">
                            <span className="item-price">{item.price}</span>
                            <span className="item-rating">
                              {item.ownerName}
                              <img src="/star.png" alt="Рейтинг" className="star-icon-img" />
                              {item.rate}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {hasMore && (
                  <button
                    type="button"
                    className="load-more-btn"
                    onClick={handleShowMore}
                  >
                    Загрузить ещё
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </main>

      {/* Нижняя панель навигации */}
      <nav className="tabbar-container">
        <button
          type="button"
          className="tabbar-item active"
          onClick={() => router.navigate('/catalog')}
        >
          <img src="/icons/catalog-active.png" alt="Каталог" className="tabbar-icon" />
        </button>

        <button
          type="button"
          className="tabbar-item"
          onClick={() => router.navigate('/notifications')}
        >
          <div className="tabbar-icon-wrapper">
            <img src="/icons/bell.png" alt="Уведомления" className="tabbar-icon" />
            {unreadNotifications > 0 && (
              <span className="notification-badge">
                {unreadNotifications > 99 ? '99+' : unreadNotifications}
              </span>
            )}
          </div>
        </button>

        <button
          type="button"
          className="tabbar-item"
          onClick={() => router.navigate('/favorites')}
        >
          <img src="/icons/heart.png" alt="Избранное" className="tabbar-icon" />
        </button>

        <button
          type="button"
          className="tabbar-item"
          onClick={() => router.navigate('/profile')}
        >
          <img src="/icons/profile.png" alt="Профиль" className="tabbar-icon" />
        </button>
      </nav>
    </div>
  );
};
