/** Drop files into public/photos/ as 01.jpg … 12.jpg (or .png / .webp). */
export type PhotoItem = {
  id: string
  /** Path under public/; leave as-is — slots show a placeholder until the file exists. */
  src: string
  caption: string
}

export const PHOTOS: PhotoItem[] = Array.from({ length: 12 }, (_, i) => {
  const n = String(i + 1).padStart(2, '0')
  return {
    id: `photo-${n}`,
    src: `/photos/${n}.jpg`,
    caption: `Photo ${i + 1}`,
  }
})
