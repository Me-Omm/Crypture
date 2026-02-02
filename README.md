
 🔐 Crypture  
TOR-BASED SECURE BROWSER WITH NLP-BASED ILLEGAL WEBSITE DETECTION

Crypture is a desktop browser application that allows users to safely access Tor (.onion) websites while automatically classifying and blocking illegal content using Natural Language Processing (NLP).

The system integrates Tor-based scraping, NLP-based content analysis, and a desktop interface built using Electron and React.

--------------------------------------------------

🚀 KEY FEATURES

🌐 Anonymous browsing using Tor Expert Bundle  
🧠 NLP-based classification of .onion websites  
🚫 Automatic blocking of illegal websites  
📊 Confidence score for classification results  
🖥️ Desktop application using Electron  
⚛️ Modern UI built with React.js  

--------------------------------------------------

🛠️ TECHNOLOGIES USED

FRONTEND  
⚛️ React.js  
🎨 Tailwind CSS  

DESKTOP APPLICATION  
🧩 Electron.js  
🌍 WebView  

BACKEND (NLP)  
🐍 Python  
🌶️ Flask  
🕵️ Tor Expert Bundle  
📄 BeautifulSoup  
🤖 NLP (Sentence Transformers / TF-IDF)  
📐 Cosine Similarity  

--------------------------------------------------

📂 PROJECT FOLDER STRUCTURE

```
Crypture/
│
├── crypture/          React Frontend
│   ├── src/
│   ├── public/
│   └── package.json
│
├── NLP/               Backend (Flask + NLP)
│   ├── app.py
│   ├── tor_fetch.py
│   ├── url_scraper.py
│   ├── classify_rule_nlp.py
│   └── Data/
│       └── dataset_onion.csv
│
├── electron-app/      Desktop Application
│   ├── main.js
│   ├── preload.js
│   └── package.json
│
└── README.md
```


--------------------------------------------------

🕵️ TOR EXPERT BUNDLE

Tor is required to fetch and access .onion websites.

DOWNLOAD LINK  
https://www.torproject.org/download/tor/

After extracting the ZIP file  
Run tor.exe  

Default SOCKS proxy address used by the project  
127.0.0.1:9050
--------------------------------------------------

▶️ HOW TO RUN THE PROJECT

1️⃣ START TOR  
Run tor.exe from the Tor Expert Bundle before starting the backend.

--------------------------------------------------

2️⃣ RUN BACKEND (FLASK + NLP)

bash
cd NLP
python app.py

Backend runs on
[http://localhost:5000](http://localhost:5000)

3️⃣ BUILD FRONTEND (REACT)

bash
cd crypture
npm install
npm run build

This generates a production-ready React build.

4️⃣ RUN ELECTRON DESKTOP APPLICATION
bash
cd electron-app
npm install
npm start

Electron loads the React build and connects to the backend.

🔍 HOW CLASSIFICATION WORKS

1. User enters a website URL
2. Backend checks the domain type
3. Website content is fetched through Tor
4. Text is extracted and cleaned
5. NLP compares content with the dataset
6. Website is classified as LEGAL or ILLEGAL
7. Confidence score is displayed to the user

🧪 SUPPORTED URL TYPES

.onion
.com
.in

--------------------------------------------------

🖼️ APPLICATION PREVIEW

Home Screen  
<img src="images/home.jpeg" width="800">

Website Classification  
<img src="images/search.jpeg" width="800">

Legal Website Result  
<img src="images/result.jpeg" width="800">

Blocked Illegal Website  
<img src="images/blocked.jpeg" width="800">


