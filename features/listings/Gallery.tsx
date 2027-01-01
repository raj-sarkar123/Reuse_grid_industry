"use client";
import { StatePanel } from "@/components/StatePanel";
import Photo from "@/features/marketplace/Photo";
import { useState } from "react";
export default function Gallery({
  urls,
  title,
}: {
  urls: string[];
  title: string;
}) {
  const [index, setIndex] = useState(0);
  return urls.length ? (
    <div className="grid gap-3">
      <Photo
        key={urls[index]}
        large
        src={urls[index]}
        alt={title + " photo " + (index + 1)}
      />
      {urls.length > 1 && (
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
          {urls.map((src, i) => (
            <button
              aria-pressed={i === index}
              className="aspect-square rounded overflow-hidden aria-pressed:ring-2 ring-primary"
              key={src}
              onClick={() => setIndex(i)}
            >
              <Photo src={src + "?thumb"} alt={"View photo " + (i + 1)} />
            </button>
          ))}
        </div>
      )}
    </div>
  ) : (
    <StatePanel title="No photographs">
      Use the specifications below to review this material.
    </StatePanel>
  );
}
