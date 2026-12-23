import { formatCurrency } from '../../utils/currency.js';

const ODOMETER_STAGGER = 0.14; // seconds between columns, starting from the ones place

// Each column is its own wheel: columns switch on one at a time from the ones place
// leftward, and each rolls up from 9 through 0 to its own digit (0: 9→0, 4: 9→0→…→4). They overlap rather than wait.
// The parent remounts it (key) on each new total, so a month change replays it.
const Odometer = ({ value }) => {
  const digits = String(Math.max(0, Math.round(value))).split('').reverse(); // ones first
  const cells = [];
  digits.forEach((digit, place) => {
    const delay = `${place * ODOMETER_STAGGER}s`;
    if (place > 0 && place % 3 === 0) {
      cells.unshift(<span className="odometer-separator" key={`c${place}`} style={{ animationDelay: delay }}>,</span>);
    }
    cells.unshift(
      <span className="odometer-digit-window" key={`d${place}`} style={{ animationDelay: delay }}>
        <span
          className="odometer-digit-strip"
          style={{ transform: `translateY(-${(Number(digit) + 1) * 1.1}em)`, animationDelay: delay }}
        >
          {'90123456789'.split('').map((label, index) => <span key={index}>{label}</span>)}
        </span>
      </span>,
    );
  });

  return (
    <span className="odometer">
      <span className="sr-only">{formatCurrency(value)}</span>
      <span className="odometer-visual" aria-hidden="true">{cells}</span>
    </span>
  );
};

export default Odometer;
