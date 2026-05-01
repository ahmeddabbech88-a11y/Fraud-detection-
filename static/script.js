const typeLabels = {
	0: "CASH_IN",
	1: "CASH_OUT",
	2: "DEBIT",
	3: "PAYMENT",
	4: "TRANSFER",
	5: "MOBILE_PAYMENT",
	6: "WIRE_TRANSFER",
	7: "REFUND"
};

const elements = {
	txType: document.getElementById("tx-type"),
	amount: document.getElementById("amount"),
	oldBalanceOrig: document.getElementById("old-balance-orig"),
	newBalanceOrig: document.getElementById("new-balance-orig"),
	oldBalanceDest: document.getElementById("old-balance-dest"),
	newBalanceDest: document.getElementById("new-balance-dest"),
	errorMsg: document.getElementById("error-msg"),
	analyzeBtn: document.getElementById("analyze-btn"),
	btnText: document.getElementById("btn-text"),
	btnLoader: document.getElementById("btn-loader"),
	formPanel: document.getElementById("form-panel"),
	resultPanel: document.getElementById("result-panel"),
	resultHeader: document.getElementById("result-header"),
	resultIcon: document.getElementById("result-icon"),
	resultTitle: document.getElementById("result-title"),
	resultTxId: document.getElementById("result-txid"),
	dType: document.getElementById("d-type"),
	dAmount: document.getElementById("d-amount"),
	dSender: document.getElementById("d-sender"),
	dRecipient: document.getElementById("d-recipient"),
	probValue: document.getElementById("prob-value"),
	probBar: document.getElementById("prob-bar"),
	riskLevel: document.getElementById("risk-level"),
	thresholdVal: document.getElementById("threshold-val"),
	reportBtn: document.getElementById("report-btn")
};

function formatMoney(value) {
	return `$${value.toFixed(2)}`;
}

function setError(message) {
	elements.errorMsg.textContent = message;
	elements.errorMsg.classList.remove("hidden");
}

function clearError() {
	elements.errorMsg.textContent = "";
	elements.errorMsg.classList.add("hidden");
}

function setLoading(isLoading) {
	elements.analyzeBtn.disabled = isLoading;
	elements.btnText.classList.toggle("hidden", isLoading);
	elements.btnLoader.classList.toggle("hidden", !isLoading);
}

function getNumericValue(input, label) {
	const parsed = Number.parseFloat(input.value);
	if (Number.isNaN(parsed) || parsed < 0) {
		throw new Error(`${label} must be a non-negative number.`);
	}
	return parsed;
}

async function analyze() {
	clearError();

	if (!elements.txType.value) {
		setError("Please select a transaction type.");
		return;
	}

	let amount;
	let oldBalanceOrig;
	let newBalanceOrig;
	let oldBalanceDest;
	let newBalanceDest;

	try {
		amount = getNumericValue(elements.amount, "Amount");
		oldBalanceOrig = getNumericValue(elements.oldBalanceOrig, "Sender balance before");
		newBalanceOrig = getNumericValue(elements.newBalanceOrig, "Sender balance after");
		oldBalanceDest = getNumericValue(elements.oldBalanceDest, "Recipient balance before");
		newBalanceDest = getNumericValue(elements.newBalanceDest, "Recipient balance after");
	} catch (error) {
		setError(error.message);
		return;
	}

	setLoading(true);

	const payload = {
		tx_type: typeLabels[elements.txType.value],
		amount,
		old_balance_orig: oldBalanceOrig,
		new_balance_orig: newBalanceOrig,
		old_balance_dest: oldBalanceDest,
		new_balance_dest: newBalanceDest
	};

	try {
		const response = await fetch("/predict", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(payload)
		});

		const data = await response.json();

		if (!response.ok) {
			throw new Error(data.error || "Unable to analyze this transaction.");
		}

		renderResult(data);
	} catch (error) {
		setError(error.message);
	} finally {
		setLoading(false);
	}
}

function renderResult(data) {
	const isFraud = data.is_fraud;
	const probability = data.probability;
	const threshold = data.threshold;

	elements.formPanel.classList.add("hidden");
	elements.resultPanel.classList.remove("hidden");

	elements.resultHeader.classList.toggle("fraud", isFraud);
	elements.resultHeader.classList.toggle("legit", !isFraud);
	elements.resultIcon.classList.toggle("fraud-icon", isFraud);
	elements.resultIcon.classList.toggle("legit-icon", !isFraud);
	elements.resultIcon.textContent = isFraud ? "!" : "✓";
	elements.resultTitle.textContent = isFraud ? "Fraud Suspected" : "Legitimate Transaction";
	elements.resultTxId.textContent = `Transaction ID: ${data.transaction_id}`;

	elements.dType.textContent = data.details.type;
	elements.dAmount.textContent = formatMoney(data.details.amount);
	elements.dSender.textContent = formatMoney(data.details.sender_change);
	elements.dRecipient.textContent = formatMoney(data.details.receiver_change);

	elements.probValue.textContent = `${(probability * 100).toFixed(1)}%`;
	elements.probValue.style.color = isFraud ? "var(--red)" : "var(--green)";
	elements.probBar.classList.toggle("bar-fraud", isFraud);
	elements.probBar.classList.toggle("bar-legit", !isFraud);
	elements.probBar.style.width = `${Math.min(100, probability * 100)}%`;

	elements.thresholdVal.textContent = `${(threshold * 100).toFixed(1)}%`;
	elements.riskLevel.textContent = data.risk_level;
	elements.riskLevel.classList.remove("risk-high", "risk-medium", "risk-low", "risk-safe");

	if (data.risk_level === "High") {
		elements.riskLevel.classList.add("risk-high");
	} else if (data.risk_level === "Medium") {
		elements.riskLevel.classList.add("risk-medium");
	} else if (data.risk_level === "Low") {
		elements.riskLevel.classList.add("risk-low");
	} else {
		elements.riskLevel.classList.add("risk-safe");
	}

	elements.reportBtn.classList.remove("reported");
	elements.reportBtn.textContent = "\u2691\u00A0 Report";
}

function reset() {
	elements.formPanel.classList.remove("hidden");
	elements.resultPanel.classList.add("hidden");
	elements.probBar.style.width = "0%";
	elements.reportBtn.classList.remove("reported");
	clearError();
}

elements.reportBtn.addEventListener("click", () => {
	elements.reportBtn.classList.add("reported");
	elements.reportBtn.textContent = "\u2714\u00A0 Reported";
});
