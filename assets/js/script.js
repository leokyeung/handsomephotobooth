(() => {
    const galleryTabs = document.querySelectorAll(".gallery-tabs > .tab");
    galleryTabs.forEach((tab) => {
        tab.addEventListener("click", () => {
            galleryTabs.forEach((button) => {
                const selected = button === tab;
                button.setAttribute("aria-pressed", String(selected));
                const gallery = document.getElementById(button.getAttribute("aria-controls"));
                gallery.classList.toggle("active", selected);
            });
        });
    });
    let eventSlider = new Swiper(".event-slider", {
        slidesPerView: 1,
        spaceBetween: 130,
        loop: !0,
        autoplay: {
            delay: 2500,
            disableOnInteraction: !1,
        },
        navigation: {
            nextEl: ".next-event",
            prevEl: ".prev-event",
        },
        pagination: {
            el: ".event-slider-pagination",
            clickable: !0,
        },
    });
        const aboutLink = document.getElementById("scrollToAbout");
        if (aboutLink) {
            aboutLink.addEventListener("click", function(event) {
        event.preventDefault();
        var aboutSection = document.getElementById("about");
        var offset = 50; // Adjust this value to control the offset
        var scrollPosition = aboutSection.offsetTop - offset;
        window.scrollTo({
          top: scrollPosition,
          behavior: "smooth"
        });
      });
        }

    const reviews = document.querySelector(".client-reviews");
    if (reviews) {
        const stories = [...reviews.querySelectorAll(".client-story")];
        const [previous, next] = reviews.querySelectorAll(".client-controls button");
        const dots = reviews.querySelector(".client-dots");
        const status = reviews.querySelector(".client-status");
        let current = 0;

        function expand(story, open) {
            const button = story.querySelector("button");
            story.querySelector(".client-full").hidden = !open;
            story.querySelector(".client-excerpt").hidden = open;
            button.setAttribute("aria-expanded", String(open));
            button.querySelector("span").textContent = open ? "Show Less" : "Read Full Review";
        }

        function show(index) {
            const story = stories[index];
            stories[current].hidden = true;
            dots.children[current].classList.remove("active");
            current = index;
            expand(story, false);
            story.hidden = false;
            dots.children[current].classList.add("active");
            const name = story.querySelector("figcaption").textContent.trim();
            status.textContent = `Review ${index + 1} of ${stories.length} by ${name}`;
        }

        function move(step) {
            const focused = stories[current].querySelector("button");
            const keepFocus = focused === document.activeElement;
            show((current + step + stories.length) % stories.length);
            if (keepFocus) stories[current].querySelector("button").focus({ preventScroll: true });
            revealStory();
        }

        // Keep the review visible after a long quote collapses above the viewport.
        function revealStory() {
            const story = stories[current];
            if (story.getBoundingClientRect().top < 0) {
                story.scrollIntoView({ block: "start" });
            }
        }

        stories.forEach((story, index) => {
            dots.append(document.createElement("span"));
            story.hidden = index !== 0;
            const button = story.querySelector("button");
            button.addEventListener("click", () => {
                const open = button.getAttribute("aria-expanded") !== "true";
                expand(story, open);
                if (!open) revealStory();
            });
        });
        show(0);
        reviews.classList.add("is-ready");
        previous.addEventListener("click", () => move(-1));
        next.addEventListener("click", () => move(1));
        reviews.addEventListener("keydown", (event) => {
            if (event.altKey || event.metaKey || event.ctrlKey) return;
            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                event.preventDefault();
                move(event.key === "ArrowLeft" ? -1 : 1);
            }
        });

        let start = null;
        reviews.addEventListener("touchstart", (event) => {
            start = event.touches.length === 1 ? event.touches[0] : null;
        }, { passive: true });
        reviews.addEventListener("touchend", (event) => {
            if (!start) return;
            const dx = event.changedTouches[0].clientX - start.clientX;
            const dy = event.changedTouches[0].clientY - start.clientY;
            start = null;
            if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.6) {
                move(dx < 0 ? 1 : -1);
            }
        }, { passive: true });
        reviews.addEventListener("touchcancel", () => { start = null; });
    }

    // Typing effect for hero subtitle
    const typingText = document.getElementById('typing-text');
    const textToType = "Studio Quality Photos, 70+ Fun Props, and Expert Attendant for unforgettable moments";
    let charIndex = 0;
    
    function typeText() {
        if (charIndex < textToType.length) {
            typingText.textContent += textToType.charAt(charIndex);
            charIndex++;
            setTimeout(typeText, 50); // Adjust speed here (milliseconds between characters)
        } else {
            // Remove cursor when typing is complete
            typingText.classList.remove('typing-cursor');
        }
    }
    
    // Start typing effect when page loads
    window.addEventListener('load', () => {
        if (!typingText) return;
        typingText.classList.add('typing-cursor');
        setTimeout(typeText, 1000); // Delay before starting typing
    });

    // FAQ Functionality
    const faqQuestions = document.querySelectorAll('.faq-question');
    
    faqQuestions.forEach((question) => {
        question.addEventListener('click', () => {
            const faqItem = question.parentElement;
            const isActive = faqItem.classList.contains('active');
            
            // Close all other FAQ items
            document.querySelectorAll('.faq-item').forEach((item) => {
                item.classList.remove('active');
            });
            
            // Toggle current FAQ item
            if (!isActive) {
                faqItem.classList.add('active');
            }
        });
    });
     
    // Slow down video playback speed
    const boothVideo = document.getElementById('myVideo');
    if (boothVideo) {
        boothVideo.playbackRate = 0.8;
    }
     
})();




