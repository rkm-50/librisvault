const CATEGORY_COVERS = {
  Technology: '/images/cover-tech.jpg',
  Science: '/images/cover-science.jpg',
  History: '/images/cover-history.jpg',
  Fiction: '/images/cover-fiction.jpg',
  Philosophy: '/images/cover-philosophy.jpg',
  Business: '/images/cover-business.jpg',
  Economics: '/images/cover-business.jpg',
  Biography: '/images/cover-history.jpg',
};

export function getFallbackCover(category) {
  return CATEGORY_COVERS[category] || '/images/cover-fiction.jpg';
}

export function onCoverImageError(category) {
  return (e) => {
    const img = e.currentTarget;
    if (img.dataset.fallbackApplied) return;
    img.dataset.fallbackApplied = '1';
    img.src = getFallbackCover(category);
  };
}

export async function searchInternetCover({ title = '', author = '', isbn = '' }) {
  const cleanIsbn = String(isbn || '').replace(/[^0-9]/g, '');
  const q = cleanIsbn.length >= 10
    ? `isbn:${cleanIsbn}`
    : [title, author].filter(Boolean).join(' ').trim();
  if (!q) return '';

  const res = await fetch(
    `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=1&fields=cover_i,isbn`
  );
  if (!res.ok) return '';
  const data = await res.json();
  const doc = data?.docs?.[0];
  if (doc?.cover_i) {
    return `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg?default=false`;
  }
  if (cleanIsbn.length === 13) {
    return `https://covers.openlibrary.org/b/isbn/${cleanIsbn}-L.jpg?default=false`;
  }
  return '';
}

export async function lookupBookByIsbn(isbn) {
  const clean = String(isbn || '').replace(/[^0-9Xx]/g, '');
  if (clean.length < 10) return null;
  const res = await fetch(
    `https://openlibrary.org/search.json?q=${encodeURIComponent(`isbn:${clean}`)}&limit=1&fields=title,author_name,publisher,first_publish_year,cover_i,subject`
  );
  if (!res.ok) return null;
  const data = await res.json();
  const doc = data?.docs?.[0];
  if (!doc) return null;
  return {
    title: doc.title || '',
    author: Array.isArray(doc.author_name) ? doc.author_name[0] || '' : doc.author_name || '',
    publisher: Array.isArray(doc.publisher) ? doc.publisher[0] || '' : doc.publisher || '',
    publishYear: doc.first_publish_year ? String(doc.first_publish_year) : '',
    coverUrl: doc.cover_i
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg?default=false`
      : clean.length === 13
        ? `https://covers.openlibrary.org/b/isbn/${clean}-L.jpg?default=false`
        : '',
    description: Array.isArray(doc.subject) && doc.subject.length
      ? `Covers ${doc.subject.slice(0, 4).join(', ')}.`
      : '',
  };
}
