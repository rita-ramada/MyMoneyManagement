/** Soft shapes behind every page. They are what makes the glass look like glass. */
export function Backdrop() {
  return (
    <div className="backdrop" data-testid="backdrop" aria-hidden="true">
      <span /><span /><span />
    </div>
  );
}
