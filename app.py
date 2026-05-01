from flask import Flask, jsonify, render_template, request
import joblib
import os
import uuid

import pandas as pd


app = Flask(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "model", "best_model.pkl")
THRESHOLD_PATH = os.path.join(BASE_DIR, "model", "threshold.pkl")

model = joblib.load(MODEL_PATH)
threshold = float(joblib.load(THRESHOLD_PATH))


def get_allowed_types():
	preprocessor = getattr(model, "named_steps", {}).get("preprocessor")
	if preprocessor is None:
		return None
	cat_transformer = getattr(preprocessor, "named_transformers_", {}).get("cat")
	if cat_transformer is None:
		return None
	categories = getattr(cat_transformer, "categories_", None)
	if not categories:
		return None
	return set(categories[0])


ALLOWED_TYPES = get_allowed_types()


def parse_float(value, field):
	try:
		parsed = float(value)
	except (TypeError, ValueError):
		raise ValueError(f"Invalid value for {field}.")
	if parsed < 0:
		raise ValueError(f"{field} must be non-negative.")
	return parsed


@app.route("/")
def index():
	return render_template("index.html")


@app.route("/predict", methods=["POST"])
def predict():
	if not request.is_json:
		return jsonify({"error": "Request must be JSON."}), 400

	payload = request.get_json(silent=True) or {}

	tx_type = payload.get("tx_type")
	if not tx_type:
		return jsonify({"error": "Transaction type is required."}), 400

	if ALLOWED_TYPES is not None and tx_type not in ALLOWED_TYPES:
		return jsonify({"error": "Unsupported transaction type for this model."}), 400

	try:
		amount = parse_float(payload.get("amount"), "amount")
		old_balance_orig = parse_float(payload.get("old_balance_orig"), "sender balance before")
		new_balance_orig = parse_float(payload.get("new_balance_orig"), "sender balance after")
		old_balance_dest = parse_float(payload.get("old_balance_dest"), "recipient balance before")
		new_balance_dest = parse_float(payload.get("new_balance_dest"), "recipient balance after")
	except ValueError as exc:
		return jsonify({"error": str(exc)}), 400

	sender_change = new_balance_orig - old_balance_orig
	receiver_change = new_balance_dest - old_balance_dest
	error_value = abs(sender_change) - receiver_change
	verification_error = amount - receiver_change

	features = {
		"type": tx_type,
		"amount": amount,
		"oldbalanceOrig": old_balance_orig,
		"newbalanceOrig": new_balance_orig,
		"oldbalanceDest": old_balance_dest,
		"newbalanceDest": new_balance_dest,
		"sender_change": sender_change,
		"receiver_change": receiver_change,
		"error": error_value,
		"verification_error": verification_error,
	}

	df = pd.DataFrame([features])
	probability = float(model.predict_proba(df)[0][1])
	is_fraud = probability >= threshold

	if probability >= max(0.8, threshold):
		risk_level = "High"
	elif probability >= threshold:
		risk_level = "Medium"
	elif probability >= 0.3:
		risk_level = "Low"
	else:
		risk_level = "Safe"

	response = {
		"transaction_id": f"TXN-{uuid.uuid4().hex[:12].upper()}",
		"probability": probability,
		"threshold": threshold,
		"is_fraud": is_fraud,
		"risk_level": risk_level,
		"details": {
			"type": tx_type,
			"amount": amount,
			"sender_change": sender_change,
			"receiver_change": receiver_change,
		},
	}

	return jsonify(response)


if __name__ == "__main__":
	app.run(debug=True)
