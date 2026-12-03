import { useEffect, useRef } from 'react';
import gsap from 'gsap';

interface SplitTextProps {
  text: string;
  className?: string;
}

/**
 * Adapted React Bits SplitText using GSAP context cleanup and transform/opacity animation.
 */
export function SplitText({ text, className = '' }: SplitTextProps) {
  const containerRef = useRef<HTMLSpanElement>(null);
  const words = text.split(' ');

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      gsap.from('.rb-split-word', {
        y: 10,
        opacity: 0,
        duration: 0.35,
        stagger: 0.04,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    }, el);

    return () => ctx.revert();
  }, [text]);

  return (
    <span ref={containerRef} className={`inline-flex flex-wrap gap-x-[0.26em] ${className}`}>
      {words.map((word, idx) => (
        <span key={`${word}-${idx}`} className="rb-split-word inline-block will-change-transform">
          {word}
        </span>
      ))}
    </span>
  );
}
