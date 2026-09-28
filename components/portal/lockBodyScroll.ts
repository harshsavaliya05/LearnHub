/**
 * Locks background scroll while a popup is open WITHOUT shifting the page.
 * No padding compensation here on purpose: `html { scrollbar-gutter: stable }`
 * already reserves the scrollbar gutter at all times, so hiding the
 * scrollbar moves nothing. (Adding padding on top of the reserved gutter
 * is what used to kick the page left on Windows.) Always call the returned
 * unlock when the popup closes.
 */
export function lockBodyScroll(): () => void {
  const prevOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  return () => {
    document.body.style.overflow = prevOverflow;
  };
}
