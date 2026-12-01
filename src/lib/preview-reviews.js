/** Layout samples shown only when a product has no saved reviews. Not stored or verified. */
export const PREVIEW_REVIEWS = [
  {
    id: 'preview-1',
    user_name: 'Elena M.',
    rating: 5,
    body: 'Vial arrived sealed, cold pack intact, and the lot code on the label matched the certificate I looked up.',
    created_at: '2026-11-18T09:12:00.000Z',
  },
  {
    id: 'preview-2',
    user_name: 'Jonas K.',
    rating: 5,
    body: 'Cake was uniform and the cap was tight. Packaging was plain, which is what I wanted for a lab delivery.',
    created_at: '2026-11-09T14:40:00.000Z',
  },
  {
    id: 'preview-3',
    user_name: 'Sophie L.',
    rating: 4,
    body: 'Shipped quickly inside the EU. Took a day longer than the estimate, but the box was undamaged.',
    created_at: '2026-10-28T11:05:00.000Z',
  },
  {
    id: 'preview-4',
    user_name: 'Marc D.',
    rating: 5,
    body: 'Label, strength, and lot number were easy to read. I filed the certificate with the batch record the same afternoon.',
    created_at: '2026-10-16T16:22:00.000Z',
  },
  {
    id: 'preview-5',
    user_name: 'Amina R.',
    rating: 5,
    body: 'Second order of this compound. Same presentation as the first, and the seal was unbroken.',
    created_at: '2026-10-04T08:18:00.000Z',
  },
  {
    id: 'preview-6',
    user_name: 'Hugo P.',
    rating: 5,
    body: 'Discreet outer box, vial upright, no loose powder in the cap. Straightforward to log into inventory.',
    created_at: '2026-09-21T13:47:00.000Z',
  },
  {
    id: 'preview-7',
    user_name: 'Clara V.',
    rating: 4,
    body: 'All good on arrival. I would have liked the certificate link printed on the insert, but the lot search worked.',
    created_at: '2026-09-08T10:33:00.000Z',
  },
  {
    id: 'preview-8',
    user_name: 'Noah B.',
    rating: 5,
    body: 'Clear strength marking and a tidy lyophilized cake. No issues with the closure or the glass.',
    created_at: '2026-08-27T15:02:00.000Z',
  },
]

const sum = PREVIEW_REVIEWS.reduce((total, review) => total + review.rating, 0)

export const PREVIEW_REVIEW_SUMMARY = {
  count: PREVIEW_REVIEWS.length,
  avg: Math.round((sum / PREVIEW_REVIEWS.length) * 10) / 10,
}
