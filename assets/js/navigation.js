(() => {
    const header = document.querySelector("header");
    const hamburger = document.querySelector(".hamburger");
    const navList = document.querySelector(".nav-list");
    window.addEventListener("scroll", () => {
        if (!hamburger.classList.contains("open")) {
            if (window.pageYOffset > 50) {
                header.classList.add("scroll")
            } else {
                header.classList.remove("scroll")
            }
        }
    });
    function setMobileNav(open) {
        header.classList.toggle("open", open);
        hamburger.setAttribute("aria-expanded", String(open));
    }
    hamburger.addEventListener("click", () => setMobileNav(!header.classList.contains("open")));
    navList.addEventListener("click", () => setMobileNav(false));
    header.querySelector(".nav-contact")?.addEventListener("click", () => setMobileNav(false));
    const hero = document.querySelector(".home-hero");
    if (hero) {
        const observer = new IntersectionObserver(([entry]) => {
            header.classList.toggle("past-hero", !entry.isIntersecting);
        });
        observer.observe(hero);
    }
    header.addEventListener("keydown", event => {
        if (event.key === "Escape" && header.classList.contains("open")) {
            setMobileNav(false);
            hamburger.focus();
        }
    });
})();
