import { useState } from 'react';

const MONTHS_NOMINATIVE = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];

const MONTHS_GENITIVE = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];

const WEEKDAYS_SHORT = ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС'];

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

export const Calendar = ({
  today,
  startDate,
  endDate,
  bookedTimestamps,
  onSelectDate,
  isAuthor = false,
}) => {
  const [currentMonthDate, setCurrentMonthDate] = useState(
    () => new Date((startDate || today).getFullYear(), (startDate || today).getMonth(), 1)
  );

  const year = currentMonthDate.getFullYear();
  const month = currentMonthDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

  const emptyCellsBefore = (firstDay.getDay() + 6) % 7;
  const daysInMonth = lastDay.getDate();

  const calendarCells = [];
  for (let i = 0; i < emptyCellsBefore; i++) calendarCells.push(null);
  for (let day = 1; day <= daysInMonth; day++) calendarCells.push(new Date(year, month, day));

  const isPrevDisabled = year === today.getFullYear() && month <= today.getMonth();

  const sortedBooked = [...bookedTimestamps].sort((a, b) => a - b);
  let unavailableText = '';
  if (sortedBooked.length > 0) {
    unavailableText = formatDateRange(
      new Date(sortedBooked[0]),
      new Date(sortedBooked[sortedBooked.length - 1])
    );
  }

  return (
    <div className="item-calendar-card" style={{ marginTop: '12px' }}>
      <div className="item-calendar-top">
        <span className="item-calendar-month">
          {MONTHS_NOMINATIVE[month]} {year}
        </span>

        <div className="item-calendar-arrows">
          <button
            type="button"
            className="item-cal-arrow"
            disabled={isPrevDisabled}
            onClick={() => !isPrevDisabled && setCurrentMonthDate(new Date(year, month - 1, 1))}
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
        {calendarCells.map((dateObj, index) => {
          if (!dateObj) return <div key={`empty-${index}`} className="item-cal-cell empty" />;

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
              onClick={() => onSelectDate(dateObj)}
            >
              {dateObj.getDate()}
            </button>
          );
        })}
      </div>

      {unavailableText && (
        <div className="item-cal-unavailable">Недоступна: {unavailableText}</div>
      )}
      <div className="item-cal-hint">
        {isAuthor
          ? 'Нажмите на день, чтобы закрыть или открыть его для аренды'
          : 'Лаймовым отмечены выбранные вами даты'}
      </div>
    </div>
  );
};
