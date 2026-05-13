'use client';

import {Check} from 'lucide-react';
import React, {useState, type CSSProperties, type InputHTMLAttributes} from 'react';
import {cn} from '@/lib/utils';

export interface NeonCheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: React.ReactNode;
}

export function NeonCheckbox({
  label,
  className,
  checked: controlledChecked,
  defaultChecked,
  onChange,
  disabled,
  ...props
}: NeonCheckboxProps) {
  const [internalChecked, setInternalChecked] = useState(Boolean(defaultChecked));
  const isControlled = controlledChecked !== undefined;
  const isChecked = isControlled ? controlledChecked : internalChecked;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    if (!isControlled) {
      setInternalChecked(e.target.checked);
    }
    onChange?.(e);
  };

  const neonCheckboxStyles = {
    '--primary': '#00ffaa',
    '--primary-dark': '#00cc88',
    '--primary-light': '#88ffdd',
    /** 接近原生 checkbox（约 16px），视觉与表单其它控件一致 */
    '--size': '18px',
  } as CSSProperties;

  return (
    <label
      className={cn(
        'relative inline-flex cursor-pointer items-center gap-2',
        disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
      style={neonCheckboxStyles}
    >
      <input
        type="checkbox"
        className="sr-only"
        checked={isChecked}
        onChange={handleChange}
        disabled={disabled}
        {...props}
      />

      <div className="relative h-[var(--size)] w-[var(--size)] shrink-0">
        <div className="neon-checkbox__frame relative h-full w-full">
          {/* 粒子 / 波纹在最底层，避免挡住方块与对勾 */}
          <div className="neon-checkbox__effects pointer-events-none absolute inset-0 z-0 overflow-visible">
            <div className="neon-checkbox__particles absolute inset-0">
              {[...Array(12)].map((_, i) => (
                <span
                  key={i}
                  className={cn(
                    'pointer-events-none absolute left-1/2 top-1/2 h-0.5 w-0.5 rounded-full bg-[var(--primary)] shadow-[0_0_4px_var(--primary)]',
                    isChecked ? 'animate-[particleExplosion_0.6s_ease-out_forwards]' : 'opacity-0',
                  )}
                  style={
                    {
                      '--x': ['14px', '-14px', '14px', '-14px', '18px', '-18px', '0px', '0px', '12px', '-12px', '16px', '-16px'][i],
                      '--y': ['-14px', '-14px', '14px', '14px', '0px', '0px', '18px', '-18px', '-16px', '16px', '12px', '-12px'][i],
                    } as CSSProperties
                  }
                />
              ))}
            </div>

            <div className="neon-checkbox__rings absolute -inset-2">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className={cn(
                    'neon-checkbox-ring-wave absolute inset-0 rounded-full border border-[var(--primary)] scale-0',
                    isChecked ? 'animate-[ringPulse_0.6s_ease-out_forwards]' : 'opacity-0',
                  )}
                  style={{animationDelay: `${i * 0.1}s`} as CSSProperties}
                />
              ))}
            </div>

            <div className="neon-checkbox__sparks absolute inset-0">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className={cn(
                    'absolute left-1/2 top-1/2 h-px w-4 bg-gradient-to-r from-[var(--primary)] to-transparent',
                    isChecked ? 'animate-[sparkFlash_0.6s_ease-out_forwards]' : 'opacity-0',
                  )}
                  style={{'--r': `${i * 90}deg`} as CSSProperties}
                />
              ))}
            </div>
          </div>

          <div
            className={cn(
              'neon-checkbox__box absolute inset-0 z-[1] rounded border border-[var(--primary-dark)] bg-black/80 transition-all duration-[400ms]',
              isChecked && 'border-[var(--primary)] bg-[rgba(0,255,170,0.1)]',
            )}
          >
            <div
              className={cn(
                'neon-checkbox__glow pointer-events-none absolute -inset-px z-0 rounded bg-[var(--primary)] blur-[5px] transition-opacity duration-[400ms]',
                isChecked ? 'opacity-25' : 'opacity-0',
              )}
            />

            <div className="neon-checkbox__borders pointer-events-none absolute inset-0 z-[1] overflow-hidden rounded">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className={cn(
                    'absolute bg-[var(--primary)] transition-opacity duration-[400ms]',
                    isChecked ? 'opacity-100' : 'opacity-0',
                    i === 0 && 'left-[-100%] top-0 h-px w-6 animate-[borderFlow1_2s_linear_infinite]',
                    i === 1 &&
                      'right-0 top-[-100%] h-6 w-px animate-[borderFlow2_2s_linear_infinite]',
                    i === 2 &&
                      'bottom-0 right-[-100%] h-px w-6 animate-[borderFlow3_2s_linear_infinite]',
                    i === 3 &&
                      'bottom-[-100%] left-0 h-6 w-px animate-[borderFlow4_2s_linear_infinite]',
                  )}
                />
              ))}
            </div>

            <div className="neon-checkbox__check-container pointer-events-none absolute inset-0 z-[10] flex items-center justify-center">
              {isChecked ? (
                <Check
                  size={12}
                  strokeWidth={3}
                  className="shrink-0 text-[#00ffaa]"
                  style={{
                    filter: 'drop-shadow(0 0 2px rgba(0, 255, 170, 0.95)) drop-shadow(0 0 4px rgba(0, 255, 170, 0.45))',
                  }}
                  aria-hidden
                />
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {label != null && label !== false ? (
        <span className="select-none text-sm text-foreground">{label}</span>
      ) : null}
    </label>
  );
}
