const drawings = {
  food: <><path d="M5 4v6M8 4v6M5 7h3M6.5 10v10" /><path d="M15 4v7c0 1.2.8 2 2 2V4M17 13v7" /></>,
  cafe: <><path d="M5 8h12v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V8Z" /><path d="M17 10h1.5a2 2 0 0 1 0 4H17M8 5c-1-1 1-1.5 0-2M12 5c-1-1 1-1.5 0-2" /></>,
  mart: <><path d="M4 10h16l-1.4 10H5.4L4 10Z" /><path d="m4 10 2-5h12l2 5M9 10V7m6 3V7" /></>,
  shopping: <><path d="M4 8h16v12H4z" /><path d="M9 8a3 3 0 0 1 6 0M8 12v1m8-1v1" /></>,
  leisure: <path d="M10.5 13.5 4 11l1.5-1.5 6.5 1 3.6-3.6a2 2 0 0 1 2.9 2.9L14.9 13.4l1 6.5L14.5 21.5 12 15l-3 3v2.5L7.5 22 6.5 17.5 2 16.5 3.5 15H6l3-3" />,
  health: <><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20Z" /><path d="M6 12h3l1.5-2.5 2 5 1.5-2.5h4" /></>,
  transport: <><path d="m5.5 11 1.4-4.2A2 2 0 0 1 8.8 5.4h6.4a2 2 0 0 1 1.9 1.4l1.4 4.2" /><path d="M4.5 11h15a1 1 0 0 1 1 1v5h-17v-5a1 1 0 0 1 1-1ZM6 17v2.5h2.5V17m7 0v2.5H18V17" /><circle cx="7.5" cy="14" r=".9" /><circle cx="16.5" cy="14" r=".9" /></>,
  housing: <><path d="m3 11 9-7 9 7" /><path d="M5 10v10h14V10" /><path d="M9 14.2a4.3 4.3 0 0 1 6 0M10.6 16.4a1.9 1.9 0 0 1 2.8 0M12 18.5h.01" /></>,
  education: <><path d="m3 9 9-5 9 5-9 5-9-5Z" /><path d="M7 11.2V16c2.8 2.7 7.2 2.7 10 0v-4.8M21 9v6" /></>,
  finance: <><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6.5 9.5h.01M17.5 14.5h.01" /></>,
  giving: <><path d="M3 15h3l4.5 1.6h3a1.4 1.4 0 0 1 0 2.8H10" /><path d="M13.5 19.4 19 17.2a1.6 1.6 0 0 1 1.4 2.8L14 22H8.5L6 21M3 21v-6" /><path d="M14.5 12.5S10 9.8 10 6.9A2.2 2.2 0 0 1 14.5 6a2.2 2.2 0 0 1 4.5.9c0 2.9-4.5 5.6-4.5 5.6Z" /></>,
  other: <><circle cx="12" cy="12" r="8" /><path d="M8 12h.01M12 12h.01M16 12h.01" /></>,
};

const CategoryIcon = ({ name, size = 21 }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{drawings[name] || drawings.other}</svg>
);

export default CategoryIcon;
