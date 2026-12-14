const drawings = {
  meal: <><path d="M5 4v6M8 4v6M5 7h3M6.5 10v10" /><path d="M15 4v7c0 1.2.8 2 2 2V4M17 13v7" /></>,
  cafe: <><path d="M5 8h12v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V8Z" /><path d="M17 10h1.5a2 2 0 0 1 0 4H17M8 5c-1-1 1-1.5 0-2M12 5c-1-1 1-1.5 0-2" /></>,
  living: <><path d="M4 10h16l-1.4 10H5.4L4 10Z" /><path d="m4 10 2-5h12l2 5M9 10V7m6 3V7" /></>,
  shopping: <><path d="M4 8h16v12H4z" /><path d="M9 8a3 3 0 0 1 6 0M8 12v1m8-1v1" /></>,
  transport: <><path d="M5 17V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v10H5Z" /><path d="M5 11h14M8 17v2m8-2v2M8 8h.01M16 8h.01" /></>,
  insurance: <><path d="M12 3 19 6v5c0 4.5-3 7.6-7 10-4-2.4-7-5.5-7-10V6l7-3Z" /><path d="m9 12 2 2 4-4" /></>,
  education: <><path d="m3 9 9-5 9 5-9 5-9-5Z" /><path d="M7 11.2V16c2.8 2.7 7.2 2.7 10 0v-4.8M21 9v6" /></>,
  housing: <><path d="m3 11 9-7 9 7" /><path d="M5 10v10h14V10M9 20v-6h6v6" /></>,
  telecom: <><path d="M8 3h8v18H8z" /><path d="M11 6h2M11 18h2" /></>,
  occasion: <><path d="M4 10h16v10H4zM3 7h18v3H3z" /><path d="M12 7v13M12 7H8.5a2 2 0 1 1 2-2c0 1.2 1.5 2 1.5 2Zm0 0h3.5a2 2 0 1 0-2-2c0 1.2-1.5 2-1.5 2Z" /></>,
  other: <><circle cx="12" cy="12" r="8" /><path d="M8 12h.01M12 12h.01M16 12h.01" /></>,
};

const CategoryIcon = ({ name, size = 21 }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{drawings[name] || drawings.other}</svg>
);

export default CategoryIcon;
