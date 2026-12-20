import { useEffect, useState } from 'react';

// CSS 미디어 쿼리가 맞는지(창 크기가 바뀌면 따라 바뀜). 예: PC 두 칸 '(min-width: 1200px)'.
export const SPLIT_UP = '(min-width: 1200px)'; // variables.less @split-up과 같은 값

const useMediaQuery = (query) => {
  const [matches, setMatches] = useState(() => window.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const list = window.matchMedia?.(query);
    if (!list) return undefined;
    const onChange = () => setMatches(list.matches);
    onChange();
    list.addEventListener('change', onChange);
    return () => list.removeEventListener('change', onChange);
  }, [query]);
  return matches;
};

export default useMediaQuery;
