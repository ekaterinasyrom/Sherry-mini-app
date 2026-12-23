import { useState, useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { router } from '../routes';
import { API_URL } from '../api';
import { ITEM_PLACEHOLDER } from '../utils/placeholder';

// Координаты районов города для кнопок на карте
const DISTRICTS_COORDS = {
  Ленинский: L.latLng(58.0105, 56.2342),
  Свердловский: L.latLng(57.9892, 56.2589),
  Дзержинский: L.latLng(58.0067, 56.1856),
  Мотовилихинский: L.latLng(58.0314, 56.3106),
  Индустриальный: L.latLng(57.9685, 56.1950),
  Кировский: L.latLng(58.0050, 55.9500),
  Орджоникидзевский: L.latLng(58.1150, 56.3650),
};


// Список доступных вещей на карте
const MAP_ITEMS = [];

// Центр города и сколько карточек показывать за раз
const CITY_CENTER = L.latLng(58.0105, 56.2502);
const PAGE_STEP = 4;

// Достаём число из строки цены
function getPriceNumber(priceText) {
  if (!priceText || priceText === 'Бесплатно') return 0;
  if (priceText === 'По договорённости') return null;
  const numbers = priceText.replace(/\D/g, '');
  if (numbers) {
    return Number(numbers);
  }
  return 0;
}
export const Map = (props) => {
  // Читаем сохранённые фильтры из памяти вкладки
  let savedFilters = null;
  try {
    savedFilters = JSON.parse(sessionStorage.getItem('catalog_filters'));
  } catch (error) {
    savedFilters = null;
  }

  let initialDistrict = null;
  if (savedFilters && savedFilters.district && savedFilters.district !== 'Весь город') {
    initialDistrict = savedFilters.district.replace(' район', '').trim();
  }

  // Основные состояния экрана карты
  const [selectedDistrict, setSelectedDistrict] = useState(initialDistrict);
  const [searchText, setSearchText] = useState(() => localStorage.getItem('map_search') || '');
  const [shownCount, setShownCount] = useState(PAGE_STEP);
  const [items, setItems] = useState(MAP_ITEMS);
  const [districtsCoords, setDistrictsCoords] = useState(DISTRICTS_COORDS);
  const userCity = localStorage.getItem('user_city') || 'Пермь';
  useEffect(() => {
    fetch(`${API_URL}/api/districts?city=${encodeURIComponent(userCity)}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (!Array.isArray(data) || data.length === 0) return;
        const coordsMap = {};
        data.forEach((d) => {
          if (d.lat != null && d.lng != null) {
            const cleanName = d.name.replace(/\s*район$/i, '').trim();
            coordsMap[cleanName] = L.latLng(d.lat, d.lng);
          }
        });
        if (Object.keys(coordsMap).length > 0) {
          setDistrictsCoords(coordsMap);
          const firstCoords = Object.values(coordsMap)[0];
          if (mapObjectRef.current && firstCoords) {
            mapObjectRef.current.setView(firstCoords, 11);
          }
        }
      })
      .catch(() => {});
  }, [userCity]);
  
  useEffect(() => {
    async function loadMapItems() {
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
              rate: Number(item.owner_rating ?? 0).toFixed(1),
              verified: true,
              priceFull:
                item.reward_type === 'free'
                  ? 'Бесплатно'
                  : item.reward_type === 'symbolic'
                  ? 'По договорённости'
                  : `${item.price_per_day} ₽ / день`,
              image:
                item.photos && item.photos.length > 0
                  ? item.photos[0].startsWith('http')
                    ? item.photos[0]
                    : `${API_URL}${item.photos[0].startsWith('/') ? '' : '/'}${item.photos[0]}`
                  : ITEM_PLACEHOLDER,
            }));
            setItems(formatted);
          }
        }
      } catch (e) {
        console.log('Сервер недоступен:', e);
      }
    }
    loadMapItems();
  }, []);
  // Ссылки на блок карты и маркеры
  const mapBoxRef = useRef(null);
  const mapObjectRef = useRef(null);
  const districtPinsRef = useRef({});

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


  // Обновляем выбранный район при возврате из экрана фильтров
  useEffect(() => {
    setSelectedDistrict(initialDistrict);
  }, [initialDistrict]);

  // Проверяем, введён ли поиск или выбраны ли фильтры
  let hasFilters = false;
  if (savedFilters) {
    if (
      (savedFilters.category && savedFilters.category !== 'Все вещи') ||
      (savedFilters.district && savedFilters.district !== 'Весь город') ||
      savedFilters.priceFrom > 0 ||
      savedFilters.highRatingOnly ||
      savedFilters.dateStart
    ) {
      hasFilters = true;
    }
  }

  const isSearchActive = true;

  // Фильтруем товары по названию, категории, цене и рейтингу
  const query = searchText.trim().toLowerCase();
  let matchedItems = [];

  if (isSearchActive) {
    matchedItems = items.filter((item) => {
      if (query && !item.title.toLowerCase().includes(query)) {
        return false;
      }

      if (savedFilters) {
        if (
          savedFilters.category &&
          savedFilters.category !== 'Все вещи' &&
          item.category !== savedFilters.category
        ) {
          return false;
        }

        const itemPrice = getPriceNumber(item.priceFull);
        if (itemPrice !== null) {
          const minPrice = savedFilters.priceFrom || 0;
          const maxPrice = savedFilters.priceTo || 999999;
          if (itemPrice < minPrice || itemPrice > maxPrice) {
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
  }

  // Считаем количество найденных вещей в каждом районе
  const countsByDistrict = {};
  matchedItems.forEach((item) => {
    const currentCount = countsByDistrict[item.district] || 0;
    countsByDistrict[item.district] = currentCount + 1;
  });

  // Итоговый список карточек под картой
  let displayedItems = matchedItems;
  if (selectedDistrict) {
    displayedItems = matchedItems.filter((item) => item.district === selectedDistrict);
  }

  const visibleItems = displayedItems.slice(0, shownCount);
  const hasMore = shownCount < displayedItems.length;

  // Создаём карту Leaflet один раз при загрузке экрана
  useEffect(() => {
    if (!mapBoxRef.current || mapObjectRef.current) return;

    const map = L.map(mapBoxRef.current, {
      center: CITY_CENTER,
      zoom: 11,
      zoomControl: false,
      attributionControl: false,
    });

    const tileHost = ['tile', 'openstreetmap', 'org'].join('.');
    L.tileLayer(`https://${tileHost}/{z}/{x}/{y}.png`, {
      maxZoom: 19,
    }).addTo(map);

    // Синяя точка местоположения пользователя
    const userMarkerIcon = L.divIcon({
      className: 'leaflet-custom-div-icon',
      html: '<div class="map-user-dot"></div>',
      iconSize: L.point(14, 14),
      iconAnchor: L.point(7, 7),
    });
    L.marker(L.latLng(58.0105, 56.2342), { icon: userMarkerIcon }).addTo(map);
    mapObjectRef.current = map;

    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapObjectRef.current = null;
    };
  }, []);

  // Обновляем капсулы районов со счётчиками на карте
  useEffect(() => {
    const map = mapObjectRef.current;
    if (!map) return;

    Object.values(districtPinsRef.current).forEach((marker) => marker.remove());
    districtPinsRef.current = {};

    if (!isSearchActive) return;

    Object.entries(districtsCoords).forEach(([districtName, coords]) => {
      const count = countsByDistrict[districtName] || 0;
      if (count === 0) return;

      const isActive = districtName === selectedDistrict;
      const activeClass = isActive ? 'active' : '';

      const pinIcon = L.divIcon({
        className: 'leaflet-custom-div-icon',
        html: `<button type="button" class="map-district-pin ${activeClass}">${districtName} · ${count}</button>`,
        iconSize: L.point(140, 32),
        iconAnchor: L.point(70, 16),
      });

      const marker = L.marker(coords, { icon: pinIcon }).addTo(map);

      marker.on('click', () => {
        if (selectedDistrict === districtName) {
          setSelectedDistrict(null);
        } else {
          setSelectedDistrict(districtName);
        }
        setShownCount(PAGE_STEP);
      });

      districtPinsRef.current[districtName] = marker;
    });
  }, [matchedItems, selectedDistrict, isSearchActive, districtsCoords]);

  // Плавно приближаем карту к выбранному району
  useEffect(() => {
    const map = mapObjectRef.current;
    if (!map) return;

    if (selectedDistrict && districtsCoords[selectedDistrict]) {
      map.flyTo(districtsCoords[selectedDistrict], 13, { duration: 0.8 });
    } else {
      map.flyTo(CITY_CENTER, 11, { duration: 0.8 });
    }
  }, [selectedDistrict, districtsCoords]);


  // Переход на карточку товара
  function handleOpenItem(item) {
    sessionStorage.setItem(
      'selected_item',
      JSON.stringify({
        ...item,
        price: item.priceFull,
      })
    );
    router.navigate('/item');
  }

  // Показать больше товаров в списке
  function handleShowMore() {
    setShownCount(shownCount + PAGE_STEP);
  }
  // Готовим подзаголовок с количеством найденных вещей
  let subHeaderText = 'Поиск по районам';
  if (isSearchActive) {
    const areaName = selectedDistrict ? selectedDistrict : 'Все районы';
    subHeaderText = `${areaName} · ${displayedItems.length} шт.`;
  }

  // Готовим заголовок списка под картой
  let listTitle = 'Ближе, чем кажется';
  if (selectedDistrict) {
    listTitle = `Район ${selectedDistrict}`;
  }

  return (
    <div id={props.id} className="catalog-layout">
      <main className="catalog-scroll-area">
        <div className="catalog-content">
          {/* Заголовок экрана карты и переключение на список */}
          <header className="map-header">
            <h1>Вещи по соседству</h1>
            <div className="map-sub-row">
              <span>{subHeaderText}</span>

              <div className="map-sub-actions">
                {selectedDistrict && (
                  <button
                    type="button"
                    className="reset-district-link"
                    onClick={() => {
                      setSelectedDistrict(null);
                      setShownCount(PAGE_STEP);
                      if (savedFilters) {
                        sessionStorage.setItem(
                          'catalog_filters',
                          JSON.stringify({ ...savedFilters, district: 'Весь город' })
                        );
                      }
                    }}
                  >
                    Сбросить
                  </button>
                )}

                <button
                  type="button"
                  className="list-switch-link"
                  onClick={() => {
                    localStorage.removeItem('map_search');
                    router.navigate('/catalog');
                  }}
                >
                  Списком
                </button>
              </div>
            </div>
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
                onChange={(e) => {
                  const newText = e.target.value;
                  setSearchText(newText);
                  localStorage.setItem('map_search', newText);
                  setSelectedDistrict(null);
                  setShownCount(PAGE_STEP);
                }}
              />
            </div>

            <button
              type="button"
              className="filter-btn"
              onClick={() => {
                localStorage.setItem('map_search', searchText);
                localStorage.setItem('filters_return_to', '/map');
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

          {/* Контейнер интерактивной карты */}
          <div className="map-card-container">
            <div ref={mapBoxRef} className="map-canvas" />
          </div>

          {/* Список найденных товаров под картой */}
          <section className="map-list-section">
            <h2>{listTitle}</h2>

            {!isSearchActive ? (
              <div className="empty-state">
                <p>Введите, что искать</p>
              </div>
            ) : displayedItems.length === 0 ? (
              <div className="empty-state">
                <p>По вашему запросу на карте ничего не найдено.</p>
              </div>
            ) : (
              <>
                <div className="nearby-cards-list">
                  {visibleItems.map((item) => {
                    const isSelected = selectedDistrict === item.district;
                    const cardClass = isSelected ? 'nearby-row-card selected' : 'nearby-row-card';

                    return (
                      <div
                        key={item.id}
                        className={cardClass}
                        onClick={() => handleOpenItem(item)}
                      >
                        <div className="nearby-row-img-wrap">
                          <img src={item.image} alt={item.title} />
                        </div>

                        <div className="nearby-row-info">
                          <h3>{item.title}</h3>
                          <p className="nearby-row-meta">{item.district}</p>
                          <div className="nearby-row-rating">
                             {item.ownerName}
                            <img src="/star.png" alt="Рейтинг" className="star-icon-img" />
                            <span>{item.rate}</span>
                            {item.verified && <span>· Проверенный профиль</span>}
                          </div>
                          <div className="nearby-row-price">{item.priceFull}</div>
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

            <p className="map-disclaimer">
              Пример расположения · точный адрес после заявки
            </p>
          </section>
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
