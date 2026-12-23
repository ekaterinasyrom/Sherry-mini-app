import { useState, useEffect } from 'react';
import { router } from '../routes';
import { API_URL } from '../api';
import { ITEM_PLACEHOLDER } from '../utils/placeholder';

// TODO: BACKEND — временные моки для работы фронтенда без сервера
const CITIES_MOCK = [
  {
    id: 2,
    name: 'Санкт-Петербург',
    districts: [
      'Адмиралтейский', 'Василеостровский', 'Выборгский', 'Калининский',
      'Кировский', 'Колпинский', 'Красногвардейский', 'Красносельский',
      'Кронштадтский', 'Курортный', 'Московский', 'Невский',
      'Петроградский', 'Петродворцовый', 'Приморский', 'Пушкинский',
      'Фрунзенский', 'Центральный',
    ],
  },
  {
    id: 1,
    name: 'Москва',
    districts: [
      'Центральный', 'Северный', 'Северо-Восточный', 'Восточный',
      'Юго-Восточный', 'Южный', 'Юго-Западный', 'Западный',
      'Северо-Западный', 'Зеленоградский', 'Новомосковский', 'Троицкий',
    ],
  },
  {
    id: 110,
    name: 'Пермь',
    districts: [
      'Дзержинский', 'Индустриальный', 'Кировский', 'Ленинский',
      'Мотовилихинский', 'Орджоникидзевский', 'Свердловский',
    ],
  },
  {
    id: 49,
    name: 'Екатеринбург',
    districts: [
      'Академический', 'Верх-Исетский', 'Железнодорожный', 'Кировский',
      'Ленинский', 'Октябрьский', 'Орджоникидзевский', 'Чкаловский',
    ],
  },
  {
    id: 60,
    name: 'Казань',
    districts: [
      'Авиастроительный', 'Вахитовский', 'Кировский', 'Московский',
      'Ново-Савиновский', 'Приволжский', 'Советский',
    ],
  },
];

