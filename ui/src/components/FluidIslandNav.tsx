import React, { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from "motion/react";
import { BookmarkSimple, Compass, FilmStrip, Broadcast, Sparkle, ArrowUpRight } from "@phosphor-icons/react";
import type { HealthResponse, StudioTab } from "../types";

const TABS = [
  {id: "semantic" as StudioTab, label: "Find a movie", description: "A title, a scene, a feeling", icon: Sparkle},
  {id: "discover" as StudioTab, label: "Browse movies", description: "Explore the full collection", icon: Compass},
  {id: "live" as StudioTab, label: "Trailers", description: "Watch something that moves you", icon: Broadcast},
];

export function FluidIslandNav({activeTab,onTabChange,watchlistCount,onOpenWatchlist}: {
  activeTab: StudioTab; onTabChange: (tab: StudioTab) => void;
  health: HealthResponse | null; backendError: boolean;
  watchlistCount: number; onOpenWatchlist: () => void;
}) {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  const [introDone, setIntroDone] = useState<boolean>(() => Boolean(reduce));
  const [scrolledPastHero, setScrolledPastHero] = useState(false);
  const [islandHovered, setIslandHovered] = useState(false);

  const shell = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const { scrollY } = useScroll();

  const spring = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 360, damping: 34 };
  const dockSpring = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 320, damping: 28, mass: 0.9 };

  useEffect(() => {
    if (reduce) {
      setIntroDone(true);
      return;
    }
    const timer = window.setTimeout(() => setIntroDone(true), 220);
    return () => window.clearTimeout(timer);
  }, [reduce]);

  useMotionValueEvent(scrollY, "change", (latest) => {
    if (reduce) return;
    if (latest > 420 && !scrolledPastHero) {
      setScrolledPastHero(true);
      setOpen(false);
    } else if (latest < 320 && scrolledPastHero) {
      setScrolledPastHero(false);
    }
  });

  const dockExpanded = Boolean(reduce) || (introDone && (!scrolledPastHero || islandHovered || open));

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!shell.current?.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); toggle.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  function choose(id: StudioTab) {
    onTabChange(id);
    setOpen(false);
    toggle.current?.focus();
  }

  return (
    <header className="morph-header">
      <LayoutGroup id="movie-navigation">
        <motion.div
          ref={shell}
          layout={!reduce}
          transition={dockSpring}
          onMouseEnter={() => setIslandHovered(true)}
          onMouseLeave={() => setIslandHovered(false)}
          className={`morph-shell ${dockExpanded ? "" : "is-collapsed"}`}
          animate={{ borderRadius: open ? 28 : 40 }}
        >
          <div className="morph-bar">
            <motion.a
              layout={!reduce ? "position" : false}
              transition={dockSpring}
              href="#top"
              aria-label="Movie Finder home"
              className="morph-brand"
              onClick={(e) => {
                e.preventDefault();
                if (!dockExpanded) {
                  setIslandHovered(true);
                } else {
                  choose("semantic");
                }
              }}
            >
              <span className="morph-logo">
                <FilmStrip size={20} />
              </span>
              <span>
                Movie Finder<span className="morph-brand-dot">.</span>
              </span>
            </motion.a>

            {dockExpanded && (
              <>
                <nav aria-label="Main navigation" className="morph-desktop">
                  {TABS.map((item, idx) => {
                    const Icon = item.icon;
                    const active = item.id === activeTab;
                    return (
                      <motion.button
                        type="button"
                        key={item.id}
                        aria-current={active ? "page" : undefined}
                        initial={reduce ? false : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={
                          reduce
                            ? { duration: 0 }
                            : { duration: 0.22, delay: 0.1 + idx * 0.04, ease: [0.22, 1, 0.36, 1] }
                        }
                        onClick={() => {
                          onTabChange(item.id);
                          setOpen(false);
                        }}
                        className={`morph-tab ${active ? "is-active" : ""}`}
                      >
                        {active && (
                          <motion.span
                            layoutId="navigation-indicator"
                            className="morph-indicator"
                            transition={spring}
                          />
                        )}
                        <span className="morph-tab-content">
                          <Icon size={16} />
                          <span>{item.label}</span>
                        </span>
                      </motion.button>
                    );
                  })}
                </nav>

                <motion.div
                  className="morph-actions"
                  initial={reduce ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                    reduce
                      ? { duration: 0 }
                      : { duration: 0.22, delay: 0.1 + TABS.length * 0.04, ease: [0.22, 1, 0.36, 1] }
                  }
                >
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onOpenWatchlist();
                    }}
                    className="morph-watchlist"
                    aria-label={`Open saved watchlist (${watchlistCount} movies)`}
                  >
                    <BookmarkSimple size={17} />
                    <span className="morph-watchlist-label">Watchlist</span>
                    <span className="morph-count">{watchlistCount}</span>
                  </button>
                  <button
                    ref={toggle}
                    type="button"
                    className="morph-toggle"
                    aria-label={open ? "Close navigation menu" : "Open navigation menu"}
                    aria-controls="expanded-navigation"
                    aria-expanded={open}
                    onClick={() => setOpen(!open)}
                  >
                    <motion.span animate={{ rotate: open ? 45 : 0, y: open ? 0 : -4 }} transition={spring} />
                    <motion.span animate={{ rotate: open ? -45 : 0, y: open ? 0 : 4 }} transition={spring} />
                  </button>
                </motion.div>
              </>
            )}
          </div>

          <AnimatePresence initial={false}>
            {open && (
              <motion.nav
                id="expanded-navigation"
                aria-label="Expanded navigation"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={reduce ? { duration: 0 } : { duration: 0.28 }}
                className="morph-expanded"
              >
                <div className="morph-menu-heading">YOUR NEXT GREAT STORY</div>
                {TABS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      type="button"
                      key={item.id}
                      aria-current={activeTab === item.id ? "page" : undefined}
                      className={`morph-menu-item ${activeTab === item.id ? "is-active" : ""}`}
                      onClick={() => choose(item.id)}
                    >
                      <Icon size={24} />
                      <span>
                        <strong>{item.label}</strong>
                        <small>{item.description}</small>
                      </span>
                      <ArrowUpRight size={20} />
                    </button>
                  );
                })}
              </motion.nav>
            )}
          </AnimatePresence>
        </motion.div>
      </LayoutGroup>
    </header>
  );
}
