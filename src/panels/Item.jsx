import { useState, useEffect } from 'react';
import { router } from '../routes';
import { API_URL } from '../api';
import { ITEM_PLACEHOLDER } from '../utils/placeholder';

// Названия месяцев и дней недели для календаря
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

// Словарь склонений районов
const DISTRICTS_PREPOSITIONAL = {
  Ленинский: 'Ленинском',
  Свердловский: 'Свердловском',
  Дзержинский: 'Дзержинском',
  Мотовилихинский: 'Мотовилихинском',
  Индустриальный: 'Индустриальном',
  Кировский: 'Кировском',
  Орджоникидзевский: 'Орджоникидзевском',
};

const ITEMS_DETAILS = {};

// Убираем часы и минуты из даты
function clearTime(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

// Записываем диапазон дат текстом
function formatDateRange(start, end) {
  if (!start) return '';
  if (!end || start.getTime() === end.getTime()) {
    return `${start.getDate()} ${MONTHS_GENITIVE[start.getMonth()]}`;
  }
  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()}–${end.getDate()} ${MONTHS_GENITIVE[start.getMonth()]}`;
  }
  return `${start.getDate()} ${MONTHS_GENITIVE[start.getMonth()]} – ${end.getDate()} ${MONTHS_GENITIVE[end.getMonth()]}`;
}

// Форматируем дату отзыва
function formatReviewDate(dateString, currentYear) {
  const dateObj = new Date(dateString);
  if (Number.isNaN(dateObj.getTime())) return String(dateString);

  const day = dateObj.getDate();
  const month = MONTHS_GENITIVE[dateObj.getMonth()];
  const year = dateObj.getFullYear();

  if (year === currentYear) {
    return `${day} ${month}`;
  }
  return `${day} ${month} ${year}`;
}

// Достаём число из строки с ценой
function getPriceNumber(priceText) {
  if (!priceText || priceText === 'Бесплатно') return 0;
  if (priceText === 'По договорённости') return null;
  const digits = priceText.replace(/\D/g, '');
  if (digits) {
    return Number(digits);
  }
  return 0;
}

// Считаем размер залога
function getDepositAmount(priceNum, savedDeposit) {
  if (typeof savedDeposit === 'number' && savedDeposit > 0) {
    return savedDeposit;
  }
  if (!priceNum || priceNum <= 0) {
    return 1000;
  }
  return Math.max(1000, Math.round((priceNum * 4) / 500) * 500);
}

function formatReviewsCount(count) {
  const mod10 = count % 10;
  const mod100 = count % 100;

  if (mod10 === 1 && mod100 !== 11) {
    return `${count} отзыв`;
  }
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} отзыва`;
  }
  return `${count} отзывов`;
}

