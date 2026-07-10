import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getExerciseImages } from '../exerciseMedia'

export default function ExerciseGallery({
  exerciseName,
  compact = false,
  hideMeta = false,
}: {
  exerciseName: string
  compact?: boolean
  hideMeta?: boolean
}) {
  const allImages = getExerciseImages(exerciseName)
  const [failedUrls, setFailedUrls] = useState<Set<string>>(new Set())
  const [activeImageIndex, setActiveImageIndex] = useState<number | null>(null)
  const touchStartXRef = useRef<number | null>(null)

  // Drop images whose thumbnail failed to load so broken-image icons never render.
  const images = allImages.filter((image) => !failedUrls.has(image.thumbnailUrl))

  const markImageFailed = (url: string) => {
    setFailedUrls((previous) => {
      if (previous.has(url)) return previous
      const next = new Set(previous)
      next.add(url)
      return next
    })
    setActiveImageIndex(null)
  }

  const closeModal = () => setActiveImageIndex(null)

  const goToPreviousImage = () => {
    setActiveImageIndex((currentIndex) => {
      if (currentIndex === null) return currentIndex
      return currentIndex === 0 ? images.length - 1 : currentIndex - 1
    })
  }

  const goToNextImage = () => {
    setActiveImageIndex((currentIndex) => {
      if (currentIndex === null) return currentIndex
      return currentIndex === images.length - 1 ? 0 : currentIndex + 1
    })
  }

  useEffect(() => {
    if (activeImageIndex === null) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeModal()
        return
      }

      if (event.key === 'ArrowLeft') {
        goToPreviousImage()
        return
      }

      if (event.key === 'ArrowRight') {
        goToNextImage()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeImageIndex, images.length])

  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = event.changedTouches[0]?.clientX ?? null
  }

  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    const startX = touchStartXRef.current
    const endX = event.changedTouches[0]?.clientX ?? null
    touchStartXRef.current = null

    if (startX === null || endX === null) return

    const deltaX = endX - startX
    if (Math.abs(deltaX) < 48) return

    if (deltaX > 0) {
      goToPreviousImage()
      return
    }

    goToNextImage()
  }

  if (!images.length) return null

  const activeImage = activeImageIndex !== null ? images[activeImageIndex] : null

  return (
    <>
      <div className={`exercise-gallery${compact ? ' compact' : ''}`}>
        <div className="gallery-track" aria-label={`${exerciseName} image gallery`}>
          {images.map((image, index) => (
            <button
              key={`${exerciseName}-${image.thumbnailUrl}`}
              type="button"
              className="gallery-image-button"
              onClick={() => setActiveImageIndex(index)}
              aria-label={`Open ${exerciseName} reference ${index + 1}`}
            >
              <img
                className="gallery-image"
                src={image.thumbnailUrl}
                alt={`${exerciseName} reference ${index + 1}`}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => markImageFailed(image.thumbnailUrl)}
              />
            </button>
          ))}
        </div>
      </div>
      {activeImage && createPortal(
        <div
          className="image-modal"
          role="dialog"
          aria-modal="true"
          aria-label={`${exerciseName} full size image`}
          onClick={closeModal}
        >
          <div
            className="image-modal-panel"
            onClick={(event) => event.stopPropagation()}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <div className="image-modal-header">
              <div className="image-modal-caption">{exerciseName}</div>
              <button
                type="button"
                className="image-modal-close"
                onClick={closeModal}
                aria-label="Close image"
              >
                Close
              </button>
            </div>
            <div className="image-modal-viewer">
              <button
                type="button"
                className="image-modal-nav image-modal-nav-prev"
                onClick={goToPreviousImage}
                aria-label="Previous image"
              >
                ‹
              </button>
              <img
                className="image-modal-image"
                src={activeImage.fullsizeUrl}
                alt={`${exerciseName} full size reference`}
                referrerPolicy="no-referrer"
                onError={() => markImageFailed(activeImage.thumbnailUrl)}
              />
              <button
                type="button"
                className="image-modal-nav image-modal-nav-next"
                onClick={goToNextImage}
                aria-label="Next image"
              >
                ›
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
