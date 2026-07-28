declare module '@metamask/jazzicon' {
  /** Generates a Jazzicon DOM element of the given diameter (px) for a numeric seed. */
  export default function jazzicon(diameter: number, seed: number): HTMLElement;
}
