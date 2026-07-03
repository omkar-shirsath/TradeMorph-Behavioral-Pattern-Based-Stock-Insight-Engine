from fastapi import FastAPI
from pydantic import BaseModel
import joblib
import pandas as pd
import numpy as np
import yfinance as yf
import os
from typing import Optional
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 1. DYNAMIC PATH LOADING
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "behavioral_engine_v2.pkl")
FEATURES_PATH = os.path.join(BASE_DIR, "model_features.pkl")

# Load the hybrid stacked model (Random Forest + HistGradientBoosting,
# combined via a StackingClassifier meta-estimator) and its feature list.
# See train_pipeline.py for the full training/evaluation pipeline.
model = None
features = None

try:
    if os.path.exists(MODEL_PATH) and os.path.exists(FEATURES_PATH):
        model = joblib.load(MODEL_PATH)
        features = joblib.load(FEATURES_PATH)
        print(f"SUCCESS: Model and {len(features)} features loaded.")
    else:
        print("WARNING: Model or Features file missing. Run train_pipeline.py.")
except Exception as e:
    print(f"ERROR: Error loading model: {e}")

class TradeData(BaseModel):
    symbol: Optional[str] = None
    holdingTimeDays: Optional[float] = 0
    pnlPercent: Optional[float] = 0
    priceRunupBeforeEntry: Optional[float] = 0
    maxGainAfterExit: Optional[float] = 0
    rsi: Optional[float] = 50


def calculate_behavioral_bias(data: TradeData):
    """
    Genuinely BEHAVIORAL layer: rule-based detection of trading biases
    from the USER's own trade parameters (not the market's state).
    This is the component that justifies the "Behavioral Pattern-Based"
    half of the project title. It is intentionally rule-based rather than
    ML-based, because we have no ground-truth labels for "this trade was
    driven by FOMO" to train a supervised model on.
    """
    biases = []

    rsi_val = data.rsi if data.rsi is not None else 50.0
    runup_val = data.priceRunupBeforeEntry if data.priceRunupBeforeEntry is not None else 0.0
    pnl_val = data.pnlPercent if data.pnlPercent is not None else 0.0
    holding_val = data.holdingTimeDays if data.holdingTimeDays is not None else 0.0
    exit_gain_val = data.maxGainAfterExit if data.maxGainAfterExit is not None else 0.0

    # 1. FOMO (Chasing Peak): bought into an overbought, fast-rising stock
    if rsi_val > 70 and runup_val > 5:
        biases.append("FOMO (Chasing Peak)")

    # 2. Panic Selling (Loss Realization): sold quickly at a loss, stock
    #    then recovered after exit
    if pnl_val < -5 and holding_val < 3 and exit_gain_val > 5:
        biases.append("Panic Selling (Loss Realization)")

    # 3. Loss Aversion (Disposition Effect): held a large loss far too long
    if pnl_val < -15 and holding_val > 30:
        biases.append("Loss Aversion (Disposition Effect)")

    # 4. Overtrading / Scalping Impulsivity: in and out same day for ~nothing
    if 0 < holding_val < 1 and abs(pnl_val) < 2:
        biases.append("Overtrading / Scalping Impulsivity")

    return {
        "identified_biases": biases if biases else ["None (Disciplined execution)"],
        "discipline_score": max(100 - (len(biases) * 30), 10)
    }


def calculate_indicators(df):
    """
    Technical indicators used as ML MODEL INPUT features. These feed the
    market-state classifier (Stable / Crash Risk / Surge Potential) below.
    This is the MARKET layer, not the behavioral layer — it has no concept
    of the user, only of price/volume history.
    """
    # RSI
    delta = df['Close'].diff()
    gain = (delta.where(delta > 0, 0)).rolling(window=14).mean()
    loss = (-delta.where(delta < 0, 0)).rolling(window=14).mean()
    rs = gain / loss
    df['RSI'] = 100 - (100 / (1 + rs))

    # MACD
    ema_12 = df['Close'].ewm(span=12, adjust=False).mean()
    ema_26 = df['Close'].ewm(span=26, adjust=False).mean()
    df['MACD'] = ema_12 - ema_26
    df['MACD_Signal'] = df['MACD'].ewm(span=9, adjust=False).mean()

    # Bollinger Bands
    df['BB_Mid'] = df['Close'].rolling(window=20).mean()
    df['BB_Std'] = df['Close'].rolling(window=20).std()
    df['BB_Upper'] = df['BB_Mid'] + (df['BB_Std'] * 2)
    df['BB_Lower'] = df['BB_Mid'] - (df['BB_Std'] * 2)
    df['Dist_Upper_BB'] = ((df['Close'] - df['BB_Upper']) / df['BB_Upper']) * 100
    df['Dist_Lower_BB'] = ((df['Close'] - df['BB_Lower']) / df['BB_Lower']) * 100

    # SMA/EMA
    df['SMA_20'] = df['Close'].rolling(window=20).mean()
    df['EMA_50'] = df['Close'].ewm(span=50, adjust=False).mean()
    df['Price_vs_SMA20'] = (df['Close'] - df['SMA_20']) / df['SMA_20'] * 100
    df['Price_vs_EMA50'] = (df['Close'] - df['EMA_50']) / df['EMA_50'] * 100

    # Volume
    df['Vol_10d_Avg'] = df['Volume'].rolling(window=10).mean()
    df['Vol_Spike_Ratio'] = df['Volume'] / df['Vol_10d_Avg']

    # Momentum
    df['Momentum_5d'] = df['Close'].pct_change(periods=5) * 100

    return df


