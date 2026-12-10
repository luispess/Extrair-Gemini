# Gemini Code Extractor — Backend

Servidor Node.js + Express para extração automatizada de blocos de código a partir de conversas copiadas do Gemini ou links compartilhados (`share.gemini.google`), com sanitização robusta de caminhos, heurísticas inteligentes de nomeação de arquivos e exportação em ZIP ou arquivos individuais.

---

## 🚀 Instalação e Execução

1. Instalar dependências:
   ```bash
   cd server
   npm install
   ```

2. Executar em modo desenvolvimento (com watch mode):
   ```bash
   npm run dev
   ```
   *(Ou modo produção: `npm start`)*

O servidor rodará na porta `3001` (ou na porta definida em `process.env.PORT`).

---

## 🔌 Endpoints da API

### 1. Health Check
* **GET /api/health**
* Resposta:
  ```json
  {
    "status": "ok",
    "uptime": 45.21
  }
  ```
* **Exemplo cURL:**
  ```bash
  curl http://localhost:3001/api/health
  ```

---

### 2. Extração de Texto (Markdown)
* **POST /api/extract/text**
* **Body:**
  ```json
  {
    "text": "Aqui está o código do componente:\n```jsx\n// src/components/Button.jsx\nexport function Button() {\n  return <button>Clique</button>;\n}\n```"
  }
  ```
* **Exemplo cURL:**
  ```bash
  curl -X POST http://localhost:3001/api/extract/text \
    -H "Content-Type: application/json" \
    -d '{
      "text": "Veja o arquivo `src/App.jsx`:\n```jsx\nexport default function App() {\n  return <div>Hello Gemini</div>;\n}\n```"
    }'
  ```

---

### 3. Extração via Links
* **POST /api/extract/link**
* **Body:**
  ```json
  {
    "links": [
      "https://share.gemini.google/sua-conversa-aqui"
    ]
  }
  ```
* **Exemplo cURL:**
  ```bash
  curl -X POST http://localhost:3001/api/extract/link \
    -H "Content-Type: application/json" \
    -d '{
      "links": [
        "https://example.com/gemini-share-sample"
      ]
    }'
  ```

---

### 4. Download de Arquivo Individual
* **GET /api/download/:sessionId/*filepath**
* **Exemplo cURL:**
  ```bash
  curl -OJ http://localhost:3001/api/download/12345678-1234-1234-1234-123456789abc/src/App.jsx
  ```

---

### 5. Download de Arquivo ZIP da Sessão
* **GET /api/zip/:sessionId**
* **Exemplo cURL:**
  ```bash
  curl -OJ http://localhost:3001/api/zip/12345678-1234-1234-1234-123456789abc
  ```

---

### 6. Remover Sessão
* **DELETE /api/session/:sessionId**
* **Exemplo cURL:**
  ```bash
  curl -X DELETE http://localhost:3001/api/session/12345678-1234-1234-1234-123456789abc
  ```
