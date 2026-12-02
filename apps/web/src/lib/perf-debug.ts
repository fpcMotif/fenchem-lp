// One-line load-time signal in the browser console — works identically on `bun run dev`,
// `vp preview`, and the deployed Cloudflare Worker, because it's pure client-side JS
// reading the browser's own Performance API. Nothing is sent anywhere; it only prints
// in whichever browser loaded the page, so it needs no wiring per environment and no
// separate server-side probe.
//
// This is deliberately NOT the same thing as perf/README.md's "explicitly out of
// scope" items (deployed Cloudflare Worker cold-start via Server-Timing, real-user
// web-vitals RUM collection) — those transmit data to a collector and need a live-
// deployment decision. This is a local console.log a developer reads by opening
// devtools on whichever URL they're looking at; it collects and transmits nothing.
//
// LCP finalization is a poll-until-stable loop, not a fixed delay: this site's GSAP/
// Lenis entrance animations paint the real hero well after `load`, so reading LCP at a
// short fixed offset reports 0 ("no candidate yet") — that's a measurement bug, not a
// real zero. Finalizes early on visibilitychange/pagehide too, so a visitor who
// navigates away quickly still gets a real reading logged at that moment.
//
// Rendered as a raw inline <script> in __root.tsx's <head> (not a React effect) so it
// starts before hydration and the PerformanceObserver's `buffered: true` catches paint/
// layout-shift entries that fired before this script itself ran.
export const PERF_DEBUG_SCRIPT = `(function(){try{var l=0,c=0,d=false;try{new PerformanceObserver(function(a){var e=a.getEntries(),n=e[e.length-1];if(n)l=n.renderTime||n.loadTime||0;}).observe({type:"largest-contentful-paint",buffered:true});}catch(e){}try{new PerformanceObserver(function(a){a.getEntries().forEach(function(e){if(!e.hadRecentInput)c+=e.value;});}).observe({type:"layout-shift",buffered:true});}catch(e){}function g(){if(d)return;d=true;var n=performance.getEntriesByType("navigation")[0],p=performance.getEntriesByType("paint"),f=null,i;for(i=0;i<p.length;i++)if(p[i].name==="first-contentful-paint")f=p[i];var t=n?Math.round(n.responseStart):null,o=n?Math.round(n.loadEventEnd):Math.round(performance.now()),r=f?Math.round(f.startTime):null;console.log("[fenchem:perf] load "+o+"ms \\u00b7 TTFB "+(t===null?"\\u2014":t+"ms")+" \\u00b7 FCP "+(r===null?"\\u2014":r+"ms")+" \\u00b7 LCP "+Math.round(l)+"ms \\u00b7 CLS "+c.toFixed(3)+" \\u00b7 "+location.pathname+location.search);}document.addEventListener("visibilitychange",function(){if(document.visibilityState==="hidden")g();});window.addEventListener("pagehide",g,{once:true});window.addEventListener("load",function(){var v=-1,s=0,w=0,m=250,k=6000,x=setInterval(function(){w+=m;if(l===v)s++;else{s=0;v=l;}if(s>=3||w>=k||d){clearInterval(x);g();}},m);});}catch(e){}})();`;
