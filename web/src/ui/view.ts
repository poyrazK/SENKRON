/** One section of the site. */
export interface View {
  /** Draws the section into an empty element. */
  open(root: HTMLElement): void;
  /** Leaves the section: stop whatever still runs. */
  close?(): void;
  /** The theme has changed: colours that are not in the styles must be read again. */
  recolor?(): void;
  /** Between the opening and the live page nothing is drawn anew. */
  turn?(opening: boolean): void;
}
