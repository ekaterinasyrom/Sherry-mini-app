import { useState, useEffect } from 'react';
import { router } from '../routes';
import { API_URL } from '../api';
import { ITEM_PLACEHOLDER } from '../utils/placeholder';

function loadFavoriteIds() {
  try {
    const raw = localStorage.getItem('favorite_ids');
    if (raw === null) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

export const Favorites = (props) => {
  const [favoriteIds, setFavoriteIds] = useState(loadFavoriteIds);
  const [allItems, setAllItems] = useState([]);

  useEffect(() => {
    fetch(`${API_URL}/api/items/feed`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        const formatted = data.map((item) => ({
          id: item.id,
          ownerId: item.owner_vk_id,
          ownerName: item.owner_name,
          title: item.title,
          description: item.description,
          category: item.category_name || 'Другое',
          district: (item.district_name || '').replace(/\s*район$/i, '').trim(),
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
              : ITEM_PLACEHOLDER,
        }));
        setAllItems(formatted);
      })
      .catch(() => {});

    const token = localStorage.getItem('vk_token');
    if (token) {
      fetch(`${API_URL}/api/users/me/favorites`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((ids) => {
          if (Array.isArray(ids)) {
            setFavoriteIds(ids);
            localStorage.setItem('favorite_ids', JSON.stringify(ids));
          }
        })
        .catch(() => {});
    }
  }, []);

  const favoriteItems = allItems.filter((item) => favoriteIds.includes(item.id));

  // Убираем вещь из избранного по клику на статус
  async function handleRemoveFavorite(e, itemId) {
    e.stopPropagation();
    const updated = favoriteIds.filter((id) => id !== itemId);
    setFavoriteIds(updated);
    localStorage.setItem('favorite_ids', JSON.stringify(updated));

    const token = localStorage.getItem('vk_token');
    if (token) {
      await fetch(`${API_URL}/api/users/me/favorites/${itemId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
  }

  // Считаем непрочитанные уведомления для колокольчика
  let unreadNotifications = 2;
  try {
    const savedNotifs = JSON.parse(localStorage.getItem('notifications_list'));
    if (Array.isArray(savedNotifs)) {
      unreadNotifications = savedNotifs.filter((item) => item.unread).length;
    }
  } catch (error) {
    unreadNotifications = 0;
  }


  // Переходим в карточку товара
  function handleOpenItem(item) {
    sessionStorage.setItem('selected_item', JSON.stringify(item));
    router.navigate('/item');
  }

  return (
    <div id={props.id} className="catalog-layout">
      <main className="catalog-scroll-area">
        <div className="catalog-content">
          {/* Верхняя кнопка назад */}
          <div className="map-top-nav">
            <button
              type="button"
              className="back-btn"
              onClick={() => router.navigate(-1)}
            >
              ‹
            </button>
          </div>

          {/* Заголовок экрана */}
          <header className="favorites-header">
            <h1>Избранное</h1>
          </header>

          {/* Сиреневый промо-баннер */}
          <div className="favorites-banner">
            <h2>Хорошие вещи не теряются</h2>
            <p>
              Всё, что понравилось, — здесь. Выбирайте даты и договаривайтесь об
              аренде.
            </p>
          </div>

          {/* Список сохранённых карточек */}
          {favoriteItems.length === 0 ? (
            <div className="empty-state">
              <p>В избранном пока пусто. Нажимайте на сердечко в каталоге, чтобы сохранить нужные вещи.</p>
            </div>
          ) : (
            <div className="favorites-list">
              {favoriteItems.map((item) => (
                <div
                  key={item.id}
                  className="favorite-row-card"
                  onClick={() => handleOpenItem(item)}
                >
                  <div className="favorite-row-img-wrap">
                    <img src={item.image} alt={item.title} />
                  </div>

                  <div className="favorite-row-info">
                    <h3>{item.title}</h3>
                    <p className="favorite-row-meta">
                      {item.district} · {item.distance}
                    </p>
                    <div className="favorite-row-price">{item.price}</div>
                    <button
                      type="button"
                      className="favorite-status-btn"
                      onClick={(e) => handleRemoveFavorite(e, item.id)}
                    >
                      <img
                        src="/heart-choose.png"
                        alt=""
                        className="favorite-heart-mark"
                      />
                      В избранном
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Нижняя панель навигации */}
      <nav className="tabbar-container">
        <button
          type="button"
          className="tabbar-item"
          onClick={() => router.navigate('/catalog')}
        >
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

        <button
          type="button"
          className="tabbar-item active"
          onClick={() => router.navigate('/favorites')}
        >
          <img
            src="/icons/heart-active.png"
            alt="Избранное"
            className="tabbar-icon"
          />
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
