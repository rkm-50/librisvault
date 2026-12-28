import React, { useState, useEffect, useRef } from 'react';
import { getFallbackCover } from '../lib/covers';

const MAX_CONCURRENT = 8;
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

function buildCoverCandidates(url, size) {
  if (!url) return [];
  const clean = String(url).trim();
  if (!clean.includes('covers.openlibrary.org/')) return [clean];

  const base = clean.split('?')[0];
  const withDefaultFalse = (u) => (u.includes('covers.openlibrary.org/') ? `${u}?default=false` : u);

  // Tiny table thumbnails use crisp -M.jpg (sharp on 2x/3x Retina without downloading huge bytes)
  if (size === 'xs') {
    const med = withDefaultFalse(base.replace(/-[SML]\.jpg$/i, '-M.jpg'));
    const lg = withDefaultFalse(base.replace(/-[SML]\.jpg$/i, '-L.jpg'));
    return med === lg ? [med] : [med, lg];
  }

  // Cards & drawers ALWAYS request true HD -L.jpg first, with -M.jpg fallback
  const lg = withDefaultFalse(base.replace(/-[SML]\.jpg$/i, '-L.jpg'));
  const med = withDefaultFalse(base.replace(/-[SML]\.jpg$/i, '-M.jpg'));
  return lg === med ? [lg] : [lg, med];
}

export default function BookCover({
  src,
  alt,
  category,
  size = 'md',
  variant = 'stage',
  className = '',
}) {
  const fallbackSrc = getFallbackCover(category);
  const candidates = buildCoverCandidates(src, size).filter((u) => u && !failedUrls.has(u));
  const initialLoaded = candidates.find((u) => loadedUrls.has(u)) || '';
  const isExternal = Boolean(candidates.some((u) => u.startsWith('http')));
  const isLocalReal = Boolean(candidates.length && !candidates[0].startsWith('http'));

  const containerRef = useRef(null);
  const [inView, setInView] = useState(() => Boolean(initialLoaded) || !isExternal);
  const [activeSrc, setActiveSrc] = useState(() => initialLoaded || (isLocalReal ? candidates[0] : ''));
  const [loaded, setLoaded] = useState(() => Boolean(initialLoaded || isLocalReal));

  useEffect(() => {
    const nextCandidates = buildCoverCandidates(src, size).filter((u) => u && !failedUrls.has(u));
    const cached = nextCandidates.find((u) => loadedUrls.has(u));
    if (cached) {
      setActiveSrc(cached);
      setLoaded(true);
      setInView(true);
      return undefined;
    }
    if (!nextCandidates.length) {
      setActiveSrc('');
      setLoaded(false);
      return undefined;
    }
    if (!nextCandidates[0].startsWith('http')) {
      setActiveSrc(nextCandidates[0]);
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
      { rootMargin: '280px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [src, size]);

  useEffect(() => {
    if (!inView || !isExternal) return undefined;
    const queue = buildCoverCandidates(src, size).filter((u) => u.startsWith('http') && !failedUrls.has(u));
    const cached = queue.find((u) => loadedUrls.has(u));
    if (cached) {
      setActiveSrc(cached);
      setLoaded(true);
      return undefined;
    }
    if (!queue.length) return undefined;

    let cancelled = false;
    let slotAcquired = false;
    let released = false;
    let currentImg = null;

    const releaseOnce = () => {
      if (!released && slotAcquired) {
        released = true;
        releaseSlot();
      }
    };

    const tryCandidate = (idx) => {
      if (cancelled || idx >= queue.length) {
        releaseOnce();
        if (!cancelled) {
          setActiveSrc('');
          setLoaded(false);
        }
        return;
      }
      const candidateUrl = queue[idx];
      currentImg = new Image();
      currentImg.decoding = 'async';
      currentImg.onload = () => {
        // Reject tiny 1x1 Open Library blank placeholders
        if (currentImg.naturalWidth < 20 || currentImg.naturalHeight < 20) {
          failedUrls.add(candidateUrl);
          tryCandidate(idx + 1);
          return;
        }
        releaseOnce();
        loadedUrls.add(candidateUrl);
        if (!cancelled) {
          setActiveSrc(candidateUrl);
          setLoaded(true);
        }
      };
      currentImg.onerror = () => {
        failedUrls.add(candidateUrl);
        tryCandidate(idx + 1);
      };
      currentImg.src = candidateUrl;
    };

    acquireSlot().then(() => {
      if (cancelled) {
        releaseSlot();
        return;
      }
      slotAcquired = true;
      tryCandidate(0);
    });

    return () => {
      cancelled = true;
      if (currentImg) {
        currentImg.onload = null;
        currentImg.onerror = null;
      }
      releaseOnce();
    };
  }, [inView, isExternal, src, size]);

  const isStage = variant === 'stage';

  return (
    <div ref={containerRef} className={`book-cover-stack ${isStage ? 'is-stage' : 'is-thumb'} ${className}`}>
      <img
        src={fallbackSrc}
        alt={alt}
        decoding="async"
        className="book-cover-base"
      />
      {activeSrc && isStage && loaded && (
        <img
          src={activeSrc}
          alt=""
          aria-hidden="true"
          decoding="async"
          className="book-cover-ambient"
        />
      )}
      {activeSrc && (
        <img
          src={activeSrc}
          alt={alt}
          decoding="async"
          className={`book-cover-real ${isStage ? 'is-stage' : 'is-thumb'} ${loaded ? 'is-loaded' : ''}`}
        />
      )}
    </div>
  );
}
