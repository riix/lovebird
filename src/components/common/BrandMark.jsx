const BIRD = (
  <>
    <circle cx="13" cy="11" r="8.5" />
    <path d="M7.6 5C3.6 5.8 1.8 9.2 2.4 13.2c.3 1.8 1.2 3.1 2.4 3.8.4-2.4 1.8-4 4-4.4z" />
    <path d="M6.5 15C3 24 6 34 15 37.5c4 1.5 7 1 9-1l5 5.5.5-8C31 25 26 15 19 12z" />
  </>
);

const bg = { fill: 'var(--color-primary)' };

export default function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="6 4 52 55" width="82%" height="82%" focusable="false">
        <g transform="translate(26 11)" fill="#fff">{BIRD}</g>
        <g transform="translate(8 14)" style={{ ...bg, stroke: 'var(--color-primary)' }} strokeWidth="5" strokeLinejoin="round">{BIRD}</g>
        <g transform="translate(8 14)" fill="#fff">{BIRD}</g>
        <circle cx="38.5" cy="20.5" r="1.8" style={bg} />
        <circle cx="20.5" cy="23.5" r="1.8" style={bg} />
        <path d="M9 55.5h46" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
      </svg>
    </span>
  );
}