export const Item = (props) => {
  // Сегодняшняя дата без часов и минут
  const today = clearTime(new Date());

  // Читаем выбранную вещь из памяти вкладки
  let selectedItem = null;
  try {
    selectedItem = JSON.parse(sessionStorage.getItem('selected_item'));
  } catch (error) {
    selectedItem = null;
  }

  let itemId = 1;
  if (selectedItem && selectedItem.id) {
    itemId = selectedItem.id;
  }
  const [dbDetail, setDbDetail] = useState(null);
  async function loadDetail() {
    if (!selectedItem || !selectedItem.id) return;
    try {
      const res = await fetch(`${API_URL}/api/items/${selectedItem.id}`);
      if (res.ok) {
        const data = await res.json();
        setDbDetail(data);
      }
    } catch (e) {
      console.log('Не удалось загрузить детали вещи:', e);
    }
  }
  useEffect(() => {
    setActivePhotoIndex(0);
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    document
      .querySelectorAll('.vkuiPanel__in, .vkuiView__panel, .item-page, .item-content')
      .forEach((el) => {
        el.scrollTop = 0;
      });
    loadDetail();
    const token = localStorage.getItem('vk_token');
    if (token) {
      fetch(`${API_URL}/api/users/me/favorites`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((favIds) => {
          if (Array.isArray(favIds)) {
            setIsFavorite(favIds.includes(itemId));
            localStorage.setItem('favorite_ids', JSON.stringify(favIds));
          }
        })
        .catch(() => {});

      fetch(`${API_URL}/api/bookings`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => (r.ok ? r.json() : []))
        .then((bookings) => {
          if (Array.isArray(bookings)) {
            const approved = bookings.some(
              (b) =>
                Number(b.item_id) === Number(itemId) &&
                (b.status === 'approved' || b.status === 'completed')
            );
            setHasApprovedBooking(approved);
          }
        })
        .catch(() => {});
    }
  }, [selectedItem?.id]);


  useEffect(() => {
    if (!dbDetail) return;
    if (dbDetail.status) setIsPublished(dbDetail.status === 'active');

    if (Array.isArray(dbDetail.booked_ranges)) {
      const timestamps = [];
      dbDetail.booked_ranges.forEach((range) => {
        const [sy, sm, sd] = range.start.split('-').map(Number);
        const [ey, em, ed] = range.end.split('-').map(Number);
        const cur = new Date(sy, sm - 1, sd);
        const last = new Date(ey, em - 1, ed);
        while (cur.getTime() <= last.getTime()) {
          timestamps.push(cur.getTime());
          cur.setDate(cur.getDate() + 1);
        }
      });
      setBookedTimestamps(timestamps);
    }
  }, [dbDetail]);


  const details = ITEMS_DETAILS[itemId] || {
    subtitle: '',
    aboutTitle: 'О вещи',
    description: 'Описание пока не добавлено.',
    tags: [],
    owner: {
      id: 0,
      name: 'Сосед',
      reviewsCount: 0,
      meta: 'Пользователь VK',
    },
    reviews: [],
  };

  // Проверяем, является ли пользователь автором этого объявления
  const currentUserId = String(localStorage.getItem('user_id') || '');
  const currentUserName = (localStorage.getItem('user_name') || '').trim().toLowerCase();

  let ownerId = String(details.owner.id);
  if (selectedItem && selectedItem.ownerId) {
    ownerId = String(selectedItem.ownerId);
  }

  let ownerName = details.owner.name.trim().toLowerCase();
  if (selectedItem && selectedItem.ownerName) {
    ownerName = selectedItem.ownerName.trim().toLowerCase();
  }

  let isAuthor = false;
  if (selectedItem && selectedItem.isOwner) {
    isAuthor = true;
  } else if (currentUserId && currentUserId === ownerId) {
    isAuthor = true;
  } else if (currentUserName && currentUserName.startsWith(ownerName)) {
    isAuthor = true;
  }

  // Состояния слайдера, избранного, статуса и отзывов
  const [currentMonthDate, setCurrentMonthDate] = useState(
    new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [isFavorite, setIsFavorite] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('favorite_ids'));
      if (Array.isArray(saved)) {
        return saved.includes(itemId);
      }
      return false;
    } catch (error) {
      return false;
    }
  });

  let startPublished = true;
  if (selectedItem && selectedItem.isPublished !== undefined) {
    startPublished = selectedItem.isPublished;
  }
  const [isPublished, setIsPublished] = useState(startPublished);

  const [isReviewFormOpen, setIsReviewFormOpen] = useState(false);
  const [newReviewRating, setNewReviewRating] = useState(5);
  const [newReviewText, setNewReviewText] = useState('');
  const [addedReviews, setAddedReviews] = useState([]);
  const [showAllReviews, setShowAllReviews] = useState(false);

  // Добавляем или убираем вещь из избранного
    // Добавляем или убираем из избранного
  async function handleToggleItemFavorite() {
    let savedIds = [];
    try {
      const parsed = JSON.parse(localStorage.getItem('favorite_ids'));
      if (Array.isArray(parsed)) {
        savedIds = parsed;
      }
    } catch (error) {
      savedIds = [];
    }

    const willAdd = !isFavorite;
    let updated = [];
    if (willAdd) {
      updated = savedIds.includes(itemId) ? savedIds : [...savedIds, itemId];
      setIsFavorite(true);
    } else {
      updated = savedIds.filter((id) => id !== itemId);
      setIsFavorite(false);
    }

    localStorage.setItem('favorite_ids', JSON.stringify(updated));

    const token = localStorage.getItem('vk_token');
    if (token) {
      try {
        await fetch(`${API_URL}/api/users/me/favorites/${itemId}`, {
          method: willAdd ? 'POST' : 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch (e) {
        console.log('Ошибка обновления избранного:', e);
      }
    }
  }


  // Проверяем, брал ли пользователь эту вещь раньше (чтобы показать кнопку отзыва)
    // Проверяем, брал ли пользователь эту вещь раньше (чтобы показать кнопку отзыва)
    const [hasApprovedBooking, setHasApprovedBooking] = useState(
    Boolean(selectedItem && selectedItem.hasCompletedRent)
  );
  const hasUsedItem = !isAuthor && hasApprovedBooking;


  // Занятые дни в календаре
  const [bookedTimestamps, setBookedTimestamps] = useState([]);

  // Выбранные даты аренды по умолчанию
  const [startDate, setStartDate] = useState(() => {
    const start = new Date(today);
    start.setDate(today.getDate() + 8);
    return start;
  });

  const [endDate, setEndDate] = useState(() => {
    const end = new Date(today);
    end.setDate(today.getDate() + 10);
    return end;
  });

  // Собираем данные о товаре для вывода на экран
  let mainImage = ITEM_PLACEHOLDER;
  if (selectedItem && selectedItem.image) {
    mainImage = selectedItem.image;
  }

  let photos = [mainImage];
  if (selectedItem && Array.isArray(selectedItem.images) && selectedItem.images.length > 0) {
    photos = selectedItem.images;
  }

  let priceText = '450 ₽ / день';
  if (selectedItem && selectedItem.price) {
    priceText = selectedItem.price;
  } else if (selectedItem && selectedItem.priceFull) {
    priceText = selectedItem.priceFull;
  }

  const priceNum = getPriceNumber(priceText);
  const savedDeposit = selectedItem ? selectedItem.deposit : null;
  const depositNumber = getDepositAmount(priceNum, savedDeposit);
  const depositText = `${depositNumber.toLocaleString('ru-RU')} ₽`;
  const userCity = localStorage.getItem('user_city') || 'Пермь';
  const currentYear = today.getFullYear();

  const defaultReviews = details.reviews.map((rev) => ({
    id: rev.id,
    author: rev.author,
    avatar: '/icons/profile.png',
    date: formatReviewDate(`${currentYear + rev.yearOffset}-${rev.monthDay}`, currentYear),
    rating: rev.rating || 5,
    text: rev.text,
  }));

    let locationText = `${userCity}, Ленинский район`;
  if (selectedItem && selectedItem.district) {
    const cleanDistrict = selectedItem.district.replace(/\s*район$/i, '').trim();
    locationText = `${userCity}, ${cleanDistrict} район`;
  }

  let ratingText = '0,0';
  if (selectedItem && selectedItem.rate !== undefined) {
    ratingText = String(selectedItem.rate).replace('.', ',');
  }

  let itemData = {
    title: (selectedItem && selectedItem.title) || 'Дрель-шуруповёрт Bosch',
    subtitle: (selectedItem && selectedItem.subtitle) || details.subtitle,
    priceLabel: priceText,
    priceNum,
    depositLabel: depositText,
    status: isPublished ? 'Доступна' : 'Снята с публикации',
    location: locationText,
    aboutTitle: (selectedItem && selectedItem.aboutTitle) || details.aboutTitle,
    description: (selectedItem && selectedItem.description) || details.description,
    tags: (selectedItem && selectedItem.tags) || details.tags,
    images: photos,
    owner: {
      id: (selectedItem && selectedItem.ownerId) || details.owner.id,
      name: (selectedItem && selectedItem.ownerName) || details.owner.name,
      avatar: (selectedItem && selectedItem.ownerAvatar) || '/icons/profile.png',
      rating: ratingText,
      reviewsCount: details.owner.reviewsCount + addedReviews.length,
      meta: details.owner.meta,
    },
    reviews: [...addedReviews, ...defaultReviews],
    conditionsTitle: `Залог ${depositText} · Самовывоз`,
    conditionsText:
      'Залог возвращается полностью при возврате вещи в чистом виде и полной комплектации.',
  };

    if (dbDetail) {
      const dbPhotos =
        Array.isArray(dbDetail.photos) && dbDetail.photos.length > 0
          ? dbDetail.photos.map((p) => (p.startsWith('http') ? p : `${API_URL}${p}`))
          : itemData.images;
      itemData = {
        ...itemData,
        title: dbDetail.title,
        description: dbDetail.description || itemData.description,
        images: dbPhotos,
        owner: {
          ...itemData.owner,
          id: dbDetail.owner.vk_id,
          name: dbDetail.owner.name,
          avatar: dbDetail.owner.avatar_url || '/icons/profile.png',
          rating: Number(dbDetail.owner.rating ?? 0).toFixed(1).replace('.', ','),
          reviewsCount: dbDetail.owner.reviews_count
        },
        reviews: dbDetail.reviews.map((r) => ({
            id: r.id,
            author: r.author_name,
            avatar: '/icons/profile.png',
            date: r.created_at,
            rating: r.rating,
            text: r.comment || '',
          })),
      };
  }


  // Считаем дни для сетки календаря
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

  // Нажатие на день в календаре
  function handleSelectDate(dateObj) {
    if (!dateObj) return;
    const clickedTime = dateObj.getTime();
    if (clickedTime < today.getTime()) return;

    // Если открыл владелец — он может закрывать и открывать даты
    if (isAuthor) {
      if (bookedTimestamps.includes(clickedTime)) {
        setBookedTimestamps(bookedTimestamps.filter((t) => t !== clickedTime));
      } else {
        setBookedTimestamps([...bookedTimestamps, clickedTime]);
      }
      return;
    }

    // Если открыл арендатор — выбираем диапазон дат
    if (bookedTimestamps.includes(clickedTime)) {
      return;
    }

    if (!startDate || (startDate && endDate)) {
      setStartDate(dateObj);
      setEndDate(null);
      return;
    }

    if (clickedTime < startDate.getTime()) {
      setStartDate(dateObj);
      return;
    }

    let hasBookedBetween = false;
    const checkDate = new Date(startDate);
    while (checkDate.getTime() <= clickedTime) {
      if (bookedTimestamps.includes(checkDate.getTime())) {
        hasBookedBetween = true;
        break;
      }
      checkDate.setDate(checkDate.getDate() + 1);
    }

    if (hasBookedBetween) {
      setStartDate(dateObj);
      setEndDate(null);
    } else {
      setEndDate(dateObj);
    }
  }

  // Считаем сколько дней выбрано и итоговую цену
  let selectedDays = 0;
  if (startDate && !endDate) {
    selectedDays = 1;
  } else if (startDate && endDate) {
    const diff = endDate.getTime() - startDate.getTime();
    selectedDays = Math.round(diff / (1000 * 60 * 60 * 24)) + 1;
  }

  let totalPriceText = 'Бесплатно';
  if (itemData.priceNum === null) {
    totalPriceText = 'По договорённости';
  } else if (itemData.priceNum > 0) {
    const totalSum = selectedDays * itemData.priceNum;
    totalPriceText = `${totalSum.toLocaleString('ru-RU')} ₽`;
  }

  // Подпись с занятыми датами под календарём
  const sortedBooked = [...bookedTimestamps].sort((a, b) => a - b);
  let unavailableText = '';
  if (sortedBooked.length > 0) {
    const firstBooked = new Date(sortedBooked[0]);
    const lastBooked = new Date(sortedBooked[sortedBooked.length - 1]);
    unavailableText = formatDateRange(firstBooked, lastBooked);
  }

  // Сохраняем черновик и переходим на экран бронирования
  function handleCreateBooking() {
    if (!startDate) return;

    const districtRaw = (selectedItem && selectedItem.district) || 'Центральный';
    const districtPrep = DISTRICTS_PREPOSITIONAL[districtRaw] || districtRaw;

    let finalDeposit = itemData.depositLabel;
    if (itemData.priceNum === 0 || itemData.priceNum === null) {
      finalDeposit = 'Без залога';
    }

    const finalEndDate = endDate || startDate;

    const draft = {
      itemId,
      itemTitle: itemData.title,
      itemImage: itemData.images[0],
      ownerId: itemData.owner.id,
      ownerName: itemData.owner.name,
      ownerRating: itemData.owner.rating,
      priceLabel: itemData.priceLabel,
      numericPrice: itemData.priceNum,
      daysCount: selectedDays,
      totalPriceText,
      depositLabel: finalDeposit,
      district: districtPrep,
      startDate: startDate.toISOString(),
      endDate: finalEndDate.toISOString(),
      periodText: formatDateRange(startDate, endDate),
    };

    sessionStorage.setItem('booking_draft', JSON.stringify(draft));
    router.navigate('/booking');
  }

  // Переход на страницу редактирования (для владельца)
  function handleEditItem() {
    sessionStorage.setItem(
      'editing_item',
      JSON.stringify({
        id: itemId,
        title: itemData.title,
        subtitle: itemData.subtitle,
        price: itemData.priceLabel,
        deposit: depositNumber,
        description: itemData.description,
        tags: itemData.tags,
        image: itemData.images[0],
      })
    );
    router.navigate('/new-item');
  }

  // Добавление нового отзыва
  async function handleAddReview() {
    const cleanText = newReviewText.trim();
    if (!cleanText) return;

    const token = localStorage.getItem('vk_token');
    if (token) {
      try {
        const res = await fetch(`${API_URL}/api/reviews`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            target_user_vk_id: Number(itemData.owner.id),
            rating: newReviewRating,
            comment: cleanText,
          }),
        });

        if (!res.ok) {
          const err = await res.json();
          alert(err.detail || 'Не удалось сохранить отзыв');
          return;
        }

        await loadDetail();
        setNewReviewText('');
        setNewReviewRating(5);
        setIsReviewFormOpen(false);
        return;
      } catch (e) {
        alert('Сервер недоступен');
        return;
      }
    }

    const rawName = localStorage.getItem('user_name') || 'Анна';
    const shortName = rawName.trim().split(' ')[0];
    const avatar = localStorage.getItem('user_avatar') || '/icons/profile.png';

    const reviewObject = {
      id: Date.now(),
      author: shortName,
      avatar,
      date: formatReviewDate(today, today.getFullYear()),
      rating: newReviewRating,
      text: cleanText,
    };

    setAddedReviews([reviewObject, ...addedReviews]);
    setNewReviewText('');
    setNewReviewRating(5);
    setIsReviewFormOpen(false);
  }

  let currentPhoto = 0;
  if (activePhotoIndex < itemData.images.length) {
    currentPhoto = activePhotoIndex;
  }
  const showSlider = itemData.images.length > 1;

  return (
    <div id={props.id} className="item-wrapper">
      <div className="item-container">
        {/* Верхняя кнопка возврата */}
          <div className="map-top-nav">
            <button
              type="button"
              className="back-btn"
              onClick={() => {
              const returnPath = sessionStorage.getItem('item_return_to') || '/catalog';
              router.navigate(returnPath);
            }}
            >
              ‹
            </button>
          </div>
        {/* Главная фотография товара */}
        <div className="item-gallery">
          <img
            src={itemData.images[currentPhoto]}
            alt={itemData.title}
            className="item-gallery-image"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = ITEM_PLACEHOLDER;
            }}
          />
        </div>

        {/* Миниатюры и точки переключения */}
        {showSlider && (
          <div className="item-thumbs-block">
            <div className="item-thumbs-row">
              {itemData.images.map((src, index) => (
                <button
                  key={index}
                  type="button"
                  className={`item-thumb-btn ${index === currentPhoto ? 'active' : ''}`}
                  onClick={() => setActivePhotoIndex(index)}
                >
                  <img src={src} alt="Миниатюра" className="item-thumb-img" />
                </button>
              ))}
            </div>

            <div className="item-dots-counter-row">
              <div className="item-dots-list">
                {itemData.images.map((_, index) => (
                  <span
                    key={index}
                    className={`item-dot-indicator ${index === currentPhoto ? 'active' : ''}`}
                  />
                ))}
              </div>
              <span className="item-photo-counter">
                {currentPhoto + 1}/{itemData.images.length}
              </span>
            </div>
          </div>
        )}

        {/* Название, цена, залог и район */}
        <div className="item-main-info">
          <h1 className="item-title">{itemData.title}</h1>
          <p className="item-subtitle">{itemData.subtitle}</p>

          <div className="item-price-status-row">
            <div className="item-price-group">
              <span className="item-price-value">{itemData.priceLabel}</span>
              <span className="item-deposit-badge">Залог {itemData.depositLabel}</span>
            </div>
            <span className={`item-status-label ${!isPublished ? 'unpublished' : ''}`}>
              {itemData.status}
            </span>
          </div>

          <p className="item-location-text">{itemData.location}</p>
        </div>

        {/* Описание и лаймовые теги */}
        <div className="item-about-block">
          <h2 className="item-section-heading">{itemData.aboutTitle}</h2>
          <p className="item-description-text">{itemData.description}</p>

          <div className="item-tags-row">
            {itemData.tags.map((tag) => (
              <span key={tag} className="item-lime-tag">
                {tag}
              </span>
            ))}
          </div>
        </div>

        {/* Календарь */}
        <div className="item-calendar-card">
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
              const isBooked = bookedTimestamps.includes(time);
              const isStart = !isAuthor && startDate && time === startDate.getTime();
              const isEnd = !isAuthor && endDate && time === endDate.getTime();
              const isInRange =
                !isAuthor &&
                startDate &&
                endDate &&
                time > startDate.getTime() &&
                time < endDate.getTime();

              let cellClass = 'item-cal-cell';
              if (isPast) cellClass += ' past';
              if (isToday) cellClass += ' today';
              if (isBooked) cellClass += ' booked';
              if (isStart || isEnd || isInRange) cellClass += ' selected';

              return (
                <button
                  key={time}
                  type="button"
                  disabled={isPast || (!isAuthor && isBooked)}
                  className={cellClass}
                  onClick={() => handleSelectDate(dateObj)}
                >
                  {dateObj.getDate()}
                </button>
              );
            })}
          </div>

          {unavailableText && (
            <div className="item-cal-unavailable">
              Недоступна: {unavailableText}
            </div>
          )}
          <div className="item-cal-hint">
            {isAuthor
              ? 'Нажмите на день, чтобы закрыть или открыть его для аренды'
              : 'Лаймовым отмечены выбранные вами даты'}
          </div>
        </div>
        {/* Карточка владельца */}
        {isAuthor ? (
          <div className="item-owner-card">
            <img
              src={localStorage.getItem('user_avatar') || '/icons/profile.png'}
              alt="Вы"
              className="item-owner-avatar"
            />
            <div className="item-owner-body">
              <div className="item-owner-name">Это ваше объявление</div>
              <div className="item-owner-rating">
                <img src="/star.png" alt="Рейтинг" className="star-icon-img" />
                <span>
                  {itemData.owner.rating} · {formatReviewsCount(itemData.owner.reviewsCount)}
                </span>
              </div>
              <div className="item-owner-meta">
                Входящие заявки на одобрение отображаются на главном экране
              </div>
            </div>
          </div>
        ) : (
          <div className="item-owner-card">
            <img
              src={itemData.owner.avatar}
              alt={itemData.owner.name}
              className="item-owner-avatar"
            />
            <div className="item-owner-body">
              <div className="item-owner-name">{itemData.owner.name}</div>
              <div className="item-owner-rating">
                <img src="/star.png" alt="Рейтинг" className="star-icon-img" />
                <span>
                  {itemData.owner.rating} · {formatReviewsCount(itemData.owner.reviewsCount)}
                </span>
              </div>
              <div className="item-owner-meta">{itemData.owner.meta}</div>
            </div>
          </div>
        )}

        {/* Блок отзывов */}
        <div className="item-reviews-block">
          <div className="item-reviews-header">
            <h2 className="item-section-heading">Люди рекомендуют</h2>
            {itemData.reviews.length > 3 ? (
              <button
                type="button"
                className="item-reviews-all"
                style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', font: 'inherit' }}
                onClick={() => setShowAllReviews(!showAllReviews)}
              >
                {showAllReviews ? 'Свернуть' : `Все ${itemData.reviews.length}`}
              </button>
            ) : (
              <span className="item-reviews-all">
                Все {itemData.reviews.length}
              </span>
            )}
          </div>

          {(showAllReviews ? itemData.reviews : itemData.reviews.slice(0, 3)).map((review) => {
            const stars = [];
            for (let i = 0; i < review.rating; i++) {
              stars.push(i);
            }

            return (
              <div key={review.id} className="item-review-card">
                <div className="item-review-top">
                  <img
                    src={review.avatar}
                    alt={review.author}
                    className="item-review-avatar"
                  />
                  <div>
                    <div className="item-review-author">
                      {review.author} · <span>{review.date}</span>
                    </div>
                    <div className="item-review-stars">
                      {stars.map((idx) => (
                        <img
                          key={idx}
                          src="/star.png"
                          alt="Звезда"
                          className="item-review-star-icon"
                        />
                      ))}
                    </div>
                  </div>
                </div>
                <p className="item-review-text">{review.text}</p>
              </div>
            );
          })}

          {(() => {
            const hasAlreadyReviewed =
              addedReviews.length > 0 ||
              (currentUserName &&
                itemData.reviews.some(
                  (r) => (r.author || '').trim().toLowerCase() === currentUserName
                ));

            if (isAuthor || !hasUsedItem || hasAlreadyReviewed) return null;

            return !isReviewFormOpen ? (
              <button
                type="button"
                className="btn-write-review"
                onClick={() => setIsReviewFormOpen(true)}
              >
                Написать отзыв
              </button>
            ) : (
              <div className="item-review-form">
                <div className="review-form-title">Оцените вещь</div>

                <div className="review-stars-select">
                  {[1, 2, 3, 4, 5].map((starNumber) => {
                    const starClass =
                      starNumber <= newReviewRating
                        ? 'review-star-btn active'
                        : 'review-star-btn';

                    return (
                      <button
                        key={starNumber}
                        type="button"
                        className={starClass}
                        onClick={() => setNewReviewRating(starNumber)}
                      >
                        <img
                          src="/star.png"
                          alt="Звезда"
                          className="review-star-select-icon"
                        />
                      </button>
                    );
                  })}
                </div>

                <textarea
                  className="review-textarea"
                  rows="3"
                  placeholder="Расскажите, как прошла аренда..."
                  value={newReviewText}
                  onChange={(e) => setNewReviewText(e.target.value)}
                />

                <div className="review-form-actions">
                  <button
                    type="button"
                    className="btn-item-secondary"
                    onClick={() => {
                      setIsReviewFormOpen(false);
                      setNewReviewText('');
                    }}
                  >
                    Отмена
                  </button>
                  <button
                    type="button"
                    className="btn-item-book"
                    disabled={!newReviewText.trim()}
                    onClick={handleAddReview}
                  >
                    Отправить
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
        {/* Плашка условий залога и самовывоза */}
        <div className="item-conditions-card">
          <div className="item-conditions-title">{itemData.conditionsTitle}</div>
          <p className="item-conditions-text">{itemData.conditionsText}</p>
        </div>

        {/* Нижние кнопки */}
        {isAuthor ? (
          <div className="item-bottom-actions">
            <button
              type="button"
              className="btn-item-book"
              onClick={handleEditItem}
            >
              Редактировать объявление
            </button>
            <button
              type="button"
              className="btn-item-secondary"
              onClick={async () => {
                const nextPublished = !isPublished;
                setIsPublished(nextPublished);

                try {
                  const overrides = JSON.parse(localStorage.getItem('my_items_status')) || {};
                  overrides[itemId] = nextPublished ? 'Активно' : 'Снято с публикации';
                  localStorage.setItem('my_items_status', JSON.stringify(overrides));
                } catch (e) {}

                const token = localStorage.getItem('vk_token');
                if (token && typeof itemId === 'number') {
                  await fetch(`${API_URL}/api/items/${itemId}`, {
                    method: 'PATCH',
                    headers: {
                      'Content-Type': 'application/json',
                      Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({ status: nextPublished ? 'active' : 'hidden' }),
                  }).catch(() => {});
                }
              }}
            >
              {isPublished ? 'Снять с публикации' : 'Опубликовать снова'}
            </button>

          </div>
        ) : (
          <div className="item-bottom-actions">
            <button
              type="button"
              className="btn-item-book"
              disabled={!startDate}
              onClick={handleCreateBooking}
            >
              {startDate
                ? `Забронировать · ${totalPriceText}`
                : 'Выберите даты'}
            </button>

            <div className="item-secondary-actions">
              <a
                href={`https://vk.ru/id${itemData.owner.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-item-secondary"
                style={{ textDecoration: 'none' }}
              >
                Написать
              </a>


              <button
                type="button"
                className={`btn-item-secondary ${isFavorite ? 'fav-active' : ''}`}
                onClick={handleToggleItemFavorite}
              >
                <img
                  src={isFavorite ? '/heart-choose.png' : '/heart.png'}
                  alt="В избранное"
                  className="item-fav-icon"
                />
                <span>{isFavorite ? 'В избранном' : 'В избранное'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
