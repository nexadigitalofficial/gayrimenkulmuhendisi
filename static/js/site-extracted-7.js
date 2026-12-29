(function initMorphingDynamicIslandNavbar() {
      const island = document.getElementById('nxaIslandNav');
      const islandWrapper = document.getElementById('navbar');
      const topBar = document.getElementById('topBar');
      if (!island || !islandWrapper) return;

      let isExpanded = false;
      let closeTimer = null;

      function openIsland() {
        clearTimeout(closeTimer);
        if (!isExpanded && window.innerWidth > 992) {
          isExpanded = true;
          island.classList.add('is-expanded');
        }
      }

      function scheduleClose(delay = 180) {
        clearTimeout(closeTimer);
        closeTimer = setTimeout(() => {
          if (isExpanded) {
            isExpanded = false;
            island.classList.remove('is-expanded');
          }
        }, delay);
      }

      // 1. Mouse Enter / Hover onto Island opens it
      island.addEventListener('mouseenter', () => {
        openIsland();
      });

      // 2. Pure Y-Axis Bounding Box Exit Detection
      // Moving left and right between links MUST NEVER close the navbar.
      // ONLY exiting along the Y axis (moving above top edge or below bottom edge) triggers collapse.
      window.addEventListener('mousemove', (e) => {
        if (!isExpanded) return;

        const rect = island.getBoundingClientRect();
        // Check ONLY Y-axis: cursor moved above rect.top or below rect.bottom
        const isAboveNavbar = e.clientY < (rect.top - 6);
        const isBelowNavbar = e.clientY > (rect.bottom + 12);

        if (isAboveNavbar || isBelowNavbar) {
          // Cursor left vertically outside the rectangle
          scheduleClose(140);
        } else {
          // Cursor is within the horizontal rectangle band! Cancel any pending close
          clearTimeout(closeTimer);
        }
      });

      // 3. Click on any nav item scrolls and closes navbar smoothly
      const allNavLinks = island.querySelectorAll('.nxa-nav-item, .nxa-nav-terminal-btn');
      allNavLinks.forEach(link => {
        link.addEventListener('click', () => {
          scheduleClose(0); // Close immediately on link click
        });
      });

      // 4. Scroll Handler for Smooth Top Docking
      const floatingCta = document.getElementById('floatingCta');
      function updateFloatingCtaVisibility() {
        if (!floatingCta) return;
        // Show only when scrolled past Hero section (> 380px) and on desktop/tablet
        if (window.scrollY > 380 && window.innerWidth > 768) {
          floatingCta.classList.add('is-visible');
        } else {
          floatingCta.classList.remove('is-visible');
        }
      }

      window.addEventListener('scroll', () => {
        const scrolled = window.scrollY > 40;
        if (scrolled) {
          islandWrapper.classList.add('scrolled');
          if (topBar) topBar.style.transform = 'translateY(-100%)';
        } else {
          islandWrapper.classList.remove('scrolled');
          if (topBar) topBar.style.transform = 'translateY(0)';
        }
        updateFloatingCtaVisibility();
      }, { passive: true });

      window.addEventListener('resize', updateFloatingCtaVisibility, { passive: true });
      updateFloatingCtaVisibility();

      // 5. Mobile Click Toggle for Compact Mode
      const collapsedBar = document.getElementById('nxaIslandCollapsed');
      if (collapsedBar) {
        collapsedBar.addEventListener('click', (e) => {
          if (window.innerWidth <= 992) {
            if (e.target.closest('#mobileToggle')) return;
            toggleMobileMenu(e);
          } else {
            openIsland();
          }
        });
      }
    })();
