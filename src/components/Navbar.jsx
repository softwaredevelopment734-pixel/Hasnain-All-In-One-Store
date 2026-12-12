import { useState, useEffect, useRef } from 'react'

function Navbar({
  totalItems = 0,
  onCartClick,
  onHomeClick,
  onProductsClick,
  onAboutClick,
  onContactClick,
  categories = [],
  onCategoryClick
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [categoriesOpen, setCategoriesOpen] = useState(false)

  const navbarRef = useRef(null)

  const closeAllMenus = () => {
    setMenuOpen(false)
    setCategoriesOpen(false)
  }

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        navbarRef.current &&
        !navbarRef.current.contains(event.target)
      ) {
        closeAllMenus()
      }
    }

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        closeAllMenus()
      }
    }

    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('touchstart', handleOutsideClick)
    document.addEventListener('keydown', handleEscape)

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('touchstart', handleOutsideClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  // Handle navigation
  const handleNavigation = (callback) => {
    closeAllMenus()

    if (callback) {
      callback()
    }
  }

  // Handle category selection
  const handleCategorySelect = (category) => {
    closeAllMenus()

    if (onCategoryClick) {
      onCategoryClick(category)
    }
  }

  // Handle logo keyboard navigation
  const handleLogoKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      handleNavigation(onHomeClick)
    }
  }

  return (
    <header className="main-header" ref={navbarRef}>
      <div className="navbar">

        {/* Website Logo */}
        <h2
          className="logo"
          onClick={() => handleNavigation(onHomeClick)}
          role="button"
          tabIndex={0}
          onKeyDown={handleLogoKeyDown}
          aria-label="All In One Store - Home"
        >
          <span>All</span>
          <span>In</span>
          <span>One</span>
          <span>Store</span>
        </h2>

        {/* Header Right Side Buttons */}
        <div className="header-actions">

          {/* Shopping Cart */}
          <button
            type="button"
            className="cart-icon"
            onClick={() => {
              closeAllMenus()
              onCartClick?.()
            }}
            aria-label={`Open shopping cart. ${totalItems} items`}
          >
            <span className="cart-symbol">🛒</span>

            <span className="cart-count">
              {totalItems}
            </span>
          </button>

          {/* Hamburger Menu */}
          <button
            type="button"
            className="menu-toggle"
            onClick={() => {
              setMenuOpen(prev => !prev)
              setCategoriesOpen(false)
            }}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            aria-controls="main-navigation"
          >
            <span></span>
            <span></span>
            <span></span>
          </button>

        </div>

        {/* Navigation Dropdown */}
        {menuOpen && (
          <nav
            id="main-navigation"
            className="nav-links active"
            aria-label="Main navigation"
          >
            <div className="dropdown-header">
              <h3>Menu</h3>

              <button
                type="button"
                className="dropdown-close"
                onClick={closeAllMenus}
                aria-label="Close navigation menu"
              >
                ×
              </button>
            </div>

            <button
              type="button"
              className="nav-link-button"
              onClick={() => handleNavigation(onHomeClick)}
            >
              Home
            </button>

            <button
              type="button"
              className="nav-link-button"
              onClick={() => handleNavigation(onProductsClick)}
            >
              Products
            </button>

            <button
              type="button"
              className="nav-link-button"
              onClick={() => handleNavigation(onAboutClick)}
            >
              About
            </button>

            <button
              type="button"
              className="nav-link-button"
              onClick={() => handleNavigation(onContactClick)}
            >
              Contact
            </button>
          </nav>
        )}

        {/* Categories Button */}
        <button
          type="button"
          className="categories-toggle"
          onClick={() => {
            setCategoriesOpen(prev => !prev)
            setMenuOpen(false)
          }}
          aria-expanded={categoriesOpen}
          aria-controls="categories-dropdown"
        >
          Categories

          <span className="categories-arrow">
            {categoriesOpen ? '▲' : '▼'}
          </span>
        </button>

        {/* Separate Categories Dropdown */}
        {categoriesOpen && (
          <div
            id="categories-dropdown"
            className="categories-dropdown"
          >
            <div className="dropdown-header">
              <h3>All Categories</h3>

              <button
                type="button"
                className="dropdown-close"
                onClick={closeAllMenus}
                aria-label="Close categories"
              >
                ×
              </button>
            </div>

            <div className="categories-list">
              {categories.map(category => (
                <button
                  type="button"
                  className="category-link"
                  key={category}
                  onClick={() => handleCategorySelect(category)}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>
        )}

      </div>
    </header>
  )
}

export default Navbar