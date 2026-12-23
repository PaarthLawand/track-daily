/** Delicate SVG snow cap resting on the top edge of the activity heatmap card. */
export function CardSnowCap() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -top-[9px] inset-x-2 sm:inset-x-3 h-[16px] overflow-visible"
    >
      <svg
        viewBox="0 0 600 20"
        preserveAspectRatio="none"
        className="h-full w-full drop-shadow-[0_1px_1px_var(--snow-shadow)]"
      >
        <path
          d="M0,12 C28,2 56,14 90,8 C126,1 160,14 202,9 C244,4 282,15 322,7 C360,0 400,13 442,8 C482,3 526,14 562,7 C580,4 592,9 600,12 L600,16 C560,19 510,14 470,17 C425,19 375,13 330,17 C280,20 220,14 170,17 C120,19 60,14 0,16 Z"
          fill="var(--snow-fill)"
        />
      </svg>
    </div>
  )
}

/** Tiny rounded snow drift tucked onto the top curve of the primary "Log work" button. */
export function ButtonSnowCap() {
  return (
    <span
      aria-hidden="true"
      className="snow-button-cap pointer-events-none absolute -top-[6px] left-3 right-3 h-[11px]"
    >
      <svg
        viewBox="0 0 120 14"
        preserveAspectRatio="none"
        className="h-full w-full drop-shadow-[0_1px_1px_var(--snow-shadow)]"
      >
        <path
          d="M0,9 C16,1 34,8 52,3 C72,-1 92,8 108,4 C114,3 118,6 120,9 L120,11 C95,14 70,10 46,13 C26,14 10,11 0,11 Z"
          fill="var(--snow-fill)"
        />
      </svg>
    </span>
  )
}
