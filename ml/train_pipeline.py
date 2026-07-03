import pandas as pd
import numpy as np
import yfinance as yf
from sklearn.ensemble import RandomForestClassifier, StackingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.svm import SVC
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.metrics import classification_report, confusion_matrix
import joblib
import time
import matplotlib.pyplot as plt
import seaborn as sns

"""
TradeMorph — Market State Prediction Pipeline
================================================
Trains a stacked ensemble (Random Forest + HistGradientBoosting, with a
HistGradientBoosting meta-estimator) to classify a stock's near-term
(7-day) market state as Stable / Crash Risk / Surge Potential, using
purely technical indicators (RSI, MACD, Bollinger Bands, volume, moving
averages).

This is the MARKET layer of TradeMorph, not the behavioral layer. The
behavioral pattern detection (FOMO, panic selling, loss aversion,
overtrading) lives separately in predict.py's calculate_behavioral_bias(),
as a rule-based system operating on the user's own trade history rather
than on market data. The two layers are evaluated and explained
separately — see README.md for the full architecture.

Labels are derived purely from historical forward returns (no human
judgment / no lookahead bias): a day is labeled Crash Risk if the price
fell >4% over the following 7 days, Surge Potential if it rose >5%, and
Stable otherwise. Train/test split is chronological (pre-2023 / 2023+),
not random, to avoid leaking future information into training.
"""

# Constants
SYMBOLS = [
    "RELIANCE.NS", "TCS.NS", "INFY.NS", "HDFCBANK.NS", "WIPRO.NS", 
    "SBIN.NS", "ICICIBANK.NS", "ITC.NS", "BHARTIARTL.NS", "KOTAKBANK.NS",
    "LT.NS", "AXISBANK.NS", "ASIANPAINT.NS", "MARUTI.NS", "SUNPHARMA.NS",
    "TITAN.NS", "BAJFINANCE.NS", "HINDUNILVR.NS", "ADANIENT.NS", "JSWSTEEL.NS"
]

# GLOBAL FEATURE ORDER - This is the "Truth" for the model
FEATURES = [
    'RSI', 'MACD', 'MACD_Signal', 'Dist_Upper_BB', 'Dist_Lower_BB', 
    'Vol_Spike_Ratio', 'Momentum_5d', 'Price_vs_SMA20', 'Price_vs_EMA50'
]

def add_technical_indicators(df):
    """Calculates purely historical technical features without lookahead bias."""
    # RSI (14 days)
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

    # Moving Averages (SMA/EMA) - New Professional Addition
    df['SMA_20'] = df['Close'].rolling(window=20).mean()
    df['EMA_50'] = df['Close'].ewm(span=50, adjust=False).mean()
    df['Price_vs_SMA20'] = (df['Close'] - df['SMA_20']) / df['SMA_20'] * 100
    df['Price_vs_EMA50'] = (df['Close'] - df['EMA_50']) / df['EMA_50'] * 100

    # Volume Spike Profile
    df['Vol_10d_Avg'] = df['Volume'].rolling(window=10).mean()
    df['Vol_Spike_Ratio'] = df['Volume'] / df['Vol_10d_Avg']

    # Short-term Price Momentum (Past 5 days return)
    df['Momentum_5d'] = df['Close'].pct_change(periods=5) * 100
    
    return df

def fetch_and_prepare_data(symbols=SYMBOLS):
    dfs = []
    print("Ingesting historical data and engineering features...", flush=True)
    for sym in symbols:
        try:
            df = yf.download(sym, period="10y", interval="1d", progress=False)
            
            if isinstance(df.columns, pd.MultiIndex):
                df.columns = df.columns.droplevel(-1) 
                
            if df.empty or len(df) < 100:
                continue
                
            df = add_technical_indicators(df)
            
            # UPGRADE: 7-Day Prediction Horizon
            df['Future_Return_7d'] = (df['Close'].shift(-7) - df['Close']) / df['Close'] * 100
            
            # Create categorical labels
            conditions = [
                (df['Future_Return_7d'] < -4.0), # Stricter crash threshold for 7 days
                (df['Future_Return_7d'] > 5.0)   # Stricter surge threshold for 7 days
            ]
            choices = [1, 2]
            df['Label'] = np.select(conditions, choices, default=0)
            
            df = df.dropna()
            df.reset_index(inplace=True)
            df['Symbol'] = sym
            dfs.append(df)
            
            time.sleep(0.1)
        except Exception as e:
            print(f"Error processing {sym}: {e}")
            
    if dfs:
        return pd.concat(dfs, ignore_index=True)
    return None

