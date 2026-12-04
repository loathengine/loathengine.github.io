import{n as e}from"./brandSchema-D5nRB3t7.js";function t(e,t,r=`text/plain`){n(new Blob([e],{type:r}),t)}function n(e,t){let n=URL.createObjectURL(e);try{r(n,t)}finally{URL.revokeObjectURL(n)}}function r(e,t){let n=document.createElement(`a`);n.href=e,n.download=t,document.body.appendChild(n),n.click(),document.body.removeChild(n)}function i(e,t,n){return a([e],t,n)}function a(t,n,r){if(t.length===0)return!1;let i=window.open(``,`_blank`);if(!i)return!1;let a=`${r.widthIn}in`,o=`${r.heightIn}in`,s=t.map((e,n)=>`<img class="sheet${n<t.length-1?` page-break`:``}" src="${e}" />`).join(`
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
  `),i.document.close(),!0}export{a as i,r as n,i as r,t};