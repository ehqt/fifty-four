const w=require('world-atlas/countries-50m.json');const t=require('topojson-client');const d3=require('d3-geo');const fs=require('fs');
const all=t.feature(w,w.objects.countries).features;
const nonAf=new Set(['Yemen','Saudi Arabia','Oman','Israel','Palestine','Jordan','Syria','Lebanon','Spain','Portugal','Italy','Greece','Cyprus','N. Cyprus','Turkey','Malta','Iraq','Kuwait','United Arab Emirates','Qatar','Bahrain','Iran','France','Albania','Macedonia','Bulgaria','Montenegro','Bosnia and Herz.','Croatia','Kosovo','Serbia','Georgia','Armenia','Azerbaijan','Andorra','Monaco','San Marino','Vatican','Gibraltar','Br. Indian Ocean Ter.','Fr. S. Antarctic Lands','Heard I. and McDonald Is.','Seychelles','Maldives','India','Pakistan','Afghanistan','Turkmenistan']);
const inBox=f=>{const [x,y]=d3.geoCentroid(f);return x>-26&&x<64&&y>-40&&y<40};
const afr=all.filter(f=>inBox(f)&&!nonAf.has(f.properties.name)&&!['Saint Helena','Fr. S. Antarctic Lands'].includes(f.properties.name));
const ctx=all.filter(f=>{const [x,y]=d3.geoCentroid(f);return x>-30&&x<75&&y>-45&&y<60}).filter(f=>!afr.includes(f));
const poly=(pts)=>{let f={type:'Feature',geometry:{type:'Polygon',coordinates:[[...pts,pts[0]]]}};if(d3.geoArea(f)>2*Math.PI)f.geometry.coordinates[0].reverse();return f;};
const peoples={
 somali:[[41.5,-1.7],[44,0.5],[48,4.5],[51,10],[51.2,11.8],[49,11.4],[45,10.5],[43.3,11.5],[42.5,11],[41,9.5],[42.5,8.5],[42,6.5],[41,4.5],[39,3.5],[39.5,0]],
 maasai:[[34.3,-2],[34.5,-0.8],[36.6,-1.0],[37.5,-3],[37.7,-5.5],[36,-6],[35,-4]],
 ewe:[[0,5.8],[1.6,6.2],[1.3,8.4],[0.2,8.5]],
 hausa:[[3.5,10.5],[5.5,10],[8,10.2],[10.5,10],[12,12],[11,14],[8,14.8],[5,14.5]]
};
const fmt=s=>s.replace(/(\d+\.\d)\d+/g,'$1');
function map(W,H,fitTo,opts){
 const proj=d3.geoAzimuthalEqualArea().rotate(opts.rot).fitExtent([[opts.pad,opts.pad],[W-opts.pad,H-opts.pad]],{type:'FeatureCollection',features:fitTo});
 const p=d3.geoPath(proj);const P=f=>fmt(p(f)||'');
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Inter, system-ui, sans-serif">`;
 s+=`<rect width="${W}" height="${H}" fill="${opts.sea}"/>`;
 s+=`<g fill="${opts.ctx}" stroke="none">`+ctx.map(f=>`<path d="${P(f)}"/>`).join('')+'</g>';
 s+=`<g stroke="${opts.sea}" stroke-width="0.8" stroke-linejoin="round">`+afr.map(f=>`<path fill="${opts.fill(f.properties.name)}" d="${P(f)}"/>`).join('')+'</g>';
 const dis=afr.filter(f=>['W. Sahara','Somaliland'].includes(f.properties.name));
 s+=`<g fill="none" stroke="${opts.dash}" stroke-width="1.2" stroke-dasharray="3 3">`+dis.map(f=>`<path d="${P(f)}"/>`).join('')+'</g>';
 s+=`<defs><clipPath id="land">`+afr.map(f=>`<path d="${P(f)}"/>`).join('')+`</clipPath></defs>`;
 s+=opts.extra?opts.extra(proj,p,P):'';
 return s+'</svg>';
}
// Main map
const focus=['Somalia','Somaliland','Ethiopia','Kenya','Djibouti'];
const main=map(880,820,afr.filter(f=>!['Mauritius','Seychelles','Cabo Verde','Cape Verde'].includes(f.properties.name)),{rot:[-18,-2],pad:24,sea:'#0E131A',ctx:'#161C24',dash:'#D9DEE5',
 fill:n=>focus.includes(n)?'#3B4A5C':'#28323F',
 extra:(proj,p,P)=>{let s='';
  for(const k of ['maasai','ewe','hausa'])s+=`<path clip-path="url(#land)" d="${P(poly(peoples[k]))}" fill="#F2A93B" fill-opacity="0.16" stroke="#F2A93B" stroke-opacity="0.7" stroke-width="1" stroke-dasharray="2 2"/>`;
  s+=`<path clip-path="url(#land)" d="${P(poly(peoples.somali))}" fill="#F2A93B" fill-opacity="0.38" stroke="#F2A93B" stroke-width="2"/>`;
  const lab=(t,ll,c,sz,wt,anc='middle',ls=0)=>{const [x,y]=proj(ll);return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="${c}" font-size="${sz}" font-weight="${wt}" text-anchor="${anc}" letter-spacing="${ls}">${t}</text>`};
  s+=lab('SOMALI',[46.2,5.3],'#FFD58A',15,700,'middle',2);
  s+=lab('MAASAI',[33.2,-3.4],'#F2C27A',11,600,'end',1.5);
  s+=lab('EWE',[-0.6,7.4],'#F2C27A',11,600,'end',1.5);
  s+=lab('HAUSA',[8,15.9],'#F2C27A',11,600,'middle',1.5);
  const g='#7F8B9A';
  for(const [t,ll] of [['Ethiopia',[37.6,8.4]],['Kenya',[37.8,0.2]],['Djibouti',[43.0,12.4]],['Nigeria',[7.8,8.6]],['Niger',[9,17.5]],['Ghana',[-1.3,10.2]],['Tanzania',[34.5,-6.8]],['DR Congo',[23.5,-2.5]],['Egypt',[29.5,26.5]],['Sudan',[30,15]],['South Africa',[24,-30.5]],['Algeria',[2.5,27.5]],['Mali',[-2,17]],['Angola',[17.8,-12.3]],['Madagascar',[46.8,-19.5]],['W. Sahara',[-13,24.4]]])s+=lab(t,ll,g,11,500);
  return s;}});
fs.writeFileSync('africa-main.svg',main);
// Kenya mini
const ea=afr.filter(f=>['Kenya','Tanzania','Uganda','Somalia','Ethiopia','South Sudan','S. Sudan'].includes(f.properties.name));
const mini=map(400,400,afr.filter(f=>f.properties.name==='Kenya'),{rot:[-38,0],pad:70,sea:'#E7EAE6',ctx:'#D5DAD4',dash:'#55606C',
 fill:n=>n==='Kenya'?'#1F6F68':'#C3CAC3',
 extra:(proj,p,P)=>{let s=`<path clip-path="url(#land)" d="${P(poly(peoples.somali))}" fill="#E0951F" fill-opacity="0.28" stroke="#C07A10" stroke-width="1.5"/><path clip-path="url(#land)" d="${P(poly(peoples.maasai))}" fill="#E0951F" fill-opacity="0.28" stroke="#C07A10" stroke-width="1.5"/>`;
  const lab=(t,ll,c,sz,wt)=>{const [x,y]=proj(ll);return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="${c}" font-size="${sz}" font-weight="${wt}" text-anchor="middle">${t}</text>`};
  s+=lab('KENYA',[37.9,0.9],'#FFFFFF',15,700);s+=lab('Somali',[41,2.6],'#7A4A06',11,700);s+=lab('Maasai',[36.3,-2.9],'#7A4A06',11,700);
  const [nx,ny]=proj([36.82,-1.29]);s+=`<circle cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="4" fill="#FFFFFF" stroke="#0E131A" stroke-width="1.5"/>`+lab('Nairobi',[35.7,-1.15],'#FFFFFF',11,600);
  for(const [t,ll] of [['Ethiopia',[38.5,6.2]],['Tanzania',[35,-5.6]],['Uganda',[32.6,1.9]],['Somalia',[44.6,1.2]],['South Sudan',[31.8,5.0]]])s+=lab(t,ll,'#4A5560',11,500);
  return s;}});
fs.writeFileSync('kenya-mini.svg',mini);
console.log(main.length,mini.length,afr.length);
