# 🏪 SmartShop — Your AI-Powered Business Employee

<p align="center">

**An All-in-One Voice & Vision AI Business Assistant for Small Shopkeepers and Local Suppliers in Pakistan.**

Making everyday business operations simpler through AI-powered voice, text, and image interactions.

**Built for DevFest Pakistan 2026 Buildathon — GDG Live Pakistan**

</p>

---

## 🌟 Overview

SmartShop is an AI-powered business management platform designed to help small shopkeepers and local suppliers in Pakistan manage their daily business operations more efficiently.

It aims to transform traditional manual business management into an intelligent, conversational experience.

Instead of manually tracking sales, inventory, supplier bills, purchases, and stock requirements, shopkeepers can interact with their AI business employee using natural language, voice, and images.

SmartShop is designed to understand:

- English
- Roman Urdu
- Urdu

Our goal is to make modern AI technology accessible to everyday businesses without requiring technical knowledge.

## 🚨 The Problem

Small businesses and local shops often depend on manual registers, spreadsheets, calculators, and memory to manage daily operations.

This creates several challenges:

- Manual sales and inventory tracking.
- Difficulty identifying low-stock products.
- Time-consuming supplier bill management.
- Limited visibility into supplier price differences.
- Unexpected stock shortages.
- Poor purchasing and cash-flow decisions.
- Language barriers in traditional business software.
- Lack of accessible business analytics.

Small shopkeepers need an intelligent assistant that understands their everyday language and helps them make better business decisions.

## 💡 Our Solution

SmartShop acts as an AI-powered digital business employee.

Shopkeepers can communicate naturally through voice, text, or images. The AI system is designed to interpret business instructions, access relevant business information, and assist with operational workflows.

### Example Conversation

**Shopkeeper:**

"Aaj 15 kilo cheeni sale hui aur 5 kilo stock mein reh gayi."

**SmartShop — Intended AI Workflow:**

1. Understand the shopkeeper's instruction.
2. Identify the product and sales information.
3. Calculate the updated stock.
4. Record the business transaction.
5. Check whether restocking is required.
6. Provide a purchase recommendation.

*This illustrates the intended integrated AI workflow. Live backend transaction processing is still pending integration.*

---

## ✨ Core Features

### 🎙️ 1. Voice & Text AI Business Assistant

- Natural-language business interaction.
- Voice and text-based communication.
- Designed for Urdu, Roman Urdu, and English.
- AI-powered business assistance.
- Function/tool calling for business operations.

### 📦 2. Smart Inventory Management

- Product and stock overview.
- Inventory monitoring.
- Low-stock awareness.
- Stock-based recommendations.
- Inventory updates through business workflows.

### 💰 3. Sales Management & Analytics

- Sales overview.
- Daily business summaries.
- Revenue information.
- Business performance insights.
- Sales history.

### 🧾 4. Intelligent Supplier Bill Processing

- Supplier bill upload.
- Image-based bill information extraction.
- Editable bill review.
- Quantity and pricing discrepancy detection.
- Physical quantity verification before stock updates.

### 🤝 5. Supplier Intelligence

- Supplier price comparison.
- Purchase history analysis.
- Price difference detection.
- Short-delivery identification.
- Supplier purchasing insights.

### 🔄 6. Smart Reordering

- Stock-aware reorder recommendations.
- Cash-conscious purchasing suggestions.
- Inventory-based purchasing assistance.
- Better purchasing decisions.

### 🔐 7. Secure Authentication

- Supabase authentication.
- Protected dashboard routes.
- Persistent authentication sessions.
- Authenticated backend request architecture.

---

## 🏗️ System Architecture

SmartShop follows a full-stack architecture consisting of a responsive web application, an AI-powered backend, and a centralized business database.

```mermaid
flowchart TD
    A["Shopkeeper"] --> B["SmartShop Web Application"]

    B --> C["Next.js Frontend"]
    C --> D["Supabase Authentication"]
    C --> E["FastAPI Backend"]

    E --> F["Gemini AI Agent"]
    E --> G["Business Logic Layer"]
    E --> H["Supabase PostgreSQL"]

    F --> G

    G --> I["Voice Processing"]
    G --> J["Chat Processing"]
    G --> K["Bill Processing"]
    G --> L["Inventory Management"]
    G --> M["Sales Management"]
    G --> N["Supplier Comparison"]
    G --> O["Smart Reordering"]

    I --> P["Business Results"]
    J --> P
    K --> P
    L --> P
    M --> P
    N --> P
    O --> P

    P --> B
```

