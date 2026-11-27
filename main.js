/**
 * Portfolio Animations & Interactive Controls
 * - Smooth scroll (Lenis) synced with GSAP ScrollTrigger
 * - Word-by-word heading reveals on scroll (GSAP + ScrollTrigger)
 * - Card entrance & spring hover interactions (Motion)
 * - Project filtering & lightbox preview zoom
 */

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let lenis = null;

// -----------------------------------------------------------------------------
// Toast Helper
// -----------------------------------------------------------------------------
let toastTimer = null;
function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 2600);
}

// -----------------------------------------------------------------------------
// 1. Lenis Smooth Scroll
// -----------------------------------------------------------------------------
function initLenis() {
  if (prefersReducedMotion || typeof window.Lenis === "undefined") {
    return;
  }

  lenis = new window.Lenis({
    duration: 1.15,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
    wheelMultiplier: 0.95,
    touchMultiplier: 1.5,
  });

  if (typeof window.ScrollTrigger !== "undefined") {
    lenis.on("scroll", window.ScrollTrigger.update);
  }

  if (typeof window.gsap !== "undefined") {
    window.gsap.ticker.add((time) => {
      lenis.raf(time * 1000);
    });
    window.gsap.ticker.lagSmoothing(0);
  } else {
    function raf(time) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);
  }
}

function initSmoothAnchors() {
  const scrollTriggers = document.querySelectorAll("[data-scroll-to]");
  const mobileNav = document.getElementById("mobileNav");
  const menuToggle = document.getElementById("menuToggle");

  scrollTriggers.forEach((link) => {
    link.addEventListener("click", (event) => {
      const targetSelector = link.getAttribute("data-scroll-to");
      const targetEl = targetSelector ? document.querySelector(targetSelector) : null;
      if (!targetEl) return;

      event.preventDefault();

      if (mobileNav && mobileNav.classList.contains("is-open")) {
        mobileNav.classList.remove("is-open");
        mobileNav.setAttribute("aria-hidden", "true");
        menuToggle?.setAttribute("aria-expanded", "false");
      }

      if (lenis) {
        lenis.scrollTo(targetEl, { offset: -86 });
      } else {
        targetEl.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth" });
      }
    });
  });
}

// -----------------------------------------------------------------------------
// 2. GSAP + ScrollTrigger: Word-by-Word Title Reveals & Scroll Progress
// -----------------------------------------------------------------------------
function splitElementWords(element) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  let node;

  while ((node = walker.nextNode())) {
    if (node.nodeValue && node.nodeValue.trim().length > 0) {
      textNodes.push(node);
    }
  }

  textNodes.forEach((textNode) => {
    const fragment = document.createDocumentFragment();
    const parts = textNode.nodeValue.split(/(\s+)/);

    parts.forEach((part) => {
      if (!part) return;
      if (/^\s+$/.test(part)) {
        fragment.appendChild(document.createTextNode(part));
      } else {
        const mask = document.createElement("span");
        mask.className = "word-mask";
        const inner = document.createElement("span");
        inner.className = "word-inner";
        inner.textContent = part;
        mask.appendChild(inner);
        fragment.appendChild(mask);
      }
    });

    textNode.parentNode.replaceChild(fragment, textNode);
  });

  return element.querySelectorAll(".word-inner");
}

