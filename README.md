# SheTrade — Smart Marketplace for Women Entrepreneurs

**SheTrade** is a full-stack e-commerce marketplace and entrepreneurship platform designed to empower women artisans and small business owners across India. It pairs a curated customer storefront with role-based buyer/seller authentication, live camera seller verification, a Seller Studio dashboard, an Admin review console, and an integrated Python AI microservice for visual search, voice shopping, product photo enhancement, smart pricing, and business mentorship.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [System Architecture](#system-architecture)
- [Project Structure](#project-structure)
- [Database Schema](#database-schema)
- [Prerequisites](#prerequisites)
- [Installation & Setup](#installation--setup)
- [Running the Local Development Servers](#running-the-local-development-servers)
- [Frontend Routes](#frontend-routes)
- [Backend API Overview](#backend-api-overview)
- [Troubleshooting](#troubleshooting)

---

## Features

### Customer Storefront (`shetrade-web`)
- **Curated Marketplace**: Homepage showcasing Featured Products, Trending Now, New Arrivals, and 10 artisan categories backed by MySQL.
- **Discovery & Search**: Filterable catalog (`/shop`) with category, price range, sorting, visual camera image search (`/visual-search`), and voice shopping assistant (`/assistant`).
- **Shopping Experience**: Multi-image product detail views (`/product/:id`), quick-view modal, DB-synced cart and wishlist (with guest `localStorage` merge on login), saved delivery addresses, and checkout flow (`/checkout`).
- **Multilingual UI**: Supports English (`en`), Hindi (`hi`), and Kannada (`kn`) via `i18next` with persisted user preferences.
- **Resilience**: Global `ErrorBoundary` recovery screen and a dedicated `NotFoundPage` (`404`) for unmatched routes.

### Authentication & Seller Verification
- **Role-Based Auth (`/auth`, `/login`, `/register`)**: JWT + `bcryptjs` authentication for Buyers, Sellers, and Admins, with automatic cart/wishlist sync and post-login redirects (`/` for buyers, `/seller` for approved sellers, `/seller/verification` for pending sellers).
- **4-Step Seller Registration (`/seller/register`)**: Collects entrepreneur profile details, eligibility confirmation, and live camera selfie capture.
- **Verification Pipeline (`/seller/verification`)**: Email & mobile OTP verification, business profile submission, private verification media upload, and automated fraud/risk assessment before admin approval.

### Seller Studio & AI Suite
- **Seller Dashboard (`/seller`)**: Manage products, multi-image uploads (`Multer`), stock, and incoming customer orders.
- **AI Business Mentor (`/mentor`)**: Interactive learning curriculum, progress tracking, and conversational mentorship.
- **AI Growth Analytics & Goal Planner**: Revenue insights and actionable goal tracking.
- **AI Product Photo Studio**: OpenCV GrabCut-based background styling and photo enhancement (`image_studio.py`).
- **Smart Pricing & Content Generator**: Automated product descriptions and pricing recommendations.

### Admin Console
- **Direct Access (`/admin`)**: Intentionally excluded from public navigation; handles seller verification review (`/admin/verifications/:sellerId`), approval/rejection decisions, risk logs, and platform management.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, React Router DOM 7, `i18next` / `react-i18next`, `lucide-react` |
| **Backend API** | Node.js, Express 4, `mysql2/promise`, `jsonwebtoken`, `bcryptjs`, `multer`, `cors`, `dotenv` |
| **AI Microservice** | Python, FastAPI, Uvicorn, OpenCV (`opencv-python-headless`), Pillow, scikit-learn, NumPy, Pandas, PyMySQL |
| **Database** | MySQL (`shetrade`) with automatic schema verification & migrations on server startup |

---

## System Architecture

SheTrade runs as three cooperating local services backed by a shared MySQL database:

```mermaid
flowchart LR
    Browser["Browser Client<br/>React + Vite<br/>http://localhost:5173"]
    API["Node.js + Express API<br/>REST, Auth, Uploads<br/>http://localhost:5001"]
    AI["Python FastAPI AI Service<br/>Visual Search, Photo Studio, Mentor<br/>http://localhost:8001"]
    DB[("MySQL Database<br/>shetrade")]
    Storage["Local File Storage<br/>server/uploads &<br/>private_verification_media"]

    Browser -->|REST JSON + JWT / Multipart| API
    API -->|SQL Queries & Migrations| DB
    API -->|Proxied AI Requests| AI
    API -->|Product Photos & KYC Media| Storage
    AI -->|Embeddings, Logs & Catalog Reads| DB
    AI -->|Read/Write Product Assets| Storage
```

### Key Request Flows
1. **Standard Storefront & Auth**: `shetrade-web` calls `http://localhost:5001/api/*` using `src/services/api.js`. JWT tokens (`shetrade_token`) are attached via `Authorization: Bearer <token>`.
2. **Checkout & Cart Sync**: Guest carts are stored in `localStorage` (`shetrade_guest_cart`) and automatically merged into MySQL (`POST /api/cart/merge`) upon login. Protected routes like `/checkout` redirect unauthenticated users to `/auth?returnTo=/checkout`.
3. **AI Delegation**: The Express server (`server/controllers/aiController.js`) forwards AI requests (visual search, photo enhancement, mentor chat, growth analytics, voice shopping, smart pricing) to the Python FastAPI service (`AI_SERVICE_URL=http://localhost:8001`), while also providing built-in rule-based fallbacks in `server/utils/aiEngine.js` for core recommendations and queries.

---

## Project Structure

```text
SheTrade/
├── server/                         # Node.js + Express backend (Port 5001)
│   ├── config/
│   │   ├── db.js                   # MySQL connection pool (mysql2/promise)
│   │   └── migrate.js              # Safe idempotent migrations & catalog setup
│   ├── controllers/                # Route handlers (auth, products, cart, orders, seller, admin, verification, ai, etc.)
│   ├── middleware/                 # JWT auth, role guards, rate limiting, Multer upload handlers
│   ├── routes/                     # Modular Express routers mounted under /api/*
│   ├── utils/                      # aiEngine.js, fraudDetector.js, verificationProviders.js
│   ├── uploads/                    # Public product photos served at /uploads/*
│   ├── private_verification_media/ # Protected seller verification captures/documents
│   ├── .env.example                # Backend environment template
│   ├── package.json
│   └── server.js                   # Express app entry point
│
├── shetrade-web/                   # React + Vite frontend (Port 5173)
│   ├── public/images/              # Local studio product photography & fallback SVG
│   ├── src/
│   │   ├── components/             # Navbar, Footer, ProductCard, CameraScannerModal, ErrorBoundary, AI panels
│   │   ├── context/StoreContext.jsx# Auth state, cart/wishlist sync, toasts, categories
│   │   ├── hooks/                  # useStore.js, useVoiceAssistant.js
│   │   ├── i18n/                   # English (en), Hindi (hi), Kannada (kn) translations
│   │   ├── pages/                  # Home, Shop, ProductDetails, Cart, Checkout, Auth, Seller, Admin, AI pages
│   │   ├── services/api.js         # Centralized HTTP client
│   │   └── styles/theme.css        # Branded Pink & Purple visual design system
│   ├── package.json
│   └── vite.config.js
│
├── ai-service/                     # Python FastAPI AI microservice (Port 8001)
│   ├── main.py                     # FastAPI endpoints & startup visual embedding indexer
│   ├── db.py                       # PyMySQL connection (reads server/.env or ai-service/.env)
│   ├── visual_search.py            # Image feature extraction & similarity search
│   ├── image_studio.py             # Background removal/styling for product photos
│   ├── mentor_engine.py            # Conversational AI Business Mentor
│   ├── curriculum.py               # Entrepreneur learning modules
│   ├── growth_analytics.py         # Seller growth metrics & goal action plans
│   ├── content_pricing.py          # Listing description & smart price generation
│   ├── voice_shopping.py           # Natural-language voice shopping parser
│   ├── .env.example                # AI service environment template
│   └── requirements.txt
│
└── README.md
```

---

## Database Schema

The MySQL database (`shetrade`) is automatically verified and migrated on backend startup by `server/config/migrate.js`. Major table groups include:

- **Users & Profiles**: `users`, `customers`, `sellers`, `seller_profiles`, `addresses`, `user_language_preferences`
- **Catalog & Engagement**: `categories`, `products`, `product_images`, `reviews`, `browsing_events`, `newsletter_subscribers`
- **Shopping & Fulfillment**: `cart`, `cart_items`, `wishlists` (with `wishlist` view), `orders`, `order_items`
- **Seller Verification & Risk**: `seller_verifications`, `seller_verification_media`, `seller_risk_assessments`, `seller_verification_logs`
- **AI & Learning**: `mentor_conversations`, `mentor_learning_progress`, `business_goals`, `business_growth_reports`, `product_image_history`, `product_embeddings`, `ai_usage_logs`

---

## Prerequisites

Ensure the following are installed on your machine:

- **Node.js** `v18+` and **npm**
- **MySQL** `8.0+` (running on `localhost:3306`)
- **Python** `3.10+` (required if running the optional/integrated `ai-service`)

---

## Installation & Setup

### 1. Create the MySQL Database

Log into MySQL and create the database (if it does not already exist):

```sql
CREATE DATABASE IF NOT EXISTS shetrade CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

> **Note:** You do not need to manually import tables—starting the Node.js backend runs `server/config/migrate.js` automatically.

### 2. Configure Environment Variables

#### Backend (`server/.env`)
Copy `server/.env.example` to `server/.env` and fill in your local MySQL credentials and JWT secret:

```env
PORT=5001
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=shetrade
JWT_SECRET=change_this_to_a_long_random_secret
FRONTEND_URL=http://localhost:5173
```

Optional keys in `server/.env` (leave unset for local sandbox/built-in modes):
- `AI_SERVICE_URL=http://localhost:8001`
- `RESEND_API_KEY` / `SMTP_*` (Email OTP; defaults to console sandbox mode)
- `TWILIO_*` (SMS OTP; defaults to console sandbox mode)
- `LIVENESS_PROVIDER` / `LIVENESS_API_KEY` (defaults to manual admin review mode)
- `OPENAI_API_KEY` / `GEMINI_API_KEY` (optional external LLM keys)

#### AI Service (`ai-service/.env`, optional)
`ai-service/db.py` automatically loads `server/.env` first. If you want separate settings for the AI service, copy `ai-service/.env.example` to `ai-service/.env`:

```env
AI_PORT=8001
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=shetrade
```

#### Frontend (`shetrade-web/.env`, optional)
By default, `shetrade-web/src/services/api.js` connects to `http://localhost:5001/api`. To override it, set:

```env
VITE_API_URL=http://localhost:5001/api
```

### 3. Install Dependencies

#### Backend
```bash
cd server
npm install
```

#### Frontend
```bash
cd shetrade-web
npm install
```

#### Python AI Service
```bash
cd ai-service
python -m venv .venv
```

Activate the virtual environment and install Python packages:

- **Windows (PowerShell):**
  ```powershell
  .\.venv\Scripts\Activate.ps1
  pip install -r requirements.txt
  ```
- **macOS / Linux:**
  ```bash
  source .venv/bin/activate
  pip install -r requirements.txt
  ```

---

## Running the Local Development Servers

Open separate terminals for each service from the project root (`SheTrade/`):

### 1. Start the Backend Server (Port `5001`)
```bash
cd server
npm run dev
```
*(Or `npm start` to run without `nodemon`.)*  
Verify it is running at `http://localhost:5001/api/test` — you should see `MySQL Connected Successfully!`.

### 2. Start the Frontend Dev Server (Port `5173`)
```bash
cd shetrade-web
npm run dev
```
Open **http://localhost:5173** in your browser.

### 3. Start the Python AI Service (Port `8001`)
- **Windows (PowerShell):**
  ```powershell
  cd ai-service
  .\.venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8001 --reload
  ```
- **macOS / Linux:**
  ```bash
  cd ai-service
  .venv/bin/uvicorn main:app --host 0.0.0.0 --port 8001 --reload
  ```
Verify it is running at `http://localhost:8001/health`.

### Production Frontend Build
```bash
cd shetrade-web
npm run build
npm run preview
```

---

## Frontend Routes

| Route | Component | Description |
| :--- | :--- | :--- |
| `/` | `HomePage` | Hero section, Featured Products, Trending Now, New Arrivals |
| `/shop` | `ShopPage` | Full product catalog with filters, search, and sorting |
| `/product/:id` | `ProductDetailsPage` | Product gallery slideshow, specs, reviews, Buy Now / Add to Cart |
| `/cart` | `CartPage` | Shopping bag management |
| `/checkout` | `CheckoutPage` | Auth-protected shipping form, saved addresses, order summary |
| `/auth`, `/login`, `/register` | `AuthSelectionPage` | Buyer & Seller login/signup entry with redirect & welcome flow |
| `/seller/register` | `SellerRegistrationPage` | 4-step seller onboarding with live camera selfie capture |
| `/seller/verification` | `SellerVerificationPage` | OTP, business profile, and verification status tracker |
| `/account` | `AccountPage` | Buyer profile, saved addresses, wishlist, and order tracking |
| `/seller` | `SellerDashboardPage` | Seller product catalog, orders, and AI growth/photo tools |
| `/mentor` | `AIMentorPage` | Interactive AI Business Mentor & curriculum |
| `/assistant` | `AssistantPage` | AI Voice Shopping assistant |
| `/visual-search` | `AssistantPage` | Camera / image upload visual product search |
| `/admin` | `AdminDashboardPage` | Admin console (direct URL access) |
| `/admin/verifications/:sellerId` | `AdminVerificationDetailPage` | Detailed KYC & fraud review for seller applications |
| `/about` | `AboutPage` | SheTrade mission & story |
| `*` | `NotFoundPage` | Branded 404 fallback page |

---

## Backend API Overview

All backend routes are mounted under `http://localhost:5001`:

| Prefix | Purpose |
| :--- | :--- |
| `/api/test` | Database connectivity health check |
| `/api/auth` | Registration, login, and JWT profile (`/me`) |
| `/api/products` | Product listing, search, details, featured/trending/new-arrival queries |
| `/api/categories` | Marketplace categories |
| `/api/cart` & `/api/wishlist` | DB-persisted cart, guest cart merge, and wishlist toggles |
| `/api/addresses` & `/api/orders` | Buyer address book and order placement/tracking |
| `/api/reviews` | Product ratings and customer reviews |
| `/api/seller` | Seller studio products, stats, and order management |
| `/api/verification` | Seller OTP verification, selfie/document upload, and application submission |
| `/api/admin` | Admin approval queue, risk review, and catalog oversight |
| `/api/ai` | Recommendations, mentor chat, growth analytics, photo studio, visual search, voice shopping, smart pricing |
| `/api/customers` & `/api/preferences` | Customer metadata and language preference persistence |

---

## Troubleshooting

- **MySQL Connection Failed (`ECONNREFUSED` / Access Denied)**: Ensure your local MySQL service is running on port `3306`, the `shetrade` database exists, and `DB_USER` / `DB_PASSWORD` in `server/.env` match your MySQL credentials.
- **Port Already in Use (`5001`, `5173`, or `8001`)**: Stop any lingering Node/Python processes using those ports, or update `PORT` in `server/.env` (and `VITE_API_URL` in `shetrade-web/.env`).
- **AI Features Return Unavailable**: Make sure the FastAPI service is running on port `8001` (`http://localhost:8001/health`). Core storefront browsing, checkout, and basic recommendations continue working even if the Python AI service is stopped.
- **CORS Issues**: Verify `FRONTEND_URL=http://localhost:5173` is set in `server/.env`.
