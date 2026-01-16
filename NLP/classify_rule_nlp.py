
# classify_rule_nlp.py
import os
import sys
import pandas as pd
import numpy as np
from url_scraper import extract_page_data
from tor_fetch import fetch_html
from urllib.parse import urlparse
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

# Try sentence-transformers if installed
USE_EMBEDDINGS = False
embedder = None
try:
    from sentence_transformers import SentenceTransformer
    embedder = SentenceTransformer("all-MiniLM-L6-v2")
    USE_EMBEDDINGS = True
    print("[INFO] Using Sentence-Transformers embeddings.")
except Exception:
    print("[INFO] sentence-transformers not available — using TF-IDF.")

# ---------- CONFIG ----------
DATA_FILE = os.path.join("Data", "dataset_onion.csv")
TFIDF_MIN_DF = 1
KEYWORD_MATCH_THRESHOLD = 1
COSINE_ILLEGAL_THRESHOLD = 0.45

# ---------- Load dataset ----------
if not os.path.exists(DATA_FILE):
    print(f"[ERROR] Dataset missing at {DATA_FILE}")
    sys.exit(1)

df = pd.read_csv(DATA_FILE, encoding="latin1")
if "url" not in df.columns or "keywords" not in df.columns:
    print("[ERROR] Dataset must have 'url' and 'keywords' columns.")
    sys.exit(1)

url_to_keywords = {}
dataset_texts = []
for _, r in df.iterrows():
    u = str(r["url"]).strip()
    k = str(r["keywords"]).strip().lower()
    url_to_keywords[u] = k
    dataset_texts.append(k)

# TF-IDF fallback
tfidf = None
tfidf_matrix = None
if not USE_EMBEDDINGS:
    tfidf = TfidfVectorizer(stop_words="english", min_df=TFIDF_MIN_DF, ngram_range=(1, 2))
    tfidf_matrix = tfidf.fit_transform(dataset_texts)

dataset_embeddings = None
if USE_EMBEDDINGS:
    dataset_embeddings = embedder.encode(dataset_texts, convert_to_numpy=True, show_progress_bar=False)


def is_onion(url):
    return url.strip().lower().endswith(".onion") or ".onion/" in url.lower()


def compute_similarity(candidate_text):
    candidate_text = str(candidate_text).strip()
    if candidate_text == "":
        return 0.0
    if USE_EMBEDDINGS:
        try:
            cand_emb = embedder.encode([candidate_text], convert_to_numpy=True)
            sims = cosine_similarity(cand_emb, dataset_embeddings)[0]
            return float(np.max(sims))
        except:
            pass
    try:
        cand_vec = tfidf.transform([candidate_text])
        sims = cosine_similarity(cand_vec, tfidf_matrix)[0]
        return float(np.max(sims))
    except:
        return 0.0


def classify_url(url):
    url = url.strip()
    parsed = urlparse(url)
    host = parsed.netloc.lower() if parsed.netloc else url.lower()

    # 1 .com / .in -> LEGAL
    if host.endswith(".com") or host.endswith(".in"):
        return {
            "final_decision": "LEGAL",
            "reason": ".com/.in domain",
            "confidence_illegal": 0.0,
            "matched_keywords": [],
            "max_similarity": 0.0
        }

    # 2 Exact onion URL in dataset -> ILLEGAL
    if url in url_to_keywords:
        return {
            "final_decision": "ILLEGAL",
            "reason": "Exact URL in dataset",
            "confidence_illegal": 1.0,
            "matched_keywords": url_to_keywords[url].split(),
            "max_similarity": 1.0
        }

    # 3 Scrape & analyze new/unknown site (works for onion + normal)
    dataset_kw_set = set()
    for t in dataset_texts:
        for tok in t.split():
            dataset_kw_set.add(tok.strip())

    #  NEW LOGIC: fetch HTML once, reuse it to avoid half-loaded pages
    html_data = fetch_html(url)
    scraped = extract_page_data(url, dataset_keywords=dataset_kw_set, html_override=html_data)
    if not scraped:
        return {
            "final_decision": "UNKNOWN",
            "reason": "Failed to fetch or parse",
            "confidence_illegal": 0.0
        }

    matched = scraped.get("matched_keywords", [])

    # --- Keyword-based decision ---
    STRONG_KEYWORD_THRESHOLD = 2
    if len(matched) >= STRONG_KEYWORD_THRESHOLD:
        conf_kw = min(0.6 + 0.12 * len(matched), 0.99)
        max_sim = compute_similarity(scraped["clean_text"])
        blended = min(1.0, 0.65 * conf_kw + 0.35 * max_sim)
        return {
            "final_decision": "ILLEGAL",
            "reason": f"Keyword match ({len(matched)}) >= {STRONG_KEYWORD_THRESHOLD}",
            "confidence_illegal": float(blended),
            "matched_keywords": matched,
            "max_similarity": float(max_sim),
            "title": scraped.get("title", ""),
            "preview": scraped.get("preview", "")
        }

    # --- Semantic similarity fallback ---
    max_sim = compute_similarity(scraped["clean_text"])
    if max_sim >= COSINE_ILLEGAL_THRESHOLD:
        conf = float(min(0.95, 0.4 + 0.8 * (max_sim - COSINE_ILLEGAL_THRESHOLD) / (1 - COSINE_ILLEGAL_THRESHOLD)))
        return {
            "final_decision": "ILLEGAL",
            "reason": f"Semantic similarity >= {COSINE_ILLEGAL_THRESHOLD}",
            "confidence_illegal": conf,
            "matched_keywords": matched,
            "max_similarity": float(max_sim),
            "title": scraped.get("title", ""),
            "preview": scraped.get("preview", "")
        }

    # --- Otherwise, LEGAL ---
    return {
        "final_decision": "LEGAL",
        "reason": "No strong keyword match & low similarity",
        "confidence_illegal": float(max_sim),
        "matched_keywords": matched,
        "max_similarity": float(max_sim),
        "title": scraped.get("title", ""),
        "preview": scraped.get("preview", "")
    }


# ---------------- CLI ----------------
if __name__ == "__main__":
    url = input("Enter website URL (.onion / .com / .in): ").strip()
    result = classify_url(url)
    print("\n=== RESULT ===")
    print("Decision:", result.get("final_decision"))
    print("Reason:", result.get("reason"))
    print("Confidence (illegal likelihood 0..1):", result.get("confidence_illegal"))
    print("Matched keywords:", result.get("matched_keywords"))
    print("Max similarity to dataset (0..1):", result.get("max_similarity"))
    if "title" in result:
        print("Title:", result["title"])
    if "preview" in result:
        print("\nPreview (truncated):\n", result["preview"])
