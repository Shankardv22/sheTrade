import { useCallback, useEffect, useState } from "react";
import { api } from "../services/api";
import { StoreContext } from "../hooks/useStore";
import i18n, { getOrCreateLanguageSessionId, LANGUAGE_STORAGE_KEY } from "../i18n";

const GUEST_CART_KEY = "shetrade_guest_cart";
const GUEST_WISHLIST_KEY = "shetrade_guest_wishlist";
const TOKEN_KEY = "shetrade_token";
const USER_KEY = "shetrade_user";

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }) {
  const [user, setUser] = useState(() => readStorage(USER_KEY, null));
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || "");
  const [cart, setCart] = useState(() => readStorage(GUEST_CART_KEY, []));
  const [wishlist, setWishlist] = useState(() => readStorage(GUEST_WISHLIST_KEY, []));
  const [categories, setCategories] = useState([]);
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [toasts, setToasts] = useState([]);

  const notify = useCallback((message, type = "default") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  useEffect(() => {
    api
      .getCategories()
      .then((res) => {
        if (res.success) setCategories(res.categories || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const sessionId = getOrCreateLanguageSessionId();
    const localSaved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    api
      .getLanguagePreference(sessionId)
      .then((res) => {
        if (res.success && res.language && ["en", "kn", "hi"].includes(res.language)) {
          if (!localSaved || token) {
            i18n.changeLanguage(res.language);
          }
        }
      })
      .catch(() => {});
  }, [token]);

  const syncAccountData = useCallback(async (activeToken) => {
    if (!activeToken) return;
    try {
      const guestItems = readStorage(GUEST_CART_KEY, []);
      const cartRes = guestItems.length
        ? await api.mergeCart(guestItems.map((i) => ({ product_id: i.id, quantity: i.quantity })))
        : await api.getCart();
      if (cartRes.success) {
        setCart(cartRes.items || []);
        localStorage.removeItem(GUEST_CART_KEY);
      }

      const wishRes = await api.getWishlist();
      if (wishRes.success) {
        setWishlist(wishRes.items || []);
      }
    } catch (err) {
      // Non-critical: cart/wishlist sync failed — do NOT clear the user.
      // The token is still valid; only /api/auth/me returning 401 should log out.
      console.warn("syncAccountData failed (non-critical):", err?.message || err);
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) syncAccountData(token);
    });
    return () => {
      cancelled = true;
    };
  }, [token, syncAccountData]);

  useEffect(() => {
    if (!token) {
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cart));
    }
  }, [cart, token]);

  useEffect(() => {
    if (!token) {
      localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(wishlist));
    }
  }, [wishlist, token]);

  const loginSuccess = useCallback(
    async (authData) => {
      localStorage.setItem(TOKEN_KEY, authData.token);
      localStorage.setItem(USER_KEY, JSON.stringify(authData.user));
      setToken(authData.token);
      setUser(authData.user);
      await syncAccountData(authData.token);
      // _silent: true means the caller will show its own welcome UI — skip the toast
      if (!authData._silent) {
        notify(`Welcome back, ${authData.user.name}.`);
      }
    },
    [notify, syncAccountData]
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken("");
    setUser(null);
    setCart([]);
    setWishlist([]);
    notify("You have been signed out.");
  }, [notify]);

  const addToCart = useCallback(
    async (product, quantity = 1) => {
      if (Number(product.stock) <= 0) {
        notify("This piece is currently out of stock.", "error");
        return;
      }
      if (token) {
        try {
          const res = await api.addToCart(product.id, quantity);
          if (res.success) setCart(res.items || []);
          notify(`Added "${product.product_name}" to your bag.`);
        } catch (err) {
          notify(err.message || "Could not add to bag.", "error");
        }
        return;
      }

      setCart((prev) => {
        const existing = prev.find((item) => item.id === product.id);
        if (existing) {
          return prev.map((item) =>
            item.id === product.id
              ? { ...item, quantity: Math.min(product.stock || 99, item.quantity + quantity) }
              : item
          );
        }
        return [...prev, { ...product, quantity }];
      });
      notify(`Added "${product.product_name}" to your bag.`);
    },
    [notify, token]
  );

  const updateCartQuantity = useCallback(
    async (productId, nextQty) => {
      if (token) {
        try {
          const res = await api.updateCartItem(productId, nextQty);
          if (res.success) setCart(res.items || []);
        } catch (err) {
          notify(err.message || "Could not update quantity.", "error");
        }
        return;
      }
      setCart((prev) =>
        nextQty <= 0
          ? prev.filter((item) => item.id !== productId)
          : prev.map((item) =>
              item.id === productId
                ? { ...item, quantity: Math.min(item.stock || 99, nextQty) }
                : item
            )
      );
    },
    [notify, token]
  );

  const removeFromCart = useCallback(
    async (productId) => {
      if (token) {
        try {
          const res = await api.removeFromCart(productId);
          if (res.success) setCart(res.items || []);
        } catch (err) {
          notify(err.message || "Could not remove item.", "error");
        }
        return;
      }
      setCart((prev) => prev.filter((item) => item.id !== productId));
    },
    [notify, token]
  );

  const clearCartLocal = useCallback(() => {
    setCart([]);
    localStorage.removeItem(GUEST_CART_KEY);
  }, []);

  const toggleWishlist = useCallback(
    async (product) => {
      if (token) {
        try {
          const res = await api.toggleWishlist(product.id);
          if (res.success) {
            setWishlist(res.items || []);
            notify(res.saved ? `Saved "${product.product_name}" to wishlist.` : "Removed from wishlist.");
          }
        } catch (err) {
          notify(err.message || "Could not update wishlist.", "error");
        }
        return;
      }
      setWishlist((prev) => {
        const exists = prev.some((item) => item.id === product.id);
        notify(exists ? "Removed from wishlist." : `Saved "${product.product_name}" to wishlist.`);
        return exists ? prev.filter((i) => i.id !== product.id) : [...prev, product];
      });
    },
    [notify, token]
  );

  const isWishlisted = useCallback(
    (productId) => wishlist.some((item) => item.id === productId),
    [wishlist]
  );

  const cartCount = cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  const cartSubtotal = cart.reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0),
    0
  );

  return (
    <StoreContext.Provider
      value={{
        user,
        token,
        setUser,
        loginSuccess,
        logout,
        cart,
        cartCount,
        cartSubtotal,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCartLocal,
        wishlist,
        toggleWishlist,
        isWishlisted,
        categories,
        setCategories,
        quickViewProduct,
        setQuickViewProduct,
        toasts,
        notify,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

