import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Particles, { initParticlesEngine } from "@tsparticles/react";
import { loadSlim } from "@tsparticles/slim";

const SparkleEffect = () => {
  const [init, setInit] = useState(false);
  const containerRef=useRef(null);
  const mounted=useRef(false);
  const sync=useCallback(()=>{
    const container=containerRef.current;
    if(!container||container.destroyed)return;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const paused=document.hidden||reduced;
    // The engine owns canvas inline styles; set visibility on its host instead.
    const host=container.canvas.element?.parentElement;
    if(host)host.style.visibility=reduced?'hidden':'';
    container.actualOptions.interactivity.events.onClick.enable=!paused;
    if(paused)container.pause();
    else container.play();
  },[]);
  const particlesLoaded=useCallback(container=>{
    if(!mounted.current){container?.destroy();return;}
    containerRef.current=container;
    sync();
  },[sync]);

  useEffect(() => {
    mounted.current=true;
    let active=true;
    initParticlesEngine(async (engine) => {
      await loadSlim(engine);
    }).then(() => {
      if(active)setInit(true);
    }).catch(()=>{/* A decorative effect must not block the page. */});
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    document.addEventListener('visibilitychange',sync);
    reduced.addEventListener?.('change',sync);
    return()=>{
      active=false;mounted.current=false;
      document.removeEventListener('visibilitychange',sync);
      reduced.removeEventListener?.('change',sync);
      containerRef.current=null;
    };
  }, [sync]);

  const options = useMemo(
    () => ({
      background: { color: { value: "transparent" } },
      fpsLimit: 60,
      autoPlay: false,
      pauseOnBlur: false, // sync checks both visibility and the motion preference
      pauseOnOutsideViewport: false,
      interactivity: {
        events: {
          onClick: { enable: true, mode: "push" },
          onHover: { enable: false },
          resize: true
        },
        modes: {
          push: { quantity: 3 } // Number of particles created on click
        }
      },
      particles: {
        number: { value: 0 }, // No particles on start
        color: { value: ["#F47521", "#F47515", "#F47530", "#F47540"] },
        shape: { type: "star" },
        opacity: {
          value: { min: 0.6, max: 1 },
          animation: { enable: true, speed: 1, startValue: "max", destroy: "min" }
        },
        size: {
          value: { min: 1, max: 3 },
          animation: { enable: true, speed: 5, startValue: "max", destroy: "min" }
        },
        move: {
          enable: true,
          speed: 2,
          direction: "none",
          random: true,
          outModes: { default: "destroy" },
          straight: false
        },
        links: { enable: false }
      },
      detectRetina: true
    }),
    []
  );

  if (!init) return null;

  return (
    <Particles
      id="tsparticles"
      options={options}
      particlesLoaded={particlesLoaded}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        pointerEvents: "none",
        zIndex: 99
      }}
    />
  );
};

export default SparkleEffect;
