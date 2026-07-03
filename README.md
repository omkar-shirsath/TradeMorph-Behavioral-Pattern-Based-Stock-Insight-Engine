# 📈 TradeMorph — Behavioral Pattern-Based Stock Insight Engine

<div align="center">

![TradeMorph](https://img.shields.io/badge/TradeMorph-Stock%20Insight%20Engine-6C63FF?style=for-the-badge&logoColor=white)

[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-Express-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Python](https://img.shields.io/badge/Python-FastAPI-009688?style=flat-square&logo=python&logoColor=white)](https://fastapi.tiangolo.com/)
[![MongoDB](https://img.shields.io/badge/Database-MongoDB-47A248?style=flat-square&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![scikit-learn](https://img.shields.io/badge/ML-scikit--learn-F7931E?style=flat-square&logo=scikit-learn&logoColor=white)](https://scikit-learn.org/)

*A full-stack stock analysis platform combining ML-based market state prediction with rule-based behavioral bias detection.*

</div>

---

## 🌟 Overview

TradeMorph is a three-layer stock insight system that helps traders understand both **market conditions** and their own **trading psychology**. It combines live market data, a trained stacked-ensemble ML model, and a behavioral bias detector into a single, interactive dashboard.

> This README documents exactly what each layer does and doesn't do — including the ML model's accuracy, the rule-based bias detector, and all known limitations.

---

## 🏗️ Architecture — Three Independent Layers

TradeMorph is not one model. It's three separate systems, each answering a different question:

```
┌─────────────────────────────────────────────────────────────┐
│                        TradeMorph                           │
│                                                             │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────────┐   │
│  │   Layer 1    │  │   Layer 2    │  │    Layer 3     │   │
│  │  Market Data │  │  ML Predict  │  │  Behavioral    │   │
│  │  (Node.js)   │  │  (Python)    │  │  Bias Engine   │   │
│  │              │  │              │  │  (Rule-Based)  │   │
│  │ RSI, Charts  │  │ Stacked      │  │ FOMO, Panic,   │   │
│  │ Price Feed   │  │ Ensemble     │  │ Loss Aversion  │   │
│  └──────────────┘  └──────────────┘  └────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### Layer 1 — Market Data (`server/controllers/marketController.js`)

Fast-path live data fetched directly from Yahoo Finance. Computes a simplified RSI and applies a hardcoded Buy/Sell/Hold rule:

| RSI Range | Signal |
|-----------|--------|
| RSI > 70  | SELL   |
| RSI < 30  | BUY    |
| Otherwise | HOLD   |

> ⚠️ **Not ML. Not the trained model.** Used for fast page-load display (price charts, day high/low, 52-week range). Does not call the Python service for every request.

---

### Layer 2 — Market State Prediction (`ml/predict.py`, `ml/train_pipeline.py`)

The actual trained ML model: a **stacked ensemble** combining:
- **Random Forest** (200 trees)
- **HistGradientBoosting**
- Combined via a `StackingClassifier` with a HistGradientBoosting meta-estimator

**Trained on:** 10 years of daily data across 20 NSE stocks.

**Predicts one of three classes:**
- 🟢 **Stable**
- 🔴 **Crash Risk**
- 🚀 **Surge Potential**

**From 9 technical features:**

| Feature | Description |
|---------|-------------|
| RSI | Relative Strength Index (14-period) |
| MACD | Moving Average Convergence Divergence |
| BB_Upper_Dist | Distance from Bollinger Band upper |
| BB_Lower_Dist | Distance from Bollinger Band lower |
| Volume_Spike_Ratio | Volume vs. 20-day average |
| Momentum_5d | 5-day price % change |
| MA_20 | 20-day moving average |
| MA_50 | 50-day moving average |
| MA_200 | 200-day moving average |

**Label generation (no human judgment, no lookahead bias):**
- 📉 **Crash Risk** → 7-day forward return < −4%
- 📈 **Surge Potential** → 7-day forward return > +5%
- ➡️ **Stable** → otherwise

**Training methodology:**
- ✅ Chronological train/test split (train pre-2023, test on 2023+) — no data leakage
- ✅ Class imbalance handled via `class_weight="balanced"` + majority-class downsampling

**Known accuracy:** ≈ 53–54% overall — see [Limitations](#-known-limitations) for details.

---

### Layer 3 — Behavioral Bias Engine (`ml/predict.py` → `calculate_behavioral_bias()`)

The layer that justifies the **"Behavioral Pattern-Based"** title. It's **rule-based by design**, operating on the **user's own trade parameters** — not on market data:

| Bias Detected | Rule Applied |
|---|---|
| 🔥 FOMO (Chasing Peak) | RSI > 70 AND pre-entry momentum > 5% |
| 😱 Panic Selling (Loss Realization) | P/L < −5% AND held < 3 days AND price rose >5% after exit |
| 😰 Loss Aversion (Disposition Effect) | P/L < −15% AND held > 30 days |
| ⚡ Overtrading / Scalping Impulsivity | held < 1 day AND \|P/L\| < 2% |

> **Why rule-based?** There is no ground-truth dataset of "this specific trade was driven by FOMO" to train a supervised model on. This is a deliberate design choice, not an oversight.

---

## 🖥️ Features & Pages

| Page | Description |
|------|-------------|
| **Landing Page** | Marketing overview with feature highlights |
| **Login / Register** | JWT-secured authentication |
| **Dashboard** | Portfolio summary, live stock widgets, ML predictions |
| **Market Explorer** | Search and browse NSE/BSE stocks with live data |
| **Stock Detail** | Deep-dive: price charts, technical indicators, ML verdict, news feed |
| **Portfolio** | Holdings overview with P/L tracking |
| **Trade History (Execution Ledger)** | All buy/sell transactions (shown as Inward/Outward) |
| **Watchlist** | Saved stocks for quick monitoring |
| **Behavioral Insight Lab** | Manual trade parameter entry → bias detection output |

---

## 🏷️ UI Label Mapping

Several dashboard labels use psychology-flavored names for standard technical/ML values:

| UI Label | Actual Source |
|----------|---------------|
| Psychological RSI / Market Exhaustion | Standard RSI(14), unmodified |
| Emotional Momentum / Entry Velocity | `Momentum_5d` (5-day % price change) |
| Neural Confidence | `predict_proba()` of predicted class (genuine ML output) |
| Rational Path | `confidence.STABLE` |
| Emotional Deviation | `max(confidence.CRASH_RISK, confidence.SURGE_POTENTIAL)` |
| FOMO_BUY / PREMATURE_EXIT | Frontend relabeling of Crash Risk / Surge Potential (contextual to buy/sell action) |
| Vector Verdict / Behavioral Tags | Output of `calculate_behavioral_bias()` (Layer 3) |
| Risk Score | Rule-based score (base 15, +35/+20/+25 for RSI/momentum thresholds) — not an ML output |
| Inward / Outward | Buy / Sell |
| Portfolio Volatility | `\|P/L%\| × 1.5` — simple multiplier, not true statistical volatility |
| AI Verdict: Unverified | Frontend fallback tag when `/check-behavior` call fails or times out |

---

## ⚠️ Known Limitations

1. **Model accuracy is below the majority-class baseline.**
   ≈53–54% overall vs. ≈80% if the model always predicted "Stable."
   Precision on Crash Risk / Surge Potential is ≈12%. This reflects a genuine challenge: predicting 7-day price moves from technical indicators alone, without news or sentiment context.

2. **Behavioral bias detection is not yet wired to real trade history.**
   Works correctly (verified via the Manual Lab) but currently requires manually entered trade parameters rather than auto-pulling from closed positions in the Execution Ledger.

3. **Three independent layers, not one unified model.**
   By design — separating fast display logic, learned market prediction, and interpretable rule-based bias detection.

4. **News/sentiment is display-only.**
   Headlines and StockTwits sentiment are fetched and shown (`newsController.js`) but are not yet model input features. Adding this would require historical sentiment data not available from a live API alone.

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 19, Vite, Tailwind CSS, Recharts, Lucide Icons |
| **Backend** | Node.js, Express.js, Mongoose, JWT, bcryptjs |
| **ML Service** | Python, FastAPI, scikit-learn, joblib, pandas |
| **Database** | MongoDB |
| **Market Data** | Yahoo Finance (`yfinance` in Python, `yahoo-finance2` in Node) |
| **News / Social** | Google News RSS, StockTwits API |

---

## 📁 Project Structure

```
TradeMorph/
├── client/                        # React frontend (Vite)
│   └── src/
│       ├── pages/
│       │   ├── LandingPage.jsx
│       │   ├── Login.jsx
│       │   ├── Dashboard.jsx
│       │   ├── MarketExplorer.jsx
│       │   ├── StockDetail.jsx
│       │   ├── PortfolioPage.jsx
│       │   ├── TradeHistoryPage.jsx
│       │   ├── WatchlistPage.jsx
│       │   └── BehavioralInsight.jsx
│       ├── components/
│       ├── context/
│       └── App.jsx
│
├── server/                        # Node.js / Express backend
│   ├── controllers/
│   │   ├── authController.js      # Register, login, JWT
│   │   ├── marketController.js    # Layer 1: Live price + simplified RSI
│   │   ├── tradeController.js     # Buy/sell logging
│   │   ├── newsController.js      # Headlines + StockTwits
│   │   └── aiController.js        # Proxy to ML service
│   ├── models/
│   ├── routes/
│   └── server.js
│
├── ml/                            # Python ML service (FastAPI)
│   ├── predict.py                 # Layer 2 (ML inference) + Layer 3 (behavioral bias)
│   ├── train_pipeline.py          # Training & evaluation script
│   ├── behavioral_engine_v2.pkl   # Trained stacked ensemble (36 MB)
│   ├── model_features.pkl         # Feature list for inference
│   ├── confusion_matrix.png       # Evaluation output
│   ├── feature_importance.png     # Feature importance chart
│   └── requirements.txt
│
└── package.json                   # Root dependencies
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** v18+
- **Python** 3.10+
- **MongoDB** (local or [Atlas](https://www.mongodb.com/atlas))

### 1. Clone the Repository

```bash
git clone https://github.com/omkar-shirsath/TradeMorph-Behavioral-Pattern-Based-Stock-Insight-Engine.git
cd TradeMorph-Behavioral-Pattern-Based-Stock-Insight-Engine
```

### 2. Environment Setup

Create a `.env` file in the root directory:

```env
MONGO_URI=mongodb://127.0.0.1:27017/trademorph
JWT_SECRET=your_jwt_secret_here
PORT=5000
```

### 3. Start the ML Service (Port 8000)

```bash
cd ml
pip install -r requirements.txt
python predict.py
```

### 4. Start the Backend (Port 5000)

```bash
cd server
npm install
node server.js
# or with auto-reload:
npm run dev
```

### 5. Start the Frontend (Port 5173)

```bash
cd client
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## 🔁 Retraining the Model

To retrain the model from scratch (regenerates `.pkl`, confusion matrix, and feature importance chart):

```bash
cd ml
python train_pipeline.py
```

> Training fetches 10 years of historical data for 20 NSE stocks and may take several minutes depending on network speed.

---

## 📊 Model Evaluation Artifacts

| File | Description |
|------|-------------|
| `ml/confusion_matrix.png` | Confusion matrix on 2023+ held-out test set |
| `ml/feature_importance.png` | Feature importance from the base Random Forest |

---

## 🔌 API Endpoints

All routes are prefixed with `/api`:

| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Login and receive a JWT |
| GET | `/api/market/:symbol` | Live price, RSI, chart data |
| GET | `/api/news/:symbol` | News headlines + StockTwits sentiment |
| POST | `/api/trade` | Log a buy/sell transaction |
| GET | `/api/trade/history` | Retrieve user's trade history |
| POST | `/api/ai/check-behavior` | Behavioral bias analysis (proxies to ML service) |

---

## 🗺️ Roadmap

- [ ] Auto-wire behavioral bias detection to real closed trade positions from the Execution Ledger
- [ ] Integrate news/sentiment data as ML model input features
- [ ] Add portfolio-level risk aggregation
- [ ] Add backtesting module for strategy simulation
- [ ] Deploy the ML service to a persistent cloud endpoint

---

## 📄 License

This project is for educational and portfolio purposes.

---

<div align="center">
Built with 🧠 + 📉 by the TradeMorph team
</div>

