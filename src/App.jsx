import { useState, useEffect, useRef } from 'react'

import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from 'firebase/auth'

import {
  collection,
  onSnapshot,
  doc,
  writeBatch,
  addDoc,
  updateDoc,
  serverTimestamp
} from 'firebase/firestore'

import { auth, db } from './firebase'
import Navbar from './components/Navbar'
import AdminPanel from './admin/AdminPanel.jsx'

import mobileImg from './assets/mobile.jpg'
import laptopImg from './assets/laptop.jpg'
import keyboardImg from './assets/keyboard.jpg'

import './App.css'

// Admin UID
const ADMIN_UID = 'tN378uxT9ET4iViRuzz2JLlKDBA2'

// Initial Categories
const initialCategories = [
  'Electronics',
  'Home Appliances',
  'Fashion & Clothing',
  'Home & Kitchen',
  'Computer & Accessories',
  'Beauty & Personal Care',
  'Sports & Fitness',
  'Stationery & Office'
]

// Initial Products
const initialProducts = [
  {
    id: 1,
    name: 'Laptop',
    price: 80000,
    category: 'Electronics',
    brand: 'Lenovo',
    description: 'A reliable laptop for work, study and everyday tasks.',
    image: laptopImg
  },
  {
    id: 2,
    name: 'Mobile',
    price: 50000,
    category: 'Electronics',
    brand: 'Infinix',
    description: 'A modern smartphone for daily use.',
    image: mobileImg
  },
  {
    id: 3,
    name: 'Keyboard',
    price: 3000,
    category: 'Computer & Accessories',
    brand: 'Dell',
    description: 'A comfortable keyboard for everyday use.',
    image: keyboardImg
  }
]

// Create a safe Firestore document ID for categories
const getCategoryId = (category) =>
  `category-${encodeURIComponent(category)}`

