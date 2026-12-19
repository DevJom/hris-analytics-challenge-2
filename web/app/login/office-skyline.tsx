export function OfficeSkyline() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 420 510"
      preserveAspectRatio="xMidYMax slice"
      className="pointer-events-none absolute right-0 bottom-0 -z-10 h-[135%] opacity-50 max-md:mask-l-from-40% md:size-full md:opacity-100"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#185961" />
          <stop offset=".27" stopColor="#216c73" />
          <stop offset=".65" stopColor="#75c8c3" />
          <stop offset=".84" stopColor="#b5ebd5" />
        </linearGradient>
        <linearGradient id="glass" x2="0" y2="1">
          <stop stopColor="#22737e" />
          <stop offset="1" stopColor="#123c50" />
        </linearGradient>
        <linearGradient id="light" x2=".2" y2="1">
          <stop stopColor="#92ecda" />
          <stop offset=".55" stopColor="#46a8aa" />
          <stop offset="1" stopColor="#196072" />
        </linearGradient>
        <pattern id="windows" width="14" height="21" patternUnits="userSpaceOnUse">
          <path d="M0 0h14v3H0zM0 3h1v18H0z" fill="#0c4052" opacity=".7" />
          <path d="M1 4v17M0 3.5h14" stroke="#bcfff1" opacity=".35" />
        </pattern>
        <g id="office">
          <g transform="skewY(-21)">
            <path fill="url(#glass)" d="M-126 0H0v340h-126z" />
            <path fill="#79e5d0" opacity=".14" d="M-126 0h126L-126 185zm0 215L0 30v24l-126 185z" />
            <path fill="#abeada" opacity=".58" d="M-97 46h26v17h-26zm42 63h12v17h-12zm-57 42h13v17h-13zm85 42h12v17h-12z" />
            <path fill="url(#windows)" d="M-126 0H0v340h-126z" />
            <path stroke="#133f50" strokeWidth="5" d="M-126 0H0" />
          </g>
          <g transform="skewY(21)">
            <path fill="url(#light)" d="M0 0h84v340H0z" />
            <path fill="#e4ffef" opacity=".27" d="M0 0h84L0 126zm0 143L84 17v23L0 166z" />
            <path fill="url(#windows)" d="M0 0h84v340H0z" />
            <path stroke="#b8f7e2" strokeWidth="5" d="M0 0h84" />
          </g>
          <path stroke="#174958" strokeWidth="3" d="M0-2v342" />
        </g>
      </defs>

      <path fill="url(#sky)" d="M0 0h420v510H0z" />
      <circle fill="#b1f2d8" cx="308" cy="228" r="68" opacity=".14" />
      <circle fill="#e5ffed" cx="308" cy="228" r="51" />
      <path fill="#e3fff2" opacity=".23" d="M247 249h173v-29h-18q-22-29-47 0-24-7-34 13-25-6-38 10zM0 185v-23q29-17 52 8 18-6 30 10l41 5z" />
      <path fill="none" stroke="#185961" strokeWidth="2" strokeLinecap="round" d="M223 155q6-1 10 4 2-6 9-8m8-13q4-1 7 3 2-5 7-5m-4 28q4-1 7 3 2-5 7-6" />
      <path fill="#50a3a6" d="M0 291h30v44h29v68h161v-83h22v-28h39v64h48v-33h22v-18h35v37h34v168H0z" />
      <path fill="#35858d" d="M0 347h45v28h210v-31h29v33h74v-93h13v-9h26v9h11v84h12v142H0z" />
      <use href="#office" x="164" y="188" />
      <use href="#office" transform="translate(318 309) scale(.95)" />
      <path fill="#185961" d="M0 396q25-16 42 9 33-8 38 23 18 0 25 18 22-13 45 9 26-6 42 17h97q8-39 46-33 0-28 30-33 9-34 55-34v138H0z" />
      <path fill="#143c4e" d="M0 424q33-8 45 20 29-7 42 26 26-17 52 9 28-12 49 13h46q17-24 44-16 21-32 57-12 9-17 31-15 6-35 54-30v91H0z" />
    </svg>
  );
}