*This represents the intended full-stack architecture. Backend integration is currently in progress.*

## 🔄 How SmartShop Works

### Step 1 — User Interaction

The shopkeeper sends a voice instruction, text message, or supplier bill image.

### Step 2 — AI Understanding

The FastAPI backend is designed to communicate with the Gemini AI model to understand the request and identify the required business operation.

### Step 3 — Function Calling

The AI agent selects the appropriate business operation through function/tool calling.

### Step 4 — Database Operations

The backend validates the operation and interacts with Supabase PostgreSQL.

### Step 5 — Results

The application presents the relevant business information, calculations, recommendations, or confirmation requests to the shopkeeper.

---

## 🛠️ Technology Stack

| Category | Technology |
|---|---|
| Frontend Framework | Next.js |
| UI Library | React |
| Programming Language | TypeScript |
| Styling | Tailwind CSS |
| UI Icons | Lucide React |
| Charts | Recharts |
| Authentication | Supabase Auth |
| Backend Framework | Python FastAPI |
| AI Model | Google Gemini |
| AI Integration | Gemini Function/Tool Calling |
| Database | Supabase PostgreSQL |
| Backend Deployment | Google Cloud Run |
| Frontend Deployment | Vercel |
| Version Control | Git & GitHub |

---

## 📁 Project Structure

SmartShop is maintained as a unified full-stack repository.

### Proposed Repository Architecture

The frontend structure represents the implemented application. The backend structure below is a proposed organization based on the shared technical requirements and should be reconciled with the actual backend implementation by the backend developer.

```text
gdg-buildathon-smart-shop/
│
├── README.md
├── AGENTS.md
├── .gitignore
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── contexts/
│   │   ├── lib/
│   │   └── ...
│   │
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   ├── next.config.ts
│   └── README.md
│
└── backend/
    ├── app/
    │   ├── main.py
    │   │
    │   ├── api/
    │   │   └── routes/
    │   │       ├── voice.py
    │   │       ├── chat.py
    │   │       ├── bill.py
    │   │       ├── stock.py
    │   │       ├── sales.py
    │   │       ├── suppliers.py
    │   │       └── reorder.py
    │   │
    │   ├── core/
    │   │   ├── config.py
    │   │   └── security.py
    │   │
    │   ├── services/
    │   │   ├── ai_service.py
    │   │   ├── voice_service.py
    │   │   ├── bill_service.py
    │   │   ├── inventory_service.py
    │   │   ├── sales_service.py
    │   │   ├── supplier_service.py
    │   │   └── reorder_service.py
    │   │
    │   ├── database/
    │   │   └── supabase.py
    │   │
    │   └── models/
    │
    ├── tests/
    ├── .env.example
    ├── requirements.txt
    ├── Dockerfile
    ├── API_CONTRACT.md
    └── README.md
```

**Note:** This is a suggested backend layout, not a verified listing of existing files. The backend developer should update it to match the actual implementation.

---

## 🗄️ Database Architecture

SmartShop uses Supabase PostgreSQL as its planned centralized business database.

The shared project requirements identify these main tables:

| Table | Purpose |
|---|---|
| `shops` | Shop and business information |
| `products` | Product information |
| `stock` | Inventory records |
| `sales` | Sales transactions |
| `suppliers` | Supplier information |
| `bills` | Supplier bill records |
| `bill_items` | Individual bill products |
| `price_history` | Historical supplier prices |

The database is designed to support business-specific records and authenticated access.

Database access policies, validation, and transaction safeguards must be enforced by the backend and Supabase Row Level Security policies.

---

## 🔌 Backend API Reference

The planned FastAPI backend exposes the following endpoints:

| Method | Endpoint | Description |
|---|---|---|
| POST | `/voice` | Voice-based business interaction |
| POST | `/chat` | Text-based AI conversation |
| POST | `/bill` | Supplier bill processing |
| GET | `/stock` | Retrieve inventory information |
| GET | `/sales` | Retrieve sales information |
| GET | `/suppliers/compare` | Compare supplier prices |
| GET | `/reorder` | Retrieve reorder recommendations |

