(() => {
  const insertCmsTemplate = (templateId, slotId) => {
    const template = document.getElementById(templateId);
    const slot = document.getElementById(slotId);

    if (!template || !slot) {
      return;
    }

    slot.insertAdjacentHTML('beforebegin', template.innerHTML);
    slot.remove();
  };

  insertCmsTemplate('cms-template-filters', 'cms-article-filter-slot');
  insertCmsTemplate('cms-template-article-cards', 'cms-article-card-slot');
  insertCmsTemplate('cms-template-article-details', 'cms-article-detail-slot');
  insertCmsTemplate('cms-template-blog-home', 'cms-blog-home-slot');
  insertCmsTemplate('cms-template-blog-archive', 'cms-article-archive-slot');
  insertCmsTemplate('cms-template-article-newsletter', 'cms-article-newsletter-slot');
  insertCmsTemplate('cms-template-featured-cards', 'cms-featured-card-slot');
  insertCmsTemplate('cms-template-landing-profile', 'cms-landing-profile-slot');
  insertCmsTemplate('cms-template-landing-product', 'cms-product-slot');

  const cmsArticleCount = Number(document.getElementById('cms-template-count')?.content.textContent);
  if (Number.isInteger(cmsArticleCount) && cmsArticleCount >= 0) {
    document.querySelectorAll('[data-cms-article-count]').forEach((element) => {
      element.textContent = String(cmsArticleCount);
    });
  }

  const pathname = window.location.pathname.toLowerCase();
  const currentPage = pathname.endsWith('/articulos.html')
    ? 'articulos'
    : pathname.endsWith('/sobre-mi.html')
      ? 'sobre-mi'
      : pathname.endsWith('/producto.html')
        ? 'producto'
        : 'inicio';
  const currentLink = document.querySelector(`[data-page="${currentPage}"]`);

  if (currentLink) {
    currentLink.setAttribute('aria-current', 'page');
  }

  const menuButton = document.querySelector('.menu-toggle');
  const navigation = document.querySelector('.primary-nav');
  const mobileMenuQuery = window.matchMedia('(max-width: 760px)');
  let mobileMenuOpen = !mobileMenuQuery.matches;

  const updateNavigation = () => {
    if (!menuButton || !navigation) {
      return;
    }

    navigation.hidden = !mobileMenuOpen;
    menuButton.setAttribute('aria-expanded', String(mobileMenuOpen));
    menuButton.setAttribute('aria-label', mobileMenuOpen ? 'Ocultar navegación' : 'Mostrar navegación');
  };

  if (menuButton && navigation) {
    updateNavigation();

    menuButton.addEventListener('click', () => {
      mobileMenuOpen = !mobileMenuOpen;
      updateNavigation();
    });

    navigation.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        if (mobileMenuQuery.matches) {
          mobileMenuOpen = false;
          updateNavigation();
        }
      });
    });

    mobileMenuQuery.addEventListener('change', () => {
      mobileMenuOpen = !mobileMenuQuery.matches;
      updateNavigation();
    });
  }

  const searchForm = document.querySelector('.search-box');
  const searchInput = searchForm?.querySelector('input[type="search"]');
  const articleCards = [...document.querySelectorAll('.articles-page .searchable-card')];
  const filterButtons = document.querySelectorAll('.articles-page .filter-pill');
  const searchEmpty = document.querySelector('.articles-page .search-empty');
  const articleList = document.querySelector('.articles-page .article-list');
  const filterList = document.querySelector('.articles-page .filter-list');
  const archiveHeader = document.querySelector('.articles-page .archive-header');
  const articleDetails = document.querySelector('.articles-page .article-detail-view');
  const articleContent = document.querySelector('.articles-page .articles-inner');
  const newsletter = document.querySelector('.articles-page .archive-newsletter');
  const detailArticles = document.querySelectorAll('.articles-page .article-detail');
  const searchParams = new URLSearchParams(window.location.search);
  let searchQuery = (searchParams.get('q') || '').trim().toLocaleLowerCase('es');
  let activeFilter = searchParams.get('category') || 'all';
  const normalizeCategory = (value) =>
    String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[-_]+/g, ' ')
      .toLocaleLowerCase('es')
      .trim()
      .replace(/\s+/g, ' ');

  const updateSearchResults = () => {
    let visibleCount = 0;

    articleCards.forEach((card) => {
      const title = card.querySelector('h2')?.textContent || '';
      const category = card.querySelector('.category-label')?.textContent || '';
      const description = card.querySelector('.article-body > p')?.textContent || '';
      const searchableText = `${title} ${category} ${description}`.toLocaleLowerCase('es');
      const matchesCategory =
        activeFilter === 'all' || normalizeCategory(card.dataset.category || category) === normalizeCategory(activeFilter);
      const matchesSearch = !searchQuery || searchableText.includes(searchQuery);

      card.hidden = !matchesCategory || !matchesSearch;

      if (!card.hidden) {
        visibleCount += 1;
      }
    });

    if (searchEmpty) {
      searchEmpty.hidden = visibleCount > 0;
    }
  };

  const syncSearchUrl = () => {
    const url = new URL(window.location.href);

    if (searchQuery) {
      url.searchParams.set('q', searchQuery);
    } else {
      url.searchParams.delete('q');
    }

    if (activeFilter !== 'all') {
      url.searchParams.set('category', activeFilter);
    } else {
      url.searchParams.delete('category');
    }

    window.history.replaceState(null, '', url);
  };

  if (activeFilter !== 'all' && ![...filterButtons].some((button) => normalizeCategory(button.dataset.filter) === normalizeCategory(activeFilter))) {
    activeFilter = 'all';
  }
  filterButtons.forEach((button) => {
    const selected = normalizeCategory(button.dataset.filter) === normalizeCategory(activeFilter);
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });

  if (searchInput && searchQuery) {
    searchInput.value = searchParams.get('q');
  }

  if (searchInput && articleCards.length) {
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value.trim().toLocaleLowerCase('es');
      updateSearchResults();
      syncSearchUrl();
    });
  }

  if (searchForm && articleCards.length) {
    searchForm.addEventListener('submit', (event) => {
      event.preventDefault();
      searchQuery = (searchInput?.value || '').trim().toLocaleLowerCase('es');
      updateSearchResults();
      syncSearchUrl();
    });
  }

  filterButtons.forEach((button) => {
    button.addEventListener('click', () => {
      activeFilter = button.dataset.filter || 'all';
      filterButtons.forEach((pill) => {
        const selected = pill === button;
        pill.classList.toggle('active', selected);
        pill.setAttribute('aria-pressed', String(selected));
      });
      updateSearchResults();
      syncSearchUrl();
    });
  });

  if (articleCards.length) {
    updateSearchResults();
  }

  const updateArticleView = () => {
    if (!articleDetails || !articleList || !filterList || !archiveHeader) {
      return;
    }

    const selectedDetail = document.getElementById(window.location.hash.slice(1));
    const isDetail = selectedDetail?.classList.contains('article-detail');

    articleDetails.hidden = !isDetail;
    articleList.hidden = Boolean(isDetail);
    filterList.hidden = Boolean(isDetail);
    archiveHeader.hidden = Boolean(isDetail);
    if (newsletter) newsletter.hidden = Boolean(isDetail);

    detailArticles.forEach((detail) => {
      detail.hidden = detail !== selectedDetail;
    });

    if (isDetail) {
      const sourceCard = document.getElementById(selectedDetail.dataset.sourceCard);
      const imageSlot = selectedDetail.querySelector('.detail-image');
      const articleImage = sourceCard?.querySelector('.article-visual');

      if (imageSlot && articleImage && !imageSlot.firstElementChild) {
        imageSlot.append(articleImage.cloneNode(true));
      }

      document.title = selectedDetail.dataset.seoTitle || selectedDetail.querySelector('h1')?.textContent || document.title;
      const description = selectedDetail.dataset.seoDescription || '';
      const image = selectedDetail.dataset.seoImage || '';
      const descriptionMeta = document.querySelector('meta[name="description"]');
      if (descriptionMeta && description) descriptionMeta.setAttribute('content', description);
      const ogTitle = document.querySelector('meta[property="og:title"]');
      if (ogTitle) ogTitle.setAttribute('content', document.title);
      const ogDescription = document.querySelector('meta[property="og:description"]');
      if (ogDescription && description) ogDescription.setAttribute('content', description);
      const ogImage = document.querySelector('meta[property="og:image"]');
      if (ogImage && image) ogImage.setAttribute('content', image);

      requestAnimationFrame(() => selectedDetail.scrollIntoView({ block: 'start' }));
    } else {
      document.title = initialDocumentTitle;
      const descriptionMeta = document.querySelector('meta[name="description"]');
      if (descriptionMeta && initialDescription) descriptionMeta.setAttribute('content', initialDescription);
      const ogTitle = document.querySelector('meta[property="og:title"]');
      if (ogTitle && initialOgTitle) ogTitle.setAttribute('content', initialOgTitle);
      const ogDescription = document.querySelector('meta[property="og:description"]');
      if (ogDescription && initialOgDescription) ogDescription.setAttribute('content', initialOgDescription);
      const ogImage = document.querySelector('meta[property="og:image"]');
      if (ogImage && initialOgImage) ogImage.setAttribute('content', initialOgImage);
      requestAnimationFrame(() => archiveHeader.scrollIntoView({ block: 'start' }));
    }
  };

  const initialDocumentTitle = document.title;
  const initialDescription = document.querySelector('meta[name="description"]')?.getAttribute('content') || '';
  const initialOgTitle = document.querySelector('meta[property="og:title"]')?.getAttribute('content') || '';
  const initialOgDescription = document.querySelector('meta[property="og:description"]')?.getAttribute('content') || '';
  const initialOgImage = document.querySelector('meta[property="og:image"]')?.getAttribute('content') || '';

  if (articleDetails && articleContent) {
    window.addEventListener('hashchange', updateArticleView);
    window.addEventListener('popstate', updateArticleView);
    articleContent.addEventListener('click', (event) => {
      if (!(event.target instanceof Element)) {
        return;
      }

      const link = event.target.closest('a.read-link, a.detail-back');

      if (!link) {
        return;
      }

      event.preventDefault();
      const destination = new URL(link.getAttribute('href'), window.location.href);
      window.history.pushState(null, '', destination);
      updateArticleView();
    });
    updateArticleView();
  }

  document.querySelectorAll('.bookmark-button').forEach((button) => {
    button.addEventListener('click', () => {
      const saved = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(saved));
      button.setAttribute('aria-label', saved ? 'Artículo guardado' : 'Guardar artículo');
    });
  });

})();
