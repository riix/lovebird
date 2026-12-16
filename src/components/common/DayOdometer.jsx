// Day of month as one white bordered tile holding both digits, e.g. "2026-12-05" -> [05].
// Border and digits are black, blue on Saturday and red on Sunday.
const weekdayClass = (date) => {
  const [year, month, day] = date.slice(0, 10).split('-').map(Number);
  const weekday = new Date(year, month - 1, day).getDay();
  if (weekday === 6) return ' is-saturday';
  if (weekday === 0) return ' is-sunday';
  return '';
};

const DayOdometer = ({ date, size }) => {
  const day = date.slice(8, 10);
  return (
    <b className={`day-odometer${size === 'sm' ? ' is-small' : ''}${weekdayClass(date)}`} aria-label={`${Number(day)}일`}>
      <span aria-hidden="true">{day}</span>
    </b>
  );
};

export default DayOdometer;
