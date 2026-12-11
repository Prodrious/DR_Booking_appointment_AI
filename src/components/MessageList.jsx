import React, { useEffect, useRef } from 'react';

// Simple formatter to render markdown bold, bullet lists and linebreaks cleanly
const formatMessageContent = (text) => {
  if (!text) return null;
  if (typeof text !== 'string') return String(text);
  const lines = text.split('\n');

  return lines.map((line, lIdx) => {
    // Process **bold**
    const parts = line.split(/(\*\*.*?\*\*)/g);
    const formattedLine = parts.map((part, pIdx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={pIdx}>{part.slice(2, -2)}</strong>;
      }
      return part;
    });

    if (line.trim().startsWith('•') || line.trim().startsWith('-')) {
      return (
        <div key={lIdx} className="message-bullet-item">
          <span className="bullet-dot">•</span>
          <span>{formattedLine}</span>
        </div>
      );
    }

    return (
      <div key={lIdx} className={line.trim() === '' ? 'message-spacer' : 'message-line'}>
        {formattedLine}
      </div>
    );
  });
};

export const MessageList = ({ messages, isStreaming }) => {
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [messages, isStreaming]);

  // Find the index of the latest assistant message to attach streaming effects
  const lastAssistantIndex = (() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].sender === 'assistant') return i;
    }
    return -1;
  })();

  return (
    <div className="chat-messages-viewport" ref={scrollRef}>
      {messages.map((msg, idx) => {
        const isAssistant = msg.sender === 'assistant';
        const isThisStreaming = isStreaming && isAssistant && idx === lastAssistantIndex;
        const isContentEmpty = !msg.text || msg.text.trim() === '';

        return (
          <div
            key={idx}
            className={`message-row ${isAssistant ? 'message-assistant' : 'message-user'} ${isThisStreaming ? 'is-streaming' : ''}`}
          >
            {isAssistant && (
              <div
                className={`avatar-assistant ${isThisStreaming ? 'avatar-streaming' : ''}`}
                title="MediBot AI"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 6V2H8" />
                  <path d="m8 18-4 4V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2Z" />
                  <path d="M2 12h2" />
                  <path d="M9 11v2" />
                  <path d="M15 11v2" />
                  <path d="M20 12h2" />
                </svg>
              </div>
            )}

            <div className="message-bubble">
              <div className="message-text">
                {isThisStreaming && isContentEmpty ? (
                  <div className="typing-indicator-wrap">
                    <div className="typing-dots">
                      <span className="typing-dot"></span>
                      <span className="typing-dot"></span>
                      <span className="typing-dot"></span>
                    </div>
                    <span className="typing-status-text">Formulating clinical response...</span>
                  </div>
                ) : (
                  <>
                    {formatMessageContent(msg.text)}
                    {isThisStreaming && <span className="streaming-cursor" aria-hidden="true" />}
                  </>
                )}
              </div>
              <div className="message-meta">
                <span className="message-time">{msg.time}</span>
                {isThisStreaming && (
                  <span className="streaming-badge" title="Live streaming from clinical model">
                    <span className="live-pulse-dot"></span> Generating...
                  </span>
                )}
                {msg.isFallback && !isThisStreaming && (
                  <span className="fallback-tag" title="Response generated via smart offline assistant">
                    Offline mode
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })}

      {/* Fallback typing indicator when stream starts before an assistant message is placed */}
      {isStreaming && (lastAssistantIndex === -1 || lastAssistantIndex < messages.length - 1) && (
        <div className="message-row message-assistant is-streaming">
          <div className="avatar-assistant avatar-streaming" title="MediBot AI">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 6V2H8" />
              <path d="m8 18-4 4V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2Z" />
              <path d="M2 12h2" />
              <path d="M9 11v2" />
              <path d="M15 11v2" />
              <path d="M20 12h2" />
            </svg>
          </div>
          <div className="message-bubble">
            <div className="typing-indicator-wrap">
              <div className="typing-dots">
                <span className="typing-dot"></span>
                <span className="typing-dot"></span>
                <span className="typing-dot"></span>
              </div>
              <span className="typing-status-text">Consulting medical database...</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
