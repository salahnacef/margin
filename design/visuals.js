const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
function icon(name) {
  const paths = {
    right: "M4 12h16m-7-7 7 7-7 7",
    up: "M6 15l6-6 6 6",
    down: "M6 9l6 6 6-6",
    plus: "M5 12h14M12 5v14",
    check: "m4 12 5 5L20 6",
    pause: "M9 5v14m6-14v14",
    play: "M7 4v16l13-8Z",
    close: "m6 6 12 12M6 18 18 6",
    Practice: "M4 6h16M4 12h11M4 18h8m4-3v6l5-3Z",
    Revise: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
    Missed: "M6 21V4m0 1q3-3 7-1t7 0v9q-3 2-7 0T6 14",
    Library: "M4 4v16m5-16v16m5-15 6 14",
    back: "M20 12H4m7-7-7 7 7 7",
  };
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="${name === "play" ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
}
function dial(minutes) {
  return `<svg class="dial" aria-hidden="true" viewBox="-54 -54 108 108">${repeat(60, (i) => `<path transform="rotate(${6 * i})" stroke="currentColor" stroke-width="${i % 5 ? 1.1 : 3.5}" d="M0 -51V${i % 5 ? -47 : -40}"/>`)}
 <g transform="rotate(${6 * minutes})" fill="var(--red)"><path d="M-1.6 14v-50h3.2v50z"/><circle cy="-34" r="6.6"/><circle r="4"/></g></svg>`;
}
function cover(i) {
  const drawing = [
    repeat(
      10,
      (k) =>
        `<path transform="translate(0 ${k * 5})" d="M7 27 50 5 93 27 50 49Z"/>`,
    ),
    repeat(
      25,
      (k) =>
        `<ellipse cx="50" cy="50" rx="43" ry="17" transform="rotate(${k * 7.2} 50 50)"/>`,
    ),
    repeat(
      16,
      (k) =>
        `<path d="M-5 ${k * 5 + 13} Q18 ${k * 4 - 7} 45 ${k * 4 + 33} T108 ${k * 4 + 9}"/>`,
    ),
  ];
  return `<svg aria-hidden="true" class="art art${i}" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="1.45">${drawing[i]}</svg>`;
}
// One group per practice pair. A pause in the waveform separates lessons.
function waveform(total, position) {
  return `<div class="wave" aria-hidden="true">${repeat(total, (n) => `<div class="${n < position ? "played" : ""}">${repeat(21, (k) => `<i style="height:${12 + Math.round(78 * Math.abs(Math.sin(k * 1.63 + n * 4) * Math.sin(k / 7 + n * 2.7)))}%"></i>`)}</div>`)}</div>`;
}
function figure(i) {
  const label = (x, y, t) =>
    `<text x="${x}" y="${y}" fill="currentColor" stroke="none" text-anchor="middle" font-size="15">${t}</text>`;
  const layer = (x, y, w, d, h) =>
    `<g transform="translate(${x} ${y})"><path fill="var(--bg)" d="M0 0l${w} ${d}v${h}l${-w} ${d}-${w} -${d}v-${h}z"/><path d="M${-w} ${d}L0 ${2 * d}l${w} -${d}M0 ${2 * d}v${h}"/><path fill="url(#hatch)" d="M0 ${2 * d}l${w} -${d}v${h}l-${w} ${d}z"/></g>`;
  const diagrams = [
    `<path stroke-dasharray="4 5" d="M105 75v153M215 75v153M160 111v125"/><path d="M217 79h84M217 165h84M217 253h84"/>
 ${layer(160, 34, 72, 35, 12)}${layer(160, 122, 72, 35, 10)}
 ${[216, 204, 192].map((y) => layer(160, y, 72, 35, 10)).join("")}
 ${label(347, 84, "Application")}${label(339, 170, "Cache")}${label(346, 258, "Database")}
 <path d="M67 83V243m-5-6 5 6 5-6M64 83h6" />`,
    `${repeat(5, (n) => layer(111, 38 + n * 36, 55, 26, 6))}
 <path d="M185 140h69m-8-6 8 6-8 6"/>
 ${repeat(12, (k) => `<ellipse cx="322" cy="140" rx="52" ry="21" transform="rotate(${k * 15} 322 140)"/>`)}
 ${label(110, 275, "Text chunks")}${label(324, 225, "Vectors")}`,
    `<circle cx="170" cy="140" r="93"/><circle cx="250" cy="140" r="93"/><clipPath id="overlap"><circle cx="170" cy="140" r="93"/></clipPath><circle cx="250" cy="140" r="93" fill="url(#hatch)" clip-path="url(#overlap)"/>
 ${label(113, 260, "Predicted positives")}${label(309, 260, "Actual positives")}`,
  ];
  return `<figure><svg class="plate" role="img" aria-label="${packs[i].lesson}" viewBox="0 0 420 300" stroke="currentColor" stroke-width="1.35" fill="none"><defs><pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><path d="M1 0v4" stroke-width="1"/></pattern></defs>${diagrams[i]}</svg><figcaption>Fig. ${i + 1} &nbsp; ${packs[i].lesson}</figcaption></figure>`;
}
