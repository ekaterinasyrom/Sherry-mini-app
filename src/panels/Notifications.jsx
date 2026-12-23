import { useState, useEffect } from 'react';
import { router } from '../routes';
import { API_URL } from '../api';

const NOW = Date.now();
const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

function formatRelativeTime(timestamp, fallbackText) {
  if (!timestamp) return fallbackText || 'Только что';

  const parsedTime =
    typeof timestamp === 'number' ? timestamp : Date.parse(String(timestamp));

  if (Number.isNaN(parsedTime)) {
    return fallbackText || 'Только что';
  }

  const diff = Math.max(0, Date.now() - parsedTime);

  if (diff < MINUTE_MS) return 'Только что';
  if (diff < HOUR_MS) return `${Math.floor(diff / MINUTE_MS)} мин назад`;
  if (diff < DAY_MS) return `${Math.floor(diff / HOUR_MS)} ч назад`;
  if (diff < 2 * DAY_MS) return 'Вчера';
  return `${Math.floor(diff / DAY_MS)} дн назад`;
}

// TODO: BACKEND — заменить на данные из GET /api/notifications
const DEFAULT_NOTIFICATIONS = [
  {
    id: 'sys-1',
    section: 'earlier',
    createdAt: NOW,
    title: 'Добро пожаловать!',
    text: 'Находите нужные вещи рядом или делитесь своими с соседями.',
    linkText: 'Перейти в каталог',
    route: '/catalog',
    icon: '/icons/catalog.png',
    unread: false,
  },
];

// Читаем уведомления из памяти и подмешиваем новые заявки из rental_requests
function loadNotifications() {
  let deletedIds = [];
  try {
    const parsedDeleted = JSON.parse(localStorage.getItem('deleted_notification_ids'));
    if (Array.isArray(parsedDeleted)) deletedIds = parsedDeleted;
  } catch (e) {
    deletedIds = [];
  }

  let saved = null;
  try {
    const parsed = JSON.parse(localStorage.getItem('notifications_list'));
    if (Array.isArray(parsed)) saved = parsed;
  } catch (e) {
    saved = null;
  }

  const baseList = saved !== null ? saved : DEFAULT_NOTIFICATIONS;
  const filtered = baseList.filter((n) => !deletedIds.includes(n.id));
  localStorage.setItem('notifications_list', JSON.stringify(filtered));
  return filtered;
}



