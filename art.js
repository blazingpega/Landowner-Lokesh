// All artwork, drawn as SVG. Light comes from the upper left.
{
  const svg = (box, body, cls = '') => `<svg viewBox="${box}" class="${cls}" aria-hidden="true">${body}</svg>`;

  // Player tokens, 48 x 48
  const TOK = {
    auto: `<ellipse cx="24" cy="41" rx="19" ry="2.6" fill="#0003"/>
      <path d="M6 22Q8 9 20 8H32Q38 8 40 17L41 23H6Z" fill="#ffcf2e"/><path d="M6 22Q8 9 20 8H24Q12 11 11 23H6Z" fill="#ffe27a"/>
      <path d="M12 21Q13 13 20 12.500H23V23H12Z" fill="#24414a"/><path d="M26 12.500H32Q35 13 36.500 21L37 23H26Z" fill="#bfe8ee"/>
      <path d="M5 23H42L44 31Q44 36 40 36H8Q5 36 5 32Z" fill="#1f8a4c"/><path d="M5 23H42L42.700 26H5Z" fill="#46b473"/>
      <circle cx="42" cy="30" r="2" fill="#fff3b0"/><rect x="14" y="28" width="12" height="4" rx="1" fill="#ffcf2e"/>
      <circle cx="12" cy="37" r="4.500" fill="#1b2326"/><circle cx="12" cy="37" r="1.700" fill="#c9d2d4"/><circle cx="37" cy="37" r="4.500" fill="#1b2326"/><circle cx="37" cy="37" r="1.700" fill="#c9d2d4"/>`,
    bus: `<ellipse cx="24" cy="41" rx="20" ry="2.600" fill="#0003"/>
      <rect x="3" y="11" width="42" height="27" rx="4" fill="#2b6cd4"/><path d="M3 15Q3 11 7 11H41Q45 11 45 15V16H3Z" fill="#6da2f2"/>
      <rect x="3" y="28" width="42" height="4" fill="#fff"/><rect x="6" y="17" width="7" height="8" rx="1" fill="#d8f1f7"/><rect x="15" y="17" width="7" height="8" rx="1" fill="#d8f1f7"/><rect x="24" y="17" width="7" height="8" rx="1" fill="#d8f1f7"/>
      <path d="M34 17H45V27H34Z" fill="#bfe8ee"/><circle cx="43" cy="34" r="1.700" fill="#fff3b0"/>
      <circle cx="13" cy="38" r="4.300" fill="#1b2326"/><circle cx="13" cy="38" r="1.600" fill="#c9d2d4"/><circle cx="35" cy="38" r="4.300" fill="#1b2326"/><circle cx="35" cy="38" r="1.600" fill="#c9d2d4"/>`,
    coffee: `<ellipse cx="24" cy="41" rx="17" ry="2.600" fill="#0003"/>
      <path d="M8 30H40L37 39Q36 41 33 41H15Q12 41 11 39Z" fill="#b9c3c8"/><path d="M8 30H16L18 41H15Q12 41 11 39Z" fill="#e8eef0"/><rect x="6" y="28" width="36" height="3.500" rx="1.700" fill="#dfe6e9"/>
      <path d="M13 11H35L32 30H16Z" fill="#cdd6da"/><path d="M13 11H19L20.500 30H16Z" fill="#f4f8f9"/><path d="M30 11H35L32 30H28Z" fill="#97a5ab"/>
      <ellipse cx="24" cy="11" rx="12" ry="3.600" fill="#e8eef0"/><ellipse cx="24" cy="11" rx="10" ry="2.700" fill="#8a4f2a"/><ellipse cx="22" cy="10.600" rx="6" ry="1.600" fill="#e9c9a0"/>
      <path d="M20 6Q18 4 20 1M27 6Q25 4 27 1" stroke="#fff" stroke-width="1.600" fill="none" stroke-linecap="round"/>`,
    dosa: `<ellipse cx="24" cy="36" rx="22" ry="7" fill="#0003"/><ellipse cx="24" cy="33" rx="22" ry="8" fill="#3f8f4d"/><ellipse cx="23" cy="32" rx="20" ry="6.500" fill="#5fb068"/>
      <path d="M4 29L36 11Q45 13 43 21L10 35Q3 35 4 29Z" fill="#d98a2b"/><path d="M4 29L36 11Q40 12 41 15L8 31Q5 32 4 29Z" fill="#f5bf5a"/>
      <path d="M13 27L19 24M22 22L27 19M31 17L35 15" stroke="#b5651d" stroke-width="1.600" stroke-linecap="round"/><ellipse cx="39.500" cy="16.500" rx="3" ry="5" transform="rotate(28 39.500 16.500)" fill="#8f4d16"/>
      <ellipse cx="33" cy="32" rx="6" ry="3.200" fill="#dfe6e9"/><ellipse cx="33" cy="31.400" rx="4.600" ry="2.100" fill="#fff"/><circle cx="34" cy="31.200" r=".9" fill="#d63a2f"/>`,
    scooter: `<ellipse cx="24" cy="41" rx="19" ry="2.600" fill="#0003"/>
      <path d="M35 8L39 30" stroke="#5d6b70" stroke-width="2.600" stroke-linecap="round"/><path d="M31 9H38" stroke="#1b2326" stroke-width="3" stroke-linecap="round"/><circle cx="38" cy="12" r="2.600" fill="#fff3b0"/>
      <path d="M8 23Q9 19 14 19H24Q26 20 26 25L28 30H33L34 15L38 16L39 34H12Q6 33 8 23Z" fill="#e0483c"/><path d="M8 23Q9 19 14 19H18Q13 22 13 32L12 34Q6 33 8 23Z" fill="#ff8a7a"/>
      <path d="M9 19Q10 15 15 15H24Q27 16 26 19Z" fill="#24414a"/><circle cx="14" cy="36" r="5" fill="#1b2326"/><circle cx="14" cy="36" r="2" fill="#c9d2d4"/><circle cx="39" cy="36" r="5" fill="#1b2326"/><circle cx="39" cy="36" r="2" fill="#c9d2d4"/>`,
    laptop: `<ellipse cx="24" cy="40" rx="20" ry="2.600" fill="#0003"/>
      <path d="M9 9Q9 7 11 7H37Q39 7 39 9V31H9Z" fill="#4a5a60"/><rect x="11.500" y="9.500" width="25" height="19" fill="#123f4a"/><path d="M11.500 9.500H27L17 28.500H11.500Z" fill="#1d5a68"/>
      <path d="M15 14H24M15 18H30M15 22H21" stroke="#7fe0b0" stroke-width="1.800" stroke-linecap="round"/><path d="M24 22H27" stroke="#ffcf2e" stroke-width="1.800" stroke-linecap="round"/>
      <path d="M4 31H44L42 37Q41.500 38 40 38H8Q6.500 38 6 37Z" fill="#c9d2d4"/><path d="M4 31H44L43.500 33H4.500Z" fill="#eef3f4"/><rect x="19" y="33.500" width="10" height="2" rx="1" fill="#97a5ab"/>`,
  };

  // Square icons, 32 x 32
  const train = c => `<path d="M8 6Q8 3 16 3T24 6V22Q24 25 21 25H11Q8 25 8 22Z" fill="${c}"/><rect x="10.500" y="8" width="11" height="8" rx="1.500" fill="#e3f5f8"/><path d="M8 19H24V21H8Z" fill="#fff"/><circle cx="12" cy="22.800" r="1.200" fill="#fff3b0"/><circle cx="20" cy="22.800" r="1.200" fill="#fff3b0"/><path d="M11 25L8 30M21 25L24 30M9.500 28H22.500" stroke="#5d6b70" stroke-width="1.600"/>`;
  const ICON = {
    metro: train('#8a3f9e'),
    bmtc: `<rect x="5" y="3" width="22" height="23" rx="3.500" fill="#2b6cd4"/><path d="M5 6.500Q5 3 8.500 3H15V26H8.500Q5 26 5 22.500Z" fill="#6da2f2"/><rect x="9" y="4.800" width="14" height="3.200" rx="1" fill="#ffcf2e"/><rect x="7.500" y="9.500" width="17" height="8" rx="1.500" fill="#d8f1f7"/><path d="M5 19.500H27V21.500H5Z" fill="#fff"/><circle cx="9.500" cy="23.700" r="1.300" fill="#fff3b0"/><circle cx="22.500" cy="23.700" r="1.300" fill="#fff3b0"/><path d="M7.500 26H12V29.500H7.500ZM20 26H24.500V29.500H20Z" fill="#1b2326"/>`,
    taxi: `<rect x="12" y="4" width="8" height="4" rx="1" fill="#24302f"/><path d="M8 16L10.500 9Q11 8 12.500 8H19.500Q21 8 21.500 9L24 16Z" fill="#ffcf2e"/><path d="M10 15.500L12 10H20L22 15.500Z" fill="#d8f1f7"/><path d="M4 18Q4 15.500 7 15.500H25Q28 15.500 28 18V25H4Z" fill="#ffcf2e"/><path d="M4 18Q4 15.500 7 15.500H13V25H4Z" fill="#ffe27a"/><path d="M4 20.500H8V22.500H4ZM12 20.500H16V22.500H12ZM20 20.500H24V22.500H20ZM8 18.500H12V20.500H8ZM16 18.500H20V20.500H16ZM24 18.500H28V20.500H24Z" fill="#24302f"/><path d="M5.500 25H10.500V28.500H5.500ZM21.500 25H26.500V28.500H21.500Z" fill="#1b2326"/>`,
    plane: `<path d="M3 19L13 15L9 5L12 4L19 12.500L26 9.500Q29.500 9 30 11Q29.500 13 27 14L11 21.500L6 22Z" fill="#2b6cd4"/><path d="M26 9.500Q29.500 9 30 11L6 21L3 19L13 15Z" fill="#6da2f2"/><path d="M4 27H28" stroke="#5d6b70" stroke-width="2" stroke-linecap="round"/>`,
    bulb: `<path d="M16 3Q25 4 25 12Q25 16 21 19.500V23H11V19.500Q7 16 7 12Q7 4 16 3Z" fill="#ffcf2e"/><path d="M16 3Q10 5 10.500 12Q11 17 13.500 19.500V23H11V19.500Q7 16 7 12Q7 4 16 3Z" fill="#fff0a8"/><path d="M17 8L13.500 14H18L15 19" stroke="#b87400" stroke-width="1.800" fill="none" stroke-linejoin="round"/><path d="M11.500 25H20.500M13 28H19" stroke="#5d6b70" stroke-width="2.200" stroke-linecap="round"/>`,
    drop: `<path d="M16 3Q26 15 26 20.500Q25.500 29 16 29T6 20.500Q6 15 16 3Z" fill="#2f8fd8"/><path d="M16 3Q12 14 11 20Q11 26 16 29Q6 29 6 20.500Q6 15 16 3Z" fill="#7cc7f2"/><path d="M20 24Q22.500 22.500 22.500 19.500" stroke="#fff" stroke-width="1.800" fill="none" stroke-linecap="round"/>`,
    namma: `<path d="M4 8Q16 2 28 8V19Q26 27 16 30Q6 27 4 19Z" fill="#d63a2f"/><path d="M4 8Q16 2 28 8V16H4Z" fill="#ffcf2e"/><path d="M12.500 13Q12.500 9.500 16 9.500T19.500 13Q19.500 15 16 17V19" stroke="#7a1712" stroke-width="2.600" fill="none" stroke-linecap="round"/><circle cx="16" cy="23.500" r="1.800" fill="#fff"/>`,
    gamba: `<rect x="4" y="5" width="21" height="24" rx="4" fill="#d63a5f"/><path d="M4 9Q4 5 8 5H12V29H8Q4 29 4 25Z" fill="#f0668a"/><rect x="6.500" y="11" width="16" height="9" rx="1.500" fill="#fff"/><path d="M8 13H11.500L9.500 18M13 13H16.500L14.500 18M18 13H21.500L19.500 18" stroke="#c93227" stroke-width="1.700" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="9" y="23" width="11" height="3" rx="1.500" fill="#7a1733"/><path d="M25 19H28V9" stroke="#5d6b70" stroke-width="2" fill="none" stroke-linejoin="round"/><circle cx="28" cy="7.500" r="2.700" fill="#ffcf2e"/><circle cx="14.500" cy="7.800" r="1.300" fill="#ffcf2e"/>`,
    tax: `<path d="M7 3H25V29L22 27L19 29L16 27L13 29L10 27L7 29Z" fill="#fff"/><path d="M7 3H11V29L10 27L7 29Z" fill="#dfe8e4"/><path d="M12 9H21M12 13H21M12 9Q19 9 18.500 12.500T12 17L18 23" stroke="#d63a2f" stroke-width="1.900" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
    extras: `<path d="M6 13H26V29H6Z" fill="#e9dcc4"/><path d="M6 13H13V29H6Z" fill="#fff6e4"/><path d="M9 17H12V20H9ZM15 17H18V20H15ZM21 17H24V20H21ZM9 23H12V26H9ZM21 23H24V26H21Z" fill="#4c8b99"/><rect x="14.500" y="23" width="4" height="6" fill="#8b5a3a"/><path d="M4 13L10 5H28V8H12L9 13Z" fill="#f08a2c"/>`,
    signal: `<path d="M15 24H18V31H15Z" fill="#5d6b70"/><rect x="9" y="2" width="15" height="24" rx="4" fill="#24302f"/><circle cx="16.500" cy="7.500" r="3.200" fill="#ff4a3a"/><circle cx="16.500" cy="14" r="3.200" fill="#5f4d12"/><circle cx="16.500" cy="20.500" r="3.200" fill="#154a2b"/><path d="M9 6Q9 2 13 2H15Q11 4 11 26Q9 25 9 22Z" fill="#4b5c5a"/>`,
    park: `<path d="M14.500 18H18L19 30H13.500Z" fill="#7a4d2c"/><circle cx="10" cy="15" r="6.500" fill="#e65a86"/><circle cx="22" cy="15" r="6.500" fill="#d64577"/><circle cx="16" cy="9" r="7" fill="#f783a8"/><circle cx="13" cy="8" r="3" fill="#ffb3ca"/><path d="M4 30H28" stroke="#2f9e5c" stroke-width="2.600" stroke-linecap="round"/>`,
    police: `<path d="M4 15Q16 3 28 15L25 18H7Z" fill="#fff"/><path d="M4 15Q9 9 14 8.200Q9 12 9 18H7Z" fill="#dfe8e4"/><path d="M7 18H25V21H7Z" fill="#8f3d1e"/><path d="M8 21H24Q24 30 16 30T8 21Z" fill="#c98a5b"/><path d="M12 25.500Q16 28 20 25.500" stroke="#3a2115" stroke-width="2.600" fill="none" stroke-linecap="round"/><circle cx="16" cy="13" r="2.200" fill="#ffcf2e"/>`,
    majestic: `<path d="M2 14L16 5L30 14V17H2Z" fill="#d63a2f"/><path d="M2 14L16 5V17H2Z" fill="#f0665a"/><path d="M4 17H28V28H4Z" fill="#fff"/><path d="M7 20H25V28H7Z" fill="#2b6cd4"/><path d="M9 21.500H15V25H9ZM17 21.500H23V25H17Z" fill="#d8f1f7"/><path d="M1 29H31" stroke="#5d6b70" stroke-width="2" stroke-linecap="round"/>`,
    house: `<path d="M5 14L16 5L27 14V28H5Z" fill="#fff"/><path d="M16 5L27 14H5Z" fill="#d63a2f"/><path d="M8 17H13V21H8ZM19 17H24V21H19Z" fill="#4c8b99"/><path d="M14 20H18V28H14Z" fill="#8b5a3a"/>`,
    apartment: `<path d="M4 12H15V29H4Z" fill="#f3dfba"/><path d="M13 3H28V29H13Z" fill="#d63a2f"/><path d="M13 3H20V29H13Z" fill="#f0665a"/><path d="M15.500 6H19V9.500H15.500ZM22 6H25.500V9.500H22ZM15.500 12H19V15.500H15.500ZM22 12H25.500V15.500H22ZM15.500 18H19V21.500H15.500ZM22 18H25.500V21.500H22Z" fill="#fff"/><path d="M6.500 15H10V18.500H6.500ZM6.500 21H10V24.500H6.500Z" fill="#4c8b99"/><path d="M18.500 24H22.500V29H18.500Z" fill="#5a2318"/>`,
  };

  // The city: Vidhana Soudha, tabebuia trees, the metro, and an auto. 600 x 600, land in the lower half
  let copies = 0; // each copy needs its own gradient ids: one inside a hidden page would paint nothing
  function scene() {
    const id = ++copies;
    const blob = (x, y, r, a = '#f27ba2', b = '#dd5585', c = '#ffb0c8') =>
      `<circle cx="${x + r * .55}" cy="${y + r * .35}" r="${r * .8}" fill="${b}"/><circle cx="${x - r * .6}" cy="${y + r * .3}" r="${r * .75}" fill="${a}"/><circle cx="${x}" cy="${y - r * .25}" r="${r}" fill="${a}"/><circle cx="${x - r * .3}" cy="${y - r * .5}" r="${r * .5}" fill="${c}"/>`;
    const tree = (x, y, r) => `<path d="M${x - r * .12} ${y}Q${x - r * .05} ${y - r} ${x - r * .5} ${y - r * 1.5}L${x} ${y - r * 1.1}L${x + r * .5} ${y - r * 1.5}Q${x + r * .08} ${y - r} ${x + r * .16} ${y}Z" fill="#6b4630"/>${blob(x, y - r * 1.8, r)}`;
    const rain = (x, y, r) => `<rect x="${x - 4}" y="${y - r}" width="8" height="${r}" fill="#5a3f2c"/>${blob(x, y - r * 1.2, r, '#2f8a57', '#1f6b45', '#5bb079')}`;
    const dome = (x, y, r) => `<rect x="${x - r}" y="${y - 6}" width="${r * 2}" height="8" fill="#d9c09a"/><path d="M${x - r * .92} ${y - 6}C${x - r * 1.05} ${y - r * 1.25} ${x - r * .3} ${y - r * 1.35} ${x} ${y - r * 1.6}C${x + r * .3} ${y - r * 1.35} ${x + r * 1.05} ${y - r * 1.25} ${x + r * .92} ${y - 6}Z" fill="#e6cfa9"/><path d="M${x - r * .92} ${y - 6}C${x - r * 1.05} ${y - r * 1.25} ${x - r * .3} ${y - r * 1.35} ${x} ${y - r * 1.6}Q${x - r * .5} ${y - r * .8} ${x - r * .35} ${y - 6}Z" fill="#fbeed3"/><path d="M${x} ${y - r * 1.55}V${y - r * 1.95}" stroke="#c99a2e" stroke-width="${Math.max(2, r * .09)}"/><circle cx="${x}" cy="${y - r * 1.95}" r="${Math.max(2, r * .1)}" fill="#e5b93f"/>`;
    const cols = (x, y, n, gap, h, w) => [...Array(n)].map((_, i) => `<rect x="${x + i * gap}" y="${y}" width="${w}" height="${h}" fill="#fbeed3"/><rect x="${x + i * gap + w * .6}" y="${y}" width="${w * .4}" height="${h}" fill="#cdb086"/>`).join('');
    const win = (x, y, n, gap, rows, rg) => [...Array(n * rows)].map((_, k) => `<path d="M${x + (k % n) * gap} ${y + Math.floor(k / n) * rg + 13}v-8q4-6 8 0v8z" fill="#7a644a"/>`).join('');
    const tower = (x, y, w, c, d) => `<rect x="${x}" y="${y}" width="${w}" height="${420 - y}" fill="${c}"/><rect x="${x + w * .6}" y="${y}" width="${w * .4}" height="${420 - y}" fill="${d}"/>`;
    return `<svg viewBox="0 0 600 600" preserveAspectRatio="xMidYMax slice" class="scene" aria-hidden="true">
      <defs><linearGradient id="sky${id}" x2="0" y2="1"><stop stop-color="#79c9d6"/><stop offset=".7" stop-color="#fbe2c8"/></linearGradient>
      <linearGradient id="lawn${id}" x2="0" y2="1"><stop stop-color="#5fb571"/><stop offset="1" stop-color="#2d8455"/></linearGradient></defs>
      <rect width="600" height="600" fill="url(#sky${id})"/><circle cx="95" cy="235" r="34" fill="#fff4d4"/>
      <path d="M330 215q18-26 44-12q22-26 52-2q34-4 36 20H322q-4-2 8-6z" fill="#fff" opacity=".75"/>
      ${tower(20, 300, 46, '#a5d3d8', '#8cc2ca')}${tower(74, 330, 36, '#b9dcdc', '#9ecbd0')}${tower(486, 262, 40, '#a5d3d8', '#8cc2ca')}${tower(500, 240, 14, '#b9dcdc', '#9ecbd0')}${tower(534, 310, 52, '#b9dcdc', '#9ecbd0')}
      ${rain(66, 432, 40)}${rain(528, 432, 44)}
      <path d="M112 352H488V432H112Z" fill="#e6cfa9"/><path d="M112 352H160V432H112Z" fill="#f3dfba"/><path d="M106 344H494V354H106Z" fill="#fbeed3"/><path d="M106 354H494V358H106Z" fill="#c4a67b"/>
      ${win(122, 364, 6, 17, 2, 32)}${win(386, 364, 6, 17, 2, 32)}
      <path d="M226 318H374V432H226Z" fill="#d9c09a"/><path d="M218 308H382V320H218Z" fill="#fbeed3"/><path d="M218 320H382V325H218Z" fill="#b89a6e"/>
      <path d="M236 330H364V424H236Z" fill="#6e5a45"/>${cols(238, 326, 7, 19, 98, 9)}
      ${dome(300, 306, 44)}${dome(136, 346, 17)}${dome(204, 346, 14)}${dome(396, 346, 14)}${dome(464, 346, 17)}
      <path d="M220 424H380L396 440H204Z" fill="#fbeed3"/><path d="M212 432H388L396 440H204Z" fill="#d9c09a"/>
      <path d="M0 432Q300 418 600 432V600H0Z" fill="url(#lawn${id})"/><path d="M268 440H332L372 520H228Z" fill="#efd9b4"/>
      ${tree(38, 478, 34)}${tree(148, 470, 27)}${tree(452, 470, 27)}${tree(562, 480, 36)}
      <path d="M0 508H600V600H0Z" fill="#4c5a5e"/><path d="M0 508H600V514H0Z" fill="#d9dcd6"/><path d="M10 556H60M100 556H150M190 556H240M280 556H330M370 556H420M460 556H510M550 556H600" stroke="#ffcf2e" stroke-width="4"/>
      <g class="traffic"><svg x="60" y="500" width="92" height="92" viewBox="0 0 48 48">${TOK.bus}</svg><svg x="432" y="514" width="74" height="74" viewBox="0 0 48 48">${TOK.auto}</svg><svg x="520" y="524" width="60" height="60" viewBox="0 0 48 48">${TOK.scooter}</svg></g>
    </svg>`;
  }

  /* Buildings in fake 3D: a lit front, a shaded right side and a visible top.
     --own is the owner's colour and --g the area's colour, both set on the element around them. */
  const poly = (p, fill, more = '') => `<path d="M${p.map(q => q.map(n => +n.toFixed(1)).join(' ')).join('L')}Z" fill="${fill}"${more}/>`;
  const RISE = 0.5; // how far the side walls climb for each unit they go back
  const block = (x, y, w, h, d, front, side, top) => {
    const e = d * RISE;
    return poly([[x, y], [x, y - h], [x + w, y - h], [x + w, y]], front) + poly([[x + w, y], [x + w, y - h], [x + w + d, y - h - e], [x + w + d, y - e]], side) +
      poly([[x, y - h], [x + d, y - h - e], [x + w + d, y - h - e], [x + w, y - h]], top);
  };
  // A panel on the right side wall of a block whose front right edge is at x; a and b run along the depth
  const onSide = (x, a, b, y0, y1, fill) => poly([[x + a, y0 - a * RISE], [x + a, y1 - a * RISE], [x + b, y1 - b * RISE], [x + b, y0 - b * RISE]], fill);

  function home(x, y, k) {
    const w = 38 * k, h = 23 * k, r = 21 * k, d = 21 * k, e = d * RISE, o = 4 * k, m = x + w / 2, t = y - h - r;
    return poly([[x + 2, y], [x + w, y], [x + w + d, y - e], [x + w + d + 15 * k, y - e + 5 * k], [x + w + 13 * k, y + 5 * k]], '#0c2b26', ' opacity=".35"') +
      poly([[x, y], [x, y - h], [m, t], [x + w, y - h], [x + w, y]], '#fff6e4') +
      poly([[x + w, y], [x + w, y - h], [x + w + d, y - h - e], [x + w + d, y - e]], '#d3b58c') +
      onSide(x + w, 6 * k, 15 * k, y - 8 * k, y - 17 * k, '#3f7f90') +
      poly([[m, t - 3 * k], [x + w + o, y - h + o], [x + w + o + d, y - h + o - e], [m + d, t - 3 * k - e]], '#c9382b') +
      poly([[m, t - 3 * k], [m + d, t - 3 * k - e], [m + d - 2 * k, t - e], [m - 2 * k, t]], '#f0705f') +
      `<path d="M${x - o} ${y - h + o}L${m} ${t - 1.5 * k}L${x + w + o} ${y - h + o}" fill="none" stroke="#ef6353" stroke-width="${5 * k}" stroke-linejoin="round" stroke-linecap="round"/>` +
      `<path d="M${x + 6 * k} ${y}v${-16 * k}h${10 * k}v${16 * k}Z" fill="var(--own)" stroke="#0003" stroke-width="${k}"/>` +
      `<path d="M${x + 21 * k} ${y - 6 * k}v${-10 * k}h${11 * k}v${10 * k}Z" fill="#ffd96b" stroke="#fff" stroke-width="${2 * k}"/>` +
      `<circle cx="${m}" cy="${y - h - 6 * k}" r="${3.6 * k}" fill="#4c8b99"/>`;
  }
  // Every house is the same size, however many there are; the picture grows with the group.
  // On the left and right of the board (side 3 and 1), two houses stack along the card and a third stands on the board.
  const homes = (n, side = 0) => {
    const H = (x, y) => home(x, y, 1.02), flank = side % 2 === 1;
    const [w, h, body] = n === 1 ? [82, 68, H(6, 62)]
      : n === 2 ? (flank ? [82, 120, H(6, 62) + H(6, 114)] : [148, 68, H(6, 62) + H(72, 62)])
      : n === 3 ? (flank ? (side === 1 ? [148, 120, H(72, 62) + H(6, 88) + H(72, 114)] : [148, 120, H(6, 62) + H(72, 88) + H(6, 114)]) : [148, 102, H(40, 62) + H(6, 96) + H(72, 96)])
      : [148, 102, H(6, 62) + H(72, 62) + H(6, 96) + H(72, 96)];
    return svg(`0 0 ${w} ${h}`, body, 'homes');
  };

  /* The apartment: a real box seen from above. Its foot is at 0,0 on its square's colour strip, and its
     roof leans to the middle of the board. side: 0 top, 1 right, 2 bottom, 3 left. a: how far along the side. */
  function tower(side, a, token) {
    const CAM = 60, H = 11, W = 5.3, FLOORS = 6;
    const F = (al, inn) => [[al, inn], [-inn, al], [-al, -inn], [inn, -al]][side], eye = F(-a * .14, -25);
    const up = (p, z) => { const k = CAM / (CAM - z); return [0, 1].map(i => eye[i] + (p[i] - eye[i]) * k); };
    const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    const face = (ps, fill, more = '') => `<path d="M${ps.map(p => p.map(n => n.toFixed(2)).join(' ')).join('L')}Z" fill="${fill}"${more}/>`;
    const shade = (hex, f) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * f))).toString(16).padStart(2, '0')).join('');
    const rect = (a0, a1, d0, d1) => [F(a0, d0), F(a1, d0), F(a1, d1), F(a0, d1)];
    // The walls the viewer can see, the one facing them last
    const walls = fp => {
      const m = mix(fp[0], fp[2], .5);
      return fp.map((P, i) => {
        const Q = fp[(i + 1) % 4], e = mix(P, Q, .5), l = Math.hypot(e[0] - m[0], e[1] - m[1]), n = [(e[0] - m[0]) / l, (e[1] - m[1]) / l];
        return { P, Q, see: n[0] * (eye[0] - e[0]) + n[1] * (eye[1] - e[1]), f: .97 - .09 * (n[0] * .6 + n[1] * .8) };
      }).filter(w => w.see > 0).sort((x, y) => x.see - y.see);
    };
    const on = (w, u0, u1, z0, z1, fill) => face([up(mix(w.P, w.Q, u0), z0), up(mix(w.P, w.Q, u1), z0), up(mix(w.P, w.Q, u1), z1), up(mix(w.P, w.Q, u0), z1)], fill);
    const fp = rect(-W / 2, W / 2, 0, W), sh = side === 1 ? .4 : 1.4;
    let s = face(rect(-W / 2, W / 2, 0, W).map(p => [p[0] + sh, p[1] + sh]), '#0c2b26', ' opacity=".28"') + face(rect(-W / 2 - .5, W / 2 + .5, -.3, W + .7), '#d8d2c0');
    for (const w of walls(fp)) {
      const front = w.see > 9, z = f => 1.7 + f * (H - 1.7) / FLOORS, n = front ? 3 : 2;
      s += on(w, 0, 1, 0, H, shade('#e8604f', w.f)) + (front ? on(w, .36, .64, 1.7, H, shade('#fff1d8', w.f)) : '') + on(w, 0, 1, 0, 1.7, shade('#f7e6c6', w.f));
      for (let j = 0; j < 4; j++) s += on(w, .06 + j * .235, .23 + j * .235, .1, 1.1, j === 1 ? '#ffd96b' : '#2f6675');
      s += on(w, 0, 1, 1.25, 1.75, 'var(--g)');
      for (let f = 0; f < FLOORS; f++) {
        for (let j = 0; j < n; j++) { const c = (j + .5) / n, q = front ? .115 : .15; s += on(w, c - q, c + q, z(f) + .42, z(f) + 1.3, (f * 5 + j * 3) % 4 ? shade('#c4e9f1', w.f) : '#ffe07a'); }
        s += front ? on(w, .01, .34, z(f) + .12, z(f) + .5, '#fff') + on(w, .66, .99, z(f) + .12, z(f) + .5, '#fff') : on(w, 0, 1, z(f) + .02, z(f) + .22, shade('#fff1d8', w.f));
      }
    }
    s += face(fp.map(p => up(p, H)), '#fff6e4') + face(rect(-W / 2 + .35, W / 2 - .35, .35, W - .35).map(p => up(p, H)), '#e39a7f');
    const lift = rect(W / 2 - 1.95, W / 2 - .55, .55, 1.95); // lift room
    s += walls(lift).map(w => on(w, 0, 1, H, H + 1.1, shade('#d9bd8e', w.f))).join('') + face(lift.map(p => up(p, H + 1.1)), '#fff6e4');
    const [tx, ty] = up(F(W / 2 - 1.25, W - 1.2), H + .8), [ox, oy] = up(F(-W / 2 + 1.95, W / 2), H);
    s += `<circle cx="${tx + .2}" cy="${ty + .2}" r=".86" fill="#0c2b26" opacity=".35"/><circle cx="${tx}" cy="${ty}" r=".8" fill="#20282b"/><circle cx="${tx}" cy="${ty}" r=".32" fill="#5c6a6f"/>`; // water tank
    s += `<circle cx="${ox}" cy="${oy}" r="1.62" fill="var(--own)" stroke="#fff" stroke-width=".32"/><svg x="${ox - 1.25}" y="${oy - 1.25}" width="2.5" height="2.5" viewBox="0 0 48 48">${TOK[token]}</svg>`; // whose it is
    const star = [[-2.4, 5.6, 2.5], [2.6, 3.1, 1.9], [2, 7.1, 1.4], [-2.7, 1.9, 1.2]].map(([al, inn, size], k) => { const [x, y] = F(al, inn); return `<b style="left:calc(50% + ${x}cqw);top:calc(50% + ${y}cqw);width:${size}cqw;height:${size}cqw;animation-delay:${-k * .7}s"></b>`; }).join('');
    return svg('-14 -14 28 28', s, 'tower') + star;
  }

  SB.art = {
    scene, homes, tower,
    token: id => svg('0 0 48 48', TOK[id], 'tok'),
    icon: id => svg('0 0 32 32', ICON[id], 'ico'),
  };
}
