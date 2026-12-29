/* The State of the Plates story: tap, swipe or arrow keys. Cards are in src/widgets/plates-2026.html. */
(function(){
var r=document.getElementById("sotp"),C=[].slice.call(r.querySelectorAll(".card")),i=0,turn=0,still=matchMedia("(prefers-reduced-motion:reduce)").matches,$=function(x){return document.getElementById("sotp-"+x)};
function count(c){var n=c.querySelector("[data-n]");if(!n||still)return;var to=+n.dataset.n,t0=performance.now(),end=(n.dataset.b||"")+to.toLocaleString("en-US")+(n.dataset.a||"");(function f(t){var p=Math.min(1,(t-t0)/750),v=Math.round(to*(1-Math.pow(1-p,3)));n.textContent=p<1?(n.dataset.b||"")+v.toLocaleString("en-US")+(n.dataset.a||""):end;if(p<1&&c.classList.contains("on"))requestAnimationFrame(f);else n.textContent=end})(t0)}
function show(k){k=Math.max(0,Math.min(C.length-1,k));if(k===i)return;turn+=k>i?120:-120;i=k;C.forEach(function(c,j){c.classList.toggle("on",j===i);c.inert=j!==i});r.style.setProperty("--c",C[i].dataset.c);$("disc").style.transform="rotate("+turn+"deg)";$("at").textContent=(i+1)+" of "+C.length;$("save").href="/reports/2026/story-"+("0"+(i+1)).slice(-2)+".png";$("next").style.display=i===C.length-1?"none":"";count(C[i])}
C.forEach(function(c,j){c.inert=j!==0});
$("next").onclick=function(){show(i+1)};$("prev").onclick=function(){show(i-1)};
r.addEventListener("keydown",function(e){if(e.key==="ArrowRight")show(i+1);else if(e.key==="ArrowLeft")show(i-1);else return;e.preventDefault()});
var x0=null;r.addEventListener("touchstart",function(e){x0=e.touches[0].clientX},{passive:true});r.addEventListener("touchend",function(e){if(x0===null)return;var d=e.changedTouches[0].clientX-x0;x0=null;if(Math.abs(d)>45){show(i+(d<0?1:-1));e.preventDefault()}});
var ask=r.querySelector(".ask"),ans=r.querySelector(".ans");[].forEach.call(r.querySelectorAll(".pick button"),function(b,j){b.onclick=function(){ask.hidden=true;ans.hidden=false;ans.querySelector(".l").textContent=j===2?"You got it. Half of them.":"Worse than that. Half of them."}});
$("share").onclick=function(){var b=this,d={title:"Kedge's 2026 State of the Plates",text:"Lifters moved 383 million pounds this year.",url:"https://kedge.fit/guides/state-of-the-plates-2026/?utm_source=share&utm_medium=story"};if(navigator.share)navigator.share(d).catch(function(){});else navigator.clipboard.writeText(d.url).then(function(){b.textContent="Link copied"})};
r.sotpShow=show;
})();
