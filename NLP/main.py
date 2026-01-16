
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score
import joblib
from url_scraper import extract_page_data

# ========== DATASET & MODEL FILES ==========
DATASET_FILE = "Data/dataset_onion.csv"  # Your labeled onion dataset
MODEL_FILE = "classifier.pkl"
VECTORIZER_FILE = "vectorizer.pkl"

# ========== LOAD DATASET ==========
try:
    df = pd.read_csv(DATASET_FILE, encoding='latin1')
except FileNotFoundError:
    print(f"[ERROR] Dataset file '{DATASET_FILE}' not found!")
    exit()

# Ensure required columns exist
if not {"url", "keywords", "label"}.issubset(df.columns):
    print("[ERROR] Dataset must have columns: url, keywords, label")
    exit()

# ========== TRAIN OR LOAD MODEL (only for reference, not used in unknown onion check) ==========
try:
    clf = joblib.load(MODEL_FILE)
    vectorizer = joblib.load(VECTORIZER_FILE)
    print("[INFO] Loaded existing model and vectorizer.")
except:
    print("[INFO] Training new model from dataset...")
    X = df["keywords"].astype(str)
    y = df["label"].astype(str)

    vectorizer = TfidfVectorizer(
        stop_words="english",
        min_df=2,
        max_df=0.8
    )

    X_vec = vectorizer.fit_transform(X)
    X_train, X_test, y_train, y_test = train_test_split(
        X_vec, y, test_size=0.2, random_state=42
    )

    clf = RandomForestClassifier(n_estimators=100, random_state=42)
    clf.fit(X_train, y_train)
    y_pred = clf.predict(X_test)
    print(f"[INFO] Model Accuracy: {accuracy_score(y_test, y_pred) * 100:.2f}%")

    joblib.dump(clf, MODEL_FILE)
    joblib.dump(vectorizer, VECTORIZER_FILE)
    print("[INFO] Model and vectorizer saved.")

# ========== HELPER FUNCTIONS ==========
def is_onion(url):
    return url.endswith(".onion") or ".onion/" in url

def check_site(url):
    url = url.strip()

    # Case 1: Normal domain (.com, .in, etc.)
    if not is_onion(url):
        print("[INFO] Non-onion site detected. Connecting via Tor...")
        data = extract_page_data(url)
        if data:
            print("\n=== PAGE TITLE ===")
            print(data["title"])
            print("\n[LEGAL] This site appears to be legal.")
        return

    # Case 2: Onion site present in dataset
    if url in df["url"].values:
        label = df.loc[df["url"] == url, "label"].values[0]
        if label.lower() == "illegal":
            print("[BLOCKED] This onion site is flagged as illegal (from dataset).")
        else:
            print("[LEGAL] This onion site is safe (from dataset).")
        return

    # Case 3: Onion site not in dataset → scrape & keyword check
    print("[INFO] Unknown onion site. Scraping via Tor...")
    dataset_keywords = set(" ".join(df["keywords"].astype(str).str.lower()).split())
    data = extract_page_data(url, dataset_keywords)

    if not data:
        print("[ERROR] Could not scrape the site.")
        return

    # Show scraped content
    print("\n=== PAGE TITLE ===")
    print(data["title"])
    print("\n=== SCRAPED CONTENT (Preview) ===")
    print(data["raw_content"][:1000])  # first 1000 chars
    print("... [Content truncated] ...")

    # Keyword-based legality check
    print("\n=== MATCHING KEYWORDS WITH DATASET ===")
    if data["matching_words"]:
        print(", ".join(data["matching_words"]))
        print("\n[BLOCKED] This onion site is classified as ILLEGAL (keywords matched).")
    else:
        print("No meaningful keywords matched.")
        print("\n[LEGAL] This onion site appears SAFE (no keywords matched).")

# ========== MAIN EXECUTION ==========
if __name__ == "__main__":
    user_url = input("Enter website URL (.onion / .com / .in): ")
    check_site(user_url)
