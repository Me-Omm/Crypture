# url_scraper.py
from bs4 import BeautifulSoup
from tor_fetch import fetch_html
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS
import re

def extract_page_data(url, dataset_keywords=None, html_override=None):
    """
    Scrape or parse the given URL (via Tor if .onion), clean text, and extract useful data.

    🔹 If html_override is provided — uses that HTML directly instead of fetching again.
    🔹 If not provided — calls fetch_html() from tor_fetch.py (which already uses Tor proxy).
    🔹 Keeps all your previous behavior for onion sites (Tor fetch).
    """

    # --- STEP 1: Get HTML content ---
    html = html_override or fetch_html(url)
    if not html:
        print(f"[WARN] No HTML content fetched for {url}")
        return None

    # --- STEP 2: Parse HTML with BeautifulSoup ---
    soup = BeautifulSoup(html, "html.parser")

    # Remove script and style elements
    for script in soup(["script", "style"]):
        script.extract()

    # Extract visible text from page
    raw_content = " ".join(soup.get_text(separator=" ").split())

    # Extract <title> text
    title = soup.title.string.strip() if soup.title and soup.title.string else "No Title Found"

    # --- STEP 3: Clean text for keyword and similarity processing ---
    clean_text = re.sub(r"[^\w\s]", " ", raw_content).lower()
    tokens = clean_text.split()

    # Extract meta keywords if available
    meta_keywords = soup.find("meta", attrs={"name": "keywords"})
    keywords = meta_keywords["content"].strip() if meta_keywords and meta_keywords.get("content") else ""

    # --- STEP 4: Keyword counting ---
    keyword_counts = {}
    if dataset_keywords:
        stopwords = set(ENGLISH_STOP_WORDS)
        for word in dataset_keywords:
            w = word.lower().strip()
            # Ignore very short words and English stopwords
            if len(w) > 3 and w not in stopwords:
                count = tokens.count(w)
                if count >= 1:
                    keyword_counts[w] = count

    # Keep only keywords that appear at least 2 times (your original rule)
    matched_keywords = [kw for kw, count in keyword_counts.items() if count >= 2]

    # --- STEP 5: Return structured, clean data ---
    return {
        "title": title,
        "raw_content": raw_content,
        "clean_text": clean_text,
        "preview": raw_content[:1000],  # short preview for debugging
        "keyword_counts": keyword_counts,
        "matched_keywords": matched_keywords,
        "meta_keywords": keywords
    }
