import { Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import QuickViewModal from "./components/QuickViewModal";
import ToastContainer from "./components/ToastContainer";
import HomePage from "./pages/HomePage";
import ShopPage from "./pages/ShopPage";
import ProductDetailsPage from "./pages/ProductDetailsPage";
import CartPage from "./pages/CartPage";
import CheckoutPage from "./pages/CheckoutPage";
import AuthPage from "./pages/AuthPage";
import AuthSelectionPage from "./pages/AuthSelectionPage";
import AccountPage from "./pages/AccountPage";
import SellerDashboardPage from "./pages/SellerDashboardPage";
import SellerVerificationPage from "./pages/SellerVerificationPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import AdminVerificationDetailPage from "./pages/AdminVerificationDetailPage";
import AssistantPage from "./pages/AssistantPage";
import AIMentorPage from "./pages/AIMentorPage";
import AboutPage from "./pages/AboutPage";
import SellerRegistrationPage from "./pages/SellerRegistrationPage";
import NotFoundPage from "./pages/NotFoundPage";

export default function App() {
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <Navbar />
      <main style={{ flex: 1 }}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/shop" element={<ShopPage />} />
          <Route path="/product/:id" element={<ProductDetailsPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/auth" element={<AuthSelectionPage />} />
          <Route path="/login" element={<AuthSelectionPage />} />
          <Route path="/register" element={<AuthSelectionPage />} />
          <Route path="/seller/register" element={<SellerRegistrationPage />} />
          <Route path="/seller/verification" element={<SellerVerificationPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/seller" element={<SellerDashboardPage />} />
          <Route path="/mentor" element={<AIMentorPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route
            path="/admin/verifications/:sellerId"
            element={<AdminVerificationDetailPage />}
          />
          <Route path="/assistant" element={<AssistantPage key="voice" initialTab="voice" />} />
          <Route path="/visual-search" element={<AssistantPage key="visual" initialTab="visual" />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <Footer />
      <QuickViewModal />
      <ToastContainer />
    </div>
  );
}
