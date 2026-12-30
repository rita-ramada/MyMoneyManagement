import { useLocation } from 'react-router-dom';

/** Soft shapes behind every page. They are what makes the glass look like glass. */
export function Backdrop() {
  // They sit behind each page's see-through card, which on Spending is on the left.
  const left = useLocation().pathname === '/spending';
  return (
    <div className={left ? 'backdrop backdrop-left' : 'backdrop'} data-testid="backdrop" aria-hidden="true">
      <span /><span /><span />
    </div>
  );
}
