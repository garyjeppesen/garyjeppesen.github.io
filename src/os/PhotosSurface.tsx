import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, ImageOff, X } from 'lucide-react'
import { PHOTOS, type PhotoItem } from './photos'

function Thumb({
  photo,
  index,
  onOpen,
}: {
  photo: PhotoItem
  index: number
  onOpen: (i: number) => void
}) {
  const [failed, setFailed] = useState(false)
  const showImg = !failed

  return (
    <button
      type="button"
      className="photo-thumb"
      onClick={() => onOpen(index)}
      aria-label={photo.caption}
    >
      {showImg ? (
        <img
          src={photo.src}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="photo-placeholder" aria-hidden>
          <ImageOff size={22} strokeWidth={1.5} />
          <span>{String(index + 1).padStart(2, '0')}</span>
        </span>
      )}
      <span className="photo-thumb-cap">{photo.caption}</span>
    </button>
  )
}

function Lightbox({
  index,
  onClose,
  onPrev,
  onNext,
}: {
  index: number
  onClose: () => void
  onPrev: () => void
  onNext: () => void
}) {
  const photo = PHOTOS[index]
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [index])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') onPrev()
      if (e.key === 'ArrowRight') onNext()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, onPrev, onNext])

  return (
    <div className="photo-lightbox" role="dialog" aria-modal="true" aria-label={photo.caption}>
      <button type="button" className="photo-lb-backdrop" onClick={onClose} aria-label="Close" />
      <div className="photo-lb-frame">
        <header className="photo-lb-bar">
          <span>
            {photo.caption}
            <em>
              {index + 1} / {PHOTOS.length}
            </em>
          </span>
          <button type="button" className="photo-lb-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>
        <div className="photo-lb-stage">
          <button type="button" className="photo-lb-nav" onClick={onPrev} aria-label="Previous">
            <ChevronLeft size={22} />
          </button>
          {failed ? (
            <div className="photo-lb-empty">
              <ImageOff size={36} strokeWidth={1.4} />
              <p>Add {photo.src.replace(/^\//, '')}</p>
              <p className="surface-note">Photo not added yet</p>
            </div>
          ) : (
            <img
              key={photo.src}
              src={photo.src}
              alt={photo.caption}
              onError={() => setFailed(true)}
            />
          )}
          <button type="button" className="photo-lb-nav" onClick={onNext} aria-label="Next">
            <ChevronRight size={22} />
          </button>
        </div>
      </div>
    </div>
  )
}

export function PhotosSurface() {
  const [active, setActive] = useState<number | null>(null)

  const onPrev = useCallback(() => {
    setActive((i) => (i === null ? i : (i + PHOTOS.length - 1) % PHOTOS.length))
  }, [])
  const onNext = useCallback(() => {
    setActive((i) => (i === null ? i : (i + 1) % PHOTOS.length))
  }, [])

  return (
    <div className="surface photos-surface">
      <p className="surface-kicker">Gallery</p>
      <h2>Photos</h2>
      <p className="surface-lead">
        Photos will show here. Add images as <code>01.jpg</code> through{' '}
        <code>12.jpg</code> in the photos folder when you’re ready.
      </p>
      <div className="photo-grid">
        {PHOTOS.map((photo, i) => (
          <Thumb key={photo.id} photo={photo} index={i} onOpen={setActive} />
        ))}
      </div>
      {active !== null && (
        <Lightbox
          index={active}
          onClose={() => setActive(null)}
          onPrev={onPrev}
          onNext={onNext}
        />
      )}
    </div>
  )
}
