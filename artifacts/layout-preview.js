function fitPreview(){
  const frame=document.querySelector("iframe");
  const wrapper=document.querySelector("main");
  const mobile=location.hash==="#mobile";
  const width=mobile?390:1440;
  const scale=Math.min(1,document.documentElement.clientWidth/width);
  const height=Math.max(300,window.innerHeight-wrapper.offsetTop);
  wrapper.style.width=width*scale+"px";
  wrapper.style.height=height+"px";
  frame.style.width=width+"px";
  frame.style.height=height/scale+"px";
  frame.style.transform="scale("+scale+")";
  document.querySelectorAll('header a[href^="#"]').forEach(link=>{
    if(link.hash===(mobile?"#mobile":"#desktop"))link.setAttribute("aria-current","page");
    else link.removeAttribute("aria-current");
  });
}
window.addEventListener("hashchange",fitPreview);
window.addEventListener("resize",fitPreview);
fitPreview();