function App() {
  const [currentPage, setCurrentPage] = useState(() =>
    window.location.hash === '#/admin' ? 'admin' : 'home'
  )

  // Authentication
  const [currentUser, setCurrentUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)

  // Products
  const [products, setProducts] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem('allInOneProducts')
      )

      return Array.isArray(saved) ? saved : initialProducts
    } catch {
      return initialProducts
    }
  })

  // Categories
  const [categories, setCategories] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem('allInOneCategories')
      )

      return Array.isArray(saved) ? saved : initialCategories
    } catch {
      return initialCategories
    }
  })

  // Firestore synchronization
  const [productsReady, setProductsReady] = useState(false)
  const [categoriesReady, setCategoriesReady] = useState(false)
  const [ordersLoading, setOrdersLoading] = useState(true)
  const [orders, setOrders] = useState([])

  const lastProductsSignature = useRef(null)
  const lastCategoriesSignature = useRef(null)
  const productDocumentIds = useRef([])
  const categoryDocumentIds = useRef([])

  // Cart
  const [cart, setCart] = useState([])
  const [showCart, setShowCart] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState(null)

  // Order Modal
  const [showOrderModal, setShowOrderModal] = useState(false)
  const [orderItems, setOrderItems] = useState([])
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [customerLocation, setCustomerLocation] = useState('')
  const [orderSubmitting, setOrderSubmitting] = useState(false)

  // Firebase Authentication Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user)
      setAuthLoading(false)
    })

    return () => unsubscribe()
  }, [])

  // Admin Login
  const handleAdminLogin = async (event) => {
    event.preventDefault()
    setLoginError('')

    if (!loginEmail.trim() || !loginPassword) {
      setLoginError('Please enter your email and password.')
      return
    }

    setLoginLoading(true)

    try {
      const credential = await signInWithEmailAndPassword(
        auth,
        loginEmail.trim(),
        loginPassword
      )

      if (credential.user.uid !== ADMIN_UID) {
        await signOut(auth)
        setLoginError(
          'Access denied. This account is not an authorized admin.'
        )
        return
      }

      setLoginPassword('')
      setLoginEmail('')
    } catch (error) {
      console.error('Admin login error:', error)

      if (
        error.code === 'auth/invalid-credential' ||
        error.code === 'auth/wrong-password' ||
        error.code === 'auth/user-not-found'
      ) {
        setLoginError('Incorrect email or password.')
      } else if (error.code === 'auth/too-many-requests') {
        setLoginError('Too many attempts. Please try again later.')
      } else {
        setLoginError('Login failed. Please try again.')
      }
    } finally {
      setLoginLoading(false)
    }
  }

  // Admin Logout
  const handleAdminLogout = async () => {
    try {
      await signOut(auth)
      setCurrentPage('home')
      setLoginError('')
      setLoginPassword('')

      if (window.location.hash === '#/admin') {
        window.history.replaceState(
          null,
          '',
          window.location.pathname + window.location.search
        )
      }

      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (error) {
      console.error('Logout error:', error)
      alert('Logout failed. Please try again.')
    }
  }

  // Load Products from Firestore
  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'products'),
      async (snapshot) => {
        try {
          if (snapshot.empty) {
            let savedProducts = initialProducts

            try {
              const saved = JSON.parse(
                localStorage.getItem('allInOneProducts')
              )

              if (Array.isArray(saved) && saved.length > 0) {
                savedProducts = saved
              }
            } catch {
              // Use initial products
            }

            const batch = writeBatch(db)

            savedProducts.forEach((product) => {
              const productId = String(product.id)
              const productRef = doc(db, 'products', productId)

              batch.set(productRef, {
                ...product,
                id: product.id ?? productId
              })
            })

            productDocumentIds.current = savedProducts.map(
              (product) => String(product.id)
            )

            lastProductsSignature.current =
              JSON.stringify(savedProducts)

            setProducts(savedProducts)
            setProductsReady(true)

            if (savedProducts.length > 0) {
              await batch.commit()
            }

            return
          }

          const cloudProducts = snapshot.docs.map((item) => ({
            ...item.data(),
            id: item.id
          }))

          productDocumentIds.current = snapshot.docs.map(
            (item) => item.id
          )

          lastProductsSignature.current =
            JSON.stringify(cloudProducts)

          setProducts(cloudProducts)
          setProductsReady(true)

          localStorage.setItem(
            'allInOneProducts',
            JSON.stringify(cloudProducts)
          )
        } catch (error) {
          console.error('Products loading error:', error)
          setProductsReady(true)
        }
      },
      (error) => {
        console.error('Products Firestore error:', error)
        setProductsReady(true)
      }
    )

    return () => unsubscribe()
  }, [])

  // Save Product Changes to Firestore
  useEffect(() => {
    if (!productsReady) return

    const signature = JSON.stringify(products)

    if (signature === lastProductsSignature.current) return

    const saveProducts = async () => {
      try {
        const batch = writeBatch(db)
        const newIds = products.map((product) => String(product.id))

        // Save or update products
        products.forEach((product) => {
          const productId = String(product.id)
          const productRef = doc(db, 'products', productId)

          batch.set(productRef, {
            ...product,
            id: product.id ?? productId
          })
        })

        // Remove deleted products
        productDocumentIds.current.forEach((oldId) => {
          if (!newIds.includes(oldId)) {
            batch.delete(doc(db, 'products', oldId))
          }
        })

        lastProductsSignature.current = signature
        productDocumentIds.current = newIds

        await batch.commit()

        localStorage.setItem(
          'allInOneProducts',
          JSON.stringify(products)
        )
      } catch (error) {
        console.error('Products save error:', error)
        alert('Unable to save products to Firebase.')
      }
    }

    saveProducts()
  }, [products, productsReady])

  // Load Categories from Firestore
  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'categories'),
      async (snapshot) => {
        try {
          if (snapshot.empty) {
            let savedCategories = initialCategories

            try {
              const saved = JSON.parse(
                localStorage.getItem('allInOneCategories')
              )

              if (Array.isArray(saved) && saved.length > 0) {
                savedCategories = saved
              }
            } catch {
              // Use initial categories
            }

            const batch = writeBatch(db)

            savedCategories.forEach((category) => {
              const categoryId = getCategoryId(category)

              batch.set(doc(db, 'categories', categoryId), {
                name: category
              })
            })

            categoryDocumentIds.current =
              savedCategories.map(getCategoryId)

            lastCategoriesSignature.current =
              JSON.stringify(savedCategories)

            setCategories(savedCategories)
            setCategoriesReady(true)

            if (savedCategories.length > 0) {
              await batch.commit()
            }

            return
          }

          const cloudCategories = snapshot.docs
            .map((item) => item.data().name)
            .filter((name) => typeof name === 'string')

          categoryDocumentIds.current = snapshot.docs.map(
            (item) => item.id
          )

          lastCategoriesSignature.current =
            JSON.stringify(cloudCategories)

          setCategories(cloudCategories)
          setCategoriesReady(true)

          localStorage.setItem(
            'allInOneCategories',
            JSON.stringify(cloudCategories)
          )
        } catch (error) {
          console.error('Categories loading error:', error)
          setCategoriesReady(true)
        }
      },
      (error) => {
        console.error('Categories Firestore error:', error)
        setCategoriesReady(true)
      }
    )

    return () => unsubscribe()
  }, [])

  // Save Category Changes to Firestore
  useEffect(() => {
    if (!categoriesReady) return

    const signature = JSON.stringify(categories)

    if (signature === lastCategoriesSignature.current) return

    const saveCategories = async () => {
      try {
        const batch = writeBatch(db)
        const newIds = categories.map(getCategoryId)

        categories.forEach((category) => {
          const categoryId = getCategoryId(category)

          batch.set(doc(db, 'categories', categoryId), {
            name: category
          })
        })

        categoryDocumentIds.current.forEach((oldId) => {
          if (!newIds.includes(oldId)) {
            batch.delete(doc(db, 'categories', oldId))
          }
        })

        lastCategoriesSignature.current = signature
        categoryDocumentIds.current = newIds

        await batch.commit()

        localStorage.setItem(
          'allInOneCategories',
          JSON.stringify(categories)
        )
      } catch (error) {
        console.error('Categories save error:', error)
        alert('Unable to save categories to Firebase.')
      }
    }

    saveCategories()
  }, [categories, categoriesReady])

  // Listen to Orders (Admin Only)
  useEffect(() => {
    if (!currentUser || currentUser.uid !== ADMIN_UID) {
      setOrders([])
      setOrdersLoading(false)
      return
    }

    setOrdersLoading(true)

    const unsubscribe = onSnapshot(
      collection(db, 'orders'),
      (snapshot) => {
        const cloudOrders = snapshot.docs.map((item) => ({
          ...item.data(),
          id: item.id
        }))

        cloudOrders.sort((a, b) => {
          const dateA = a.createdAt?.toMillis
            ? a.createdAt.toMillis()
            : 0

          const dateB = b.createdAt?.toMillis
            ? b.createdAt.toMillis()
            : 0

          return dateB - dateA
        })

        setOrders(cloudOrders)
        setOrdersLoading(false)
      },
      (error) => {
        console.error('Orders loading error:', error)
        setOrdersLoading(false)
      }
    )

    return () => unsubscribe()
  }, [currentUser])

  // Update Order Status
  const handleUpdateOrderStatus = async (orderId, newStatus) => {
    const allowedStatuses = [
      'pending',
      'confirmed',
      'shipped',
      'delivered',
      'cancelled'
    ]

    if (!allowedStatuses.includes(newStatus)) {
      throw new Error('Invalid order status.')
    }

    await updateDoc(doc(db, 'orders', orderId), {
      status: newStatus,
      updatedAt: serverTimestamp()
    })
  }

  // Cart Calculations
  const totalItems = cart.reduce(
    (sum, item) => sum + item.quantity,
    0
  )

  const totalProducts = cart.length

  const totalPrice = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  )

  // Order Calculation
  const orderTotal = orderItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  )

  // Detect Admin URL Changes
  useEffect(() => {
    const handleHashChange = () => {
      setCurrentPage(
        window.location.hash === '#/admin' ? 'admin' : 'home'
      )

      setShowCart(false)
      setShowOrderModal(false)
    }

    window.addEventListener('hashchange', handleHashChange)

    return () => {
      window.removeEventListener('hashchange', handleHashChange)
    }
  }, [])

  // Close Popups with Escape Key
  useEffect(() => {
    if (!showCart && !showOrderModal) return

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setShowCart(false)
        setShowOrderModal(false)
      }
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleEscape)

    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', handleEscape)
    }
  }, [showCart, showOrderModal])

  // Add Product to Cart
  const handleAddToCart = (product) => {
    setCart((previous) => {
      const existing = previous.find(
        (item) => item.id === product.id
      )

      if (existing) {
        return previous.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      }

      return [...previous, { ...product, quantity: 1 }]
    })
  }

  // Increase Quantity
  const handleIncrease = (product) => {
    setCart((previous) =>
      previous.map((item) =>
        item.id === product.id
          ? { ...item, quantity: item.quantity + 1 }
          : item
      )
    )
  }

  // Decrease Quantity
  const handleDecrease = (product) => {
    setCart((previous) =>
      previous
        .map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity - 1 }
            : item
        )
        .filter((item) => item.quantity > 0)
    )
  }

  // Remove Product
  const handleRemove = (product) => {
    setCart((previous) =>
      previous.filter((item) => item.id !== product.id)
    )
  }

  // Clear Cart
  const handleClearCart = () => {
    setCart([])
    setShowCart(false)
  }

  // Buy One Product
  const handleBuyNow = (product) => {
    setOrderItems([
      {
        ...product,
        quantity: product.quantity || 1
      }
    ])

    setShowCart(false)
    setShowOrderModal(true)
  }

  // Buy All Cart Products
  const handleBuyAll = () => {
    if (cart.length === 0) return

    setOrderItems(cart.map((product) => ({ ...product })))
    setShowCart(false)
    setShowOrderModal(true)
  }

  // Close Order Modal
  const handleCloseOrderModal = () => {
    if (orderSubmitting) return

    setShowOrderModal(false)
    setOrderItems([])
  }

  // Submit Order to Firestore and WhatsApp
  const handleSubmitOrder = async (event) => {
    event.preventDefault()

    if (orderItems.length === 0 || orderSubmitting) return

    const cleanName = customerName.trim()
    const cleanLocation = customerLocation.trim()
    const cleanPhone = customerPhone.replace(/[\s()-]/g, '')

    if (!cleanName || !cleanLocation) {
      alert('Please enter your name and complete location.')
      return
    }

    if (!/^\+?\d{10,15}$/.test(cleanPhone)) {
      alert('Please enter a valid contact number.')
      return
    }

    // Open a blank tab during the user click to avoid popup blocking
    const whatsappWindow = window.open('about:blank', '_blank')

    setOrderSubmitting(true)

    try {
      const orderProductDetails = orderItems.map((product) => ({
        productId: String(product.id),
        name: product.name,
        brand: product.brand || '',
        price: Number(product.price),
        quantity: Number(product.quantity),
        itemTotal: Number(product.price) * Number(product.quantity)
      }))

      const totalQuantity = orderItems.reduce(
        (sum, item) => sum + item.quantity,
        0
      )

      const totalAmount = orderItems.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
      )

      // Save customer order in Firestore
      await addDoc(collection(db, 'orders'), {
        customerName: cleanName,
        customerPhone: cleanPhone,
        customerLocation: cleanLocation,
        items: orderProductDetails,
        totalProducts: orderItems.length,
        totalItems: totalQuantity,
        totalAmount,
        status: 'pending',
        createdAt: serverTimestamp()
      })

      const productDetails = orderItems.map((product, index) => {
        return `${index + 1}. ${product.name}
Brand: ${product.brand}
Price: Rs. ${Number(product.price).toLocaleString()}
Quantity: ${product.quantity}
Item Total: Rs. ${(product.price * product.quantity).toLocaleString()}`
      }).join('\n\n')

      const message = `Assalam-o-Alaikum!

I want to place an order from All In One Store.

CUSTOMER DETAILS

Name: ${cleanName}
Contact Number: ${cleanPhone}
Full Location: ${cleanLocation}

ORDER DETAILS

${productDetails}

-------------------------
Total Products: ${orderItems.length}
Total Items: ${totalQuantity}
Grand Total: Rs. ${totalAmount.toLocaleString()}
-------------------------

Please confirm my order.

Thank you!`

      const whatsappURL =
        `https://wa.me/923085360901?text=${encodeURIComponent(message)}`

      if (whatsappWindow) {
        whatsappWindow.location.href = whatsappURL
      } else {
        window.location.href = whatsappURL
      }

      const orderedIds = orderItems.map((item) => item.id)

      setCart((previous) =>
        previous.filter((item) => !orderedIds.includes(item.id))
      )

      setShowOrderModal(false)
      setOrderItems([])
      setCustomerName('')
      setCustomerPhone('')
      setCustomerLocation('')
    } catch (error) {
      console.error('Order submission error:', error)

      if (whatsappWindow) {
        whatsappWindow.close()
      }

      alert(
        'Your order could not be saved. Please try again. If the problem continues, contact the store.'
      )
    } finally {
      setOrderSubmitting(false)
    }
  }

  // Navigate Home
  const openHome = () => {
    setCurrentPage('home')
    setSelectedCategory(null)
    setShowCart(false)

    if (window.location.hash === '#/admin') {
      window.history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search
      )
    }

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Open Category
  const openCategory = (category) => {
    setSelectedCategory(category)
    setCurrentPage('category')
    setShowCart(false)

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Open Store Pages
  const openPage = (page) => {
    setCurrentPage(page)
    setSelectedCategory(null)
    setShowCart(false)

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Product Card
  const renderProductCard = (product) => (
    <article className="product-card" key={product.id}>
      <div className="product-image-box">
        <img src={product.image} alt={product.name} />
      </div>

      <div className="product-info">
        <h3>{product.name}</h3>

        <p className="product-price">
          Rs. {Number(product.price).toLocaleString()}
        </p>

        <p>Brand: {product.brand}</p>
        <p>{product.description}</p>

        <div className="product-actions">
          <button
            type="button"
            onClick={() => handleAddToCart(product)}
          >
            Add To Cart
          </button>

          <button
            type="button"
            className="buy-now-button"
            onClick={() => handleBuyNow(product)}
          >
            Buy Now
          </button>
        </div>
      </div>
    </article>
  )

  // Category Section
  const renderCategorySection = (category) => {
    const categoryProducts = products.filter(
      (product) => product.category === category
    )

    return (
      <section
        className="category-section"
        id={category.toLowerCase().replaceAll(' ', '-').replaceAll('&', 'and')}
        key={category}
      >
        <div className="category-heading">
          <h2>{category}</h2>

          <button
            type="button"
            onClick={() => openCategory(category)}
          >
            View All
          </button>
        </div>

        {categoryProducts.length > 0 ? (
          <div className="products-container">
            {categoryProducts.map(renderProductCard)}
          </div>
        ) : (
          <p className="no-products">Products Coming Soon...</p>
        )}
      </section>
    )
  }

  // Admin Authentication Screen
  if (currentPage === 'admin') {
    if (authLoading) {
      return (
        <div style={loginPageStyle}>
          <div style={loginCardStyle}>
            <h2>Checking Admin Login...</h2>
            <p>Please wait.</p>
          </div>
        </div>
      )
    }

    if (!currentUser || currentUser.uid !== ADMIN_UID) {
      return (
        <div style={loginPageStyle}>
          <form onSubmit={handleAdminLogin} style={loginCardStyle}>
            <h1 style={{ marginBottom: '8px' }}>
              All In One Store
            </h1>

            <h2 style={{ marginBottom: '8px' }}>
              Admin Login
            </h2>

            <p style={{ marginBottom: '24px', color: '#a1a1aa' }}>
              Sign in to access your Admin Panel.
            </p>

            <label style={loginLabelStyle}>Email Address</label>

            <input
              type="email"
              value={loginEmail}
              onChange={(event) => setLoginEmail(event.target.value)}
              placeholder="Enter admin email"
              autoComplete="username"
              required
              style={loginInputStyle}
            />

            <label style={loginLabelStyle}>Password</label>

            <input
              type="password"
              value={loginPassword}
              onChange={(event) => setLoginPassword(event.target.value)}
              placeholder="Enter admin password"
              autoComplete="current-password"
              required
              style={loginInputStyle}
            />

            {loginError && (
              <p style={loginErrorStyle}>{loginError}</p>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              style={loginButtonStyle}
            >
              {loginLoading ? 'Signing In...' : 'Sign In'}
            </button>

            <button
              type="button"
              onClick={openHome}
              style={backButtonStyle}
            >
              Back To Store
            </button>
          </form>
        </div>
      )
    }

    return (
      <AdminPanel
        products={products}
        setProducts={setProducts}
        categories={categories}
        setCategories={setCategories}
        orders={orders}
        onUpdateOrderStatus={handleUpdateOrderStatus}
        dataLoading={ordersLoading}
        onLogout={handleAdminLogout}
      />
    )
  }

  return (
    <>
      <Navbar
        totalItems={totalItems}
        onCartClick={() => setShowCart(true)}
        onHomeClick={openHome}
        onProductsClick={() => openPage('products')}
        onAboutClick={() => openPage('about')}
        onContactClick={() => openPage('contact')}
        categories={categories}
        onCategoryClick={openCategory}
      />

      <main>
        {/* HOME PAGE */}
        {currentPage === 'home' && (
          <>
            <section id="home" className="hero-section">
              <div className="hero-content">
                <h1 className="animated-title">
                  <span>Welcome</span>{' '}
                  <span>To</span>{' '}
                  <span>All</span>{' '}
                  <span>In</span>{' '}
                  <span>One</span>{' '}
                  <span>Store</span>
                </h1>

                <p>
                  Discover quality products at affordable prices
                </p>

                <button
                  type="button"
                  className="shop-button"
                  onClick={() => openPage('products')}
                >
                  Explore Products
                </button>
              </div>
            </section>

            <div className="all-categories">
              {categories.map(renderCategorySection)}
            </div>
          </>
        )}

        {/* ALL PRODUCTS */}
        {currentPage === 'products' && (
          <section className="all-products-page">
            <h1>All Products</h1>

            {categories.map((category) => {
              const categoryProducts = products.filter(
                (product) => product.category === category
              )

              if (categoryProducts.length === 0) return null

              return (
                <section className="category-section" key={category}>
                  <div className="category-heading">
                    <h2>{category}</h2>

                    <button
                      type="button"
                      onClick={() => openCategory(category)}
                    >
                      View All
                    </button>
                  </div>

                  <div className="products-container">
                    {categoryProducts.map(renderProductCard)}
                  </div>
                </section>
              )
            })}

            {products.length === 0 && (
              <p className="no-products">No products available.</p>
            )}
          </section>
        )}

        {/* SINGLE CATEGORY */}
        {currentPage === 'category' && (
          <section className="category-page">
            <h1>{selectedCategory || 'Category'}</h1>

            <div className="products-container">
              {products
                .filter((product) => product.category === selectedCategory)
                .map(renderProductCard)}
            </div>

            {products.filter(
              (product) => product.category === selectedCategory
            ).length === 0 && (
              <p className="no-products">Products Coming Soon...</p>
            )}

            <button
              type="button"
              className="continue-shopping"
              onClick={openHome}
            >
              Back To Home
            </button>
          </section>
        )}

        {/* ABOUT */}
        {currentPage === 'about' && (
          <section className="about-section" id="about">
            <h1>About All In One Store</h1>

            <p>
              Welcome to All In One Store, your destination for
              quality products across multiple categories.
            </p>

            <p>
              We aim to make shopping easy and convenient by
              bringing electronics, home appliances, fashion,
              accessories and everyday essentials together
              in one place.
            </p>
          </section>
        )}

        {/* CONTACT */}
        {currentPage === 'contact' && (
          <section className="contact-section" id="contact">
            <h1>Contact Us</h1>

            <p>
              Have a question about a product or an order?
              Contact us through WhatsApp.
            </p>

            <h3>Phone / WhatsApp</h3>

            <a
              href="https://wa.me/923085360901"
              target="_blank"
              rel="noreferrer"
            >
              03085360901
            </a>
          </section>
        )}
      </main>

      {/* FOOTER */}
      <footer className="site-footer">
        <div className="footer-content">
          <div className="footer-column">
            <h2>All In One Store</h2>
            <p>
              Your one-stop destination for quality products
              at affordable prices.
            </p>
          </div>

          <div className="footer-column">
            <h3>Quick Links</h3>
            <button onClick={openHome}>Home</button>
            <button onClick={() => openPage('products')}>Products</button>
            <button onClick={() => openPage('about')}>About</button>
            <button onClick={() => openPage('contact')}>Contact</button>
          </div>

          <div className="footer-column">
            <h3>Categories</h3>

            {categories.map((category) => (
              <button
                key={category}
                onClick={() => openCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>

          <div className="footer-column">
            <h3>Contact Us</h3>

            <a
              href="https://wa.me/923085360901"
              target="_blank"
              rel="noreferrer"
            >
              WhatsApp: 03085360901
            </a>
          </div>
        </div>

        <div className="footer-bottom">
          <p>© 2026 All In One Store. All Rights Reserved.</p>
        </div>
      </footer>

      {/* SHOPPING CART */}
      {showCart && (
        <div
          className="cart-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowCart(false)
            }
          }}
        >
          <aside
            className="cart-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Shopping Cart"
          >
            <div className="cart-drawer-header">
              <h2>Shopping Cart</h2>

              <button
                type="button"
                className="cart-close-button"
                onClick={() => setShowCart(false)}
                aria-label="Close cart"
              >
                ×
              </button>
            </div>

            {cart.length === 0 ? (
              <p className="empty-cart">Your Cart Is Empty</p>
            ) : (
              <>
                <div className="cart-products">
                  {cart.map((product) => (
                    <div className="cart-product" key={product.id}>
                      <div className="cart-image-box">
                        <img
                          className="cart-product-image"
                          src={product.image}
                          alt={product.name}
                        />
                      </div>

                      <div className="cart-item-details">
                        <div className="cart-controls">
                          <button
                            type="button"
                            className="quantity-button"
                            onClick={() => handleDecrease(product)}
                          >
                            −
                          </button>

                          <span className="cart-quantity">
                            {product.quantity}
                          </span>

                          <button
                            type="button"
                            className="quantity-button"
                            onClick={() => handleIncrease(product)}
                          >
                            +
                          </button>

                          <button
                            type="button"
                            className="remove-button"
                            onClick={() => handleRemove(product)}
                          >
                            Remove
                          </button>
                        </div>

                        <button
                          type="button"
                          className="buy-now-button"
                          onClick={() => handleBuyNow(product)}
                        >
                          Buy This Product
                        </button>

                        <div className="item-total-box">
                          <span>Item Total</span>
                          <strong>
                            Rs. {(product.price * product.quantity).toLocaleString()}
                          </strong>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="cart-summary">
                  <h2>Order Summary</h2>

                  <div className="summary-row">
                    <span>Total Products</span>
                    <strong>{totalProducts}</strong>
                  </div>

                  <div className="summary-row">
                    <span>Total Items</span>
                    <strong>{totalItems}</strong>
                  </div>

                  <div className="summary-grand-total">
                    <span>Grand Total</span>
                    <strong>
                      Rs. {totalPrice.toLocaleString()}
                    </strong>
                  </div>

                  <button
                    type="button"
                    className="buy-all-button"
                    onClick={handleBuyAll}
                  >
                    Buy All Products
                  </button>

                  <button
                    type="button"
                    className="clear-cart-button"
                    onClick={handleClearCart}
                  >
                    Clear Cart
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      )}

      {/* CUSTOMER ORDER MODAL */}
      {showOrderModal && (
        <div
          className="order-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              handleCloseOrderModal()
            }
          }}
        >
          <section
            className="order-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-modal-title"
          >
            <div className="order-modal-header">
              <div>
                <h2 id="order-modal-title">Complete Your Order</h2>
                <p>Enter your details to continue on WhatsApp.</p>
              </div>

              <button
                type="button"
                className="order-modal-close"
                onClick={handleCloseOrderModal}
                disabled={orderSubmitting}
                aria-label="Close order form"
              >
                ×
              </button>
            </div>

            <form className="order-form" onSubmit={handleSubmitOrder}>
              <div className="order-input-group">
                <label htmlFor="customer-name">Customer Name</label>

                <input
                  id="customer-name"
                  type="text"
                  placeholder="Enter your full name"
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                  required
                  maxLength={80}
                  disabled={orderSubmitting}
                />
              </div>

              <div className="order-input-group">
                <label htmlFor="customer-phone">Contact Number</label>

                <input
                  id="customer-phone"
                  type="tel"
                  placeholder="03XXXXXXXXX"
                  value={customerPhone}
                  onChange={(event) => setCustomerPhone(event.target.value)}
                  required
                  maxLength={20}
                  disabled={orderSubmitting}
                />
              </div>

              <div className="order-input-group">
                <label htmlFor="customer-location">Full Location</label>

                <textarea
                  id="customer-location"
                  placeholder="Enter your complete address and location"
                  value={customerLocation}
                  onChange={(event) => setCustomerLocation(event.target.value)}
                  required
                  rows={3}
                  maxLength={300}
                  disabled={orderSubmitting}
                />
              </div>

              <div className="order-preview">
                <h3>Order Details</h3>

                {orderItems.map((product) => (
                  <div
                    className="order-preview-row"
                    key={product.id}
                  >
                    <span>
                      {product.name} × {product.quantity}
                    </span>

                    <strong>
                      Rs. {(product.price * product.quantity).toLocaleString()}
                    </strong>
                  </div>
                ))}

                <div className="order-preview-total">
                  <span>Total Amount</span>
                  <strong>
                    Rs. {orderTotal.toLocaleString()}
                  </strong>
                </div>
              </div>

              <button
                type="submit"
                className="order-submit-button"
                disabled={orderSubmitting}
              >
                {orderSubmitting
                  ? 'Saving Your Order...'
                  : 'Buy Now on WhatsApp'}
              </button>

              <p className="order-modal-note">
                Your order will first be saved, then opened in WhatsApp.
              </p>
            </form>
          </section>
        </div>
      )}
    </>
  )
}

// Admin Login Styles
const loginPageStyle = {
  minHeight: '100vh',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '20px',
  background: '#080d1a',
  color: '#ffffff',
  fontFamily: 'Arial, sans-serif'
}

const loginCardStyle = {
  width: '100%',
  maxWidth: '420px',
  padding: '35px',
  border: '1px solid #d4af37',
  borderRadius: '16px',
  background: '#111827',
  boxShadow: '0 15px 45px rgba(0,0,0,0.35)'
}

const loginLabelStyle = {
  display: 'block',
  marginBottom: '8px',
  color: '#d4af37',
  fontWeight: '600'
}

const loginInputStyle = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '13px',
  marginBottom: '20px',
  border: '1px solid #374151',
  borderRadius: '8px',
  background: '#080d1a',
  color: '#ffffff',
  fontSize: '15px'
}

const loginErrorStyle = {
  color: '#f87171',
  fontSize: '14px',
  marginBottom: '15px'
}

const loginButtonStyle = {
  width: '100%',
  padding: '14px',
  border: 'none',
  borderRadius: '8px',
  background: '#d4af37',
  color: '#080d1a',
  fontWeight: '700',
  fontSize: '16px',
  cursor: 'pointer'
}

const backButtonStyle = {
  width: '100%',
  padding: '12px',
  marginTop: '12px',
  border: '1px solid #475569',
  borderRadius: '8px',
  background: 'transparent',
  color: '#ffffff',
  cursor: 'pointer'
}

export default App