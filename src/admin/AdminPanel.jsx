import { useState, useEffect, useMemo, Fragment } from "react";
import "./AdminPanel.css";

const LOW_STOCK_LIMIT = 5;

const CLOUD_NAME = "gevi6d9w";
const UPLOAD_PRESET = "all_in_one_products";

function AdminPanel({
  products = [],
  setProducts,
  categories = [],
  setCategories,
  orders = [],
  onUpdateOrderStatus,
  dataLoading = false,
  onLogout
}) {
  const [activePage, setActivePage] = useState("Dashboard");
  const [editingId, setEditingId] = useState(null);
  const [editingCategory, setEditingCategory] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [orderFilter, setOrderFilter] = useState("All");
  const [orderSearch, setOrderSearch] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [expandedOrder, setExpandedOrder] = useState(null);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [updatingOrder, setUpdatingOrder] = useState(null);
  const [salesPeriod, setSalesPeriod] = useState("7days");
  const [formError, setFormError] = useState("");

  const [selectedImageFile, setSelectedImageFile] = useState(null);
  const [selectedImagePreview, setSelectedImagePreview] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    price: "",
    category: "",
    brand: "",
    description: "",
    image: "",
    sku: "",
    stock: "0",
    isAvailable: true
  });

  const defaultSettings = {
    storeName: "All In One Store",
    whatsapp: "03085360901",
    currency: "Rs.",
    storeDescription: "Your one-stop destination for quality products."
  };

  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem("allInOneSettings");
      return saved
        ? { ...defaultSettings, ...JSON.parse(saved) }
        : defaultSettings;
    } catch (error) {
      console.error("Settings loading error:", error);
      return defaultSettings;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("allInOneSettings", JSON.stringify(settings));
    } catch (error) {
      console.error("Settings save error:", error);
    }
  }, [settings]);

  useEffect(() => {
    if (!selectedImageFile) {
      setSelectedImagePreview("");
      return;
    }

    const previewUrl = URL.createObjectURL(selectedImageFile);
    setSelectedImagePreview(previewUrl);

    return () => URL.revokeObjectURL(previewUrl);
  }, [selectedImageFile]);

  const menuItems = [
    { name: "Dashboard", icon: "▦" },
    { name: "Products", icon: "▣" },
    { name: "Add Product", icon: "＋" },
    { name: "Orders", icon: "▤" },
    { name: "Categories", icon: "◈" },
    { name: "Customers", icon: "♙" },
    { name: "Settings", icon: "⚙" }
  ];

  const formatPrice = (price) =>
    Number(price || 0).toLocaleString("en-PK", {
      maximumFractionDigits: 2
    });

  const getProductKey = (product) =>
    product.id ?? product.sku ?? product.name;

  const getOrderTotal = (order) =>
    Number(order.totalAmount ?? order.total ?? 0);

  const getOrderStatus = (order) =>
    String(order.status || "pending").toLowerCase();

  const getCustomerName = (order) =>
    order.customerName || order.name || "Unknown Customer";

  const getCustomerPhone = (order) =>
    String(order.customerPhone || order.phone || "—");

  const getCustomerLocation = (order) =>
    order.customerLocation || order.location || "Not provided";

  const getOrderItems = (order) =>
    Array.isArray(order.items) ? order.items : [];

  const getOrderDate = (order) => {
    if (!order.createdAt) return null;

    try {
      const date = order.createdAt?.toDate
        ? order.createdAt.toDate()
        : new Date(order.createdAt);

      return Number.isNaN(date.getTime()) ? null : date;
    } catch {
      return null;
    }
  };

  const formatDate = (dateValue) => {
    if (!dateValue) return "Date unavailable";

    const date = dateValue instanceof Date
      ? dateValue
      : dateValue?.toDate
        ? dateValue.toDate()
        : new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
      return "Date unavailable";
    }

    return date.toLocaleDateString("en-PK", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
  };

  const formatDateTime = (order) => {
    const date = getOrderDate(order);

    if (!date) return "Date unavailable";

    return date.toLocaleString("en-PK", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  const sortedOrders = useMemo(() => {
    return [...orders].sort((a, b) => {
      const dateA = getOrderDate(a)?.getTime() || 0;
      const dateB = getOrderDate(b)?.getTime() || 0;
      return dateB - dateA;
    });
  }, [orders]);

  const pendingOrders = orders.filter(
    (order) => getOrderStatus(order) === "pending"
  );

  const completedOrders = orders.filter(
    (order) => getOrderStatus(order) === "delivered"
  );

  const deliveredRevenue = completedOrders.reduce(
    (total, order) => total + getOrderTotal(order),
    0
  );

  const lowStockProducts = products.filter((product) => {
    const stock = Number(product.stock);

    return (
      product.stock !== undefined &&
      product.stock !== null &&
      product.stock !== "" &&
      stock <= LOW_STOCK_LIMIT
    );
  });

  const outOfStockProducts = products.filter(
    (product) =>
      product.stock !== undefined &&
      product.stock !== null &&
      product.stock !== "" &&
      Number(product.stock) <= 0
  );

  const salesChartData = useMemo(() => {
    const today = new Date();
    const data = [];

    if (salesPeriod === "12months") {
      for (let i = 11; i >= 0; i--) {
        const month = new Date(
          today.getFullYear(),
          today.getMonth() - i,
          1
        );

        const nextMonth = new Date(
          month.getFullYear(),
          month.getMonth() + 1,
          1
        );

        const amount = completedOrders.reduce((sum, order) => {
          const date = getOrderDate(order);

          return date && date >= month && date < nextMonth
            ? sum + getOrderTotal(order)
            : sum;
        }, 0);

        data.push({
          label: month.toLocaleDateString("en-PK", {
            month: "short"
          }),
          amount
        });
      }
    } else {
      const numberOfDays = salesPeriod === "30days" ? 30 : 7;

      for (let i = numberOfDays - 1; i >= 0; i--) {
        const day = new Date(today);
        day.setHours(0, 0, 0, 0);
        day.setDate(today.getDate() - i);

        const nextDay = new Date(day);
        nextDay.setDate(day.getDate() + 1);

        const amount = completedOrders.reduce((sum, order) => {
          const date = getOrderDate(order);

          return date && date >= day && date < nextDay
            ? sum + getOrderTotal(order)
            : sum;
        }, 0);

        data.push({
          label: numberOfDays === 7
            ? day.toLocaleDateString("en-PK", {
                weekday: "short"
              })
            : day.getDate().toString(),
          amount
        });
      }
    }

    return data;
  }, [completedOrders, salesPeriod]);

  const maxSales = Math.max(
    ...salesChartData.map((day) => day.amount),
    1
  );

  const periodRevenue = salesChartData.reduce(
    (sum, day) => sum + day.amount,
    0
  );

  const bestSellingProducts = useMemo(() => {
    const productMap = new Map();

    completedOrders.forEach((order) => {
      getOrderItems(order).forEach((item) => {
        const name = item.name || item.productName || "Product";
        const key = item.productId || name;

        const existing = productMap.get(key) || {
          name,
          quantity: 0,
          revenue: 0
        };

        existing.quantity += Number(item.quantity || 0);

        existing.revenue += Number(
          item.itemTotal ??
          Number(item.price || 0) * Number(item.quantity || 0)
        );

        productMap.set(key, existing);
      });
    });

    return Array.from(productMap.values())
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);
  }, [completedOrders]);

  const customers = useMemo(() => {
    const customerMap = new Map();

    orders.forEach((order) => {
      const phone = getCustomerPhone(order).trim();
      const name = getCustomerName(order);
      const location = getCustomerLocation(order);

      const key = phone !== "—"
        ? phone
        : `${name}-${location}`;

      if (!customerMap.has(key)) {
        customerMap.set(key, {
          id: key,
          name,
          phone,
          location,
          totalOrders: 0,
          totalSpent: 0,
          orders: [],
          lastOrderDate: null
        });
      }

      const customer = customerMap.get(key);
      customer.totalOrders += 1;
      customer.orders.push(order);

      if (getOrderStatus(order) === "delivered") {
        customer.totalSpent += getOrderTotal(order);
      }

      const date = getOrderDate(order);

      if (
        date &&
        (!customer.lastOrderDate || date > customer.lastOrderDate)
      ) {
        customer.lastOrderDate = date;
      }
    });

    return Array.from(customerMap.values()).sort(
      (a, b) => b.totalOrders - a.totalOrders
    );
  }, [orders]);

  const stats = [
    {
      title: "Total Products",
      value: products.length,
      icon: "▣",
      note: "Products in your store"
    },
    {
      title: "Total Categories",
      value: categories.length,
      icon: "◈",
      note: "Active store categories"
    },
    {
      title: "Total Orders",
      value: orders.length,
      icon: "▤",
      note: `${pendingOrders.length} pending orders`
    },
    {
      title: "Delivered Sales",
      value: `Rs. ${formatPrice(deliveredRevenue)}`,
      icon: "◉",
      note: "Delivered order value"
    }
  ];

  const resetForm = () => {
    setFormData({
      name: "",
      price: "",
      category: "",
      brand: "",
      description: "",
      image: "",
      sku: "",
      stock: "0",
      isAvailable: true
    });

    setSelectedImageFile(null);
    setSelectedImagePreview("");
    setUploadingImage(false);
    setEditingId(null);
    setFormError("");
  };

  const handleInputChange = (event) => {
    const { name, value, type, checked } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value
    }));
  };

  const uploadProductImage = async (file) => {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {
      throw new Error("Only JPG, PNG and WEBP images are allowed.");
    }

    if (file.size > 5 * 1024 * 1024) {
      throw new Error("Image size must be less than 5 MB.");
    }

    const uploadData = new FormData();
    uploadData.append("file", file);
    uploadData.append("upload_preset", UPLOAD_PRESET);

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
      {
        method: "POST",
        body: uploadData
      }
    );

    const result = await response.json();

    if (!response.ok || !result.secure_url) {
      throw new Error(
        result.error?.message || "Image upload failed. Please try again."
      );
    }

    return result.secure_url;
  };

  const handleImageFileChange = (event) => {
    const file = event.target.files?.[0] || null;

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {
      setFormError("Only JPG, PNG and WEBP images are allowed.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setFormError("Image size must be less than 5 MB.");
      event.target.value = "";
      return;
    }

    setSelectedImageFile(file);
    setFormError("");
  };

  const handleSubmitProduct = async (event) => {
    event.preventDefault();
    setFormError("");

    if (typeof setProducts !== "function") {
      setFormError("Product management is not available.");
      return;
    }

    const name = formData.name.trim();
    const brand = formData.brand.trim();
    const description = formData.description.trim();
    const price = Number(formData.price);
    const stock = Number(formData.stock);
    const image = formData.image.trim();
    const sku = formData.sku.trim();

    if (!name || !brand || !description) {
      setFormError("Please complete all required product details.");
      return;
    }

    if (!Number.isFinite(price) || price <= 0) {
      setFormError("Please enter a valid product price.");
      return;
    }

    if (!Number.isInteger(stock) || stock < 0) {
      setFormError("Stock must be a whole number of zero or more.");
      return;
    }

    if (
      !formData.category ||
      !categories.includes(formData.category)
    ) {
      setFormError("Please select a valid category.");
      return;
    }

    if (image && !selectedImageFile) {
      try {
        const parsedUrl = new URL(image);

        if (!["http:", "https:"].includes(parsedUrl.protocol)) {
          setFormError("Please enter a valid image URL.");
          return;
        }
      } catch {
        setFormError("Please enter a valid image URL.");
        return;
      }
    }

    if (
      sku &&
      products.some(
        (product) =>
          String(product.sku || "").toLowerCase() === sku.toLowerCase() &&
          getProductKey(product) !== editingId
      )
    ) {
      setFormError("This SKU already belongs to another product.");
      return;
    }

    if (!selectedImageFile && !image && editingId === null) {
      setFormError("Please choose a product image or enter an image URL.");
      return;
    }

    setUploadingImage(true);

    try {
      let finalImageUrl = image;

      if (selectedImageFile) {
        finalImageUrl = await uploadProductImage(selectedImageFile);
      }

      const productData = {
        name,
        price,
        category: formData.category,
        brand,
        description,
        image: finalImageUrl,
        sku,
        stock,
        isAvailable: Boolean(formData.isAvailable)
      };

      if (editingId !== null) {
        setProducts((previous) =>
          previous.map((product) =>
            getProductKey(product) === editingId
              ? { ...product, ...productData }
              : product
          )
        );
      } else {
        setProducts((previous) => [
          ...previous,
          {
            id: `product-${Date.now()}`,
            ...productData
          }
        ]);
      }

      resetForm();
      setActivePage("Products");
    } catch (error) {
      console.error("Product save error:", error);

      setFormError(
        error.message || "Unable to save product. Please try again."
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleEditProduct = (product) => {
    setFormData({
      name: product.name || "",
      price: String(product.price ?? ""),
      category: product.category || "",
      brand: product.brand || "",
      description: product.description || "",
      image: product.image || "",
      sku: product.sku || "",
      stock: String(product.stock ?? 0),
      isAvailable: product.isAvailable !== false
    });

    setSelectedImageFile(null);
    setSelectedImagePreview("");
    setFormError("");
    setEditingId(getProductKey(product));
    setActivePage("Add Product");
  };

  const handleDeleteProduct = (product) => {
    if (!window.confirm(`Delete "${product.name}"?`)) return;

    const key = getProductKey(product);

    setProducts((previous) =>
      previous.filter((item) => getProductKey(item) !== key)
    );

    if (editingId === key) resetForm();
  };

  const handleToggleAvailability = (product) => {
    setProducts((previous) =>
      previous.map((item) =>
        getProductKey(item) === getProductKey(product)
          ? {
              ...item,
              isAvailable: item.isAvailable === false ? true : false
            }
          : item
      )
    );
  };

  const filteredProducts = products.filter((product) => {
    const query = productSearch.trim().toLowerCase();

    return (
      !query ||
      [
        product.name,
        product.brand,
        product.category,
        product.sku
      ].some((value) =>
        String(value || "").toLowerCase().includes(query)
      )
    );
  });

  const handleSaveCategory = (event) => {
    event.preventDefault();

    if (typeof setCategories !== "function") return;

    const cleanName = categoryName.trim();

    if (!cleanName) {
      alert("Please enter a category name.");
      return;
    }

    const duplicate = categories.some(
      (category) =>
        category.toLowerCase() === cleanName.toLowerCase() &&
        category !== editingCategory
    );

    if (duplicate) {
      alert("This category already exists.");
      return;
    }

    if (editingCategory) {
      setCategories((previous) =>
        previous.map((category) =>
          category === editingCategory ? cleanName : category
        )
      );

      if (typeof setProducts === "function") {
        setProducts((previous) =>
          previous.map((product) =>
            product.category === editingCategory
              ? { ...product, category: cleanName }
              : product
          )
        );
      }
    } else {
      setCategories((previous) => [...previous, cleanName]);
    }

    setCategoryName("");
    setEditingCategory("");
  };

  const handleEditCategory = (category) => {
    setCategoryName(category);
    setEditingCategory(category);
  };

  const handleDeleteCategory = (category) => {
    const usedByProducts = products.some(
      (product) => product.category === category
    );

    if (usedByProducts) {
      alert(
        "This category contains products. Move or delete those products first."
      );
      return;
    }

    if (!window.confirm(`Delete "${category}" category?`)) return;

    setCategories((previous) =>
      previous.filter((item) => item !== category)
    );

    if (editingCategory === category) {
      setEditingCategory("");
      setCategoryName("");
    }
  };

  const handleStatusChange = async (order, newStatus) => {
    if (typeof onUpdateOrderStatus !== "function") {
      alert("Order status connection is not ready.");
      return;
    }

    if (!order.id || updatingOrder === order.id) return;

    setUpdatingOrder(order.id);

    try {
      await onUpdateOrderStatus(order.id, newStatus);
    } catch (error) {
      console.error("Order status update error:", error);
      alert("Unable to update order status. Please try again.");
    } finally {
      setUpdatingOrder(null);
    }
  };

  const filteredOrders = sortedOrders.filter((order) => {
    const matchesStatus =
      orderFilter === "All" ||
      getOrderStatus(order) === orderFilter.toLowerCase();

    const query = orderSearch.trim().toLowerCase();

    const matchesSearch =
      !query ||
      [
        getCustomerName(order),
        getCustomerPhone(order),
        getCustomerLocation(order),
        order.id
      ].some((value) =>
        String(value || "").toLowerCase().includes(query)
      );

    return matchesStatus && matchesSearch;
  });

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => {
      const entities = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      };

      return entities[character];
    });
  }

  const handlePrintInvoice = (order) => {
    const items = getOrderItems(order);

    const rows = items.map((item) => {
      const quantity = Number(item.quantity || 0);
      const price = Number(item.price || 0);
      const subtotal = Number(item.itemTotal ?? price * quantity);

      return `
        <tr>
          <td>${escapeHtml(item.name || item.productName || "Product")}</td>
          <td>${escapeHtml(item.brand || "—")}</td>
          <td>${quantity}</td>
          <td>Rs. ${formatPrice(price)}</td>
          <td>Rs. ${formatPrice(subtotal)}</td>
        </tr>
      `;
    }).join("");

    const invoiceWindow = window.open(
      "",
      "_blank",
      "width=900,height=700"
    );

    if (!invoiceWindow) {
      alert("Please allow pop-ups to print invoices.");
      return;
    }

    invoiceWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Invoice - ${escapeHtml(order.id || "Order")}</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              padding: 35px;
              color: #172033;
            }
            .header {
              display: flex;
              justify-content: space-between;
              border-bottom: 3px solid #d4af37;
              padding-bottom: 20px;
            }
            h1 { margin: 0; }
            h2 { color: #98751d; }
            .details {
              margin: 25px 0;
              line-height: 1.8;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 20px;
            }
            th, td {
              padding: 12px;
              border-bottom: 1px solid #ddd;
              text-align: left;
            }
            th {
              background: #10192b;
              color: white;
            }
            .total {
              text-align: right;
              margin-top: 25px;
              font-size: 22px;
              font-weight: bold;
            }
            .footer {
              margin-top: 50px;
              text-align: center;
              color: #777;
            }
            @media print {
              button { display: none; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1>${escapeHtml(settings.storeName)}</h1>
              <p>${escapeHtml(settings.storeDescription)}</p>
            </div>
            <div>
              <h2>INVOICE</h2>
              <p>Order: ${escapeHtml(order.id || "—")}</p>
              <p>Date: ${escapeHtml(formatDateTime(order))}</p>
            </div>
          </div>

          <div class="details">
            <strong>Customer:</strong> ${escapeHtml(getCustomerName(order))}<br>
            <strong>Phone:</strong> ${escapeHtml(getCustomerPhone(order))}<br>
            <strong>Location:</strong> ${escapeHtml(getCustomerLocation(order))}<br>
            <strong>Status:</strong> ${escapeHtml(getOrderStatus(order))}
          </div>

          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Brand</th>
                <th>Qty</th>
                <th>Price</th>
                <th>Subtotal</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>

          <div class="total">
            Total: Rs. ${formatPrice(getOrderTotal(order))}
          </div>

          <div class="footer">
            Thank you for shopping with ${escapeHtml(settings.storeName)}.
          </div>

          <script>
            window.onload = function() {
              window.print();
            };
          <\/script>
        </body>
      </html>
    `);

    invoiceWindow.document.close();
  };

  const filteredCustomers = customers.filter((customer) =>
    [
      customer.name,
      customer.phone,
      customer.location
    ].some((value) =>
      String(value || "")
        .toLowerCase()
        .includes(customerSearch.trim().toLowerCase())
    )
  );

  const handleSettingsChange = (event) => {
    const { name, value } = event.target;

    setSettings((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  const handleLogout = async () => {
    if (typeof onLogout !== "function") {
      alert("Logout is currently unavailable.");
      return;
    }

    try {
      await onLogout();
    } catch (error) {
      console.error("Logout error:", error);
      alert("Unable to logout. Please try again.");
    }
  };

  const handleNavigation = (page) => {
    if (page !== "Add Product") resetForm();

    if (page !== "Categories") {
      setEditingCategory("");
      setCategoryName("");
    }

    setActivePage(page);
    setExpandedOrder(null);
    setSelectedCustomer(null);

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  };

  const statusStyle = (status) => {
    const styles = {
      pending: { background: "#fff4d6", color: "#946200" },
      confirmed: { background: "#dbeafe", color: "#1d4ed8" },
      shipped: { background: "#ede9fe", color: "#6d28d9" },
      delivered: { background: "#dcfce7", color: "#166534" },
      cancelled: { background: "#fee2e2", color: "#b91c1c" }
    };

    return styles[status] || styles.pending;
  };

  return (
    <div className="admin-container">
      <aside className="admin-sidebar">
        <div className="admin-logo">
          <h2>All <span>In</span> One</h2>
          <p>STORE ADMIN</p>
        </div>

        <div className="sidebar-heading">MAIN MENU</div>

        <nav className="admin-navigation">
          {menuItems.map((item) => (
            <button
              type="button"
              key={item.name}
              className={`sidebar-link ${
                activePage === item.name ? "active" : ""
              }`}
              onClick={() => handleNavigation(item.name)}
            >
              <span className="sidebar-icon">{item.icon}</span>
              {item.name}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="admin-profile">
            <div className="profile-avatar">A</div>
            <div>
              <h4>Administrator</h4>
              <p>Store Manager</p>
            </div>
          </div>

          <button
            type="button"
            className="admin-logout"
            onClick={handleLogout}
          >
            ⇥ Logout
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <h2>{activePage}</h2>
            <p>Welcome back to your store dashboard!</p>
          </div>

          <div className="admin-top-actions">
            <div className="top-admin-profile">
              <div className="profile-avatar">A</div>
              <div>
                <h4>Admin</h4>
                <p>Store Manager</p>
              </div>
            </div>
          </div>
        </header>

        {activePage === "Dashboard" && (
          <div className="dashboard-content">
            <div className="dashboard-welcome">
              <div>
                <h1>Dashboard Overview</h1>
                <p>Here's what's happening with your store today.</p>
              </div>
              <div className="dashboard-date">✦ Store Overview</div>
            </div>

            <section className="stats-grid">
              {stats.map((item) => (
                <div className="stat-card" key={item.title}>
                  <div className="stat-card-top">
                    <div className="stat-icon">{item.icon}</div>
                  </div>
                  <h3>{item.value}</h3>
                  <p>{item.title}</p>
                  <small className="stat-note">{item.note}</small>
                </div>
              ))}
            </section>

            <section className="stats-grid admin-inventory-stats">
              <div className="stat-card">
                <div className="stat-card-top">
                  <div className="stat-icon">⚠</div>
                </div>
                <h3>{lowStockProducts.length}</h3>
                <p>Low Stock Products</p>
                <small className="stat-note">
                  Stock at or below {LOW_STOCK_LIMIT}
                </small>
              </div>

              <div className="stat-card">
                <div className="stat-card-top">
                  <div className="stat-icon">!</div>
                </div>
                <h3>{outOfStockProducts.length}</h3>
                <p>Out of Stock</p>
                <small className="stat-note">Products with zero stock</small>
              </div>

              <div className="stat-card">
                <div className="stat-card-top">
                  <div className="stat-icon">♙</div>
                </div>
                <h3>{customers.length}</h3>
                <p>Total Customers</p>
                <small className="stat-note">Based on customer orders</small>
              </div>

              <div className="stat-card">
                <div className="stat-card-top">
                  <div className="stat-icon">✓</div>
                </div>
                <h3>{completedOrders.length}</h3>
                <p>Delivered Orders</p>
                <small className="stat-note">Successfully delivered</small>
              </div>
            </section>

            <section className="dashboard-middle">
              <div className="sales-card">
                <div className="section-header">
                  <div>
                    <h3>Sales Overview</h3>
                    <p>Delivered sales report</p>
                  </div>

                  <select
                    value={salesPeriod}
                    onChange={(event) => setSalesPeriod(event.target.value)}
                    aria-label="Sales report period"
                  >
                    <option value="7days">Last 7 Days</option>
                    <option value="30days">Last 30 Days</option>
                    <option value="12months">Last 12 Months</option>
                  </select>
                </div>

                <div
                  className={`sales-chart ${
                    salesPeriod === "30days" ? "sales-chart-month" : ""
                  } ${
                    salesPeriod === "12months" ? "sales-chart-year" : ""
                  }`}
                >
                  {salesChartData.map((day, index) => (
                    <div
                      className="chart-column"
                      key={`${day.label}-${index}`}
                    >
                      <div className="chart-value">
                        {day.amount > 0 ? formatPrice(day.amount) : "—"}
                      </div>

                      <div className="chart-bar-area">
                        <div
                          className="chart-bar"
                          style={{
                            height: day.amount > 0
                              ? `${Math.max((day.amount / maxSales) * 100, 5)}%`
                              : "0%"
                          }}
                          title={`Rs. ${formatPrice(day.amount)}`}
                        />
                      </div>

                      <span>{day.label}</span>
                    </div>
                  ))}
                </div>

                <div className="sales-chart-footer">
                  <span>Selected period sales</span>
                  <strong>Rs. {formatPrice(periodRevenue)}</strong>
                </div>
              </div>

              <div className="quick-summary">
                <h3>Store Summary</h3>
                <p>Your current store information</p>

                {[
                  ["Total Products", products.length],
                  ["Categories", categories.length],
                  ["Orders", orders.length],
                  ["Customers", customers.length],
                  ["Pending Orders", pendingOrders.length],
                  ["Low Stock", lowStockProducts.length]
                ].map(([label, value]) => (
                  <div className="summary-item" key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
            </section>

            <section className="recent-orders-card">
              <div className="section-header">
                <div>
                  <h3>Best-Selling Products</h3>
                  <p>Based on delivered order items</p>
                </div>
              </div>

              {bestSellingProducts.length === 0 ? (
                <div className="dashboard-empty-state">
                  <h3>No Sales Data Yet</h3>
                  <p>Delivered product sales will appear here.</p>
                </div>
              ) : (
                <div className="orders-table-wrapper">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Units Sold</th>
                        <th>Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bestSellingProducts.map((item) => (
                        <tr key={item.name}>
                          <td>{item.name}</td>
                          <td>{item.quantity}</td>
                          <td>Rs. {formatPrice(item.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {lowStockProducts.length > 0 && (
              <section className="recent-orders-card">
                <div className="section-header">
                  <div>
                    <h3>Low Stock Alerts</h3>
                    <p>Products that need stock attention</p>
                  </div>

                  <button
                    type="button"
                    className="view-all-button"
                    onClick={() => handleNavigation("Products")}
                  >
                    Manage Products
                  </button>
                </div>

                <div className="orders-table-wrapper">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>SKU</th>
                        <th>Stock</th>
                        <th>Availability</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lowStockProducts.slice(0, 8).map((product) => (
                        <tr key={getProductKey(product)}>
                          <td>{product.name}</td>
                          <td>{product.sku || "—"}</td>
                          <td>{Number(product.stock || 0)}</td>
                          <td>
                            {Number(product.stock || 0) <= 0
                              ? "Out of Stock"
                              : "Low Stock"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            <section className="recent-orders-card">
              <div className="section-header">
                <div>
                  <h3>Recent Orders</h3>
                  <p>Latest customer orders</p>
                </div>

                <button
                  type="button"
                  className="view-all-button"
                  onClick={() => handleNavigation("Orders")}
                >
                  View All
                </button>
              </div>

              {dataLoading ? (
                <div className="dashboard-empty-state">
                  <h3>Loading Orders...</h3>
                </div>
              ) : sortedOrders.length === 0 ? (
                <div className="dashboard-empty-state">
                  <div className="placeholder-icon">▤</div>
                  <h3>No Orders Yet</h3>
                  <p>Customer orders will appear here.</p>
                </div>
              ) : (
                <div className="orders-table-wrapper">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th>Phone</th>
                        <th>Date</th>
                        <th>Total</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedOrders.slice(0, 5).map((order) => (
                        <tr key={order.id}>
                          <td>{getCustomerName(order)}</td>
                          <td>{getCustomerPhone(order)}</td>
                          <td>{formatDate(getOrderDate(order))}</td>
                          <td>Rs. {formatPrice(getOrderTotal(order))}</td>
                          <td>
                            <span
                              className={`order-status ${getOrderStatus(order)}`}
                            >
                              {getOrderStatus(order)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {activePage === "Products" && (
          <section className="admin-products-page">
            <div className="dashboard-welcome">
              <div>
                <h1>Manage Products</h1>
                <p>Manage products, stock and availability.</p>
              </div>

              <button
                type="button"
                className="view-all-button"
                onClick={() => {
                  resetForm();
                  setActivePage("Add Product");
                }}
              >
                + Add New Product
              </button>
            </div>

            <div className="admin-product-count">
              Total Products: <strong>{products.length}</strong>
              <span className="inventory-count-note">
                Low Stock: {lowStockProducts.length}
              </span>
            </div>

            <div className="admin-toolbar">
              <input
                type="search"
                value={productSearch}
                onChange={(event) => setProductSearch(event.target.value)}
                placeholder="Search name, brand, category or SKU..."
                aria-label="Search products"
              />
            </div>

            {filteredProducts.length === 0 ? (
              <div className="admin-placeholder">
                <div className="placeholder-icon">▣</div>
                <h2>No Products Found</h2>
                <p>Try another search or add a product.</p>
              </div>
            ) : (
              <div className="admin-products-grid">
                {filteredProducts.map((product, index) => {
                  const hasStock =
                    product.stock !== undefined &&
                    product.stock !== null &&
                    product.stock !== "";

                  const stock = Number(product.stock || 0);

                  return (
                    <article
                      className="admin-product-card"
                      key={getProductKey(product) ?? index}
                    >
                      <div className="admin-product-image">
                        {product.image ? (
                          <img
                            src={product.image}
                            alt={product.name}
                            onError={(event) => {
                              event.currentTarget.style.display = "none";
                            }}
                          />
                        ) : (
                          <span>No Image</span>
                        )}
                      </div>

                      <div className="admin-product-details">
                        <h3>{product.name}</h3>
                        <p>Brand: {product.brand || "—"}</p>
                        <p>Category: {product.category || "—"}</p>
                        <p>SKU: {product.sku || "Not assigned"}</p>

                        <p className="admin-product-price">
                          Rs. {formatPrice(product.price)}
                        </p>

                        <p>
                          Stock: <strong>{hasStock ? stock : "Not tracked"}</strong>
                        </p>

                        <p>
                          Availability:{" "}
                          <strong>
                            {product.isAvailable === false
                              ? "Hidden"
                              : hasStock && stock <= 0
                                ? "Out of Stock"
                                : "Available"}
                          </strong>
                        </p>

                        <p className="admin-product-description">
                          {product.description}
                        </p>

                        <div className="admin-product-actions">
                          <button
                            type="button"
                            className="edit-product-button"
                            onClick={() => handleEditProduct(product)}
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            className="delete-product-button"
                            onClick={() => handleDeleteProduct(product)}
                          >
                            Delete
                          </button>
                        </div>

                        <button
                          type="button"
                          className="availability-button"
                          onClick={() => handleToggleAvailability(product)}
                        >
                          {product.isAvailable === false
                            ? "Make Available"
                            : "Hide Product"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
        {activePage === "Add Product" && (
          <section className="admin-form-page">
            <div className="dashboard-welcome">
              <div>
                <h1>
                  {editingId !== null ? "Edit Product" : "Add New Product"}
                </h1>
                <p>Enter product details and inventory information.</p>
              </div>
            </div>

            <form
              className="admin-product-form"
              onSubmit={handleSubmitProduct}
            >
              <div className="admin-form-group">
                <label htmlFor="product-name">Product Name</label>
                <input
                  id="product-name"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="Enter product name"
                  maxLength={100}
                  required
                />
              </div>

              <div className="admin-form-group">
                <label htmlFor="product-price">Product Price (Rs.)</label>
                <input
                  id="product-price"
                  type="number"
                  name="price"
                  value={formData.price}
                  onChange={handleInputChange}
                  min="1"
                  step="0.01"
                  placeholder="Enter product price"
                  required
                />
              </div>

              <div className="admin-form-group">
                <label htmlFor="product-category">Product Category</label>
                <select
                  id="product-category"
                  name="category"
                  value={formData.category}
                  onChange={handleInputChange}
                  required
                >
                  <option value="">Select Category</option>
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>

              <div className="admin-form-group">
                <label htmlFor="product-brand">Product Brand</label>
                <input
                  id="product-brand"
                  name="brand"
                  value={formData.brand}
                  onChange={handleInputChange}
                  placeholder="Enter brand name"
                  maxLength={80}
                  required
                />
              </div>

              <div className="admin-form-group">
                <label htmlFor="product-sku">Product SKU</label>
                <input
                  id="product-sku"
                  name="sku"
                  value={formData.sku}
                  onChange={handleInputChange}
                  placeholder="Example: LAP-001"
                  maxLength={50}
                />
              </div>

              <div className="admin-form-group">
                <label htmlFor="product-stock">Available Stock</label>
                <input
                  id="product-stock"
                  type="number"
                  name="stock"
                  value={formData.stock}
                  onChange={handleInputChange}
                  min="0"
                  step="1"
                  required
                />
                <small>
                  Enter the number of units currently in stock.
                </small>
              </div>

              <div className="admin-form-group full-width">
                <label className="admin-checkbox-label">
                  <input
                    type="checkbox"
                    name="isAvailable"
                    checked={formData.isAvailable}
                    onChange={handleInputChange}
                  />
                  Show this product as available in the store
                </label>
              </div>

              <div className="admin-form-group full-width">
                <label htmlFor="product-description">
                  Product Description
                </label>
                <textarea
                  id="product-description"
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  rows={4}
                  maxLength={500}
                  placeholder="Write product description"
                  required
                />
              </div>

              <div className="admin-form-group full-width">
                <label htmlFor="product-image-file">
                  Choose Product Image
                </label>

                <input
                  id="product-image-file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageFileChange}
                  disabled={uploadingImage}
                  style={{
                    display: "block",
                    visibility: "visible",
                    opacity: 1,
                    width: "100%",
                    padding: "14px",
                    cursor: "pointer"
                  }}
                />

                <small>
                  Select an image from your phone gallery or computer.
                  JPG, PNG or WEBP. Maximum 5 MB.
                </small>
              </div>

              {selectedImageFile && (
                <div className="admin-form-group full-width">
                  <p>
                    Selected Image: <strong>{selectedImageFile.name}</strong>
                  </p>
                </div>
              )}

              <div className="admin-form-group full-width">
                <label htmlFor="product-image">
                  Or Use Product Image URL
                </label>

                <input
                  id="product-image"
                  type="url"
                  name="image"
                  value={formData.image}
                  onChange={handleInputChange}
                  placeholder="https://example.com/product-image.jpg"
                  disabled={uploadingImage}
                />

                <small>
                  If you select a file, that image will be uploaded instead
                  of this URL.
                </small>
              </div>

              {(selectedImagePreview || formData.image) && (
                <div className="admin-image-preview">
                  <p>Image Preview</p>
                  <img
                    src={selectedImagePreview || formData.image}
                    alt="Product preview"
                    onError={(event) => {
                      event.currentTarget.style.display = "none";
                    }}
                    onLoad={(event) => {
                      event.currentTarget.style.display = "block";
                    }}
                  />
                </div>
              )}

              {formError && (
                <div className="admin-form-error full-width" role="alert">
                  {formError}
                </div>
              )}

              {uploadingImage && (
                <div className="full-width">
                  <p>Uploading image and saving product. Please wait...</p>
                </div>
              )}

              <div className="admin-form-actions full-width">
                <button
                  type="submit"
                  className="save-product-button"
                  disabled={uploadingImage}
                >
                  {uploadingImage
                    ? "Uploading Image..."
                    : editingId !== null
                      ? "Update Product"
                      : "Save Product"}
                </button>

                <button
                  type="button"
                  className="cancel-product-button"
                  disabled={uploadingImage}
                  onClick={() => {
                    resetForm();
                    setActivePage("Products");
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        )}

        {activePage === "Orders" && (
          <section className="admin-orders-page">
            <div className="dashboard-welcome">
              <div>
                <h1>Manage Orders</h1>
                <p>Search orders, update status and print invoices.</p>
              </div>

              <span className="connection-label">
                {dataLoading ? "Loading..." : `${orders.length} Orders`}
              </span>
            </div>

            <section className="stats-grid">
              {[
                ["▤", "Total Orders", orders.length],
                ["◷", "Pending Orders", pendingOrders.length],
                ["✓", "Delivered Orders", completedOrders.length],
                ["◈", "Delivered Sales", `Rs. ${formatPrice(deliveredRevenue)}`]
              ].map(([icon, title, value]) => (
                <div className="stat-card" key={title}>
                  <div className="stat-card-top">
                    <div className="stat-icon">{icon}</div>
                  </div>
                  <h3>{value}</h3>
                  <p>{title}</p>
                </div>
              ))}
            </section>

            <section className="recent-orders-card">
              <div className="section-header">
                <div>
                  <h3>All Orders</h3>
                  <p>Customer orders and their current status</p>
                </div>

                <select
                  value={orderFilter}
                  onChange={(event) => setOrderFilter(event.target.value)}
                  aria-label="Filter orders"
                >
                  <option>All</option>
                  <option>Pending</option>
                  <option>Confirmed</option>
                  <option>Shipped</option>
                  <option>Delivered</option>
                  <option>Cancelled</option>
                </select>
              </div>

              <div className="admin-toolbar">
                <input
                  type="search"
                  value={orderSearch}
                  onChange={(event) => setOrderSearch(event.target.value)}
                  placeholder="Search customer, phone, location or order ID..."
                  aria-label="Search orders"
                />
              </div>

              {dataLoading ? (
                <div className="orders-empty-state">
                  <h3>Loading Orders...</h3>
                </div>
              ) : filteredOrders.length === 0 ? (
                <div className="orders-empty-state">
                  <div className="sales-empty-icon">▤</div>
                  <h3>No Orders Found</h3>
                  <p>Try changing your search or filter.</p>
                </div>
              ) : (
                <div className="orders-table-wrapper">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th>Contact</th>
                        <th>Location</th>
                        <th>Date</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Details</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredOrders.map((order) => (
                        <Fragment key={order.id}>
                          <tr>
                            <td><strong>{getCustomerName(order)}</strong></td>
                            <td>{getCustomerPhone(order)}</td>
                            <td>{getCustomerLocation(order)}</td>
                            <td>{formatDate(getOrderDate(order))}</td>
                            <td>Rs. {formatPrice(getOrderTotal(order))}</td>

                            <td>
                              <select
                                value={getOrderStatus(order)}
                                disabled={updatingOrder === order.id}
                                onChange={(event) =>
                                  handleStatusChange(order, event.target.value)
                                }
                                style={{
                                  ...statusStyle(getOrderStatus(order)),
                                  border: "none",
                                  borderRadius: "7px",
                                  padding: "7px",
                                  fontWeight: "700",
                                  textTransform: "capitalize"
                                }}
                                aria-label={`Update status for ${getCustomerName(order)}`}
                              >
                                <option value="pending">Pending</option>
                                <option value="confirmed">Confirmed</option>
                                <option value="shipped">Shipped</option>
                                <option value="delivered">Delivered</option>
                                <option value="cancelled">Cancelled</option>
                              </select>
                            </td>

                            <td>
                              <button
                                type="button"
                                className="view-all-button"
                                onClick={() =>
                                  setExpandedOrder(
                                    expandedOrder === order.id ? null : order.id
                                  )
                                }
                              >
                                {expandedOrder === order.id ? "Close" : "View"}
                              </button>
                            </td>
                          </tr>

                          {expandedOrder === order.id && (
                            <tr>
                              <td colSpan="7">
                                <div className="order-details-panel">
                                  <div className="section-header">
                                    <h4>Order Details</h4>

                                    <button
                                      type="button"
                                      className="view-all-button"
                                      onClick={() => handlePrintInvoice(order)}
                                    >
                                      Print Invoice
                                    </button>
                                  </div>

                                  <div className="order-customer-details">
                                    <p>
                                      <strong>Customer:</strong>{" "}
                                      {getCustomerName(order)}
                                    </p>
                                    <p>
                                      <strong>Phone:</strong>{" "}
                                      {getCustomerPhone(order)}
                                    </p>
                                    <p>
                                      <strong>Location:</strong>{" "}
                                      {getCustomerLocation(order)}
                                    </p>
                                    <p>
                                      <strong>Order Date:</strong>{" "}
                                      {formatDateTime(order)}
                                    </p>
                                    <p>
                                      <strong>Order ID:</strong> {order.id}
                                    </p>
                                  </div>

                                  <h4>Ordered Products</h4>

                                  {getOrderItems(order).length === 0 ? (
                                    <p>No product details available.</p>
                                  ) : (
                                    <div className="orders-table-wrapper">
                                      <table className="orders-table order-items-table">
                                        <thead>
                                          <tr>
                                            <th>Product</th>
                                            <th>Brand</th>
                                            <th>Price</th>
                                            <th>Quantity</th>
                                            <th>Subtotal</th>
                                          </tr>
                                        </thead>

                                        <tbody>
                                          {getOrderItems(order).map((item, index) => {
                                            const quantity = Number(item.quantity || 0);
                                            const price = Number(item.price || 0);
                                            const subtotal = Number(
                                              item.itemTotal ?? price * quantity
                                            );

                                            return (
                                              <tr
                                                key={
                                                  item.productId ??
                                                  `${item.name}-${index}`
                                                }
                                              >
                                                <td>
                                                  {item.name || item.productName || "Product"}
                                                </td>
                                                <td>{item.brand || "—"}</td>
                                                <td>Rs. {formatPrice(price)}</td>
                                                <td>{quantity}</td>
                                                <td>Rs. {formatPrice(subtotal)}</td>
                                              </tr>
                                            );
                                          })}
                                        </tbody>
                                      </table>
                                    </div>
                                  )}

                                  <div className="order-total-line">
                                    <span>Order Total</span>
                                    <strong>
                                      Rs. {formatPrice(getOrderTotal(order))}
                                    </strong>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </section>
        )}

        {activePage === "Categories" && (
          <section className="admin-extra-page">
            <div className="dashboard-welcome">
              <div>
                <h1>Manage Categories</h1>
                <p>Add, rename and manage store categories.</p>
              </div>

              <span className="connection-label">
                {categories.length} Categories
              </span>
            </div>

            <form
              className="admin-category-form"
              onSubmit={handleSaveCategory}
            >
              <div className="admin-form-group">
                <label htmlFor="category-name">Category Name</label>
                <input
                  id="category-name"
                  value={categoryName}
                  onChange={(event) => setCategoryName(event.target.value)}
                  placeholder="Enter category name"
                  maxLength={60}
                  required
                />
              </div>

              <div className="admin-form-actions">
                <button type="submit" className="save-product-button">
                  {editingCategory ? "Update Category" : "Add Category"}
                </button>

                {editingCategory && (
                  <button
                    type="button"
                    className="cancel-product-button"
                    onClick={() => {
                      setEditingCategory("");
                      setCategoryName("");
                    }}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="admin-category-grid">
              {categories.map((category) => (
                <article className="admin-category-card" key={category}>
                  <div className="category-card-icon">◈</div>

                  <div className="category-card-info">
                    <h3>{category}</h3>
                    <p>
                      {products.filter(
                        (product) => product.category === category
                      ).length} Products
                    </p>
                  </div>

                  <div className="admin-product-actions">
                    <button
                      type="button"
                      className="edit-product-button"
                      onClick={() => handleEditCategory(category)}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      className="delete-product-button"
                      onClick={() => handleDeleteCategory(category)}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {categories.length === 0 && (
              <div className="admin-placeholder">
                <h2>No Categories Yet</h2>
                <p>Add a category to organize your products.</p>
              </div>
            )}
          </section>
        )}

        {activePage === "Customers" && (
          <section className="admin-extra-page">
            <div className="dashboard-welcome">
              <div>
                <h1>Manage Customers</h1>
                <p>Customer profiles and purchase history.</p>
              </div>

              <span className="connection-label">
                {customers.length} Customers
              </span>
            </div>

            <section className="stats-grid">
              <div className="stat-card">
                <div className="stat-icon">♙</div>
                <h3>{customers.length}</h3>
                <p>Total Customers</p>
              </div>

              <div className="stat-card">
                <div className="stat-icon">▤</div>
                <h3>{orders.length}</h3>
                <p>Total Orders</p>
              </div>

              <div className="stat-card">
                <div className="stat-icon">◉</div>
                <h3>Rs. {formatPrice(deliveredRevenue)}</h3>
                <p>Delivered Sales</p>
              </div>
            </section>

            <div className="admin-toolbar">
              <input
                type="search"
                value={customerSearch}
                onChange={(event) => setCustomerSearch(event.target.value)}
                placeholder="Search customer name, phone or location..."
                aria-label="Search customers"
              />
            </div>

            {selectedCustomer ? (
              <section className="recent-orders-card customer-profile">
                <div className="section-header">
                  <div>
                    <h3>Customer Profile</h3>
                    <p>Customer information and order history</p>
                  </div>

                  <button
                    type="button"
                    className="view-all-button"
                    onClick={() => setSelectedCustomer(null)}
                  >
                    Back to Customers
                  </button>
                </div>

                <div className="order-customer-details">
                  <p><strong>Name:</strong> {selectedCustomer.name}</p>
                  <p><strong>Phone:</strong> {selectedCustomer.phone}</p>
                  <p><strong>Location:</strong> {selectedCustomer.location}</p>
                  <p>
                    <strong>Total Orders:</strong>{" "}
                    {selectedCustomer.totalOrders}
                  </p>
                  <p>
                    <strong>Delivered Spending:</strong>{" "}
                    Rs. {formatPrice(selectedCustomer.totalSpent)}
                  </p>
                  <p>
                    <strong>Last Order:</strong>{" "}
                    {formatDate(selectedCustomer.lastOrderDate)}
                  </p>
                </div>

                <h3 className="customer-history-title">Purchase History</h3>

                <div className="orders-table-wrapper">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>Order ID</th>
                        <th>Date</th>
                        <th>Items</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Invoice</th>
                      </tr>
                    </thead>

                    <tbody>
                      {selectedCustomer.orders.map((order) => (
                        <tr key={order.id}>
                          <td>{order.id}</td>
                          <td>{formatDate(getOrderDate(order))}</td>
                          <td>{getOrderItems(order).length}</td>
                          <td>Rs. {formatPrice(getOrderTotal(order))}</td>
                          <td>
                            <span
                              className={`order-status ${getOrderStatus(order)}`}
                            >
                              {getOrderStatus(order)}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="view-all-button"
                              onClick={() => handlePrintInvoice(order)}
                            >
                              Print
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : (
              <section className="recent-orders-card">
                <div className="section-header">
                  <div>
                    <h3>Customer Records</h3>
                    <p>Select a customer to view their full profile.</p>
                  </div>
                </div>

                {dataLoading ? (
                  <div className="orders-empty-state">
                    <h3>Loading Customers...</h3>
                  </div>
                ) : filteredCustomers.length === 0 ? (
                  <div className="admin-empty-card">
                    <div className="sales-empty-icon">♙</div>
                    <h2>No Customers Found</h2>
                    <p>Try another search or wait for customer orders.</p>
                  </div>
                ) : (
                  <div className="orders-table-wrapper">
                    <table className="orders-table">
                      <thead>
                        <tr>
                          <th>Customer Name</th>
                          <th>Phone</th>
                          <th>Location</th>
                          <th>Total Orders</th>
                          <th>Delivered Value</th>
                          <th>Profile</th>
                        </tr>
                      </thead>

                      <tbody>
                        {filteredCustomers.map((customer) => (
                          <tr key={customer.id}>
                            <td>{customer.name}</td>
                            <td>{customer.phone}</td>
                            <td>{customer.location}</td>
                            <td>{customer.totalOrders}</td>
                            <td>Rs. {formatPrice(customer.totalSpent)}</td>
                            <td>
                              <button
                                type="button"
                                className="view-all-button"
                                onClick={() => setSelectedCustomer(customer)}
                              >
                                View Profile
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}
          </section>
        )}

        {activePage === "Settings" && (
          <section className="admin-extra-page">
            <div className="dashboard-welcome">
              <div>
                <h1>Store Settings</h1>
                <p>Manage your basic store information.</p>
              </div>

              <span className="connection-label">Local Settings</span>
            </div>

            <form
              className="admin-settings-form"
              onSubmit={(event) => {
                event.preventDefault();
                alert("Store settings saved in this browser!");
              }}
            >
              <div className="admin-form-group">
                <label htmlFor="setting-store-name">Store Name</label>
                <input
                  id="setting-store-name"
                  name="storeName"
                  value={settings.storeName}
                  onChange={handleSettingsChange}
                  maxLength={80}
                  required
                />
              </div>

              <div className="admin-form-group">
                <label htmlFor="setting-whatsapp">WhatsApp Number</label>
                <input
                  id="setting-whatsapp"
                  name="whatsapp"
                  value={settings.whatsapp}
                  onChange={handleSettingsChange}
                  placeholder="03000000000"
                  maxLength={20}
                  required
                />
              </div>

              <div className="admin-form-group">
                <label htmlFor="setting-currency">Currency Symbol</label>
                <select
                  id="setting-currency"
                  name="currency"
                  value={settings.currency}
                  onChange={handleSettingsChange}
                >
                  <option value="Rs.">Rs. - Pakistani Rupee</option>
                  <option value="$">$ - US Dollar</option>
                  <option value="£">£ - Pound</option>
                </select>
              </div>

              <div className="admin-form-group full-width">
                <label htmlFor="setting-description">
                  Store Description
                </label>
                <textarea
                  id="setting-description"
                  name="storeDescription"
                  value={settings.storeDescription}
                  onChange={handleSettingsChange}
                  rows={4}
                  maxLength={300}
                />
              </div>

              <div className="admin-form-actions full-width">
                <button type="submit" className="save-product-button">
                  Save Settings
                </button>
              </div>
            </form>

            <div className="admin-settings-note">
              <strong>Note:</strong> These settings are currently saved
              only in this browser. They are not synchronized to Firebase.
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default AdminPanel;