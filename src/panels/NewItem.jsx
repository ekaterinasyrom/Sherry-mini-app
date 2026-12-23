import { useState } from 'react';
import { router } from '../routes';
import { API_URL } from '../api';
import { ITEM_PLACEHOLDER } from '../utils/placeholder';

const MAX_PHOTOS = 5;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 МБ
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const MAX_DESCRIPTION_LENGTH = 500;

const CATEGORIES_LIST = [
  'Техника',
  'Инструменты',
  'Отдых',
  'Спорт',
  'Для дома'
];


// TODO: BACKEND — заменить на данные из GET /api/districts?city={userCity}
const DISTRICTS_BY_CITY = {
  'Санкт-Петербург': [
    'Адмиралтейский', 'Василеостровский', 'Выборгский', 'Калининский',
    'Кировский', 'Колпинский', 'Красногвардейский', 'Красносельский',
    'Кронштадтский', 'Курортный', 'Московский', 'Невский',
    'Петроградский', 'Петродворцовый', 'Приморский', 'Пушкинский',
    'Фрунзенский', 'Центральный',
  ],
  Москва: [
    'Центральный', 'Северный', 'Северо-Восточный', 'Восточный',
    'Юго-Восточный', 'Южный', 'Юго-Западный', 'Западный',
    'Северо-Западный', 'Зеленоградский', 'Новомосковский', 'Троицкий',
  ],
  Пермь: [
    'Дзержинский', 'Индустриальный', 'Кировский', 'Ленинский',
    'Мотовилихинский', 'Орджоникидзевский', 'Свердловский',
  ],
  Екатеринбург: [
    'Академический', 'Верх-Исетский', 'Железнодорожный', 'Кировский',
    'Ленинский', 'Октябрьский', 'Орджоникидзевский', 'Чкаловский',
  ],
  Казань: [
    'Авиастроительный', 'Вахитовский', 'Кировский', 'Московский',
    'Ново-Савиновский', 'Приволжский', 'Советский',
  ],
};


const MONTHS_NOMINATIVE = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];

const MONTHS_GENITIVE = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];

const WEEKDAYS_SHORT = ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС'];

function clearTime(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function formatUnavailableRange(timestamps) {
  if (!timestamps.length) return '';
  const sorted = [...timestamps].sort((a, b) => a - b);
  const dayMs = 24 * 60 * 60 * 1000;

  // Разбиваем даты на непрерывные отрезки
  const ranges = [];
  let start = sorted[0];
  let prev = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    const curr = sorted[i];
    if (Math.round((curr - prev) / dayMs) === 1) {
      prev = curr;
    } else {
      ranges.push([start, prev]);
      start = curr;
      prev = curr;
    }
  }
  ranges.push([start, prev]);

  // Форматируем каждый отрезок: если один месяц — группируем через запятую
  return ranges
    .map(([sTime, eTime], index) => {
      const s = new Date(sTime);
      const e = new Date(eTime);
      const nextRange = ranges[index + 1];
      const nextMonth = nextRange ? new Date(nextRange[0]).getMonth() : -1;
      const showMonth = s.getMonth() !== e.getMonth() || s.getMonth() !== nextMonth;

      if (sTime === eTime) {
        return showMonth ? `${s.getDate()} ${MONTHS_GENITIVE[s.getMonth()]}` : `${s.getDate()}`;
      }
      if (s.getMonth() === e.getMonth()) {
        return showMonth
          ? `${s.getDate()}–${e.getDate()} ${MONTHS_GENITIVE[s.getMonth()]}`
          : `${s.getDate()}–${e.getDate()}`;
      }
      return `${s.getDate()} ${MONTHS_GENITIVE[s.getMonth()]} – ${e.getDate()} ${MONTHS_GENITIVE[e.getMonth()]}`;
    })
    .join(', ');
}