// TODO: BACKEND — GET /api/cities?q={searchQuery}
// Ожидаемый ответ: массив объектов [{ id: number, name: string }]
async function fetchCitiesApi(searchQuery = '') {
  const q = searchQuery.trim().toLowerCase();
  return CITIES_MOCK
    .filter((c) => c.name.toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'))
    .map(({ id, name }) => ({ id, name }));
}

// TODO: BACKEND — GET /api/districts?city_id={cityId}&city={cityName}
// Ожидаемый ответ: массив строк ['Ленинский', 'Свердловский', ...]
async function fetchDistrictsApi(cityName) {
  const found = CITIES_MOCK.find(
    (c) => c.name.toLowerCase() === String(cityName).toLowerCase()
  );
  return found ? found.districts : [];
}
// TODO: BACKEND — заменить на данные из GET /api/profile
const PROFILE_MOCK = {
  defaultName: 'Пользователь',
  defaultCity: 'Пермь',
  defaultDistrict: 'Ленинский',
  stats: { rating: '0,0', rentsCount: 0 },
  myItems: [],
  completedBookings: [],
  reviews: [],
};

function getUnreadNotificationsCount() {
  try {
    const saved = JSON.parse(localStorage.getItem('notifications_list'));
    return Array.isArray(saved) ? saved.filter((item) => item.unread).length : 2;
  } catch (error) {
    return 0;
  }
}

function getUserBookings() {
  try {
    const parsed = JSON.parse(localStorage.getItem('rental_requests'));
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch (error) {
    // оставляем мок
  }
  return PROFILE_MOCK.completedBookings;
}

function formatBookingStatus(status) {
  const statusMap = {
    completed: 'Сделка совершилась',
    approved: 'Подтверждено',
    rejected: 'Отклонено',
    pending: 'Ожидает ответа',
  };
  return statusMap[status] || 'Ожидает ответа';
}
export const Profile = ({ fetchedUser, ...props }) => {
  const [activeTab, setActiveTab] = useState('my-items');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [itemsVersion, setItemsVersion] = useState(0);
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [serverProfile, setServerProfile] = useState(null);
  const [serverBookings, setServerBookings] = useState([]);
  // подгружает данные пользователя
  useEffect(() => {
    const token = localStorage.getItem('vk_token');
    if (!token) return;

    fetch(`${API_URL}/api/users/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setServerProfile(data);
      })
      .catch(() => {});

    fetch(`${API_URL}/api/bookings`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data)) {
          const formatted = data.map((b) => ({
            id: b.id,
            itemId: b.item_id,
            ownerId: b.owner_vk_id,
            itemTitle: b.item_title,
            itemImage: b.item_photo
              ? b.item_photo.startsWith('http')
                ? b.item_photo
                : `${API_URL}${b.item_photo}`
              : ITEM_PLACEHOLDER,
            periodText: `${b.start_date} – ${b.end_date}`,
            totalPriceText: b.total_price > 0 ? `${b.total_price} ₽` : 'Бесплатно',
            status: b.status,
          }));
          setServerBookings(formatted);
        }
      })
      .catch(() => {});
  }, []);

  const [isDarkTheme, setIsDarkTheme] = useState(() =>
    document.body.classList.contains('dark-theme')
  );

  // Определяем стартовый город из VK Bridge или localStorage
  const vkOrSavedCity =
    (fetchedUser && fetchedUser.city && fetchedUser.city.title) ||
    localStorage.getItem('user_city') ||
    PROFILE_MOCK.defaultCity;

  const isSupportedCity = CITIES_MOCK.some(
    (c) => c.name.toLowerCase() === String(vkOrSavedCity).toLowerCase()
  );
  const initialCity = isSupportedCity ? vkOrSavedCity : PROFILE_MOCK.defaultCity;

  const [userCity, setUserCity] = useState(initialCity);
  const [citySearch, setCitySearch] = useState('');
  const [citiesList, setCitiesList] = useState(() =>
    CITIES_MOCK.map(({ id, name }) => ({ id, name }))
  );
  const [showCityList, setShowCityList] = useState(false);

  const [cityDistricts, setCityDistricts] = useState(() => {
    const found = CITIES_MOCK.find((c) => c.name === initialCity);
    return found ? found.districts : [];
  });
  const [userDistrict, setUserDistrict] = useState(() => {
    const savedDistrict = localStorage.getItem('user_district');
    const found = CITIES_MOCK.find((c) => c.name === initialCity);
    const available = found ? found.districts : [];
    if (savedDistrict && available.includes(savedDistrict)) {
      return savedDistrict;
    }
    return available[0] || '';
  });
  const [districtSearch, setDistrictSearch] = useState('');
  const [showDistrictList, setShowDistrictList] = useState(false);

  const userName = fetchedUser
    ? `${fetchedUser.first_name} ${fetchedUser.last_name}`
    : localStorage.getItem('user_name') || PROFILE_MOCK.defaultName;

  const savedAvatar = localStorage.getItem('user_avatar') || '';
  let userAvatar = '/icons/profile.png';
  if (fetchedUser && fetchedUser.photo_200) {
    userAvatar = fetchedUser.photo_200;
  } else if (savedAvatar && !savedAvatar.includes('unsplash.com')) {
    userAvatar = savedAvatar;
  }

  const starIconSrc = isDarkTheme ? '/white_star.png' : '/star.png';
  const unreadNotifications = getUnreadNotificationsCount();
  const rentalRequests = serverBookings.length > 0 ? serverBookings : getUserBookings();

  // Читаем активный черновик бронирования из localStorage
  let currentBookingDraft = null;
  try {
    currentBookingDraft = JSON.parse(localStorage.getItem('active_booking_draft'));
  } catch (e) {
    currentBookingDraft = null;
  }

  // Если черновик уже отправлен в заявки — не показываем его
  const isDraftSubmitted =
    currentBookingDraft &&
    rentalRequests.some((req) => Number(req.itemId) === Number(currentBookingDraft.itemId));

  const showBookingDraft = Boolean(currentBookingDraft && !isDraftSubmitted);

  function handleDeleteBookingDraft(e) {
    e.stopPropagation();
    localStorage.removeItem('active_booking_draft');
    sessionStorage.removeItem('booking_draft');
    setItemsVersion(itemsVersion + 1);
  }


  // Скрываем часть отзывов только если их больше 5
    const profileReviews = serverProfile?.reviews
    ? serverProfile.reviews.map((r) => ({
        id: r.id,
        author: r.author_name,
        date: r.created_at,
        rating: r.rating,
        text: r.comment,
        avatar: '/icons/profile.png',
      }))
    : PROFILE_MOCK.reviews;

  const hasMoreThanFiveReviews = profileReviews.length > 5;
  const visibleReviews =
    hasMoreThanFiveReviews && !showAllReviews
      ? profileReviews.slice(0, 5)
      : profileReviews;

  const filteredCities = citiesList.filter((c) =>
    c.name.toLowerCase().includes(citySearch.trim().toLowerCase())
  );

  const filteredDistricts = cityDistricts.filter((d) =>
    d.toLowerCase().includes(districtSearch.trim().toLowerCase())
  );

  async function handleCityInputChange(value) {
    setCitySearch(value);
    const nextCities = await fetchCitiesApi(value);
    setCitiesList(nextCities);
  }

  // TODO: BACKEND — здесь можно отправлять PATCH /api/profile/location { city_id, city, district }
  async function handleSelectCity(cityObj) {
    setUserCity(cityObj.name);
    setCitySearch('');
    setShowCityList(false);
    localStorage.setItem('user_city', cityObj.name);
    if (cityObj.id) {
      localStorage.setItem('user_city_id', String(cityObj.id));
    }

    const districts = await fetchDistrictsApi(cityObj.name);
    setCityDistricts(districts);
    const firstDistrict = districts[0] || '';
    setUserDistrict(firstDistrict);
    setDistrictSearch('');
    localStorage.setItem('user_district', firstDistrict);
  }

  // TODO: BACKEND — здесь можно отправлять PATCH /api/profile/location { city, district }
  async function handleSelectDistrict(districtName) {
    setUserDistrict(districtName);
    setDistrictSearch('');
    setShowDistrictList(false);
    localStorage.setItem('user_district', districtName);

    const token = localStorage.getItem('vk_token');
    if (token) {
      await fetch(`${API_URL}/api/users/me/location`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ city: userCity, district_name: districtName }),
      }).catch(() => {});
    }
  }


  function handleToggleTheme() {
    const nextState = !isDarkTheme;
    setIsDarkTheme(nextState);
    document.body.classList.toggle('dark-theme', nextState);
  }

  function handleContinueDraft() {
    if (!currentBookingDraft) return;
    sessionStorage.setItem('booking_draft', JSON.stringify(currentBookingDraft));
    router.navigate('/booking');
  }

  return (
    <div id={props.id} className="catalog-layout">
      <main className="catalog-scroll-area">
        <div className="catalog-content">
          <div className="profile-top-nav">
            <button type="button" className="back-btn" onClick={() => router.navigate(-1)}>
              ‹
            </button>
            <button
              type="button"
              className="profile-settings-link"
              onClick={() => setSettingsOpen(!settingsOpen)}
            >
              Настройки
            </button>
          </div>

          <header className="profile-header">
            <h1>Мой профиль</h1>
          </header>

          {settingsOpen && (
            <div className="profile-settings-card">
              {!isSupportedCity && (
                <p className="profile-city-notice">
                  Город «{vkOrSavedCity}» из VK пока не подключён. Выберите один из
                  доступных городов ниже.
                </p>
              )}

              <div className="profile-location-field">
                <span className="profile-settings-label">Город</span>
                <input
                  type="text"
                  className="profile-location-input"
                  placeholder="Выберите город из списка"
                  value={showCityList ? citySearch : userCity}
                  onFocus={() => {
                    setCitySearch('');
                    setShowCityList(true);
                    setShowDistrictList(false);
                  }}
                  onBlur={() => setTimeout(() => setShowCityList(false), 150)}
                  onChange={(e) => handleCityInputChange(e.target.value)}
                />

                {showCityList && (
                  <div className="profile-suggestions-list">
                    {filteredCities.length > 0 ? (
                      filteredCities.map((cityObj) => (
                        <button
                          key={cityObj.id || cityObj.name}
                          type="button"
                          className={`profile-suggestion-item ${userCity === cityObj.name ? 'selected' : ''}`}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectCity(cityObj);
                          }}
                        >
                          <span>{cityObj.name}</span>
                        </button>
                      ))
                    ) : (
                      <div className="profile-suggestion-empty">
                        Этот город пока не подключён. Выберите город из списка.
                      </div>
                    )}
                  </div>
                )}
              </div>

              {cityDistricts.length > 0 && (
                <div className="profile-location-field">
                  <span className="profile-settings-label">Район</span>
                  <input
                    type="text"
                    className="profile-location-input"
                    placeholder="Выберите район из списка"
                    value={showDistrictList ? districtSearch : userDistrict}
                    onFocus={() => {
                      setDistrictSearch('');
                      setShowDistrictList(true);
                      setShowCityList(false);
                    }}
                    onBlur={() => setTimeout(() => setShowDistrictList(false), 150)}
                    onChange={(e) => setDistrictSearch(e.target.value)}
                  />

                  {showDistrictList && filteredDistricts.length > 0 && (
                    <div className="profile-suggestions-list">
                      {filteredDistricts.map((districtName) => (
                        <button
                          key={districtName}
                          type="button"
                          className={`profile-suggestion-item ${userDistrict === districtName ? 'selected' : ''}`}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectDistrict(districtName);
                          }}
                        >
                          <span>{districtName}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="profile-settings-divider" />

              <div className="profile-settings-row">
                <span>Тёмная тема оформления</span>
                <button type="button" className="filter-chip" onClick={handleToggleTheme}>
                  {isDarkTheme ? 'Выключить' : 'Включить'}
                </button>
              </div>

              <div className="profile-settings-row">
                <span>Выйти из аккаунта</span>
                <button
                  type="button"
                  className="profile-logout-btn"
                  onClick={() => {
                    localStorage.removeItem('vk_token');
                    localStorage.removeItem('user_id');
                    localStorage.removeItem('user_name');
                    localStorage.removeItem('user_avatar');
                    localStorage.removeItem('favorite_ids');
                    localStorage.removeItem('notifications_list');
                    router.navigate('/');
                  }}
                >
                  Выйти
                </button>
              </div>
            </div>
          )}

          <section className="profile-hero-card">
            <img
              src={userAvatar}
              alt={userName}
              className="profile-hero-avatar"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = '/icons/profile.png';
              }}
            />

            <h2 className="profile-hero-name">{userName}</h2>
            <p className="profile-hero-location">
              {userCity}
              {userDistrict ? ` · ${userDistrict}` : ''}
            </p>

            <div className="profile-verified-badge">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M13.3 4.3L6 11.6L2.7 8.3"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Профиль подтверждён VK</span>
            </div>

            <div className="profile-stats-grid">
              <div className="profile-stat-item">
                <strong>
                  {serverProfile
                    ? Number(serverProfile.rating).toFixed(1).replace('.', ',')
                    : PROFILE_MOCK.stats.rating}
                </strong>
                <span>Рейтинг</span>
              </div>
              <div className="profile-stat-item">
                <strong>
                  {serverProfile ? serverProfile.rents_count : PROFILE_MOCK.stats.rentsCount}
                </strong>
                <span>Аренд</span>
              </div>
              <button
                type="button"
                className="profile-stat-btn"
                onClick={() => {
                  setReviewsOpen(!reviewsOpen);
                  setShowAllReviews(false);
                }}
              >
                <strong>{profileReviews.length}</strong>
                <span>Отзывов</span>
              </button>
            </div>
          </section>
          {reviewsOpen && (
            <section className="profile-reviews-dropdown">
              <div className="profile-reviews-header">
                <h2 className="profile-section-title">Отзывы о вас</h2>
                <button
                  type="button"
                  className="profile-settings-link"
                  onClick={() => setReviewsOpen(false)}
                >
                  Скрыть
                </button>
              </div>

              {visibleReviews.map((review) => (
                <div key={review.id} className="item-review-card">
                  <div className="item-review-top">
                    <img src={review.avatar} alt={review.author} className="item-review-avatar" />
                    <div>
                      <div className="item-review-author">
                        {review.author} <span>· {review.date}</span>
                      </div>
                      <div className="item-review-stars">
                        {Array.from({ length: review.rating }).map((_, idx) => (
                          <img
                            key={idx}
                            src={starIconSrc}
                            alt=""
                            className="item-review-star-icon"
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                  <p className="item-review-text">{review.text}</p>
                </div>
              ))}

              {hasMoreThanFiveReviews && !showAllReviews && (
                <button
                  type="button"
                  className="load-more-btn"
                  onClick={() => setShowAllReviews(true)}
                >
                  Все {PROFILE_MOCK.reviews.length}
                </button>
              )}
            </section>
          )}

          {showBookingDraft && (
            <section className="profile-upcoming-card" onClick={handleContinueDraft}>
              <div className="profile-upcoming-top">
                <span className="profile-upcoming-label">БЛИЖАЙШАЯ АРЕНДА</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span className="profile-upcoming-status">Черновик</span>
                  <button
                    type="button"
                    className="profile-draft-delete-btn"
                    onClick={handleDeleteBookingDraft}
                  >
                    Удалить
                  </button>
                </div>
              </div>

              <div className="profile-upcoming-body">
                <div className="profile-upcoming-img-wrap">
                  <img
                    src={currentBookingDraft.itemImage || ITEM_PLACEHOLDER}
                    alt={currentBookingDraft.itemTitle}
                  />
                </div>
                <div className="profile-upcoming-info">
                  <h3>{currentBookingDraft.itemTitle}</h3>
                  <p>{currentBookingDraft.periodText}</p>
                  <span className="profile-upcoming-link">Продолжить бронирование</span>
                </div>
              </div>
            </section>
          )}



          <div className="profile-tabs-bar">
            <button
              type="button"
              className={`profile-tab-btn ${activeTab === 'my-items' ? 'active' : ''}`}
              onClick={() => setActiveTab('my-items')}
            >
              Мои вещи
            </button>
            <button
              type="button"
              className={`profile-tab-btn ${activeTab === 'bookings' ? 'active' : ''}`}
              onClick={() => setActiveTab('bookings')}
            >
              Мои бронирования
            </button>
          </div>

          {activeTab === 'my-items' && (() => {
            let savedDraft = null;
            let publishedItems = [];
            let statusOverrides = {};
            try {
              localStorage.removeItem('my_published_items');
              savedDraft = JSON.parse(localStorage.getItem('new_item_draft'));
              statusOverrides = JSON.parse(localStorage.getItem('my_items_status')) || {};
            } catch (e) {
              // игнорируем
            }
            const serverItemsFormatted = (serverProfile?.my_items || []).map((it) => ({
              id: it.id,
              title: it.title,
              description: it.description,
              category: it.category_name,
              district: (it.district_name || '').replace(/\s*район$/i, '').trim(),
              price: `${it.price_per_day} ₽ / день`,
              status: statusOverrides[it.id] || 'Активно',
              image:
                it.photos && it.photos.length > 0
                  ? it.photos[0].startsWith('http')
                    ? it.photos[0]
                    : `${API_URL}${it.photos[0]}`
                  : ITEM_PLACEHOLDER,
            }));

            const mockItemsWithStatus = PROFILE_MOCK.myItems.map((it) => ({
              ...it,
              status: statusOverrides[it.id] || it.status,
            }));
            const allMyItems = [
              ...(savedDraft ? [savedDraft] : []),
              ...serverItemsFormatted,
            ];



            function handleDeleteDraft(e) {
              e.stopPropagation();
              localStorage.removeItem('new_item_draft');
              setItemsVersion(itemsVersion + 1);
            }

            function handleMyItemClick(item) {
              if (item.status === 'Черновик') {
                sessionStorage.removeItem('editing_item');
                router.navigate('/new-item');
                return;
              }
              sessionStorage.setItem(
                'selected_item',
                JSON.stringify({
                  ...item,
                  isOwner: true,
                  isPublished: item.status === 'Активно',
                })
              );
              router.navigate('/item');
            }

            return (
              <section className="profile-tab-section">
                <h2 className="profile-section-title">Ваши объявления</h2>
                <div className="favorites-list">
                  {allMyItems.map((item) => (
                    <div
                      key={item.id}
                      className="favorite-row-card"
                      onClick={() => handleMyItemClick(item)}
                    >
                      <div className="favorite-row-img-wrap">
                        <img src={item.image} alt={item.title} />
                      </div>
                      <div className="favorite-row-info">
                        <h3>{item.title}</h3>
                        <p className="favorite-row-meta">{item.district}</p>
                        <div className="favorite-row-price">{item.price}</div>
                        <div className="profile-item-bottom-row">
                          <span
                            className={
                              item.status === 'Активно'
                                ? 'profile-item-active-tag'
                                : 'profile-item-draft-tag'
                            }
                          >
                            {item.status}
                          </span>
                          {item.status === 'Черновик' && (
                            <button
                              type="button"
                              className="profile-draft-delete-btn"
                              onClick={handleDeleteDraft}
                            >
                              Удалить
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  className="btn-profile-add-item"
                  onClick={() => router.navigate('/new-item')}
                >
                  + Разместить свою вещь
                </button>
              </section>
            );
          })()}

          {activeTab === 'bookings' && (
            <section className="profile-tab-section">
              <h2 className="profile-section-title">История и заявки</h2>
              {rentalRequests.length === 0 ? (
                <div className="empty-state">
                  <p>Подтверждённых бронирований пока нет.</p>
                </div>
              ) : (
                <div className="favorites-list">
                  {rentalRequests.map((req, index) => (
                    <div
                      key={req.id || index}
                      className="favorite-row-card"
                      onClick={() => {
                        sessionStorage.setItem(
                          'selected_item',
                          JSON.stringify({
                            id: req.itemId || 2,
                            ownerId: req.ownerId || 902,
                            title: req.itemTitle || 'Аренда вещи',
                            price: req.totalPriceText || req.priceLabel || '350 ₽ / день',
                            image: req.itemImage || ITEM_PLACEHOLDER,
                            hasCompletedRent: req.status === 'completed',
                          })
                        );
                        router.navigate('/item');
                      }}
                    >
                      <div className="favorite-row-img-wrap">
                        <img
                          src={req.itemImage || ITEM_PLACEHOLDER}
                          alt={req.itemTitle || 'Аренда вещи'}
                        />
                      </div>
                      <div className="favorite-row-info">
                        <h3>{req.itemTitle || 'Аренда вещи'}</h3>
                        {req.periodText && (
                          <p className="favorite-row-meta">{req.periodText}</p>
                        )}
                        <div className="profile-item-bottom-row">
                          <p className="favorite-row-meta" style={{ margin: 0 }}>
                            Статус: {formatBookingStatus(req.status)}
                          </p>
                          {(req.status === 'pending' || req.status === 'approved') && (
                            <a
                              href={`https://vk.ru/id${req.ownerId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="profile-settings-link"
                              style={{
                                fontSize: '12px',
                                fontWeight: 600,
                                textDecoration: 'none',
                              }}
                              onClick={(e) => e.stopPropagation()}
                            >
                              Написать
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </main>

      <nav className="tabbar-container">
        <button type="button" className="tabbar-item" onClick={() => router.navigate('/catalog')}>
          <img src="/icons/catalog.png" alt="Каталог" className="tabbar-icon" />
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

        <button type="button" className="tabbar-item" onClick={() => router.navigate('/favorites')}>
          <img src="/icons/heart.png" alt="Избранное" className="tabbar-icon" />
        </button>

        <button type="button" className="tabbar-item active" onClick={() => router.navigate('/profile')}>
          <img src="/icons/profile-active.png" alt="Профиль" className="tabbar-icon" />
        </button>
      </nav>
    </div>
  );
};
