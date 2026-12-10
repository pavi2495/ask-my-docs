import { ChatPanel } from './chat/ChatPanel';
import { DocumentPanel } from './documents/DocumentPanel';

export default function App() {
  return (
    <div className="app">
      <header>
        <h1>Ask My Docs</h1>
        <p className="muted">Answers come only from the documents you add.</p>
      </header>
      <main className="layout">
        <DocumentPanel />
        <ChatPanel />
      </main>
    </div>
  );
}
