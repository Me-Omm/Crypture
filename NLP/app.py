import os
import pandas as pd
from flask import Flask, jsonify, request
from flask_cors import CORS
import tor_fetch  # your Tor connection module
from classify_rule_nlp import classify_url  # ML/NLP classifier

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})

# ---------- Load dataset of illegal .onion URLs ----------
dataset_path = os.path.join("data", "dataset_onion.csv")

def normalize_onion_url(url: str) -> str:
    """Normalize .onion URLs for exact matching"""
    url = url.strip().lower()
    if url.endswith("/"):
        url = url[:-1]
    if url.startswith("http://"):
        url = url[7:]
    elif url.startswith("https://"):
        url = url[8:]
    return url

try:
    df_onion = pd.read_csv(dataset_path, encoding="latin1")
    # Assume CSV has 'url' and 'keywords' columns
    illegal_onion_urls = {normalize_onion_url(u) for u in df_onion['url'].astype(str)}
except Exception as e:
    print(f"[ERROR] Failed to load dataset: {e}")
    illegal_onion_urls = set()

# ---------- Flask Routes ----------
@app.route("/tor_status", methods=["GET"])
def tor_status():
    connected = tor_fetch.test_tor_connection()
    return jsonify({"connected": connected})

@app.route("/predict", methods=["POST"])
def predict():
    data = request.get_json()
    url = data.get("url", "").strip()
    if not url:
        return jsonify({"status": "error", "message": "No URL provided"}), 400

    if not tor_fetch.test_tor_connection():
        return jsonify({"status": "error", "message": "Tor not connected"}), 503

    normalized_url = normalize_onion_url(url)
    result = {"title": url.split("/")[-1] or url}

    # ---------- Handle .onion URLs ----------
    if url.endswith(".onion") or ".onion/" in url:
        # Step 1: Check dataset first
        if normalized_url in illegal_onion_urls:
            ml_result = {
                "final_decision": "ILLEGAL",
                "safe": False,
                "flaggedKeywords": ["dataset match"],
                "confidence": 100.0,
                "status": "blocked"
            }
        else:
            # Step 2: Call ML/NLP classifier
            ml_result = classify_url(url)
            ml_result["safe"] = ml_result["final_decision"] == "LEGAL"
            ml_result["flaggedKeywords"] = ml_result.get("matched_keywords", [])
            ml_result["confidence"] = round(ml_result.get("confidence_illegal", 0.0) * 100, 1)
            ml_result["status"] = "allowed" if ml_result["safe"] else "blocked"

            # 🔹 SKIP saving UNKNOWN / FAILED / 0-confidence results
            if (
                ml_result["final_decision"] not in ["UNKNOWN", None]
                and ml_result.get("reason") != "Failed to fetch or parse"
                and ml_result.get("confidence", 0) > 0
                and not ml_result["safe"]  # only for illegal
            ):
                try:
                    new_entry = {
                        "No.": len(df_onion) + 1,
                        "url": url,
                        "keywords": ",".join(ml_result.get("flaggedKeywords", [])) or "unknown",
                        "label": "Illegal"
                    }
                    df_onion.loc[len(df_onion)] = new_entry
                    df_onion.to_csv(dataset_path, index=False, encoding="latin1")
                    illegal_onion_urls.add(normalized_url)
                    print(f"[INFO] Added new illegal site to dataset: {url}")
                except Exception as e:
                    print(f"[ERROR] Failed to save new illegal site: {e}")
            else:
                print(f"[INFO] Skipped saving UNKNOWN or failed site: {url}")

        return jsonify(ml_result)

    # ---------- Handle non-onion URLs ----------
    else:
        result.update({"status": "passthrough"})
        return jsonify(result)

# ---------- Run Flask ----------
if __name__ == "__main__":
    print("=== Starting Flask App ===")
    app.run(debug=True, port=5000)
