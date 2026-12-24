import { InlineScript } from "./InlineScript";
import { ShutterSettle } from "./ShutterSettle";

export const SHUTTER_KEY = "ka:shutter-seen";

// Decides before first paint: play on the first visit, skip on repeat visits and for reduced motion.
const decide = `(function(){var d=document.documentElement;try{var r=window.matchMedia('(prefers-reduced-motion: reduce)').matches;var s=localStorage.getItem('${SHUTTER_KEY}');var off=/[?&]shutter=off/.test(location.search);if(!r&&!s&&!off){d.dataset.shutter='play';localStorage.setItem('${SHUTTER_KEY}','1')}else{d.dataset.shutter='skip'}}catch(e){d.dataset.shutter='skip'}})();`;

/**
 * The signature moment. Must be the first thing in <body> content so the
 * script runs before any page content is parsed. The real page is in the
 * HTML underneath; the shutter is decoration and hidden from assistive tech.
 */
export function Shutter() {
  return (
    <>
      <div
        className="shutter slats fixed inset-0 z-50 flex-col justify-between text-limewash"
        aria-hidden="true"
      >
        <div className="flex flex-1 flex-col justify-center px-5 sm:px-10 lg:px-16">
          <div className="sign text-turmeric text-[18vw] sm:text-[10.5vw] sm:whitespace-nowrap">
            <span className="block sm:inline">Kisan</span> <span className="block sm:inline">Angadi</span>
          </div>
          <div
            lang="kn"
            className="mt-[0.2em] font-[family-name:var(--font-anek-kannada)] text-[11vw] sm:text-[7vw] whitespace-nowrap font-bold leading-[1.15] [font-stretch:120%]"
          >
            ಕಿಸಾನ್ ಅಂಗಡಿ
          </div>
        </div>
        <div className="flex h-6 items-center justify-center gap-[30vw] bg-ink">
          <span className="h-2 w-14 bg-turmeric" />
          <span className="h-2 w-14 bg-turmeric" />
        </div>
      </div>
      <InlineScript html={decide} />
      <ShutterSettle />
    </>
  );
}
