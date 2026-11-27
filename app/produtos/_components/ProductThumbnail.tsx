import Image from "next/image";

export interface ProductThumbnailProps {
  imageId: string | null;
  alt: string;
  size?: number;
}

// `unoptimized`: images are already size-limited (≤ 2 MB) and served with
// immutable caching by /api/product-images; skipping the optimizer avoids a
// second cache layer and any remote-pattern configuration (gotcha #9).
export function ProductThumbnail({ imageId, alt, size = 48 }: ProductThumbnailProps) {
  if (!imageId) {
    return (
      <div
        className="flex items-center justify-center rounded-md bg-zinc-100 text-[10px] text-zinc-400"
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        sem foto
      </div>
    );
  }
  return (
    <Image
      src={`/api/product-images/${imageId}`}
      alt={alt}
      width={size}
      height={size}
      unoptimized
      className="rounded-md object-cover"
      style={{ width: size, height: size }}
    />
  );
}