function initGSAPWordReveals() {
  if (
    prefersReducedMotion ||
    typeof window.gsap === "undefined" ||
    typeof window.ScrollTrigger === "undefined"
  ) {
    return;
  }

  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);

  const progressBar = document.getElementById("scrollProgressBar");
  if (progressBar) {
    gsap.to(progressBar, {
      scaleX: 1,
      ease: "none",
      scrollTrigger: {
        trigger: document.body,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
      },
    });
  }

  const heroTitle = document.querySelector("[data-split-hero]");
  if (heroTitle) {
    const heroWords = splitElementWords(heroTitle);
    gsap.fromTo(
      heroWords,
      { yPercent: 115, opacity: 0 },
      {
        yPercent: 0,
        opacity: 1,
        duration: 0.85,
        stagger: 0.07,
        ease: "power3.out",
        delay: 0.1,
      }
    );
  }

  const sectionTitles = document.querySelectorAll("[data-split-words]");
  sectionTitles.forEach((title) => {
    const words = splitElementWords(title);
    gsap.fromTo(
      words,
      { yPercent: 115, opacity: 0 },
      {
        yPercent: 0,
        opacity: 1,
        duration: 0.78,
        stagger: 0.048,
        ease: "power3.out",
        scrollTrigger: {
          trigger: title,
          start: "top 88%",
          once: true,
        },
      }
    );
  });

  // Subtle floating breath on the hero pink spotlight card
  const floatCard = document.querySelector("[data-float-card]");
  if (floatCard) {
    gsap.to(floatCard, {
      y: -8,
      duration: 2.8,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
    });
  }

  // Animate skill meter bars smoothly when scrolled into view
  const skillFills = document.querySelectorAll(".skill-bar-fill");
  skillFills.forEach((bar) => {
    gsap.from(bar, {
      scaleX: 0,
      transformOrigin: "left center",
      duration: 0.85,
      ease: "power2.out",
      scrollTrigger: {
        trigger: bar,
        start: "top 92%",
        once: true,
      },
    });
  });
}

// -----------------------------------------------------------------------------
// 3. Motion: Card Entrance & Spring Hover Animations (with Safe Fallbacks)
// -----------------------------------------------------------------------------
async function initMotionCards() {
  if (prefersReducedMotion) return;

  const cards = Array.from(document.querySelectorAll(".motion-card"));

  try {
    const motionPkg = await import("https://cdn.jsdelivr.net/npm/motion@12.4.7/+esm");
    const animate = motionPkg.animate;
    const inView = motionPkg.inView;
    const hover = motionPkg.hover;

    if (typeof animate !== "function") {
      throw new Error("Motion animate API unavailable");
    }

    const revealCard = (card, delay = 0) => {
      if (card.dataset.revealed === "true") return;
      card.dataset.revealed = "true";
      animate(
        card,
        { opacity: [0, 1], y: [22, 0], scale: [0.985, 1] },
        {
          duration: 0.52,
          delay,
          ease: [0.22, 1, 0.36, 1],
        }
      );
    };

    cards.forEach((card, index) => {
      const rect = card.getBoundingClientRect();
      const alreadyVisible = rect.top < window.innerHeight * 0.96;

      card.style.opacity = "0";
      card.style.transform = "translateY(22px) scale(0.985)";

      if (alreadyVisible) {
        revealCard(card, (index % 4) * 0.06);
      } else if (typeof inView === "function") {
        inView(
          card,
          () => {
            revealCard(card, (index % 4) * 0.05);
          },
          { amount: 0.08 }
        );
      } else {
        const io = new IntersectionObserver(
          (entries, obs) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                revealCard(card, (index % 4) * 0.05);
                obs.disconnect();
              }
            });
          },
          { threshold: 0.05 }
        );
        io.observe(card);
      }

      if (card.dataset.noHover !== "true") {
        if (typeof hover === "function") {
          hover(card, () => {
            animate(
              card,
              { y: -6, scale: 1.012 },
              { type: "spring", stiffness: 360, damping: 24 }
            );

            return () => {
              animate(
                card,
                { y: 0, scale: 1 },
                { type: "spring", stiffness: 320, damping: 26 }
              );
            };
          });
        } else {
          card.addEventListener("pointerenter", () => {
            animate(card, { y: -6, scale: 1.012 }, { duration: 0.22 });
          });
          card.addEventListener("pointerleave", () => {
            animate(card, { y: 0, scale: 1 }, { duration: 0.22 });
          });
        }
      }
    });

    // Safety net: ensure no card ever remains invisible
    setTimeout(() => {
      cards.forEach((card) => {
        if (getComputedStyle(card).opacity === "0") {
          const rect = card.getBoundingClientRect();
          if (rect.top < window.innerHeight) {
            revealCard(card, 0);
          }
        }
      });
    }, 900);
  } catch (error) {
    cards.forEach((card) => {
      card.style.opacity = "1";
      card.style.transform = "none";
    });
    console.warn("Motion library fallback active:", error);
  }
}