export const Notifications = (props) => {
  const [activeTab, setActiveTab] = useState('all');
  const [notifications, setNotifications] = useState(loadNotifications);
  const [, setTimeTick] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeTick((tick) => tick + 1);
    }, 30000);
    return () => clearInterval(timer);
  }, []);


  useEffect(() => {
    const token = localStorage.getItem('vk_token');
    const myVkId = Number(localStorage.getItem('user_id'));
    if (!token || !myVkId) return;

    fetch(`${API_URL}/api/bookings`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((bookings) => {
        let deletedIds = [];
        try {
          deletedIds = JSON.parse(localStorage.getItem('deleted_notification_ids')) || [];
        } catch (e) {
          deletedIds = [];
        }
        const incoming = bookings
          .filter((b) => b.owner_vk_id === myVkId && !deletedIds.includes(`booking-${b.id}`))
          .map((b) => ({
            id: `booking-${b.id}`,
            bookingId: b.id,
            type: 'incoming_request',
            requestStatus: b.status,
            chatUserId: b.renter_vk_id,
            section: 'today',
            createdAt: Date.now(),
            title: 'Заявка на вашу вещь',
            text: `${b.renter_name} хочет арендовать «${b.item_title}» с ${b.start_date} по ${b.end_date}.${b.comment ? ` Комментарий: ${b.comment}` : ''}`,
            icon: '/icons/bell.png',
            unread: b.status === 'pending',
          }));

        const myRequestsStatus = bookings
          .filter(
            (b) =>
              b.renter_vk_id === myVkId &&
              (b.status === 'approved' || b.status === 'rejected') &&
              !deletedIds.includes(`req-${b.id}-${b.status}`)
          )
          .map((b) => ({
            id: `req-${b.id}-${b.status}`,
            bookingId: b.id,
            type: 'request_result',
            requestStatus: b.status,
            chatUserId: b.owner_vk_id,
            section: 'today',
            createdAt: Date.now(),
            title: b.status === 'approved' ? 'Заявка одобрена!' : 'Заявка отклонена',
            text:
              b.status === 'approved'
                ? `${b.owner_name} одобрил(а) аренду «${b.item_title}» с ${b.start_date} по ${b.end_date}. Напишите владельцу, чтобы договориться о встрече.`
                : `${b.owner_name} отклонил(а) вашу заявку на «${b.item_title}».`,
            icon: '/icons/bell.png',
            unread: true,
          }));

        setNotifications((prev) => {
          const nonBooking = prev.filter(
            (n) => !String(n.id).startsWith('booking-') && !String(n.id).startsWith('req-')
          );
          const next = [...incoming, ...myRequestsStatus, ...nonBooking];
          localStorage.setItem('notifications_list', JSON.stringify(next));
          return next;
        });
      })
      .catch(() => {});
  }, []);

  const unreadCount = notifications.filter((item) => item.unread).length;

  function markIdsAsDeleted(idsToRemove) {
    try {
      const prev = JSON.parse(localStorage.getItem('deleted_notification_ids')) || [];
      const merged = Array.from(new Set([...prev, ...idsToRemove]));
      localStorage.setItem('deleted_notification_ids', JSON.stringify(merged));
    } catch (e) {
      // игнорируем
    }
  }

  // TODO: BACKEND — DELETE /api/notifications/{id}
  function handleDeleteNotification(e, id) {
    e.stopPropagation();
    markIdsAsDeleted([id]);
    const updated = notifications.filter((item) => item.id !== id);
    setNotifications(updated);
    localStorage.setItem('notifications_list', JSON.stringify(updated));
  }

  // TODO: BACKEND — DELETE /api/notifications
  function handleClearAll() {
    const allIds = notifications.map((item) => item.id);
    markIdsAsDeleted(allIds);
    setNotifications([]);
    localStorage.setItem('notifications_list', JSON.stringify([]));
  }



  // TODO: BACKEND — PATCH /api/requests/{id} { status: 'approved' | 'rejected' }
  async function handleRequestDecision(e, id, decision) {
    e.stopPropagation();
    const target = notifications.find((item) => item.id === id);

    if (target && target.bookingId) {
      const token = localStorage.getItem('vk_token');
      try {
        const res = await fetch(`${API_URL}/api/bookings/${target.bookingId}/status`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status: decision }),
        });
        if (!res.ok) {
          const err = await res.json();
          alert(err.detail || 'Не удалось обновить статус заявки');
          return;
        }
      } catch (err) {
        alert('Сервер недоступен');
        return;
      }
    }

    const updated = notifications.map((item) =>
      item.id === id ? { ...item, requestStatus: decision, unread: false } : item
    );
    setNotifications(updated);
    localStorage.setItem('notifications_list', JSON.stringify(updated));
  }




  const visibleList = notifications.filter((item) =>
    activeTab === 'unread' ? item.unread : true
  );

  const todayItems = visibleList.filter((item) => item.section === 'today');
  const earlierItems = visibleList.filter((item) => item.section === 'earlier');

  function handleCardClick(item) {
    if (item.unread) {
      const updated = notifications.map((n) =>
        n.id === item.id ? { ...n, unread: false } : n
      );
      setNotifications(updated);
      localStorage.setItem('notifications_list', JSON.stringify(updated));
    }

    if (item.route) {
      router.navigate(item.route);
    }
  }

  function renderCard(item) {
    return (
      <div
        key={item.id}
        className={`notification-card ${item.unread ? 'unread' : ''}`}
        onClick={() => handleCardClick(item)}
      >
        <div className="notification-icon-box">
          <img src={item.icon} alt="" className="notification-icon-img" />
        </div>

        <div className="notification-body">
          <span className="notification-time">
            {formatRelativeTime(item.createdAt, item.time)}
          </span>
          <h3 className="notification-title">{item.title}</h3>
          <p className="notification-text">{item.text}</p>

          {item.type === 'incoming_request' && item.requestStatus === 'pending' && (
            <div className="notification-decision-row">
              <button
                type="button"
                className="btn-notif-approve"
                onClick={(e) => handleRequestDecision(e, item.id, 'approved')}
              >
                Одобрить
              </button>
              <button
                type="button"
                className="btn-notif-reject"
                onClick={(e) => handleRequestDecision(e, item.id, 'rejected')}
              >
                Отклонить
              </button>
            </div>
          )}

          {item.type === 'incoming_request' && item.requestStatus !== 'pending' && (
            <div className="notification-decision-result">
              {item.requestStatus === 'approved'
                ? 'Вы одобрили заявку'
                : 'Вы отклонили заявку'}
            </div>
          )}

          <div className="notification-actions-row">
            {item.requestStatus === 'approved' && item.chatUserId ? (
              <a
                href={`https://vk.ru/id${item.chatUserId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="notification-link"
                style={{ textDecoration: 'none' }}
                onClick={(e) => e.stopPropagation()}
              >
                Написать
              </a>
            ) : item.linkText ? (
              <span className="notification-link">{item.linkText}</span>
            ) : (
              <span />
            )}
            <button
              type="button"
              className="notification-delete-btn"
              onClick={(e) => handleDeleteNotification(e, item.id)}
            >
              Удалить
            </button>
          </div>
        </div>


        {item.unread && <span className="notification-unread-dot" />}
      </div>
    );
  }

  return (
    <div id={props.id} className="catalog-layout">
      <main className="catalog-scroll-area">
        <div className="catalog-content">
          <div className="profile-top-nav">
            <button
              type="button"
              className="back-btn"
              onClick={() => router.navigate(-1)}
            >
              ‹
            </button>

            {notifications.length > 0 && (
              <button
                type="button"
                className="profile-settings-link"
                onClick={handleClearAll}
              >
                Очистить все
              </button>
            )}
          </div>


          <header className="notifications-header">
            <h1>Уведомления</h1>
          </header>

          <div className="notifications-tabs">
            <button
              type="button"
              className={`filter-chip ${activeTab === 'all' ? 'active' : ''}`}
              onClick={() => setActiveTab('all')}
            >
              Все
            </button>

            <button
              type="button"
              className={`filter-chip ${activeTab === 'unread' ? 'active' : ''}`}
              onClick={() => setActiveTab('unread')}
            >
              {unreadCount > 0 ? `Непрочитанные · ${unreadCount}` : 'Непрочитанные'}
            </button>
          </div>

          {todayItems.length > 0 && (
            <section className="notifications-section">
              <h2 className="notifications-section-title">Сегодня</h2>
              <div className="notifications-list">
                {todayItems.map(renderCard)}
              </div>
            </section>
          )}

          {earlierItems.length > 0 && (
            <section className="notifications-section">
              <h2 className="notifications-section-title">Ранее</h2>
              <div className="notifications-list">
                {earlierItems.map(renderCard)}
              </div>
            </section>
          )}

          {visibleList.length === 0 && (
            <div className="empty-state">
              <p>Непрочитанных уведомлений нет.</p>
            </div>
          )}

          <p className="notifications-footer-hint">
            Здесь появятся новые события по вашим заявкам.
          </p>
        </div>
      </main>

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
          className="tabbar-item active"
          onClick={() => router.navigate('/notifications')}
        >
          <div className="tabbar-icon-wrapper">
            <img
              src="/icons/bell-active.png"
              alt="Уведомления"
              className="tabbar-icon"
            />
            {unreadCount > 0 && (
              <span className="notification-badge">
                {unreadCount > 99 ? '99+' : unreadCount}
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
