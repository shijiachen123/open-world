'use client';

import React, { useEffect, useState } from 'react';

interface AnimatedHeadingProps {
  text: string;
  className?: string;
  lineClasses?: string[];
  delay?: number;
  charDelay?: number;
  style?: React.CSSProperties;
}

export default function AnimatedHeading({
  text,
  className = "",
  lineClasses = [],
  delay = 0,
  charDelay = 30,
  style = {},
}: AnimatedHeadingProps) {
  const [isVisible, setIsVisible] = useState(false);
  const lines = text.split(/\r?\n/);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsVisible(true);
    }, delay);
    return () => clearTimeout(timer);
  }, [delay]);

  let cumulativeCharCount = 0;

  return (
    <div className={className} style={style}>
      {lines.map((line, lineIndex) => {
        const chars = Array.from(line);
        const lineOffset = cumulativeCharCount;
        cumulativeCharCount += chars.length;

        return (
          <div key={lineIndex} className={`flex flex-wrap justify-center overflow-hidden ${lineClasses[lineIndex] || ''}`}>
            {chars.map((char, charIndex) => {
              const totalIndex = lineOffset + charIndex;
              const individualDelay = totalIndex * charDelay;

              return (
                <span
                  key={charIndex}
                  className="inline-block transition-all duration-500 transform"
                  style={{
                    opacity: isVisible ? 1 : 0,
                    transform: isVisible ? 'translateX(0)' : 'translateX(-18px)',
                    transitionDelay: `${individualDelay}ms`,
                  }}
                >
                  {char === " " ? "\u00A0" : char}
                </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
