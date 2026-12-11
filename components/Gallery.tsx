'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { MARKUP } from './gallery/markup';
import PageTop from './PageTop';
import SiteFoot from './SiteFoot';

import type { AboutContent } from '@/content/about';

type Props = { artworks: unknown[]; initialSlug?: string | null; openOnLoad?: boolean; about?: AboutContent; initialView?: 'gallery' | 'about' | 'influences' };

/** Can this browser draw the 3D room? False when WebGL is missing or switched off (e.g. Chrome with graphics acceleration off). */
function canDraw3D() {
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl') || c.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch { return false; }
}

/** Mounts the 3D gallery. The engine is loaded on the client only, after the page's HTML has rendered.
    If the browser can't draw 3D, a plain page points visitors to the normal pages instead of leaving them on a blank screen. */
export default function Gallery({ artworks, initialSlug = null, openOnLoad = false, about, initialView = 'gallery' }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [no3D, setNo3D] = useState(false);
  useEffect(() => {
    if (no3D) return;
    if (!canDraw3D()) { setNo3D(true); return; }
    const el = ref.current!;
    el.innerHTML = MARKUP;
    document.body.classList.add('is-gallery');
    let cleanup = () => {};
    let cancelled = false;
    import('./gallery/engine').then(({ mountGallery }) => {
      const piece = initialSlug ?? new URLSearchParams(location.search).get('piece');
      if (cancelled) return;
      try { cleanup = mountGallery(el, { artworks, initialSlug: piece, openOnLoad, about, initialView }); }
      catch { el.innerHTML = ''; document.body.classList.remove('is-gallery'); setNo3D(true); }
    });
    return () => { cancelled = true; cleanup(); el.innerHTML = ''; document.body.classList.remove('is-gallery'); };
  }, [artworks, initialSlug, openOnLoad, about, initialView, no3D]);

  if (no3D) return (
    <div className="page nf">
      <PageTop />
      <main className="wrap nf-wrap">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/tag.svg" alt="" width={120} height={84} className="nf-tag" />
        <p className="nf-code">3D gallery</p>
        <h2 className="big">The room can&rsquo;t open here</h2>
        <p className="lede">Your browser has 3D graphics switched off, so the gallery can&rsquo;t load. In Chrome, turn on &ldquo;Use graphics acceleration when available&rdquo; in Settings, System, then relaunch. Or see all of Mark&rsquo;s work below.</p>
        <div className="nf-links">
          <Link className="nf-btn solid" href="/work">See all work</Link>
          {initialView === 'gallery' && <Link className="nf-btn" href="/about">Meet the artist</Link>}
        </div>
      </main>
      <SiteFoot />
    </div>
  );
  return <div ref={ref} />;
}
