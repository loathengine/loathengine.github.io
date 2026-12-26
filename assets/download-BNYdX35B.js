import{j as e}from"./shots-Cx44lykz.js";var t=[{key:`powderLot`,label:`Powder Lot`,noun:`powder`},{key:`primerLot`,label:`Primer Lot`,noun:`primer`},{key:`bulletLot`,label:`Bullet Lot`,noun:`bullet`},{key:`brassLot`,label:`Brass Lot`,noun:`brass`}],n=e=>t.some(t=>!!e[t.key]);function r(e,t){let r;for(let i of e)i.loadId!==t||!n(i)||(!r||(i.updatedAt??0)>(r.updatedAt??0))&&(r=i);return r}function i(e,n){let r=[];for(let i of t){let t=e[i.key];if(!t)continue;let a=[...new Set(n.map(e=>e[i.key]).filter(e=>!!e))].sort((e,t)=>e.localeCompare(t,`en`,{numeric:!0}));a.length>0&&!a.includes(t)&&r.push({noun:i.noun,lot:t,others:a})}return r}var a=e=>e.map(e=>`${e.noun} lot ${e.lot} (the others: ${e.others.join(`, `)})`).join(`; `);function o(e,t,n=`text/plain`){s(new Blob([e],{type:n}),t)}function s(e,t){let n=URL.createObjectURL(e);try{c(n,t)}finally{URL.revokeObjectURL(n)}}function c(e,t){let n=document.createElement(`a`);n.href=e,n.download=t,document.body.appendChild(n),n.click(),document.body.removeChild(n)}function l(e,t,n){return u([e],t,n)}function u(t,n,r){if(t.length===0)return!1;let i=window.open(``,`_blank`);if(!i)return!1;let a=`${r.widthIn}in`,o=`${r.heightIn}in`,s=t.map((e,n)=>`<img class="sheet${n<t.length-1?` page-break`:``}" src="${e}" />`).join(`
`);return i.document.write(`
    <html>
      <head>
        <title>${n}</title>
        <style>
          body { margin: 0; padding: 12px; text-align: center; background: ${e.gray[900]}; }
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
  `),i.document.close(),!0}export{t as a,i as c,u as i,a as l,c as n,n as o,l as r,r as s,o as t};