import React, { useState, useEffect, useRef } from 'react';
import { getFallbackCover } from '../lib/covers';

const MAX_CONCURRENT = 6;
let inFlightCount = 0;
const waitQueue = [];
const failedUrls = new Set();
const loadedUrls = new Set();

function acquireSlot() {
  if (inFlightCount < MAX_CONCURRENT) {
    inFlightCount += 1;
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    waitQueue.push(resolve);
  });
}

function releaseSlot() {
  inFlightCount = Math.max(0, inFlightCount - 1);
  const next = waitQueue.shift();
  if (next) {
    inFlightCount += 1;
    next();
  }
}

function optimizeCoverUrl(url, size) {
  if (!url || !url.startsWith('https://covers.openlibrary.org/')) return url;
  if (size === 'sm') {
    return url.replace(/-M\.jpg(\?.*)?$/i, '-S.jpg$1');
  }
  return url;
}

export default function BookCover({
  src,
  alt,
  category,
  size = 'sm',
  className = '',
}) {
  const fallbackSrc = getFallbackCover(category);
  const targetUrl = optimizeCoverUrl(src, size);
  const isExternal = Boolean(targetUrl && targetUrl.startsWith('http') && !failedUrls.has(targetUrl));

  const containerRef = useRef(null);
  const [inView, setInView] = useState(() => (isExternal && loadedUrls.has(targetUrl)) || !isExternal);
  const [activeSrc, setActiveSrc] = useState(() =>
    isExternal && loadedUrls.has(targetUrl) ? targetUrl : ''
  );
  const [loaded, setLoaded] = useState(() => Boolean(isExternal && loadedUrls.has(targetUrl)));

  useEffect(() => {
    if (!isExternal) {
      setActiveSrc('');
      setLoaded(false);
      return undefined;
    }
    if (loadedUrls.has(targetUrl)) {
      setActiveSrc(targetUrl);
      setLoaded(true);
      return undefined;
    }

    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return undefined;
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { rootMargin: '220px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [isExternal, targetUrl]);

  useEffect(() => {
    if (!inView || !isExternal || loadedUrls.has(targetUrl) || failedUrls.has(targetUrl)) {
      return undefined;
    }
    let cancelled = false;
    let slotAcquired = false;
    let released = false;
    let img = null;
    const releaseOnce = () => {
      if (!released && slotAcquired) {
        released = true;
        releaseSlot();
      }
    };

    acquireSlot().then(() => {
      if (cancelled) {
        releaseSlot();
        return;
      }
      slotAcquired = true;
      img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        releaseOnce();
        loadedUrls.add(targetUrl);
        if (!cancelled) {
          setActiveSrc(targetUrl);
          setLoaded(true);
        }
      };
      img.onerror = () => {
        releaseOnce();
        failedUrls.add(targetUrl);
        if (!cancelled) {
          setActiveSrc('');
          setLoaded(false);
        }
      };
      img.src = targetUrl;
    });

    return () => {
      cancelled = true;
      if (img) {
        img.onload = null;
        img.onerror = null;
      }
      releaseOnce();
    };
  }, [inView, isExternal, targetUrl]);

  return (
    <div ref={containerRef} className={`book-cover-stack ${className}`}>
      <img
        src={fallbackSrc}
        alt={alt}
        decoding="async"
        className="book-cover-base"
      />
      {activeSrc && (
        <img
          src={activeSrc}
          alt={alt}
          decoding="async"
          className={`book-cover-real ${loaded ? 'is-loaded' : ''}`}
        />
      )}
    </div>
  );
}