@app.post("/predict")
async def predict_behavior(data: TradeData):
    if model is None or features is None:
        return {"error": "Model not trained. Run train_pipeline.py first.", "status": "error"}

    try:
        # 1. Prepare Features
        if data.symbol:
            # If symbol provided, fetch real market context
            ticker = data.symbol if ".NS" in data.symbol else f"{data.symbol}.NS"
            df = yf.download(ticker, period="6mo", interval="1d", progress=False)

            if df.empty:
                return {"error": "Symbol not found", "status": "error"}

            # Handle YFinance multi-index columns for single ticker downloads
            if isinstance(df.columns, pd.MultiIndex):
                df.columns = df.columns.droplevel(-1)

            df = calculate_indicators(df)
            latest = df.iloc[-1]

            input_features = {
                'RSI': float(latest['RSI']),
                'MACD': float(latest['MACD']),
                'MACD_Signal': float(latest['MACD_Signal']),
                'Dist_Upper_BB': float(latest['Dist_Upper_BB']),
                'Dist_Lower_BB': float(latest['Dist_Lower_BB']),
                'Vol_Spike_Ratio': float(latest['Vol_Spike_Ratio']),
                'Momentum_5d': float(latest['Momentum_5d']),
                'Price_vs_SMA20': float(latest['Price_vs_SMA20']),
                'Price_vs_EMA50': float(latest['Price_vs_EMA50'])
            }
        else:
            # Manual Lab Fallback — used when no live symbol context exists.
            # Only RSI and Momentum_5d come from the user; the rest default
            # to neutral values since there is no real market series to
            # compute Bollinger/volume/MA features from.
            input_features = {
                'RSI': float(data.rsi),
                'MACD': 0.0,
                'MACD_Signal': 0.0,
                'Dist_Upper_BB': 0.0,
                'Dist_Lower_BB': 0.0,
                'Vol_Spike_Ratio': 1.0,
                'Momentum_5d': float(data.priceRunupBeforeEntry),
                'Price_vs_SMA20': 0.0,
                'Price_vs_EMA50': 0.0
            }

        # CRITICAL: Enforce exact feature order from training
        input_df = pd.DataFrame([input_features])[features]

        # 2. Run Ensemble Prediction (market-state layer)
        prediction = int(model.predict(input_df)[0])
        prob_array = model.predict_proba(input_df)[0]

        confidence = {
            "STABLE": round(float(prob_array[0]) * 100, 1),
            "CRASH_RISK": round(float(prob_array[1]) * 100, 1),
            "SURGE_POTENTIAL": round(float(prob_array[2]) * 100, 1)
        }

        # Mapping
        labels = {0: "Stable", 1: "Crash Risk", 2: "Surge Potential"}
        explanations = {
            0: "The hybrid model sees no immediate behavioral risk. Market conditions are stable.",
            1: "CRITICAL: Multiple models (Random Forest / Gradient Boosting) detect high exhaustion and crash risk indicators.",
            2: "OPPORTUNITY: Technical alignment suggests strong upward surge potential."
        }

        result_label = labels.get(prediction, "Stable")

        # Update data with fetched/calculated indicators for the bias check below
        if data.symbol:
            data.rsi = input_features['RSI']
            data.priceRunupBeforeEntry = input_features['Momentum_5d']

        # 3. Run behavioral bias detection (behavioral layer — independent of the ML model above)
        bias_result = calculate_behavioral_bias(data)

        # 4. Risk Score Logic (separate rule-based risk layer, not an ML output)
        risk_score = 15
        if input_features['RSI'] > 70: risk_score += 35
        if input_features['RSI'] < 30: risk_score += 20
        if abs(input_features['Momentum_5d']) > 5: risk_score += 25
        risk_score = min(risk_score, 100)

        return {
            "label": result_label,
            "explanation": explanations.get(prediction, "Analysis complete."),
            "confidence": confidence,
            "is_risky": prediction != 0,
            "risk_score": risk_score,
            "status": "success",
            "features_analyzed": input_features,
            "identified_biases": bias_result["identified_biases"],
            "discipline_score": bias_result["discipline_score"]
        }

    except Exception as e:
        print(f"Prediction Error: {e}")
        return {"error": str(e), "status": "error"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
