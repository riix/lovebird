// Day of month as a small desk-calendar tile: one-letter Korean weekday on a black band above,
// the two-digit day on white below, framed by a black border, e.g. "2026-12-05" -> [토|05].
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

const DayOdometer = ({ date }) => {
  const [year, month, day] = date.slice(0, 10).split('-').map(Number);
  const weekday = WEEKDAYS[new Date(year, month - 1, day).getDay()];
  const dayText = date.slice(8, 10);
  return (
    <b className="day-odometer" aria-label={`${day}일`}>
      <span className="day-odometer-weekday" aria-hidden="true">{weekday}</span>
      <span className="day-odometer-day" aria-hidden="true">{dayText}</span>
    </b>
  );
};

export default DayOdometer;
