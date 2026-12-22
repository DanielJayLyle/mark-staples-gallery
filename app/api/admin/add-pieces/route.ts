import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { createClient } from '@sanity/client';
import { sanityConfig } from '@/lib/site';
import { PHOTOS } from './photos';

/* One-off (December 2026): the Love You mirror has been sold as a commission. Adds its two new photos at the front of the
   existing piece, marks it sold with a "Commission" note and dates it today so it shows in Recent. Preview deployments only
   (behind the Vercel login). Delete after use. Safe to open twice. */
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const NEW = [
  { name: 'love-you', alt: 'Love You mirror by Mark Staples, dripping black lettering in a gold frame' },
  { name: 'love-you-room', alt: 'Love You mirror by Mark Staples hanging above a fireplace at Christmas' },
];

export async function GET() {
  if (process.env.VERCEL_ENV !== 'preview') return NextResponse.json({ error: 'Not available here' }, { status: 404 });
  const client = createClient({ ...sanityConfig, token: process.env.SANITY_API_WRITE_TOKEN, useCdn: false, perspective: 'raw' });
  const out: Record<string, string> = {};

  // a duplicate made by an earlier version of this route, if it was opened
  if (await client.getDocument('artwork-love-you-commission')) { await client.delete('artwork-love-you-commission'); out.duplicate = 'removed'; }

  const doc = await client.getDocument<{ photos?: { _key: string }[] }>('artwork-love-you');
  if (!doc) return NextResponse.json({ ok: false, error: 'Love You not found' });
  if ((doc.photos || []).some((p) => p._key === 'love-you-new-0')) out['Love You'] = 'already updated, left alone';
  else {
    const photos = [];
    for (const [i, ph] of NEW.entries()) {
      const asset = await client.assets.upload('image', Buffer.from(PHOTOS[ph.name], 'base64'), { filename: `${ph.name}.jpg`, contentType: 'image/jpeg' });
      photos.push({ _type: 'image', _key: `love-you-new-${i}`, alt: ph.alt, asset: { _type: 'reference', _ref: asset._id } });
    }
    await client.patch('artwork-love-you').setIfMissing({ photos: [] }).prepend('photos', photos)
      .set({ status: 'sold', soldNote: 'Commission', addedAt: new Date().toISOString().slice(0, 10) }).commit();
    out['Love You'] = 'updated';
  }
  if (await client.getDocument('drafts.artwork-love-you')) out.note = 'Love You also has an unpublished draft in the Studio; publish or discard it there';
  revalidateTag('artwork', 'max');
  return NextResponse.json({ ok: true, ...out });
}
