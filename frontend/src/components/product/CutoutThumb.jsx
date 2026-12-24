import { shouldFrameStudioPhoto } from '@/lib/productMeta';
import useImageBackdrop from '@/hooks/useImageBackdrop';
import useCutout from '@/hooks/useCutout';

/**
 * Thumbnail chip used by the photo-view and prototype strips. White-backdrop
 * studio shots are swapped for their runtime cutout — the same cached cutout
 * the big stage photo uses, so each image is only ever processed once — which
 * keeps white rectangles off the dark UI. Transparent photos and every other
 * product render exactly as before, and a photo whose cutout fails the
 * quality check simply stays as the original.
 */
export default function CutoutThumb({ src, background, alt = '', className = '', ...rest }) {
  const backdrop = useImageBackdrop(src);
  const framed = shouldFrameStudioPhoto(src, background, backdrop);
  const cutout = useCutout(src, framed);
  const showing = framed && Boolean(cutout.url);

  return (
    <img
      src={showing ? cutout.url : src}
      alt={alt}
      className={`${className} ${showing ? 'zipi-cutout-in' : ''}`}
      {...rest}
    />
  );
}
