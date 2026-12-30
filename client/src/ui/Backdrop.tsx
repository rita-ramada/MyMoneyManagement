/** Soft shapes behind every page. They are what makes the glass look like glass. The same on every page: moving them looked like lag. */
export function Backdrop() {
  return (
    <div className="backdrop" data-testid="backdrop" aria-hidden="true">
      <span /><span /><span />
    </div>
  );
}
