# Fraud Detection Web App

A Flask app that serves a fraud prediction model with a simple JSON API and a web UI.

## Requirements
- Python 3.9+

## Setup
1. Create and activate a virtual environment.
2. Install dependencies:

```bash
pip install -r requirements.txt
```

## Run
```bash
python app.py
```

The app starts on http://127.0.0.1:5000

## API
`POST /predict` expects JSON:

```json
{
  "tx_type": "TRANSFER",
  "amount": 1200.5,
  "old_balance_orig": 5000,
  "new_balance_orig": 3800,
  "old_balance_dest": 200,
  "new_balance_dest": 1400
}
```

Example response:

```json
{
  "transaction_id": "TXN-1A2B3C4D5E6F",
  "probability": 0.72,
  "threshold": 0.5,
  "is_fraud": true,
  "risk_level": "Medium",
  "details": {
    "type": "TRANSFER",
    "amount": 1200.5,
    "sender_change": -1200.5,
    "receiver_change": 1200.0
  }
}
```

## Notes
- Model files are expected at `model/best_model.pkl` and `model/threshold.pkl`.
- `tx_type` must be supported by the trained model.
