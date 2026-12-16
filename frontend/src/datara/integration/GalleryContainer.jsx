import React from 'react';
import GalleryGrid from '../components/GalleryGrid';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import { useGallery } from '../hooks/useDataraData';
import { useLightbox } from '../hooks/useLightbox';
import Lightbox from './Lightbox';

/**
 * Gallery with live data and the accessible lightbox. GalleryGrid's `onOpen`
 * callback is connected to the lightbox, as its comments ask.
 */
export default function GalleryContainer() {
  const { images, status, reload } = useGallery();
  const lightbox = useLightbox(images);

  if (status === 'loading') return <LoadingState message="Loading gallery..." />;
  if (status === 'error') return <ErrorState title="Unable to load the gallery" onRetry={reload} />;
  return (
    <>
      <GalleryGrid images={images} onOpen={lightbox.open} />
      <Lightbox lightbox={lightbox} />
    </>
  );
}
