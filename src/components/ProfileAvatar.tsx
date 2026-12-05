"use client";

import { useState } from "react";
import Image from "next/image";

type Props = {
  name?: string | null;
  email?: string | null;
  image?: string | null;
  className: string;
};

const letters = typeof Intl.Segmenter === "function"
  ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
  : undefined;

export default function ProfileAvatar({ name, email, image, className }: Props) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const label = name?.trim() || email?.trim() || "You";
  const initial = (letters?.segment(label).containing(0)?.segment ?? Array.from(label)[0]).toUpperCase();

  return <span className={className} aria-hidden="true">
    {image && image !== failedImage
      ? <Image key={image} src={image} alt="" unoptimized width={80} height={80}
          style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "inherit" }}
          onError={() => setFailedImage(image)} />
      : initial}
  </span>;
}
