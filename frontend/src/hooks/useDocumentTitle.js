import { useEffect } from 'react';

const BRAND_TITLE = 'ZIPI Drones & Controls';

export function useDocumentTitle(pageTitle, description, options = {}) {
  const absolute = options?.absolute === true;
  useEffect(() => {
    if (!pageTitle) {
      document.title = BRAND_TITLE;
    } else if (absolute || pageTitle.endsWith('| ZIPI')) {
      document.title = pageTitle;
    } else {
      document.title = `${pageTitle} | ${BRAND_TITLE}`;
    }
    if (!description) return undefined;
    const meta = document.querySelector('meta[name="description"]');
    if (!meta) return undefined;
    const previous = meta.getAttribute('content');
    meta.setAttribute('content', description);
    return () => {
      if (previous !== null) meta.setAttribute('content', previous);
    };
  }, [pageTitle, description, absolute]);
}
