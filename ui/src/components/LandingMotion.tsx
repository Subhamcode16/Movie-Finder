import React, { useRef } from "react";
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";

export function LandingHero({children, results = false}: {children:React.ReactNode;results?:boolean}) {
  const target = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const {scrollYProgress} = useScroll({target,offset:["start start","end start"]});
  const progress = useSpring(scrollYProgress,{stiffness:95,damping:26,mass:0.7});
  const contentY = useTransform(progress,[0,1],[0,-80]);
  const contentOpacity = useTransform(progress,[0,0.3,0.9],[1,1,0]);
  const fadeHeight = useTransform(progress,[0,0.85],["8%","100%"]);
  const fadeOpacity = useTransform(progress,[0,0.7],[0,1]);
  const enabled = !reduce;
  return <div ref={target} className="search-hero fullscreen-hero">
    <motion.div className="hero-scroll-layer" style={enabled ? {y:contentY,opacity:contentOpacity} : undefined}>{children}</motion.div>
    {enabled && <motion.div aria-hidden="true" className="hero-scroll-fade" style={{height:fadeHeight,opacity:fadeOpacity}}/>}
    <a href={results ? "#search-results" : "#movie-collection"} className="collection-scroll-cue">{results ? "VIEW YOUR RESULTS" : "SCROLL TO DISCOVER"} <span aria-hidden="true">&#8595;</span></a>
  </div>;
}

export function CollectionReveal({children}: {children:React.ReactNode}) {
 const reduce = useReducedMotion();
 return <div id="movie-collection" className="discovery-content"><motion.div initial={reduce ? false : {opacity:0}} whileInView={{opacity:1}} viewport={{once:true,amount:0.05}} transition={reduce ? {duration:0} : {duration:0.4}}>{children}</motion.div></div>;
}
