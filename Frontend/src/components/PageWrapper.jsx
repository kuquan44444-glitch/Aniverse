import { useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { motion as Motion,useReducedMotion,useIsPresent } from 'framer-motion';

// Store by history entry, not pathname. A POP restores only that entry.
const positions=new Map();
if(typeof window!=='undefined'&&'scrollRestoration' in window.history)window.history.scrollRestoration='manual';

export default function PageWrapper({children,navigationType:action}){
 const {pathname,key,state}=useLocation();
 const ref=useRef(null),previousPath=useRef(null),previousKey=useRef(null),reduce=useReducedMotion(),isPresent=useIsPresent();
 useLayoutEffect(()=>{
   if(!isPresent)return;
   const keepScroll=action==='REPLACE'&&pathname.startsWith('/episodes/')&&previousPath.current===pathname&&state?.preservePlaybackScroll===true;
   // The chat overlay keeps the underlying route key stable. Returning to
   // the very same entry may change navigation type, not its scroll position.
   const sameEntry=previousPath.current===pathname&&previousKey.current===key;
   previousPath.current=pathname;previousKey.current=key;
   const target=action==='POP'?(positions.get(key)||0):0;
   let restoring=target>0&&!sameEntry,observer,timer,frame;
   const save=()=>{if(!restoring){positions.set(key,window.scrollY);if(positions.size>100)positions.delete(positions.keys().next().value);}};
   const finish=()=>{restoring=false;observer?.disconnect();clearTimeout(timer);save();};
   const restore=()=>{
     if(!restoring)return;
     const max=Math.max(0,document.documentElement.scrollHeight-window.innerHeight);
     if(max>=target-2){window.scrollTo(0,target);finish();}
   };
   const stop=()=>{if(restoring)finish();};
   if(!keepScroll&&!sameEntry)window.scrollTo(0,0);
   else save();
   if(restoring){
     observer=new ResizeObserver(restore);observer.observe(document.body);
     frame=requestAnimationFrame(restore);
     timer=setTimeout(()=>{if(restoring){window.scrollTo(0,Math.min(target,document.documentElement.scrollHeight-window.innerHeight));finish();}},12000);
   }
   window.addEventListener('scroll',save,{passive:true});
   for(const event of ['wheel','touchstart','pointerdown','keydown'])window.addEventListener(event,stop,{passive:true});
   return()=>{observer?.disconnect();clearTimeout(timer);cancelAnimationFrame(frame);window.removeEventListener('scroll',save);
     for(const event of ['wheel','touchstart','pointerdown','keydown'])window.removeEventListener(event,stop);};
 },[key,action,pathname,state?.preservePlaybackScroll,isPresent]);
 return <Motion.div ref={ref} data-playback-page={pathname.startsWith('/anime/')||pathname.startsWith('/episodes/')?'true':undefined}
  initial={{opacity:0,y:reduce?0:10}} animate={{opacity:1,y:0}} exit={{opacity:0,y:reduce?0:-20}} transition={{duration:reduce?0:0.25}}>{children}</Motion.div>;
}
