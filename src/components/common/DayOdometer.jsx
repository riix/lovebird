// Day-of-month digits shown as black odometer tiles, e.g. "2026-12-05" -> [0][5].
const DayOdometer = ({ date, size }) => {
  const day = date.slice(8, 10);
  return (
    <b className={`day-odometer${size === 'sm' ? ' is-small' : ''}`} aria-label={`${Number(day)}일`}>
      {day.split('').map((digit, index) => <span key={index} aria-hidden="true">{digit}</span>)}
    </b>
  );
};

export default DayOdometer;
