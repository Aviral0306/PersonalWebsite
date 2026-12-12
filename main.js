
const galleries = document.querySelectorAll(".media-gallery");
const projectGrid = document.querySelector(".project-grid");
const desktopLayout = window.matchMedia("(min-width: 901px)");

const galleryRatios = new Map();

galleries.forEach(gallery => {
    galleryRatios.set(gallery, 4 / 3);
    gallery.style.flexShrink = "0";
});

function updateProjectGrid() {
    if (!projectGrid) return;

    if (!desktopLayout.matches) {
        projectGrid.style.gridTemplateColumns = "";
        return;
    }

    const columns = Array.from(galleries).map(gallery => {
        const ratio = galleryRatios.get(gallery) || 4 / 3;

        return `minmax(220px, ${Math.pow(ratio, 0.4)}fr)`;
    });

    projectGrid.style.gridTemplateColumns = columns.join(" ");
}

galleries.forEach(gallery => {
    const slides = Array.from(
        gallery.querySelectorAll(".media-slide")
    );

    const prevButton = gallery.querySelector(".prev");
    const nextButton = gallery.querySelector(".next");
    const dotsContainer = gallery.querySelector(".gallery-dots");
    const counter = gallery.querySelector(".gallery-counter");
    const placeholder = gallery.querySelector(".gallery-placeholder");

    const failedSlides = new Set();

    let currentIndex = 0;

    function getAvailableSlides() {
        return slides.filter(slide => !failedSlides.has(slide));
    }

    function resizeGallery(slide) {
        if (!slide.classList.contains("active")) return;

        let width = 0;
        let height = 0;

        if (slide.tagName === "IMG") {
            width = slide.naturalWidth;
            height = slide.naturalHeight;
        }

        if (slide.tagName === "VIDEO") {
            width = slide.videoWidth;
            height = slide.videoHeight;
        }

        if (width > 0 && height > 0) {
            const ratio = width / height;

            gallery.style.aspectRatio = `${width} / ${height}`;

            galleryRatios.set(gallery, ratio);

            updateProjectGrid();
        }
    }

    function showSlide(index) {
        const availableSlides = getAvailableSlides();
        const total = availableSlides.length;

        slides.forEach(slide => {
            slide.classList.remove("active");

            if (slide.tagName === "VIDEO") {
                slide.pause();
            }
        });

        gallery.classList.remove("showing-video");
        dotsContainer.innerHTML = "";

        if (total === 0) {
            placeholder.hidden = false;
            prevButton.hidden = true;
            nextButton.hidden = true;
            dotsContainer.hidden = true;
            counter.hidden = true;

            gallery.style.aspectRatio = "4 / 3";
            galleryRatios.set(gallery, 4 / 3);

            updateProjectGrid();

            return;
        }

        placeholder.hidden = true;

        currentIndex = ((index % total) + total) % total;

        const activeSlide = availableSlides[currentIndex];

        activeSlide.classList.add("active");

        resizeGallery(activeSlide);

        if (activeSlide.tagName === "VIDEO") {
            gallery.classList.add("showing-video");

            activeSlide.muted = true;
            activeSlide.loop = true;
            activeSlide.controls = false;
            activeSlide.playsInline = true;

            activeSlide.play().catch(() => {});
        }

        prevButton.hidden = total <= 1;
        nextButton.hidden = total <= 1;
        dotsContainer.hidden = total <= 1;
        counter.hidden = total <= 1;

        counter.textContent = `${currentIndex + 1} / ${total}`;

        availableSlides.forEach((slide, i) => {
            const dot = document.createElement("button");

            dot.classList.add("gallery-dot");

            dot.setAttribute(
                "aria-label",
                `View media ${i + 1}`
            );

            if (i === currentIndex) {
                dot.classList.add("active");
                dot.setAttribute("aria-current", "true");
            }

            dot.addEventListener("click", () => {
                showSlide(i);
            });

            dotsContainer.appendChild(dot);
        });
    }

    function removeSlide(slide) {
        if (failedSlides.has(slide)) return;

        const availableSlides = getAvailableSlides();
        const activeSlide = availableSlides[currentIndex];

        failedSlides.add(slide);

        const remaining = getAvailableSlides();
        const newIndex = remaining.indexOf(activeSlide);

        showSlide(newIndex >= 0 ? newIndex : 0);
    }

    slides.forEach(slide => {
        if (slide.tagName === "IMG") {
            slide.addEventListener("load", () => {
                resizeGallery(slide);
            });

            slide.addEventListener("error", () => {
                removeSlide(slide);
            });

            if (slide.complete && slide.naturalWidth === 0) {
                failedSlides.add(slide);
            }
        }

        if (slide.tagName === "VIDEO") {
            slide.muted = true;
            slide.loop = true;
            slide.controls = false;
            slide.autoplay = false;
            slide.playsInline = true;

            slide.addEventListener("loadedmetadata", () => {
                resizeGallery(slide);
            });

            slide.addEventListener("resize", () => {
                resizeGallery(slide);
            });

            slide.addEventListener("error", () => {
                removeSlide(slide);
            });

            if (slide.error) {
                failedSlides.add(slide);
            }
        }
    });

    prevButton.addEventListener("click", () => {
        showSlide(currentIndex - 1);
    });

    nextButton.addEventListener("click", () => {
        showSlide(currentIndex + 1);
    });

    showSlide(0);
});

window.addEventListener("resize", updateProjectGrid);

updateProjectGrid();

if (typeof observer !== "undefined") {
    galleries.forEach(gallery => {
        observer.observe(gallery);
    });
}

const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
).matches;

const animatedElements = document.querySelectorAll(
    ".section-heading, .section-description, " +
    ".about-content, .project-card, .activity"
);

if (!prefersReducedMotion && "IntersectionObserver" in window) {
    animatedElements.forEach(element => {
        element.classList.add("reveal");
    });

    document.querySelectorAll(
        ".project-grid, .activity-grid"
    ).forEach(grid => {
        Array.from(grid.children).forEach((card, index) => {
            card.style.setProperty(
                "--delay",
                `${(index % 3) * 120}ms`
            );
        });
    });

    const revealObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add("visible");
                revealObserver.unobserve(entry.target);
            }
        });
    }, {
        threshold: 0.1
    });

    animatedElements.forEach(element => {
        revealObserver.observe(element);
    });
}
