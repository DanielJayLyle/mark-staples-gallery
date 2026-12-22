import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { createClient } from '@sanity/client';
import { sanityConfig } from '@/lib/site';
import { PHOTOS } from './photos';

/* One-off: adds the commissioned Love You mirror (December 2026) to Sanity; the older café Love You keeps the love-you address. Preview deployments only (behind the Vercel login). Delete after use.
   Safe to open twice: a piece that already exists is left alone. */
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type Piece = {
  slug: string; title: string; collection: string; kind?: string; status: string;
  soldNote?: string; atHatch?: boolean; photos: { name: string; alt: string }[];
};

const PIECES: Piece[] = [
  { slug: 'love-you-commission', title: 'Love You', collection: 'mirror-collection', kind: 'Mirror art', status: 'sold', soldNote: 'Commission',
    photos: [
      { name: 'love-you', alt: 'Love You mirror by Mark Staples, dripping black lettering in a gold frame' },
      { name: 'love-you-room', alt: 'Love You mirror by Mark Staples hanging above a fireplace at Christmas' },
    ] },
];

export async function GET() {
  if (process.env.VERCEL_ENV !== 'preview') return NextResponse.json({ error: 'Not available here' }, { status: 404 });
  const client = createClient({ ...sanityConfig, token: process.env.SANITY_API_WRITE_TOKEN, useCdn: false, perspective: 'raw' });
  const today = new Date().toISOString().slice(0, 10);
  let hatch = await client.fetch<string | null>(`*[_type=="venue" && name match "Hatch*" && !(_id in path("drafts.**"))][0]._id`);
  if (!hatch) hatch = (await client.create({ _type: 'venue', name: 'Hatch & Barrel', address: '46 High Street, West End, Southampton', url: 'https://hatchandbarrel.com' }))._id;

  const out: Record<string, string> = {};
  for (const p of PIECES) {
    const id = `artwork-${p.slug}`;
    if (await client.getDocument(id)) { out[p.title] = 'already there, left alone'; continue; }
    const col = await client.fetch<string | null>(`*[_type=="collection" && slug.current==$s && !(_id in path("drafts.**"))][0]._id`, { s: p.collection });
    if (!col) { out[p.title] = `collection ${p.collection} not found`; continue; }
    const photos = [];
    for (const [i, ph] of p.photos.entries()) {
      const asset = await client.assets.upload('image', Buffer.from(PHOTOS[ph.name], 'base64'), { filename: `${ph.name}.jpg`, contentType: 'image/jpeg' });
      photos.push({ _type: 'image', _key: `${p.slug}-${i}`, alt: ph.alt, asset: { _type: 'reference', _ref: asset._id } });
    }
    await client.create({
      _id: id, _type: 'artwork', title: p.title, slug: { _type: 'slug', current: p.slug },
      collection: { _type: 'reference', _ref: col }, status: p.status, addedAt: today, photos,
      ...(p.kind ? { kind: p.kind } : {}),
      ...(p.soldNote ? { soldNote: p.soldNote } : {}),
      ...(p.atHatch ? { currentVenue: { _type: 'reference', _ref: hatch } } : {}),
    });
    out[p.title] = 'added';
  }
  revalidateTag('artwork', 'max');
  return NextResponse.json({ ok: true, pieces: out });
}
