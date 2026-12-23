import { useState, useEffect } from 'react';
import { router } from '../routes';
import { API_URL } from '../api';
import { Calendar } from './Calendar';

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

const WEEKDAYS_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

// Записываем дату с днём недели: "14 ноября, сб"
function formatFullDateWithWeekday(dateInput) {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return 'Дата не выбрана';
  const day = d.getDate();
  const month = MONTHS_GENITIVE[d.getMonth()];
  const weekday = WEEKDAYS_SHORT[d.getDay()];
  return `${day} ${month}, ${weekday}`;
}

// Записываем дату возврата без дня недели: "16 ноября"
function formatShortDate(dateInput) {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getDate()} ${MONTHS_GENITIVE[d.getMonth()]}`;
}

// Склоняем слово "день"
function getDaysWord(count) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} день`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} дня`;
  return `${count} дней`;
}

export const Booking = (props) => {
  const [comment, setComment] = useState('');
  const [isAgreed, setIsAgreed] = useState(false);
  const [isSent, setIsSent] = useState(false);

  // Читаем черновик бронирования из памяти вкладки
  let draft = null;
  try {
    draft = JSON.parse(sessionStorage.getItem('booking_draft'));
  } catch (error) {
    draft = null;
  }

  // Запасные даты, если страницу открыли напрямую
  const now = new Date();
  const defaultStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 8);
  const defaultEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 10);

  const itemTitle = (draft && draft.itemTitle) || 'Дрель-шуруповёрт Bosch';
  const itemImage = (draft && draft.itemImage) || '/images/items/drill.jpg';
  const ownerName = (draft && draft.ownerName) || 'Михаил';
  const ownerRating = (draft && draft.ownerRating) || '4,9';
  const district = (draft && draft.district) || 'Центральном';
  const priceLabel = (draft && draft.priceLabel) || '450 ₽ / день';
  const depositLabel = (draft && draft.depositLabel) || '2 000 ₽';

  let priceNum = 450;
  if (draft && draft.numericPrice !== undefined) {
    priceNum = draft.numericPrice;
  }
  const [startDate, setStartDate] = useState(() => {
    const d = draft && draft.startDate ? new Date(draft.startDate) : defaultStart;
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  });

  const [endDate, setEndDate] = useState(() => {
    const d = draft && draft.endDate ? new Date(draft.endDate) : defaultEnd;
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  });

  const [isCalendarOpen, setIsCalendarOpen] = useState(false);

  const todayClean = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const [bookedTimestamps, setBookedTimestamps] = useState(() => {
    const d1 = new Date(todayClean);
    d1.setDate(todayClean.getDate() + 4);
    const d2 = new Date(todayClean);
    d2.setDate(todayClean.getDate() + 5);
    const d3 = new Date(todayClean);
    d3.setDate(todayClean.getDate() + 6);
    return [d1.getTime(), d2.getTime(), d3.getTime()];
  });

  useEffect(() => {
    // Прокрутка в начало
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    document
      .querySelectorAll('.vkuiPanel__in, .vkuiView__panel, .booking-page, .booking-content')
      .forEach((el) => {
        el.scrollTop = 0;
      });

    if (!draft || !draft.itemId) return;
    fetch(`${API_URL}/api/items/${draft.itemId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.booked_ranges) && data.booked_ranges.length > 0) {
          const times = [];
          data.booked_ranges.forEach((range) => {
            const [sy, sm, sd] = range.start.split('-').map(Number);
            const [ey, em, ed] = range.end.split('-').map(Number);
            const cur = new Date(sy, sm - 1, sd);
            const end = new Date(ey, em - 1, ed);
            while (cur <= end) {
              times.push(cur.getTime());
              cur.setDate(cur.getDate() + 1);
            }
          });
          setBookedTimestamps(times);
        }
      })
      .catch(() => {});
  }, [draft?.itemId]);

  function handlePickBookingDate(dateObj) {
    if (!dateObj || dateObj.getTime() < todayClean.getTime()) return;
    if (bookedTimestamps.includes(dateObj.getTime())) return;

    if (!startDate || (startDate && endDate && startDate.getTime() !== endDate.getTime())) {
      setStartDate(dateObj);
      setEndDate(dateObj);
    } else if (dateObj.getTime() < startDate.getTime()) {
      setStartDate(dateObj);
      setEndDate(dateObj);
    } else {
      let hasBookedBetween = false;
      const check = new Date(startDate);
      while (check.getTime() <= dateObj.getTime()) {
        if (bookedTimestamps.includes(check.getTime())) {
          hasBookedBetween = true;
          break;
        }
        check.setDate(check.getDate() + 1);
      }
      if (hasBookedBetween) {
        setStartDate(dateObj);
        setEndDate(dateObj);
      } else {
        setEndDate(dateObj);
      }
    }
  }

  const daysCount = Math.max(
    1,
    Math.round((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1
  );

  // Считаем итоговую стоимость
  let totalPriceText = 'Бесплатно';
  let calculationLabel = `Бесплатно · ${getDaysWord(daysCount)}`;

  if (priceNum === null) {
    totalPriceText = 'По договорённости';
    calculationLabel = `По договорённости · ${getDaysWord(daysCount)}`;
  } else if (priceNum > 0) {
    const sum = priceNum * daysCount;
    totalPriceText = `${sum.toLocaleString('ru-RU')} ₽`;
    calculationLabel = `${priceNum.toLocaleString('ru-RU')} ₽ × ${getDaysWord(daysCount)}`;
  }

  // Отправка заявки владельцу
  async function handleSubmitBooking() {
    if (!isAgreed || isSent) return;

    const token = localStorage.getItem('vk_token');
    const pad = (n) => String(n).padStart(2, '0');
    const startStr = `${startDate.getFullYear()}-${pad(startDate.getMonth() + 1)}-${pad(startDate.getDate())}`;
    const endStr = `${endDate.getFullYear()}-${pad(endDate.getMonth() + 1)}-${pad(endDate.getDate())}`;

    try {
      const res = await fetch(`${API_URL}/api/bookings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          item_id: draft.itemId,
          start_date: startStr,
          end_date: endStr,
          comment: comment.trim() || null,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        alert(err.detail || 'Не удалось отправить заявку');
        return;
      }
    } catch (e) {
      alert('Сервер недоступен');
      return;
    }

    const renterName = localStorage.getItem('user_name') || 'Анна';

    let periodText = formatShortDate(startDate);
    if (startDate.getTime() !== endDate.getTime()) {
      periodText = `${formatShortDate(startDate)} – ${formatShortDate(endDate)}`;
    }

    const newRequest = {
      id: Date.now(),
      itemId: (draft && draft.itemId) || 1,
      itemTitle,
      itemImage,
      ownerId: (draft && draft.ownerId) || 901,
      ownerName,
      renterName,
      period: periodText,
      totalPrice: totalPriceText,
      deposit: depositLabel,
      comment: comment.trim(),
      status: 'pending',
      createdAt: 'Только что',
    };

    try {
      const parsed = JSON.parse(localStorage.getItem('rental_requests'));
      const oldRequests = Array.isArray(parsed) ? parsed : [];
      localStorage.setItem('rental_requests', JSON.stringify([newRequest, ...oldRequests]));
    } catch (error) {
      localStorage.setItem('rental_requests', JSON.stringify([newRequest]));
    }

    setIsSent(true);
  }

  // Тексты для плашки статуса внизу
  let draftCardClass = 'booking-draft-card';
  let draftTitle = 'Черновик · ещё не отправлен';
  let draftText =
    'После отправки заявка получит статус «Ожидает ответа». Подтверждение появится в «Моих бронированиях».';

  if (isSent) {
    draftCardClass = 'booking-draft-card sent';
    draftTitle = `Отправлено · ждём ответ от ${ownerName}`;
    draftText = `Заявка на «${itemTitle}» (залог ${depositLabel}) передана владельцу ${ownerName}. Статус отслеживайте в уведомлениях.`;
  }

  const step1Class = isSent ? 'booking-step-item done' : 'booking-step-item active';
  const step2Class = isSent ? 'booking-step-item active' : 'booking-step-item';
  return (
    <div id={props.id} className="booking-wrapper">
      <div className="booking-container">
        {/* Заголовок */}
          <header className="booking-header">
          <div className="filters-header-row">
            <button
              type="button"
              className="back-btn filters-back-btn"
              onClick={() => router.navigate('/item')}
            >
              ‹
            </button>
            <h1>Бронирование</h1>
          </div>
          <p>Проверьте детали и отправьте заявку владельцу.</p>
        </header>

        {/* Карточка выбранной вещи */}
        <div className="booking-item-card">
          <img src={itemImage} alt={itemTitle} className="booking-item-thumb" />
          <div className="booking-item-info">
            <h2>{itemTitle}</h2>
            <div className="booking-item-owner">
              <span>{ownerName} ·</span>
              <img src="/star.png" alt="Рейтинг" className="star-icon-img" />
              <span>{ownerRating}</span>
            </div>
            <div className="booking-item-price">{priceLabel}</div>
          </div>
        </div>

        {/* Блок выбора дат */}
        <section className="booking-section">
          <h3 className="booking-section-title">Когда забираете и возвращаете?</h3>

          <div className="booking-dates-grid">
            <div className="booking-date-col">
              <span className="booking-date-label">Забрать</span>
              <div className="booking-date-pill">
                {formatFullDateWithWeekday(startDate)}
              </div>
            </div>

            <div className="booking-date-col">
              <span className="booking-date-label">Вернуть</span>
              <div className="booking-date-pill">
                {formatFullDateWithWeekday(endDate)}
              </div>
            </div>
          </div>

                    {!isSent && (
            <>
              <button
                type="button"
                className="booking-change-dates-link"
                onClick={() => setIsCalendarOpen(!isCalendarOpen)}
              >
                {isCalendarOpen ? 'Скрыть календарь' : 'Изменить даты в календаре'}
              </button>

              {isCalendarOpen && (
                <Calendar
                  today={todayClean}
                  startDate={startDate}
                  endDate={endDate}
                  bookedTimestamps={bookedTimestamps}
                  onSelectDate={handlePickBookingDate}
                />
              )}
            </>
          )}
        </section>

        {/* Карточка расчёта стоимости */}
        <div className="booking-summary-card">
          <div className="booking-summary-row">
            <span>{calculationLabel}</span>
            <strong>{totalPriceText}</strong>
          </div>

          <div className="booking-summary-row">
            <span>Залог</span>
            <strong>{depositLabel}</strong>
          </div>

          <div className="booking-summary-total">
            <span>Итого</span>
            <span>{totalPriceText}</span>
          </div>

          <p className="booking-summary-hint">
            Оплата напрямую владельцу при передаче вещи.
          </p>
        </div>

        {/* Условия аренды */}
        <section className="booking-section">
          <h3 className="booking-section-title">Договоримся на берегу</h3>

          <div className="booking-rules-list">
            <div className="booking-rule-item">
              <span className="booking-rule-num">01</span>
              <span>Самовывоз в {district} районе</span>
            </div>
            <div className="booking-rule-item">
              <span className="booking-rule-num">02</span>
              <span>Точный адрес согласуете в сообщениях</span>
            </div>
            <div className="booking-rule-item">
              <span className="booking-rule-num">03</span>
              <span>Возврат {formatShortDate(endDate)} до 20:00</span>
            </div>
          </div>
        </section>

        {/* Комментарий владельцу */}
        <section className="booking-section">
          <label htmlFor="bookingComment" className="booking-comment-label">
            Комментарий владельцу
          </label>
          <textarea
            id="bookingComment"
            className="booking-comment-textarea"
            rows="3"
            maxLength={500}
            disabled={isSent}
            placeholder="Здравствуйте! Подскажите, во сколько удобно забрать вещь в день начала аренды?"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
          <div className="booking-comment-hint">
            Необязательно · до 500 символов ({comment.length}/500)
          </div>
        </section>

        {/* Чекбокс согласия */}
        <label className="booking-agree-row">
          <input
            type="checkbox"
            checked={isAgreed}
            disabled={isSent}
            onChange={(e) => setIsAgreed(e.target.checked)}
          />
          <span className="booking-lime-check">✓</span>
          <span className="booking-agree-text">
            Принимаю условия аренды и обязуюсь вернуть вещь вовремя.
          </span>
        </label>

        {/* Кнопка отправки */}
        <button
          type="button"
          className="btn-vk-login"
          disabled={!isAgreed || isSent}
          onClick={handleSubmitBooking}
        >
          {isSent ? 'Заявка отправлена' : 'Отправить заявку'}
        </button>

        {/* Статус заявки */}
        <div className={draftCardClass}>
          <div className="booking-draft-title">{draftTitle}</div>
          <p className="booking-draft-text">{draftText}</p>
        </div>

        {/* 3 шага прогресса */}
        <div className="booking-steps-row">
          <div className={step1Class}>
            <span className="booking-step-num">{isSent ? '✓' : '1'}</span>
            <span>Заявка</span>
          </div>
          <div className={step2Class}>
            <span className="booking-step-num">2</span>
            <span>Подтверждение</span>
          </div>
          <div className="booking-step-item">
            <span className="booking-step-num">3</span>
            <span>Передача</span>
          </div>
        </div>
      </div>
    </div>
  );
};
