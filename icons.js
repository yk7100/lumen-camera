const paths={
 flashOff:'M3 3l18 18 M9.5 9.5 5 15h6l-1 7 5.8-7 M12 6l3-4-1 7h6l-2.6 3.1',
 flash:'M14 2L4 14h7l-1 8 10-12h-7z',
 timer:'M9 2h6M12 2v3M18 7l2-2M12 13l3-4M20 13.5a8 8 0 1 1-16 0 8 8 0 1 1 16 0Z',
 grid:'M3 3h18v18H3z M9 3v18M15 3v18M3 9h18M3 15h18',
 hist:'M2 20h20M3 16v-4M6 16V8M9 16V4M12 16V9M15 16v-5M18 16V6M21 16v-3',
 camera:'M3.5 6.5H7L9 4h6l2 2.5h3.5a1.5 1.5 0 0 1 1.5 1.5v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a1.5 1.5 0 0 1 1.5-1.5ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
 settings:'M9.8 2h4.4l.6 2.5 2.1 1.2 2.5-.7 2.1 3.7-1.8 1.8v3l1.8 1.8-2.1 3.7-2.5-.7-2.1 1.2-.6 2.5H9.8l-.6-2.5-2.1-1.2-2.5.7-2.1-3.7 1.8-1.8v-3L2.5 8.7 4.6 5l2.5.7 2.1-1.2z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z',
 sliders:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h3m4 0h11M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M10 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 expand:'M3 9V4a1 1 0 0 1 1-1h5M15 3h5a1 1 0 0 1 1 1v5 M21 15v5a1 1 0 0 1-1 1h-5M9 21H4a1 1 0 0 1-1-1v-5',
 shrink:'M9 3v6H3m12-6v6h6m0 6h-6v6M9 21v-6H3',
 reset:'M3 4v6h6M3.5 9.5a9 9 0 1 1 .9 7.3',
 ev:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM4 20 20 4 M6 8h4 M8 6v4 M14 16h4',
 iso:'M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM6 9.5v5 M12.7 9.5H10a1.25 1.25 0 0 0 0 2.5h1.4a1.25 1.25 0 0 1 0 2.5H8.8 M17 9.5a1.8 1.8 0 0 0-1.8 1.8v1.4a1.8 1.8 0 1 0 3.6 0v-1.4A1.8 1.8 0 0 0 17 9.5Z',
 ss:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 2v10l5 2.5M5.7 5.7l1 1M3 12h1.5m1.2 6.3 1-1',
 wb:'M14 13.2V5a3 3 0 1 0-6 0v8.2a5 5 0 1 0 6 0ZM11 9v9m7-13h2m-2 4h2m-2 4h2',
 focus:'M3 9V5q0-2 2-2h4 M15 3h4q2 0 2 2v4 M21 15v4q0 2-2 2h-4M9 21H5q-2 0-2-2v-4 M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
 picture:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM3 17l5-5 5 5 3-3 5 5 M16.3 8.5a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 1 1 3.6 0Z',
 flip:'M2.8 10a9.5 9.5 0 0 1 16.1-4.6L21 8 M21 3v5h-5 M21.2 14a9.5 9.5 0 0 1-16.1 4.6L3 16 M3 21v-5h5 M14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
 share:'M12 15V2m-4 4 4-4 4 4 M7 10H4v11h16V10h-3',x:'M6 6l12 12 M18 6 6 18',
 check:'M4 12l5 5L20 6',pause:'M8 5v14M16 5v14',
 download:'M12 3v12m-5-5 5 5 5-5 M4 16v5h16v-5',trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7'
};
export const icon=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+(name==='iso'?1.4:1.75)+'" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
export function icons(){
 document.getElementById('blades').innerHTML='<path d="M 2 16 L 16.6 9.2" transform="rotate(0 16 16)" stroke="currentColor" stroke-width="2.1"/><path d="M 2 16 L 16.6 9.2" transform="rotate(60 16 16)" stroke="currentColor" stroke-width="2.1"/><path d="M 2 16 L 16.6 9.2" transform="rotate(120 16 16)" stroke="currentColor" stroke-width="2.1"/><path d="M 2 16 L 16.6 9.2" transform="rotate(180 16 16)" stroke="currentColor" stroke-width="2.1"/><path d="M 2 16 L 16.6 9.2" transform="rotate(240 16 16)" stroke="currentColor" stroke-width="2.1"/><path d="M 2 16 L 16.6 9.2" transform="rotate(300 16 16)" stroke="currentColor" stroke-width="2.1"/>';
 for(let el of document.querySelectorAll('[data-i]'))el.innerHTML=icon(el.dataset.i);
 for(let el of document.querySelectorAll('button[title]'))el.setAttribute('aria-label',el.title);
}
