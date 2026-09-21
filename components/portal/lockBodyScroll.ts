/**
 * Locks background scroll while a popup is open WITHOUT shifting the page.
 * Hiding the scrollbar widens the viewport and kicks every row left/right —
 * compensating with an equal padding keeps everything pixel-stable.
 * Always call the returned unlock when the popup closes.
 */
export function lockBodyScroll(): () => void {
  const prevOverflow = document.body.style.overflow;
  const prevPadding = document.body.style.paddingRight;
  const shift = window.innerWidth - document.documentElement.clientWidth;
  document.body.style.overflow = "hidden";
  if (shift > 0) {
    document.body.style.paddingRight = `${shift}px`;
  }
  return () => {
    document.body.style.overflow = prevOverflow;
    document.body.style.paddingRight = prevPadding;
  };
}
