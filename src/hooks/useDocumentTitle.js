import { useEffect } from 'react';

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | RailFood` : 'RailFood – Railway Food Feedback';
  }, [title]);
}
