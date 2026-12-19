import{Ct as e,Mt as t}from"./describe-CF-2CxyT.js";import{d as n}from"./MissingReferenceRepair-W__cqeKu.js";function r(n,r){let i=e(n),a=t(r);return i/7e3/(a*a)}var i={measured:`measured by radar`,published:`from published BCs`,converted:`converted from published G1s`,authored:`on record, source not recorded`,model:`modelled from the profile, no BC published`},a={mcdrag:`curve from profile`,measured:`measured curve`,bands:`five-band radar curve`,edited:`curve edited by you`};function o(e){return e?i[e]:`entered by you`}function s(e){let t=e.drag;return!!t&&Array.isArray(t.mach)&&Array.isArray(t.f7)&&t.mach.length>=2&&t.mach.length===t.f7.length&&t.g1ToG7>0}function c(e){return{mach:e.mach,f7:e.f7,g1ToG7:e.g1ToG7}}var l=1.6;function u(e,t,n){let i=e.ballistics,u=s(e)?e.drag:null;if(u){let e=n===`G1`,t=e?i?.g1BC:i?.g7BC,r=t?i?.basis:u.source;return{bc:t||(e?u.g1BC:u.g7BC),bcType:e?`G1`:`G7`,dragCurve:c(u),label:`${o(r)}; ${a[u.shape]}`,modelled:r===`model`}}let d=i?.basis,f=i?.g1BC,p=i?.g7BC,m=e.physis.weightGrams,h=p&&t&&m>0&&r(m,t)/p>l&&f?`G1`:p?`G7`:f?`G1`:null,g=n===`G1`&&f?`G1`:n===`G7`&&p?`G7`:h;return g?{bc:g===`G1`?f:p,bcType:g,label:o(d),modelled:d===`model`}:null}function d(e,t){let n=u(e,void 0,t);return n&&n.bcType===t?n:null}function f(e){return e&&s(e)?c(e.drag):void 0}var p=[{key:`powderLot`,label:`Powder Lot`,noun:`powder`},{key:`primerLot`,label:`Primer Lot`,noun:`primer`},{key:`bulletLot`,label:`Bullet Lot`,noun:`bullet`},{key:`brassLot`,label:`Brass Lot`,noun:`brass`}],m=e=>p.some(t=>!!e[t.key]);function h(e,t){let n;for(let r of e)r.loadId!==t||!m(r)||(!n||(r.updatedAt??0)>(n.updatedAt??0))&&(n=r);return n}function g(e,t){let n=[];for(let r of p){let i=e[r.key];if(!i)continue;let a=[...new Set(t.map(e=>e[r.key]).filter(e=>!!e))].sort((e,t)=>e.localeCompare(t,`en`,{numeric:!0}));a.length>0&&!a.includes(i)&&n.push({noun:r.noun,lot:i,others:a})}return n}var _=e=>e.map(e=>`${e.noun} lot ${e.lot} (the others: ${e.others.join(`, `)})`).join(`; `);function v(e,t,n=`text/plain`){y(new Blob([e],{type:n}),t)}function y(e,t){let n=URL.createObjectURL(e);try{b(n,t)}finally{URL.revokeObjectURL(n)}}function b(e,t){let n=document.createElement(`a`);n.href=e,n.download=t,document.body.appendChild(n),n.click(),document.body.removeChild(n)}function x(e,t,n){return S([e],t,n)}function S(e,t,r){if(e.length===0)return!1;let i=window.open(``,`_blank`);if(!i)return!1;let a=`${r.widthIn}in`,o=`${r.heightIn}in`,s=e.map((t,n)=>`<img class="sheet${n<e.length-1?` page-break`:``}" src="${t}" />`).join(`
`);return i.document.write(`
    <html>
      <head>
        <title>${t}</title>
        <style>
          body { margin: 0; padding: 12px; text-align: center; background: ${n.gray[900]}; }
          img.sheet { max-width: 100%; height: auto; display: block; margin: 0 auto 12px auto; }
          @media print {
            @page { margin: 0; size: ${a} ${o}; }
            body { margin: 0; padding: 0; background: #fff; }
            img.sheet { display: block; width: ${a}; height: ${o}; max-width: none; object-fit: contain; margin: 0; }
            img.page-break { break-after: page; page-break-after: always; }
          }
        </style>
      </head>
      <body>
        ${s}
        <script>
          (function() {
            var imgs = Array.prototype.slice.call(document.querySelectorAll('img.sheet'));
            var remaining = imgs.length;
            function done() {
              remaining--;
              if (remaining <= 0) window.print();
            }
            imgs.forEach(function(img) {
              if (img.complete) done();
              else {
                img.addEventListener('load', done);
                img.addEventListener('error', done);
              }
            });
          })();
        <\/script>
      </body>
    </html>
  `),i.document.close(),!0}export{p as a,g as c,f as d,u as f,S as i,_ as l,b as n,m as o,x as r,h as s,v as t,d as u};