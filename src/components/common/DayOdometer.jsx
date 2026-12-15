// Day of month as one black odometer tile holding both digits, e.g. "2026-12-05" -> [05].
const DayOdometer = ({ date, size }) => {
  const day = date.slice(8, 10);
  return (
    <b className={`day-odometer${size === 'sm' ? ' is-small' : ''}`} aria-label={`${Number(day)}일`}>
      <span aria-hidden="true">{day}</span>
    </b>
  );
};

export default DayOdometer;
