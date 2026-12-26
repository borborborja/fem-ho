import React from 'react';

/**
 * MentionPopover — el desplegable d'autocompletat de `#`, `@` i `$` (docs/04 §6).
 *
 * **Desplegable a l'escriptori, full al mòbil.** El camp del resum és a dalt i el
 * del tauler a baix. Un full fix a peu de pantalla tapa just el que s'està escrivint.
 * L'espai disponible depèn també de l'alçada del teclat virtual.
 *
 * El canvi el decideix una `matchMedia` i no una prop, perquè és una propietat del
 * dispositiu i no de qui el fa servir: si fos una prop, cada lloc que el munta hauria
 * de recordar passar-la, i el que se n'oblidés donaria un desplegable inaccessible al
 * mòbil sense que res fallés.
 *
 * L'accessibilitat va a fora: qui el munta posa `role="combobox"` i
 * `aria-activedescendant` a l'input, perquè el `listbox` i el camp han d'estar lligats
 * per identificador i el camp no és aquí.
 */
const MOBILE = '(max-width: 860px)';

export function useIsMobile() {
  const [mobile, setMobile] = React.useState(
    () => typeof window !== 'undefined' && window.matchMedia?.(MOBILE).matches === true,
  );

  React.useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const query = window.matchMedia(MOBILE);
    const onChange = (event) => setMobile(event.matches);
    query.addEventListener('change', onChange);
    setMobile(query.matches);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return mobile;
}

export function MentionPopover({
  id,
  anchorRef,
  suggestions = [],
  activeIndex = -1,
  onPick,
  emptyLabel,
  style,
  ...rest
}) {
  const mobile = useIsMobile();
  const list = React.useRef(null);
  const visible = suggestions.length > 0 || emptyLabel !== undefined;
  React.useLayoutEffect(() => {
    const root = list.current;
    const anchor = anchorRef?.current;
    if (!root || !anchor) return;
    // A la capa superior ni l'àrea de desplaçament del tauler ni la de la bústia
    // retallen les opcions. El focus i el teclat continuen al camp de text.
    root.showPopover?.();
    const viewport = window.visualViewport;
    const place = () => {
      const field = anchor.getBoundingClientRect();
      const x = viewport?.offsetLeft ?? 0;
      const y = viewport?.offsetTop ?? 0;
      const width = viewport?.width ?? window.innerWidth;
      const height = viewport?.height ?? window.innerHeight;
      const above = field.top - y - 12;
      const below = y + height - field.bottom - 12;
      const up = above > below && below < 260;
      const available = Math.max(0, width - 16);
      const size = mobile ? available : Math.min(available, Math.max(220, field.width));
      Object.assign(root.style, {
        width: `${size}px`,
        left: `${Math.max(x + 8, Math.min(field.left, x + width - size - 8))}px`,
        top: up ? 'auto' : `${field.bottom + 4}px`,
        bottom: up ? `${window.innerHeight - field.top + 4}px` : 'auto',
        maxHeight: `${Math.max(0, Math.min(up ? above : below, mobile ? height * 0.52 : 260))}px`,
      });
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(anchor);
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    viewport?.addEventListener('resize', place);
    viewport?.addEventListener('scroll', place);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
      viewport?.removeEventListener('resize', place);
      viewport?.removeEventListener('scroll', place);
      root.hidePopover?.();
    };
  }, [anchorRef, mobile, visible]);
  React.useLayoutEffect(() => {
    // Desplacem només la llista. Fer scrollIntoView també desplaçava la columna.
    const root = list.current;
    const active = root?.children[activeIndex];
    if (!active) return;
    const bounds = root.getBoundingClientRect();
    const row = active.getBoundingClientRect();
    if (row.bottom > bounds.bottom) root.scrollTop += row.bottom - bounds.bottom;
    else if (row.top < bounds.top) root.scrollTop += row.top - bounds.top;
  }, [activeIndex, suggestions]);
  if (!visible) return null;

  return (
    <ul
      ref={list}
      popover={anchorRef ? 'manual' : undefined}
      id={id}
      role="listbox"
      data-testid="quickadd-suggestions"
      data-variant={mobile ? 'sheet' : 'popover'}
      style={{
        listStyle: 'none',
        margin: anchorRef ? 0 : '4px 0 0',
        boxSizing: 'border-box',
        padding: 4,
        // Flota per damunt del contingut: ha de ser opac. `--card-bg` és translúcid en
        // tema fosc i deixaria llegir el que hi ha a sota.
        background: 'var(--panel-bg)',
        border: '1px solid var(--card-border)',
        borderRadius: 14,
        boxShadow: 'var(--card-shadow)',
        maxHeight: 260,
        overflowY: 'auto',
        overflowWrap: 'anywhere',
        overscrollBehavior: 'contain',
        ...(anchorRef ? { position: 'fixed', inset: 'auto', zIndex: 60 } : {}),
        ...style,
      }}
      {...rest}
    >
      {suggestions.length === 0 ? (
        <li
          role="presentation"
          style={{ padding: '10px', fontSize: 12.5, color: 'var(--ink-faint)' }}
        >
          {emptyLabel}
        </li>
      ) : (
        suggestions.map((suggestion, index) => (
          <li
            key={suggestion.id}
            id={`${id}-${index}`}
            role="option"
            aria-selected={index === activeIndex}
            data-testid={`suggestion-${suggestion.id}`}
            // Conserva el focus fins al clic, que també poden activar els lectors de pantalla.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onPick?.(suggestion)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              // Al mòbil, àrea tàctil de 44px (docs/02 §10).
              padding: mobile ? '12px 12px' : '7px 10px',
              minHeight: mobile ? 44 : undefined,
              boxSizing: 'border-box',
              borderRadius: 10,
              cursor: 'pointer',
              fontSize: 13,
              color: 'var(--ink)',
              background: index === activeIndex ? 'var(--ghost-bg)' : 'transparent',
            }}
          >
            {suggestion.color ? (
              <span
                aria-hidden="true"
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: suggestion.color,
                  flexShrink: 0,
                }}
              />
            ) : null}
            {suggestion.label}
          </li>
        ))
      )}
    </ul>
  );
}
