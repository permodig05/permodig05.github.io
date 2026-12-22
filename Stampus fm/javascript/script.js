document.addEventListener('DOMContentLoaded', function() {
    // Hamburgermeny för mobil
    const menuToggle = document.getElementById('menu-toggle');
    const navLinks = document.querySelector('.nav-links');
    
    if (menuToggle) {
        menuToggle.addEventListener('click', function() {
            navLinks.classList.toggle('active');
            // Ändra hamburgermenyn till ett X när den är aktiv
            this.classList.toggle('active');
            
            const bars = this.querySelectorAll('.bar');
            if (this.classList.contains('active')) {
                bars[0].style.transform = 'rotate(-45deg) translate(-5px, 6px)';
                bars[1].style.opacity = '0';
                bars[2].style.transform = 'rotate(45deg) translate(-5px, -6px)';
            } else {
                bars[0].style.transform = 'none';
                bars[1].style.opacity = '1';
                bars[2].style.transform = 'none';
            }
        });
    }
    
    // Bildsida filtreringslogik
    const filterButtons = document.querySelectorAll('.filter-btn');
    const galleryItems = document.querySelectorAll('.gallery-item');
    
    if (filterButtons.length > 0 && galleryItems.length > 0) {
        filterButtons.forEach(button => {
            button.addEventListener('click', function() {
                // Ta bort active-klassen från alla knappar
                filterButtons.forEach(btn => btn.classList.remove('active'));
                // Lägg till active-klass på den klickade knappen
                this.classList.add('active');
                
                const filter = this.getAttribute('data-filter');
                
                galleryItems.forEach(item => {
                    if (filter === 'all') {
                        item.style.display = 'block';
                    } else {
                        if (item.getAttribute('data-category') === filter) {
                            item.style.display = 'block';
                        } else {
                            item.style.display = 'none';
                        }
                    }
                });
            });
        });
    }
    
    // Kontaktformulärhantering
    const contactForm = document.getElementById('contact-form');
    const formSuccess = document.getElementById('form-success');
    const formError = document.getElementById('form-error');
    
    if (contactForm) {
        contactForm.addEventListener('submit', function(e) {
            e.preventDefault();
            
            // Enkel validering
            const name = document.getElementById('name').value;
            const email = document.getElementById('email').value;
            const subject = document.getElementById('subject').value;
            const message = document.getElementById('message').value;
            
            if (!name || !email || !subject || !message) {
                formError.style.display = 'block';
                formSuccess.style.display = 'none';
                return;
            }
            
            // Här skulle du normalt skicka data till servern via AJAX/fetch
            // För nu simulerar vi ett lyckat svar
            setTimeout(() => {
                formSuccess.style.display = 'block';
                formError.style.display = 'none';
                contactForm.reset();
                
                // Dölj framgångsmeddelandet efter 5 sekunder
                setTimeout(() => {
                    formSuccess.style.display = 'none';
                }, 5000);
            }, 1000);
        });
    }
    
    // Logga-animering när sidan laddas
    const logo = document.getElementById('logo');
    if (logo) {
        logo.style.opacity = '0';
        logo.style.transform = 'scale(0.8)';
        logo.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
        
        setTimeout(() => {
            logo.style.opacity = '1';
            logo.style.transform = 'scale(1)';
        }, 300);
    }
    
    // Ladda in bilder med "lazy loading" för bättre prestanda
    const images = document.querySelectorAll('img');
    if ('IntersectionObserver' in window) {
        const imageObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const img = entry.target;
                    const src = img.getAttribute('data-src');
                    if (src) {
                        img.src = src;
                        img.removeAttribute('data-src');
                    }
                    imageObserver.unobserve(img);
                }
            });
        });
        
        images.forEach(img => {
            const src = img.src;
            if (src) {
                img.setAttribute('data-src', src);
                img.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"%3E%3C/svg%3E';
                imageObserver.observe(img);
            }
        });
    }
    
    // Skrolla till toppen av sidan-knapp som visas när användaren skrollar ner
    const createScrollToTopButton = () => {
        const button = document.createElement('button');
        button.innerHTML = '&uarr;';
        button.className = 'scroll-top-button';
        button.style.position = 'fixed';
        button.style.bottom = '20px';
        button.style.right = '20px';
        button.style.padding = '10px 15px';
        button.style.backgroundColor = 'var(--primary)';
        button.style.color = 'white';
        button.style.border = 'none';
        button.style.borderRadius = '50%';
        button.style.cursor = 'pointer';
        button.style.display = 'none';
        button.style.zIndex = '999';
        button.style.boxShadow = '0 2px 5px rgba(0, 0, 0, 0.2)';
        
        button.addEventListener('click', () => {
            window.scrollTo({
                top: 0,
                behavior: 'smooth'
            });
        });
        
        document.body.appendChild(button);
        
        window.addEventListener('scroll', () => {
            if (window.pageYOffset > 300) {
                button.style.display = 'block';
            } else {
                button.style.display = 'none';
            }
        });
    };
    
    createScrollToTopButton();
    
    // YouTube thumbnail klick-funktion för att simulera videolänkning
    const thumbnailContainers = document.querySelectorAll('.thumbnail-container');
    
    thumbnailContainers.forEach(container => {
        const link = container.closest('.youtube-video').querySelector('.watch-button');
        if (link) {
            container.addEventListener('click', () => {
                window.open(link.href, '_blank');
            });
            container.style.cursor = 'pointer';
        }
    });
    
    // Enkel bildkarusell för framtida implementering
    // För att visa bilder i en karusell på huvudsidan
    const createCarousel = (containerId, slideClass) => {
        const container = document.getElementById(containerId);
        if (!container) return;
        
        const slides = container.querySelectorAll(`.${slideClass}`);
        if (slides.length <= 1) return;
        
        let currentSlide = 0;
        
        // Dölj alla slides utom den första
        slides.forEach((slide, index) => {
            if (index !== 0) {
                slide.style.display = 'none';
            }
        });
        
        // Skapa navigeringsknappar
        const prevButton = document.createElement('button');
        prevButton.innerHTML = '&larr;';
        prevButton.className = 'carousel-button prev';
        
        const nextButton = document.createElement('button');
        nextButton.innerHTML = '&rarr;';
        nextButton.className = 'carousel-button next';
        
        // Lägg till navigeringsknappar
        container.appendChild(prevButton);
        container.appendChild(nextButton);
        
        // Styling för knappar
        const buttonStyle = {
            position: 'absolute',
            top: '50%',
            transform: 'translateY(-50%)',
            padding: '10px 15px',
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            color: 'white',
            border: 'none',
            borderRadius: '50%',
            cursor: 'pointer',
            zIndex: '2'
        };
        
        Object.assign(prevButton.style, buttonStyle);
        Object.assign(nextButton.style, buttonStyle);
        prevButton.style.left = '10px';
        nextButton.style.right = '10px';
        
        // Kontrollera relativ position för förälderelement
        if (window.getComputedStyle(container).position === 'static') {
            container.style.position = 'relative';
        }
        
        // Event-lyssnare för knappar
        prevButton.addEventListener('click', () => {
            slides[currentSlide].style.display = 'none';
            currentSlide = (currentSlide - 1 + slides.length) % slides.length;
            slides[currentSlide].style.display = 'block';
        });
        
        nextButton.addEventListener('click', () => {
            slides[currentSlide].style.display = 'none';
            currentSlide = (currentSlide + 1) % slides.length;
            slides[currentSlide].style.display = 'block';
        });
        
        // Automatiskt bildspel (valfritt)
        let autoplay = setInterval(() => {
            nextButton.click();
        }, 5000);
        
        // Pausa automatisk uppspelning vid hovring
        container.addEventListener('mouseenter', () => {
            clearInterval(autoplay);
        });
        
        container.addEventListener('mouseleave', () => {
            autoplay = setInterval(() => {
                nextButton.click();
            }, 5000);
        });
    };
    
    // För framtida implementering av karusell:
    // createCarousel('carousel-container', 'carousel-slide');
});