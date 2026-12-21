// <model-viewer> custom element (loaded from its self-contained bundle, which ships its own three.js).
declare module "@google/model-viewer/dist/model-viewer.min.js";

declare namespace React.JSX {
  interface IntrinsicElements {
    "model-viewer": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
      src?: string;
      alt?: string;
      ar?: boolean;
      "ar-modes"?: string;
      "ar-scale"?: string;
      "ar-placement"?: string;
      "camera-controls"?: boolean;
      "touch-action"?: string;
      "shadow-intensity"?: string;
      "auto-rotate"?: boolean;
    };
  }
}
