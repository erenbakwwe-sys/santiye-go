'use client';

import { useLayoutEffect, useRef, useState, type InputHTMLAttributes } from 'react';
import { formatPriceText, priceTextToValue, valueToPriceText } from '@/lib/utils/price-input';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange' | 'defaultValue'> & {
  value?: string | number | null;
  /** Düz sayı metni verir ("22000.50"); kutu boşsa "" */
  onValueChange?: (value: string) => void;
};

/** Yazarken binlik nokta koyan fiyat kutusu. `name` verilirse form verisine düz sayı gider. */
export default function PriceInput({ value, onValueChange, name, ...rest }: Props) {
  const [text, setText] = useState(() => valueToPriceText(value));
  const ref = useRef<HTMLInputElement>(null);
  const caretFromEnd = useRef<number | null>(null);

  // Değer dışarıdan değiştiyse (düzenleme, taslak, temizleme) kutuyu eşitle.
  const controlled = value !== undefined;
  const same = Number(priceTextToValue(text) || 0) === Number(value || 0);
  const shown = !controlled || same ? text : valueToPriceText(value);
  if (shown !== text) setText(shown);

  // Nokta eklenince imleç sona atlamasın.
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && caretFromEnd.current !== null && document.activeElement === el) {
      const pos = Math.max(0, el.value.length - caretFromEnd.current);
      el.setSelectionRange(pos, pos);
    }
    caretFromEnd.current = null;
  }, [text]);

  return (
    <>
      <input
        {...rest}
        ref={ref}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={shown}
        onChange={(e) => {
          caretFromEnd.current = e.target.value.length - (e.target.selectionStart ?? e.target.value.length);
          const next = formatPriceText(e.target.value);
          setText(next);
          onValueChange?.(priceTextToValue(next));
        }}
      />
      {name && <input type="hidden" name={name} value={priceTextToValue(shown)} />}
    </>
  );
}