export const NewItem = (props) => {
  const today = clearTime(new Date());

  // Проверяем редактируемую вещь или сохранённый черновик
  let editingItem = null;
  try {
    editingItem =
      JSON.parse(sessionStorage.getItem('editing_item')) ||
      JSON.parse(localStorage.getItem('new_item_draft'));
  } catch (e) {
    editingItem = null;
  }


  const [photos, setPhotos] = useState(() => {
    if (editingItem && editingItem.image) {
      return [{ id: 'edit-1', preview: editingItem.image, file: null }];
    }
    return [];
  });
  const [photoError, setPhotoError] = useState('');

  const [title, setTitle] = useState((editingItem && editingItem.title) || '');
  const [category, setCategory] = useState(
    (editingItem && CATEGORIES_LIST.includes(editingItem.category) && editingItem.category) ||
      CATEGORIES_LIST[0]
  );
  const [showCategoryList, setShowCategoryList] = useState(false);

  const [description, setDescription] = useState(
    (editingItem && editingItem.description) || ''
  );

  const userCity = localStorage.getItem('user_city') || 'Санкт-Петербург';
  const cityDistricts = DISTRICTS_BY_CITY[userCity] || DISTRICTS_BY_CITY['Санкт-Петербург'];
  const availableLocations = cityDistricts.map((d) => `${userCity} · ${d}`);

  const [location, setLocation] = useState(() => {
    if (editingItem && editingItem.location && availableLocations.includes(editingItem.location)) {
      return editingItem.location;
    }
    const savedDistrict = localStorage.getItem('user_district');
    const combined = savedDistrict ? `${userCity} · ${savedDistrict}` : '';
    return availableLocations.includes(combined) ? combined : availableLocations[0];
  });
  const [showLocationList, setShowLocationList] = useState(false);


  const [pricePerDay, setPricePerDay] = useState(() => {
    if (editingItem && editingItem.price) {
      return String(editingItem.price).replace(/\D/g, '');
    }
    return '';
  });

  const [noDeposit, setNoDeposit] = useState(
    editingItem && editingItem.noDeposit !== undefined ? Boolean(editingItem.noDeposit) : true
  );
  const [depositAmount, setDepositAmount] = useState(
    editingItem && editingItem.depositAmount ? String(editingItem.depositAmount) : ''
  );

  const [currentMonthDate, setCurrentMonthDate] = useState(
    new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [unavailableDates, setUnavailableDates] = useState(
    editingItem && Array.isArray(editingItem.unavailableDates) ? editingItem.unavailableDates : []
  );
  // Валидация количества, формата и веса загружаемых фотографий
  function handleFilesSelect(e) {
    const selectedFiles = Array.from(e.target.files || []);
    e.target.value = '';
    if (!selectedFiles.length) return;

    setPhotoError('');
    const remainingSlots = MAX_PHOTOS - photos.length;
    if (remainingSlots <= 0) {
      setPhotoError(`Можно загрузить максимум ${MAX_PHOTOS} фотографий.`);
      return;
    }

    if (selectedFiles.length > remainingSlots) {
      setPhotoError(`Добавлены первые ${remainingSlots} фото (лимит — ${MAX_PHOTOS} шт.).`);
    }

    const filesToProcess = selectedFiles.slice(0, remainingSlots);
    const validPhotos = [];

    for (const file of filesToProcess) {
      if (!ALLOWED_MIME_TYPES.includes(file.type)) {
        setPhotoError('Поддерживаются только изображения в формате JPG или PNG.');
        continue;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        setPhotoError(`Файл «${file.name}» превышает 10 МБ.`);
        continue;
      }

      validPhotos.push({
        id: `${Date.now()}-${Math.random()}`,
        preview: URL.createObjectURL(file),
        file, // TODO: BACKEND — исходный объект File для отправки через FormData
      });
    }

    if (validPhotos.length > 0) {
      setPhotos((prev) => [...prev, ...validPhotos]);
    }
  }

  function handleRemovePhoto(photoId) {
    setPhotos((prev) => prev.filter((p) => p.id !== photoId));
    setPhotoError('');
  }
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

  function handleToggleUnavailableDate(dateObj) {
    if (!dateObj) return;
    const time = dateObj.getTime();
    if (time < today.getTime()) return;

    if (unavailableDates.includes(time)) {
      setUnavailableDates(unavailableDates.filter((t) => t !== time));
    } else {
      setUnavailableDates([...unavailableDates, time]);
    }
  }

  const isFormValid =
    title.trim().length > 0 &&
    description.trim().length > 0 &&
    Number(pricePerDay) > 0;

  // TODO: BACKEND — отправка формы POST /api/items (multipart/form-data с photos[i].file)
    async function handlePublish() {
    if (!isFormValid) return;

    const token = localStorage.getItem('vk_token');
    const districtPart = location.split('·')[1]?.trim() || 'Центральный';

    try {
      // 1. Загружаем файлы на сервер через /api/upload
      const uploadedUrls = [];
      for (const photo of photos) {
        if (photo.file) {
          const formData = new FormData();
          formData.append('file', photo.file);
          const upRes = await fetch(`${API_URL}/api/upload`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
            body: formData,
          });
          if (!upRes.ok) {
            const err = await upRes.json();
            alert(err.detail || 'Ошибка при загрузке фото');
            return;
          }
          const upData = await upRes.json();
          uploadedUrls.push(upData.url);
          } else if (
            photo.preview &&
            !photo.preview.startsWith('blob:') &&
            !photo.preview.startsWith('data:') &&
            !photo.preview.includes('no-photo') &&
            photo.preview !== ITEM_PLACEHOLDER
          ) {
            uploadedUrls.push(photo.preview.replace(API_URL, ''));
          }

      }

      // 2. Переводим timestamps в формат YYYY-MM-DD
      const pad = (n) => String(n).padStart(2, '0');
      const formattedDates = unavailableDates.map((ts) => {
        const d = new Date(ts);
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      });

      const payload = {
        title: title.trim(),
        description: description.trim(),
        category_name: category,
        district_name: districtPart,
        city: userCity,
        reward_type: 'money',
        price_per_day: Number(pricePerDay),
        reward_details: noDeposit ? 'Без залога' : `Залог ${depositAmount} ₽`,
        photos: uploadedUrls,
        unavailable_dates: formattedDates,
      };

      const isEdit = editingItem && editingItem.id && typeof editingItem.id === 'number';
      const url = isEdit ? `${API_URL}/api/items/${editingItem.id}` : `${API_URL}/api/items`;
      const method = isEdit ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json();
        alert(err.detail || 'Не удалось сохранить объявление');
        return;
      }

      sessionStorage.removeItem('editing_item');
      localStorage.removeItem('new_item_draft');
      router.navigate('/profile');
    } catch (e) {
      alert('Сервер недоступен');
    }
  }


  // TODO: BACKEND — сохранение черновика POST /api/items/draft
  function handleSaveDraft() {
    const districtPart = location.split('·')[1]?.trim() || 'Центральный';
    const firstPhotoUrl =
      photos.length > 0 && photos[0].preview && !photos[0].preview.startsWith('blob:')
        ? photos[0].preview
        : ITEM_PLACEHOLDER;

    const draftPayload = {
      id: 'draft-' + Date.now(),
      title: title.trim() || 'Черновик объявления',
      rawTitle: title,
      category,
      location,
      district: `${districtPart} район`,
      description,
      price: pricePerDay ? `${pricePerDay} ₽ / день` : 'Бесплатно',
      pricePerDay,
      noDeposit,
      depositAmount,
      unavailableDates,
      status: 'Черновик',
      image: firstPhotoUrl,
      images: [firstPhotoUrl],
    };

    localStorage.setItem('new_item_draft', JSON.stringify(draftPayload));
    router.navigate('/profile');
  }




  const unavailableRangeText = formatUnavailableRange(unavailableDates);
  return (
    <div id={props.id} className="new-item-wrapper">
      <div className="new-item-container">
        {/* Верхняя кнопка назад */}
        <div className="profile-top-nav">
          <button
            type="button"
            className="back-btn"
            onClick={() => {
              sessionStorage.removeItem('editing_item');
              router.navigate(-1);
            }}
          >
            ‹
          </button>
        </div>

        {/* Заголовок */}
        <header className="new-item-header">
          <h1>Поделитесь вещью</h1>
        </header>


        {/* Блок загрузки фотографий */}
        <section className="new-item-section">
          <h2 className="new-item-section-title">Покажите вещь со всех сторон</h2>

          <div className="new-item-photos-grid">
            {photos.map((photo, index) => (
              <div key={photo.id} className="new-item-photo-card">
                <img src={photo.preview} alt={`Фото ${index + 1}`} />
                <button
                  type="button"
                  className="new-item-photo-remove"
                  onClick={() => handleRemovePhoto(photo.id)}
                  aria-label="Удалить фото"
                >
                  ×
                </button>
              </div>
            ))}

            {photos.length < MAX_PHOTOS && (
              <label className="new-item-upload-slot">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="new-item-file-input"
                  onChange={handleFilesSelect}
                />
                <span className="new-item-upload-plus">+</span>
                <span className="new-item-upload-label">Добавить фото</span>
              </label>
            )}
          </div>

          <div className="new-item-photo-captions">
            {photos.length > 0 && <span>Главное фото</span>}
            <span>
              {photos.length} из {MAX_PHOTOS} · JPG или PNG, до 10 МБ
            </span>
          </div>

          {photoError && <p className="new-item-error-text">{photoError}</p>}
        </section>

        {/* Название */}
        <section className="new-item-section">
          <label className="new-item-field-label" htmlFor="item-title-input">
            Название
          </label>
          <input
            id="item-title-input"
            type="text"
            className="new-item-input"
            placeholder="Например, мини-проектор для домашних вечеров"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </section>

        {/* Категория */}
        <section className="new-item-section new-item-dropdown-wrap">
          <span className="new-item-field-label">Категория</span>
          <button
            type="button"
            className="new-item-select-btn"
            onClick={() => {
              setShowCategoryList(!showCategoryList);
              setShowLocationList(false);
            }}
          >
            <span>{category}</span>
          </button>


          {showCategoryList && (
            <div className="profile-suggestions-list">
              {CATEGORIES_LIST.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`profile-suggestion-item ${category === cat ? 'selected' : ''}`}
                  onClick={() => {
                    setCategory(cat);
                    setShowCategoryList(false);
                  }}
                >
                  <span>{cat}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Описание */}
        <section className="new-item-section">
          <label className="new-item-field-label" htmlFor="item-desc-input">
            Описание
          </label>
          <textarea
            id="item-desc-input"
            rows="4"
            maxLength={MAX_DESCRIPTION_LENGTH}
            className="new-item-textarea"
            placeholder="Опишите состояние, комплектацию и важные детали"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <p className="new-item-hint">
            Состояние, комплектация и важные детали · {description.length} / {MAX_DESCRIPTION_LENGTH}
          </p>
        </section>

        {/* Район */}
        <section className="new-item-section new-item-dropdown-wrap">
          <span className="new-item-field-label">Район</span>
          <button
            type="button"
            className="new-item-select-btn"
            onClick={() => {
              setShowLocationList(!showLocationList);
              setShowCategoryList(false);
            }}
          >
            <span>{location}</span>
          </button>


          {showLocationList && (
            <div className="profile-suggestions-list">
              {availableLocations.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  className={`profile-suggestion-item ${location === loc ? 'selected' : ''}`}
                  onClick={() => {
                    setLocation(loc);
                    setShowLocationList(false);
                  }}
                >
                  <span>{loc}</span>
                </button>
              ))}
            </div>
          )}

          <p className="new-item-hint">Точный адрес виден только после согласования.</p>
        </section>
        {/* Вознаграждение за день и залог */}
        <section className="new-item-section">
          <label className="new-item-field-label" htmlFor="item-price-input">
            Вознаграждение за день
          </label>
          <div className="new-item-price-box">
            <input
              id="item-price-input"
              type="text"
              inputMode="numeric"
              className="new-item-price-input"
              value={pricePerDay}
              onChange={(e) => setPricePerDay(e.target.value.replace(/\D/g, ''))}
            />
            <span className="new-item-price-unit">₽ / день</span>
          </div>

          <label className="new-item-deposit-row">
            <span>Залог не требуется</span>
            <input
              type="checkbox"
              checked={noDeposit}
              onChange={(e) => setNoDeposit(e.target.checked)}
            />
            <span className="new-item-deposit-check">
              {noDeposit && (
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                  <path
                    d="M13.3 4.3L6 11.6L2.7 8.3"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </span>
          </label>

          {!noDeposit && (
            <div className="new-item-price-box" style={{ marginTop: 10 }}>
              <input
                type="text"
                inputMode="numeric"
                className="new-item-price-input"
                placeholder="Сумма залога, например 2000"
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value.replace(/\D/g, ''))}
              />
              <span className="new-item-price-unit">₽</span>
            </div>
          )}
        </section>

        {/* Календарь недоступных дат */}
        <section className="new-item-section">
          <h2 className="new-item-section-title">Когда можно арендовать</h2>
          <p className="new-item-subhint">Отметьте даты, когда вещь будет недоступна.</p>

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
                  onClick={() => setCurrentMonthDate(new Date(year, month - 1, 1))}
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="item-cal-arrow"
                  onClick={() => setCurrentMonthDate(new Date(year, month + 1, 1))}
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
              {calendarCells.map((dateObj, idx) => {
                if (!dateObj) {
                  return <div key={`empty-${idx}`} className="item-cal-cell empty" />;
                }
                const time = dateObj.getTime();
                const isPast = time < today.getTime();
                const isBooked = unavailableDates.includes(time);

                let cellClass = 'item-cal-cell';
                if (isPast) cellClass += ' past';
                if (isBooked) cellClass += ' booked';

                return (
                  <button
                    key={time}
                    type="button"
                    disabled={isPast}
                    className={cellClass}
                    onClick={() => handleToggleUnavailableDate(dateObj)}
                  >
                    {dateObj.getDate()}
                  </button>
                );
              })}
            </div>

            {unavailableRangeText && (
              <div className="item-cal-unavailable">
                Недоступна: {unavailableRangeText}
              </div>
            )}
            <div className="item-cal-hint">
              В остальные дни вещь доступна для аренды.
            </div>
          </div>
        </section>

        {/* Информационная плашка */}
        <div className="new-item-info-card">
          <h3>Хорошая вещь заслуживает хорошего описания</h3>
          <p>
            Проверьте фотографии и условия. После публикации можно изменить любые детали.
          </p>
        </div>

        {/* Кнопки действий */}
        <div className="new-item-actions">
          <button
            type="button"
            className="btn-new-item-publish"
            disabled={!isFormValid}
            onClick={handlePublish}
          >
            Опубликовать вещь
          </button>

          <button
            type="button"
            className="btn-new-item-draft"
            onClick={handleSaveDraft}
          >
            Сохранить черновик
          </button>
        </div>

        <p className="new-item-legal-hint">
          Публикуя вещь, вы принимаете правила сервиса.
        </p>
      </div>
    </div>
  );
};
