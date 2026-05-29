<div align="center">

# 🧠 DocuMind AI — RAG PDF Chatbot

**Upload any PDF and chat with it.** Ask questions in natural language and get
precise, AI-generated answers grounded in your document — complete with
**page-level citations**.

[![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![LangChain](https://img.shields.io/badge/LangChain-0.3-1C3C3C?logo=langchain&logoColor=white)](https://www.langchain.com/)
[![Docker](https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)

</div>

---

## ✨ Overview

DocuMind AI is a production-ready **Retrieval-Augmented Generation (RAG)**
application. It extracts text from your PDFs, splits it into chunks, embeds them
into a vector store, and uses semantic search + a large language model to answer
your questions — citing the exact pages it used.

It works **100% free** out of the box using Google Gemini's free tier, and can be
switched to OpenAI with a single environment variable.

## 🚀 Features

- 📄 **Drag & drop PDF upload** with client- and server-side validation
- 🔍 **Semantic search** over document chunks (FAISS vector store)
- 💬 **Conversational chat** with full Markdown-rendered answers
- 📑 **Page-level citations** — every answer links back to its source
- 🧾 **Whole-document summarization** (Overview / Key Points / Main Topics)
- 💡 **Clickable suggested questions** to get started instantly
- 🎨 **Modern dark UI** — responsive, polished, with avatars & animations
- 🔌 **Pluggable providers** — Google Gemini (free) or OpenAI (paid)
- 🛡️ **Robust error handling** — rate limits, encrypted/scanned/empty PDFs, offline backend
- 🐳 **Docker & Docker Compose** ready for one-command deployment

## 🛠️ Tech Stack

| Layer            | Technology                                              |
| ---------------- | ------------------------------------------------------- |
| **Frontend**     | React 18, Vite, Tailwind CSS, react-markdown            |
| **Backend**      | FastAPI, Uvicorn, Pydantic                              |
| **LLM / RAG**    | LangChain, Google Gemini (`gemini-2.5-flash`) / OpenAI  |
| **Embeddings**   | `gemini-embedding-001` / `text-embedding-3-small`       |
| **Vector store** | FAISS (local) · Pinecone (optional, production)         |
| **PDF parsing**  | pypdf + LangChain `RecursiveCharacterTextSplitter`      |
| **Deployment**   | Docker, Docker Compose, Nginx                           |

## 🏗️ Architecture

```
┌──────────────┐        ┌─────────────────────────────────────────┐
│   React UI   │        │              FastAPI Backend              │
│  (Vite/Tail) │        │                                           │
│              │  POST  │  /api/upload   → parse → chunk → embed     │
│  FileUpload  │ ─────► │                 → store in FAISS           │
│  Chat        │        │  /api/chat     → similarity search (k=6)   │
│  Summarize   │ ◄───── │                 → LLM answer + citations   │
│              │  JSON  │  /api/summarize→ full-text LLM summary     │
└──────────────┘        │  /api/health   → status                    │
                        └───────────────────┬───────────────────────┘
                                            │
                              ┌─────────────┴─────────────┐
                              │  Gemini / OpenAI  │  FAISS  │
                              │  (LLM+embeddings) │ (vectors)│
                              └───────────────────┴─────────┘
```

## 📁 Project Structure

```
AI-Document-Search-RAG-Chatbot/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── FileUpload.jsx      # Drag & drop uploader
│   │   │   ├── Chat.jsx            # Chat + suggested questions
│   │   │   ├── ChatMessage.jsx     # Message bubbles + sources
│   │   │   └── LoadingSpinner.jsx
│   │   ├── api.js                  # Backend API client
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── package.json · vite.config.js · tailwind.config.js
│   ├── nginx.conf · Dockerfile
├── backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI app & endpoints
│   │   ├── pdf_processor.py        # Text extraction & chunking
│   │   ├── rag_chain.py            # RAG: retrieve → answer / summarize
│   │   ├── vector_store.py         # FAISS / Pinecone abstraction
│   │   ├── models.py               # Pydantic schemas
│   │   └── config.py               # Settings (env-driven)
│   ├── requirements.txt · Dockerfile · .env.example
└── docker-compose.yml
```

## ⚙️ Configuration

Create `backend/.env` from the template and add your key:

```bash
cd backend
cp .env.example .env          # Windows: Copy-Item .env.example .env
```

### Option A — Google Gemini (free, recommended)

Get a free key (no credit card) at **[Google AI Studio](https://aistudio.google.com/app/apikey)**:

```env
LLM_PROVIDER=gemini
GOOGLE_API_KEY=AIza...your_key...
GEMINI_CHAT_MODEL=gemini-2.5-flash
GEMINI_EMBEDDING_MODEL=models/gemini-embedding-001
```

### Option B — OpenAI (paid)

```env
LLM_PROVIDER=openai
OPENAI_API_KEY=sk-...your_key...
CHAT_MODEL=gpt-3.5-turbo
EMBEDDING_MODEL=text-embedding-3-small
```

| Variable           | Default                         | Description                          |
| ------------------ | ------------------------------- | ------------------------------------ |
| `LLM_PROVIDER`     | `openai`                        | `gemini` (free) or `openai` (paid)   |
| `GOOGLE_API_KEY`   | —                               | Required when provider = `gemini`    |
| `OPENAI_API_KEY`   | —                               | Required when provider = `openai`    |
| `VECTOR_BACKEND`   | `faiss`                         | `faiss` or `pinecone`                |
| `CHUNK_SIZE`       | `1000`                          | Characters per chunk                 |
| `CHUNK_OVERLAP`    | `200`                           | Overlap between chunks               |
| `RETRIEVAL_K`      | `6`                             | Chunks retrieved per question        |
| `MAX_UPLOAD_MB`    | `25`                            | Maximum PDF size                     |
| `CORS_ORIGINS`     | localhost origins               | Comma-separated allowed origins      |

## 🐳 Run with Docker (recommended)

```bash
# 1. Create backend/.env with your API key (see Configuration above)
# 2. Build & start everything
docker compose up --build
```

- 🌐 Frontend → **http://localhost:3000**
- 📚 API docs → **http://localhost:8000/docs**

## 💻 Run locally (without Docker)

> Requires **Python 3.12+** and **Node.js 20+**.

**Backend**

```bash
cd backend
python -m venv .venv
# Windows:        .venv\Scripts\Activate.ps1
# macOS / Linux:  source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**Frontend** (second terminal)

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** — the Vite dev server proxies `/api` to the backend.

## 🔌 API Reference

| Method | Endpoint         | Body                              | Returns                          |
| ------ | ---------------- | --------------------------------- | -------------------------------- |
| `POST` | `/api/upload`    | multipart `file` (PDF)            | `document_id`, page/chunk counts |
| `POST` | `/api/chat`      | `{ document_id, question }`       | `answer`, `sources[]`            |
| `POST` | `/api/summarize` | `{ document_id }`                 | `summary`, `num_pages`           |
| `GET`  | `/api/health`    | —                                 | status, provider, key configured |

```bash
# Upload
curl -F "file=@doc.pdf" http://localhost:8000/api/upload

# Chat
curl -X POST http://localhost:8000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"document_id":"<id>","question":"What is this about?"}'
```

## 🧩 How It Works

1. **Ingest** — The PDF is parsed page-by-page; text is split into overlapping
   chunks (1000 chars / 200 overlap) with page metadata.
2. **Embed** — Each chunk is converted into a vector embedding and stored in a
   per-document FAISS index.
3. **Retrieve** — A question is embedded and the top-`k` most similar chunks are
   fetched via cosine similarity.
4. **Generate** — The chunks + question are sent to the LLM with a citation-aware
   prompt; the answer references the source pages.

## 🩺 Troubleshooting

| Problem                              | Fix                                                                   |
| ------------------------------------ | --------------------------------------------------------------------- |
| `Server is missing ... API key`      | Set the key in `backend/.env` and restart the backend.                |
| `AI provider rate limit reached`     | Free tiers allow a few requests/min — wait ~30s and retry.            |
| `No extractable text found`          | The PDF is scanned images; add OCR (e.g. `unstructured` + Tesseract). |
| `Backend offline` badge              | Ensure the backend is running and reachable on port 8000.             |

## 🗺️ Roadmap

- [ ] Multi-document / multi-file chat
- [ ] OCR support for scanned PDFs
- [ ] Streaming (token-by-token) responses
- [ ] Conversation memory across turns
- [ ] User authentication & per-user document scoping

## 📜 License

Released under the **MIT License** — free to use, modify, and distribute.

---

<div align="center">
Built with ❤️ using FastAPI, React, LangChain & Gemini.
</div>
