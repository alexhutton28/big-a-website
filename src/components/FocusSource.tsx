'use client';

import { useEffect } from 'react';

// Browsers show :focus-visible on text fields however they get focus: a tap, a click
// or a focus() call. The shared focus ring is for keyboard users only, so this marks
// <html> with how focus last moved (Tab, or a pointer), and globals.css only rings a
// focused text field after Tab. Buttons and links don't need it: browsers already
// keep :focus-visible off them for pointer users.
export default function FocusSource() {
  useEffect(() => {
    const root = document.documentElement;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab') root.dataset.focusSource = 'keyboard';
    };
    const onPointerDown = () => {
      root.dataset.focusSource = 'pointer';
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, []);

  return null;
}
