# Dr. Booking AI Chatbot (Ollama Local LLM + Embeddable React)

A modular, lightweight AI chatbot designed for Doctor Booking & Clinic Portals. It can be run standalone or **embedded directly into any existing React web application** either as a **floating chat launcher** or as an **inline component**.

Powered by local **Ollama LLM** (e.g. `llama3.2`, `mistral`, `llama3`, `phi3`) with real-time streaming and a built-in smart offline fallback assistant.

---

## 🚀 Features

- **Embeddable in Existing Webapps**:
  - `inline={false}`: Floating bubble launcher in the bottom-right corner.
  - `inline={true}`: Docked inside any dashboard, page container, or card.
- **Local AI Privacy with Ollama**: Connects directly to local Ollama via `/api/chat` with real-time token streaming.
- **Doctor Booking & Clinic Domain Awareness**:
  - Pre-configured to answer clinic hours, doctor specializations, location, and fees.
  - Collects appointment booking intents (patient name, doctor/specialty, preferred time, reason for visit).
  - Safety disclaimers for medical emergencies.
- **Smart Offline Fallback**: If Ollama is offline or downloading a model, the chat automatically switches to a built-in interactive demo responder so the UI is always usable.
- **Zero Heavy Dependencies**: Built with React and pure CSS. No bulky icon libraries or heavy runtime dependencies.

---

## 📦 Getting Started

### 1. Install dependencies
```bash
npm install
```

### 2. Start Ollama (in your terminal)
Ensure [Ollama](https://ollama.ai) is installed and run your preferred model:
```bash
ollama run llama3.2
```
*(You can also use `mistral`, `llama3`, `phi3`, etc.)*

### 3. Run the development server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser to view the interactive demo portal!

---

## 🧩 Embedding in Your Existing React Web App

Copy the `src/components/` and `src/services/` directories into your existing project, or import `ChatWidget`:

### Option A: Floating Launcher (Overlay on any page)
```jsx
import { ChatWidget } from './components/ChatWidget';

function App() {
  return (
    <div className="my-app">
      {/* Your existing navbar, routes, content */}
      <MyExistingWebsite />

      {/* Floating launcher at bottom-right */}
      <ChatWidget
        ollamaEndpoint="http://localhost:11434"
        model="llama3.2"
        title="Dr. Booking Assistant"
      />
    </div>
  );
}
```

### Option B: Inline Component (Inside a booking page or card)
```jsx
import { ChatWidget } from './components/ChatWidget';

function AppointmentBookingPage() {
  const handleBookingIntent = (data) => {
    console.log('User wants to book:', data.query);
  };

  return (
    <div className="booking-card">
      <h2>Have questions before booking? Chat with our AI:</h2>
      <div style={{ height: '550px' }}>
        <ChatWidget
          inline={true}
          model="llama3.2"
          onAppointmentIntent={handleBookingIntent}
        />
      </div>
    </div>
  );
}
```

---

## ⚙️ Component Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `inline` | `boolean` | `false` | `true` renders in-place; `false` renders floating launcher in bottom-right |
| `ollamaEndpoint` | `string` | `'/ollama-api'` | Ollama URL (`http://localhost:11434` or proxy) |
| `model` | `string` | `'llama3.2'` | Model name (e.g. `llama3.2`, `mistral`, `llama3`) |
| `title` | `string` | `'Dr. Booking Assistant'` | Header title |
| `subtitle` | `string` | `'Clinic queries & appointment booking'` | Subtitle |
| `onAppointmentIntent` | `(data) => void` | `null` | Callback triggered when user mentions booking an appointment |

---

## 🛠️ Project Structure
```text
DR_BOOKING/
├── src/
│   ├── components/
│   │   ├── ChatWidget.jsx    # Primary embeddable chat component
│   │   ├── ChatWidget.css    # Clean healthcare-themed scoped styles
│   │   ├── MessageList.jsx   # Message bubbles & markdown formatting
│   │   ├── ChatInput.jsx     # Input field & send triggers
│   │   └── QuickActions.jsx  # Suggestion chips (timings, doctors, etc.)
│   ├── services/
│   │   └── ollamaService.js  # Ollama streaming client & fallback handler
│   ├── App.jsx               # Demo portal showing both embedded modes
│   ├── App.css               # Demo portal styling
│   ├── main.jsx              # Application entry point
│   └── index.js              # Library export entry
├── index.html
├── package.json
└── vite.config.js
```