### Authentication

Business API requests require a valid Supabase access token.

```http
Authorization: Bearer <supabase_access_token>
```

The backend is responsible for validating the token and enforcing business-level authorization.

### API Documentation

Exact request schemas, response formats, file upload fields, and bill-confirmation workflows will be documented in:

`backend/API_CONTRACT.md`

*These endpoints describe the agreed integration plan. They are not represented as currently deployed or fully operational.*

---

## 🔒 Security & Data Integrity

SmartShop is designed around secure and reliable business operations.

Planned safeguards include:

- Supabase-based user authentication.
- Backend JWT verification.
- Row Level Security for business data.
- Server-side protection of secret credentials.
- Input validation before database operations.
- Prevention of duplicate transactions.
- Atomic business updates.
- Prevention of negative inventory.
- Bill review and confirmation before stock changes.
- Physical quantity verification for received goods.

The frontend must never expose Supabase service-role credentials or Gemini API secrets.

---

## 🚀 Deployment

### Frontend

The SmartShop frontend is deployed through Vercel.

**Live Application:**

https://smartshop-livid.vercel.app

### Backend

The backend is planned for deployment on Google Cloud Run.

The production backend URL will be added after deployment and integration.

---

## ⚙️ Local Development Setup

### Prerequisites

- Node.js and npm.
- Python.
- Git.
- A Supabase project.
- Google Gemini API access for backend development.

### 1. Clone the Repository

```bash
git clone https://github.com/maheenshah12/gdg-buildathon-smart-shop.git

cd gdg-buildathon-smart-shop
```

### 2. Configure the Frontend

```bash
cd frontend
npm install
```

Create a `.env.local` file in the `frontend/` directory:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

Start the frontend:

```bash
npm run dev
```

Open:

http://localhost:3000

### 3. Configure the Backend

After the backend implementation is available:

```bash
cd backend
```

Create and activate a Python virtual environment:

```bash
python -m venv .venv
```

Windows CMD:

```cmd
.venv\Scripts\activate
```

Install backend dependencies:

```bash
pip install -r requirements.txt
```

Configure the backend environment variables according to the backend developer's `.env.example`.

Start the FastAPI application using the actual entry point configured by the backend developer.

*The backend startup command and environment variable names should be finalized against the implemented backend files.*

---

## 👥 Team Contributions

SmartShop is developed collaboratively as a full-stack AI application.

| Development Area | Responsibilities |
|---|---|
| Frontend Development | Responsive UI, dashboards, authentication, multilingual interface, user interactions, and API integration |
| Backend Development | FastAPI services, Gemini AI agent, function calling, database operations, business logic, and backend deployment |
| Collaboration | System architecture, API contracts, testing, integration, documentation, and final demonstration |

Both frontend and backend contribute to one unified SmartShop product.

---

## 📊 Project Development Status

| Component | Status |
|---|---|
| Next.js frontend | Completed |
| Responsive dashboard | Completed |
| English, Roman Urdu, Urdu interface | Implemented |
| Supabase authentication | Implemented |
| Protected dashboard routes | Implemented |
| Synthetic demo workflows | Implemented |
| Vercel frontend deployment | Live |
| FastAPI backend integration | Pending |
| Gemini AI business workflows | Pending integration |
| Live bill processing | Pending integration |
| Live inventory and sales operations | Pending integration |
| Supplier intelligence | Pending integration |
| Production backend deployment | Pending |

**Important:** The current live frontend uses synthetic demo data, clearly labeled as demo preview data. Backend-powered business transactions are not yet connected.

---

## 🔮 Future Roadmap

- Fully integrated voice-first AI business employee.
- Real-time Urdu and multilingual voice processing.
- Automated supplier invoice extraction.
- Intelligent inventory forecasting.
- Supplier price and short-delivery detection.
- Cash-aware purchasing recommendations.
- Business performance analytics.
- Production-ready full-stack deployment.

---

## 🎯 Our Vision

We believe every small shopkeeper deserves access to intelligent business technology.

SmartShop aims to reduce manual work, simplify daily operations, and help local businesses make smarter decisions through accessible AI.

**SmartShop — Less Manual Work. Smarter Business. Better Decisions.**

---

<p align="center">

**Developed for DevFest Pakistan 2026 Buildathon**

*GDG Live Pakistan*

</p>
