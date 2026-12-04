export function NightStadium() {
  return <svg className="night-stadium" viewBox="0 0 1440 850" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <radialGradient id="night-sky" cx=".52" cy=".66" r=".69">
        <stop stopColor="#465044" /><stop offset=".57" stopColor="#19241f" /><stop offset="1" stopColor="#060a08" />
      </radialGradient>
      <linearGradient id="night-grass" x2=".3" y2="1">
        <stop stopColor="#263b29" /><stop offset=".42" stopColor="#152c21" /><stop offset="1" stopColor="#0a1811" />
      </linearGradient>
      <linearGradient id="night-beam" x1=".15" y1="0" x2=".84" y2="1">
        <stop stopColor="#fff3ce" stopOpacity=".45" /><stop offset=".75" stopColor="#cadcb6" stopOpacity=".06" />
        <stop offset="1" stopColor="#d9f3c4" stopOpacity="0" />
      </linearGradient>
      <radialGradient id="night-halo">
        <stop stopColor="#fff6d9" stopOpacity=".76" /><stop offset=".33" stopColor="#f2d99f" stopOpacity=".26" />
        <stop offset="1" stopColor="#fff6d9" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="night-stands" x2="0" y2="1">
        <stop stopColor="#141d19" /><stop offset=".88" stopColor="#0f1814" /><stop offset="1" stopColor="#273128" />
      </linearGradient>
      <linearGradient id="night-post" x2="1" y2="0">
        <stop stopColor="#617466" /><stop offset=".5" stopColor="#e5eddb" /><stop offset="1" stopColor="#82958a" />
      </linearGradient>
      <pattern id="night-net" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="skewX(-7)">
        <path d="M13 0H0V13" stroke="#d0e3cd" strokeOpacity=".49" fill="none" />
      </pattern>
      <pattern id="night-seats" width="16" height="10" patternUnits="userSpaceOnUse">
        <path d="M1 6h4m4-3h3" stroke="#b9c6a0" strokeOpacity=".23" strokeWidth="1.6" />
      </pattern>
    </defs>
    <rect width="1440" height="850" fill="url(#night-sky)" />
    <path d="M0 348Q283 236 721 254T1440 344v266H0Z" fill="#151d19" />
    <path d="M0 381Q299 272 720 289t720 92v165H0Z" fill="url(#night-stands)" />
    <path d="M0 399Q310 306 720 317t720 81v118H0Z" fill="url(#night-seats)" opacity=".7" />
    <path d="M0 399Q310 306 720 317t720 81M0 430q330-78 720-67t720 68M0 465q349-66 720-54t720 53M0 499q339-48 720-39t720 40"
      fill="none" stroke="#516454" strokeOpacity=".43" strokeWidth="4" />
    <path d="M0 490q339-48 720-39t720 40v40H0Z" fill="#111b16" />
    <path d="M0 520h1440v330H0Z" fill="url(#night-grass)" />
    <path d="M421 523 0 850H247L539 523Zm235 0L524 850h260l-11-327Zm236 0 169 327h275L1008 523Z"
      fill="#b7d9a6" opacity=".042" />
    <g fill="none" stroke="#c7dbc5" strokeOpacity=".63" strokeWidth="2.5" strokeLinejoin="round">
      <path d="M453 534H987l391 284H62Z M747 534l61 284 M836 534l58 58h179 M515 534l-47 58H368" />
      <ellipse cx="774" cy="643" rx="108" ry="29" /><path d="M255 678h222l-49 73H154m1041-73H977l58 73h259" />
    </g>
    <g fill="#14211a" stroke="#829482" strokeOpacity=".56">
      <path d="M287 491l137-13 35 18v27H287Z M322 499h113v19H322Z" />
      <path d="M1047 481l124 9v34h-161v-26Z M1024 502h115v18h-115Z" />
      <path d="M339 509h15m11 0h15m11 0h15m628 1h15m11 0h15m11 0h15" stroke="#a7b58c" strokeWidth="2" />
    </g>
    <path d="M428 541q-7-9-2-13t7 7l5 8-1 9 5 14h-4l-6-12-4 11h-4l3-17Zm487 42q-6-7-2-11t7 6l3 8-2 11 7 9h-5l-8-9-4 9h-4l5-12Zm144-21q-6-8-2-11t6 5l5 7-3 8 7 12h-5l-6-10-6 10h-4l6-15Z"
      fill="#0b1510" stroke="#a4b194" strokeOpacity=".42" />
    <g className="night-goal">
      <path d="M958 537l82-68h208l-62 96Z" fill="#020604" opacity=".42" />
      <path d="M973 501l55-60h196v77l-56 47H973Z" fill="url(#night-net)" />
      <path d="M973 501l55-60h196v77l-56 47 M1168 501l56-60 M973 565l55-47h196 M1028 441v77" fill="none" stroke="#839c8d" strokeWidth="3" opacity=".69" />
      <path d="M974 565v-64h194v64" fill="none" stroke="url(#night-post)" strokeWidth="5" strokeLinejoin="round" />
    </g>
    <g stroke="#dbe8cc" strokeWidth="3" opacity=".85">
      <path d="M143 759v-72m1116 73v-74" />
      <path className="night-flag" d="M143 687q18 6 35-1l-3 17q-17 5-32-1Z" fill="#f2b875" stroke="none" />
      <path className="night-flag" d="M1259 686q18 6 34-1l-2 17q-18 5-32-1Z" fill="#f2b875" stroke="none" />
    </g>
    <g fill="#131d18" stroke="#354439" strokeWidth="2">
      <path d="M166 260h10l31 164h-7Z M1265 252h10l-23 177h-8Z" />
      <path d="M129 253l87-14 3 24-87 14Z M1227 239l90 12-4 23-87-14Z" />
    </g>
    <g className="night-light">
      <path d="M133 261l76-14 689 600H477Z M1229 251l82 10-217 588H609Z" fill="url(#night-beam)" />
      <ellipse cx="174" cy="257" rx="178" ry="112" fill="url(#night-halo)" /><ellipse cx="1274" cy="254" rx="179" ry="113" fill="url(#night-halo)" />
      <path d="M139 260l69-11 M1236 249l68 10" stroke="#fff5d5" strokeWidth="4" strokeDasharray="9 5" />
    </g>
  </svg>;
}
