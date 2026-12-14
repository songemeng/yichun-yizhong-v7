const $=s=>document.getElementById(s)
const paths={
 menu:'M4 6h16M4 12h16M4 18h16',view:'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 pin:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0Z M14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',
 mute:'M3 9h4l5-4v14l-5-4H3Z M16 9l6 6m0-6-6 6',
 sound:'M2 9h4l5-4v14l-5-4H2Z M15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14',
 camera:'M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
 expand:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5',collapse:'M8 4v5H3m18 0h-5V4m0 16v-5h5M3 15h5v5',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 0 1 6 0c0 2.5-3 2.4-3 5m0 3v.1',
 tag:'M20 11c0 5-8 11-8 11S4 16 4 11a8 8 0 1 1 16 0 M12 7v6m-3-3h6',
 noTag:'M4.7 7A8 8 0 0 0 4 11c0 5 8 11 8 11l4-4m2-3q2-2 2-4a8 8 0 0 0-12-7M2 2l20 20',
 close:'M5 5l14 14M5 19 19 5',map:'m2 5 7-3 6 3 7-3v17l-7 3-6-3-7 3ZM9 2v17m6-14v17',
 height:'M5 21h14M12 17V3M7 8l5-5 5 5',up:'m5 13 7-7 7 7M5 18l7-7 7 7',down:'m5 6 7 7 7-7M5 11l7 7 7-7',
 drone:'M8 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0M8 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M5 6l5 4m4 4 5 4m0-12-5 4m-4 4-5 4m5-8h4v4h-4z',
 walk:'M16 4a2 2 0 1 1-4 0 2 2 0 0 1 4 0M5 13l2-4 5-2 4 5 4 1M12 7l-2 7 5 3 1 5m-6-8-1 4-4 4',
 tour:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M10 8.5l5.5 3.5-5.5 3.5Z',
 play:'M7 4l12 8-12 8Z',pause:'M7 5h3v14H7zm7 0h3v14h-3z',prev:'M6 5v14m12-14L8 12l10 7Z',next:'M18 5v14M6 5l10 7-10 7Z',
 school:'M2 21h20M4 21V7l8-4 8 4v14M8 9h1m6 0h1m-8 4h1m6 0h1m-6 8v-4h4v4',
 towers:'M2 21h20M3 21V6h6v15M15 21V6h6v15M9 12h6M9 18a3 3 0 0 1 6 0M2 6l4-4 4 4m4 0 4-4 4 4M6 9v2m12-2v2',
 water:'M12 16V6M9 16c-1-5-5-7-7-4m13 4c1-5 5-7 7-4M12 13C11 5 7 3 5 6m7 7c1-8 5-10 7-7M3 17h18c-2 6-16 6-18 0Z',
 piano:'M2 5h20v14H2ZM7 5v8m5-8v8m5-8v8M7 13v6m5-6v6m5-6v6M6 5h2v8H6zm5 0h2v8h-2zm5 0h2v8h-2z',
 board:'M2 4h20v13H2Zm10 13v4m-4 0h8M6 8h8m-8 4h5m5 3h3',
 stairs:'M2 19h5v-4h4v-4h4V7h4V3h3M3 13l9-9',
 tree:'M12 2 5 11h3l-5 7h18l-5-7h3ZM12 18v4',
 book:'M12 6C10 4 6 3 2 4v14q6-1 10 2 4-3 10-2V4q-6-1-10 2Zm0 0v14',
 ball:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2v20M5 5q8 7 0 14M19 5q-8 7 0 14',
 track:'M8 4h8a7.8 7.8 0 0 1 0 16H8A7.8 7.8 0 0 1 8 4Zm0 4h8a4 4 0 0 1 0 8H8a4 4 0 1 1 0-8Z',
 drag:'M6 12V7a1.5 1.5 0 0 1 3 0v4-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v6-4a1.5 1.5 0 0 1 3 0v8c0 4-2 6-6 6-3 0-4-1-6-4l-3-4a1.7 1.7 0 0 1 2-2l3 2',
 scroll:'M19 9v6a7 7 0 1 1-14 0V9a7 7 0 0 1 14 0 M12 6v4',save:'M12 2v13m-5-5 5 5 5-5M4 16v5h16v-5',
 leaf:'M5 19C1 11 7 6 21 3c-3 5 2 17-12 17M2 22 15 10',check:'m4 12 5 5L20 6',door:'M4 21V3h15v18M2 21h20m-8-9h1',
 square:'M12 3 2 9l10 6 10-6ZM2 15l10 6 10-6'
}
function ico(n){return '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[n]+'"/></svg>'}
function setIcon(b,n,label){b.innerHTML=ico(n);if(label){b.title=label;b.setAttribute('aria-label',label)}}
document.querySelectorAll('[data-i]').forEach(el=>setIcon(el,el.dataset.i,el.title))