// -----------------------------------------------------------------------------
// 4. Projects Filter & Lightbox Preview Zoom
// -----------------------------------------------------------------------------
function initProjects() {
  const projectFilterBtns = document.querySelectorAll(".project-filter-btn");
  const bentoCards = document.querySelectorAll(".project-bento-card");

  projectFilterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const filter = btn.getAttribute("data-project-filter");

      projectFilterBtns.forEach((b) => {
        b.classList.remove("is-active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("is-active");
      btn.setAttribute("aria-selected", "true");

      bentoCards.forEach((card) => {
        const category = card.getAttribute("data-project-category");
        const shouldShow = filter === "all" || category === filter;
        card.classList.toggle("is-hidden", !shouldShow);
      });

      if (typeof window.ScrollTrigger !== "undefined") {
        window.ScrollTrigger.refresh();
      }
    });
  });

  // Lightbox Zoom
  const lightbox = document.getElementById("projectLightbox");
  const lightboxTitle = document.getElementById("lightboxTitle");
  const lightboxImg = document.getElementById("lightboxImg");
  const lightboxClose = document.getElementById("lightboxClose");

  function openLightbox(title, src) {
    if (!lightbox || !lightboxImg || !lightboxTitle || !src) return;
    lightboxTitle.textContent = title || "Project Preview";
    lightboxImg.src = src;
    lightbox.classList.add("is-open");
    lenis?.stop();
  }

  function closeLightbox() {
    lightbox?.classList.remove("is-open");
    lenis?.start();
  }

  document.querySelectorAll(".project-bento-card").forEach((card) => {
    const img = card.querySelector("[data-lightbox-img]");
    const triggers = card.querySelectorAll("[data-zoom-trigger], [data-lightbox-img]");

    triggers.forEach((trigger) => {
      trigger.addEventListener("click", () => {
        if (!img) return;
        const title = img.getAttribute("data-lightbox-title") || img.alt;
        openLightbox(title, img.getAttribute("src"));
      });
    });
  });

  lightboxClose?.addEventListener("click", closeLightbox);
  lightbox?.addEventListener("click", (e) => {
    if (e.target === lightbox) closeLightbox();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && lightbox?.classList.contains("is-open")) {
      closeLightbox();
    }
  });
}

// -----------------------------------------------------------------------------
// 5. Header, Experience Filters & Copy Email
// -----------------------------------------------------------------------------
function initUIControls() {
  const header = document.getElementById("siteHeader");
  const updateHeader = () => {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 24);
  };
  window.addEventListener("scroll", updateHeader, { passive: true });
  updateHeader();

  const menuToggle = document.getElementById("menuToggle");
  const mobileNav = document.getElementById("mobileNav");
  menuToggle?.addEventListener("click", () => {
    const isOpen = mobileNav.classList.toggle("is-open");
    mobileNav.setAttribute("aria-hidden", String(!isOpen));
    menuToggle.setAttribute("aria-expanded", String(isOpen));
  });

  // Experience Category Filters
  const filterButtons = document.querySelectorAll(".exp-filter-btn");
  const expCards = document.querySelectorAll(".exp-card");

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const filter = btn.getAttribute("data-filter");

      filterButtons.forEach((b) => {
        b.classList.remove("is-active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("is-active");
      btn.setAttribute("aria-selected", "true");

      expCards.forEach((card) => {
        const category = card.getAttribute("data-category");
        const shouldShow = filter === "all" || category === filter;
        card.classList.toggle("is-hidden", !shouldShow);
      });

      if (typeof window.ScrollTrigger !== "undefined") {
        window.ScrollTrigger.refresh();
      }
    });
  });

  // Copy Email Button
  const copyEmailBtn = document.getElementById("copyEmailBtn");
  copyEmailBtn?.addEventListener("click", async () => {
    const email = copyEmailBtn.getAttribute("data-email");
    if (!email) return;

    try {
      await navigator.clipboard.writeText(email);
      showToast(`Copied ${email} to clipboard!`);
    } catch {
      window.location.href = `mailto:${email}`;
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initLenis();
  initSmoothAnchors();
  initGSAPWordReveals();
  initMotionCards();
  initProjects();
  initUIControls();
});