def train():
    df = fetch_and_prepare_data()
    if df is None or len(df) == 0:
        print("Dataset generation failed.", flush=True)
        return

    df['Date'] = pd.to_datetime(df['Date'])
    train_df = df[df['Date'].dt.year < 2023]
    test_df = df[df['Date'].dt.year >= 2023]
    
    X_train = train_df[FEATURES]
    y_train = train_df['Label']
    X_test = test_df[FEATURES]
    y_test = test_df['Label']
    
    # --- BALANCED SAMPLING ---
    # To prevent the model from overfitting to the 'Normal' class, 
    # we'll keep all minority samples and downsample the majority class.
    normal_indices = train_df[train_df['Label'] == 0].index
    crash_indices = train_df[train_df['Label'] == 1].index
    surge_indices = train_df[train_df['Label'] == 2].index
    
    # We want a more even distribution (e.g. 2:1 ratio max)
    target_normal_count = min(len(normal_indices), (len(crash_indices) + len(surge_indices)) * 2)
    
    sampled_normal_indices = np.random.choice(normal_indices, target_normal_count, replace=False)
    balanced_indices = np.concatenate([sampled_normal_indices, crash_indices, surge_indices])
    
    train_balanced = train_df.loc[balanced_indices].sample(frac=1, random_state=42) # Shuffle
    
    X_train = train_balanced[FEATURES]
    y_train = train_balanced['Label']
    
    print(f"Balanced Train Dataset Size: {len(X_train)} (0: {len(sampled_normal_indices)}, 1: {len(crash_indices)}, 2: {len(surge_indices)})", flush=True)
    
    X_test = test_df[FEATURES]
    y_test = test_df['Label']

    # --- HYBRID ENSEMBLE ARCHITECTURE ---
    # We are using an "All-Tree" Ensemble (RF + Gradient Boosting)
    # This is superior to SVM/Logistic for technical indicator time-series.
    print("Initializing Modern Gradient Boosting Ensemble...", flush=True)
    
    from sklearn.ensemble import HistGradientBoostingClassifier

    # 1. Random Forest (Excellent for handling noise)
    rf = RandomForestClassifier(
        n_estimators=200, 
        max_depth=15, 
        min_samples_leaf=5, 
        random_state=42, 
        class_weight="balanced"
    )
    
    # 2. HistGradientBoosting (Modern, fast, and handles non-linearities perfectly)
    gb = HistGradientBoostingClassifier(
        max_iter=100,
        max_depth=10,
        learning_rate=0.1,
        random_state=42,
        class_weight="balanced"
    )

    # Base estimators for stacking
    estimators = [
        ('rf', rf),
        ('gb', gb)
    ]

    # The Stacking Classifier
    model = StackingClassifier(
        estimators=estimators, 
        final_estimator=HistGradientBoostingClassifier(class_weight="balanced", random_state=42),
        cv=5, 
        n_jobs=-1
    )

    print("Training High-Performance Model (Optimized for 7-day windows)...", flush=True)
    model.fit(X_train, y_train)

    # Evaluation
    predictions = model.predict(X_test)
    print("\n--- Modern Ensemble Evaluation (Chronological) ---")
    print(classification_report(y_test, predictions, target_names=["Normal", "Crash Risk (1)", "Surge Risk (2)"]))

    # 1. Plot Confusion Matrix
    print("Generating Confusion Matrix Plot...", flush=True)
    cm = confusion_matrix(y_test, predictions)
    plt.figure(figsize=(10, 8))
    sns.heatmap(cm, annot=True, fmt='d', cmap='YlGnBu', 
                xticklabels=["Normal", "Crash Risk", "Surge Potential"], 
                yticklabels=["Normal", "Crash Risk", "Surge Potential"])
    plt.title("AI Accuracy: Actual vs Predicted Behaviors", fontsize=14, fontweight='bold', pad=15)
    plt.xlabel("Predicted Label", fontsize=12, labelpad=10)
    plt.ylabel("Actual Label", fontsize=12, labelpad=10)
    plt.tight_layout()
    plt.savefig("confusion_matrix.png", dpi=300)
    plt.close()

    # 2. Plot Feature Importance (Permutation-based for Stacking Classifier)
    print("Generating Feature Importance Plot (via Permutation Importance)...", flush=True)
    from sklearn.inspection import permutation_importance
    result = permutation_importance(model, X_test, y_test, n_repeats=5, random_state=42, n_jobs=-1)
    importances = result.importances_mean
    
    sorted_idx = importances.argsort()
    plt.figure(figsize=(10, 6))
    plt.barh(np.array(FEATURES)[sorted_idx], importances[sorted_idx], color='#008080', height=0.5)
    plt.title("Why did the AI flag a trade? (Feature Importance)", fontsize=14, fontweight='bold', pad=15)
    plt.xlabel("Importance Score (Permutation Mean)", fontsize=12, labelpad=10)
    plt.tight_layout()
    plt.savefig("feature_importance.png", dpi=300)
    plt.close()
    
    print("Plots generated successfully: feature_importance.png & confusion_matrix.png", flush=True)
    
    # Save Model
    joblib.dump(model, "behavioral_engine_v2.pkl")
    # Save features list so inference knows what to pass
    joblib.dump(FEATURES, "model_features.pkl")
    print("Modern Ensemble saved as behavioral_engine_v2.pkl", flush=True)

if __name__ == "__main__":
    train()
