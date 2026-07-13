import React, { useState, useEffect, useRef } from 'react';
import { createTypingTracker } from '../utils/pulse';
import { Send, User, Bot, HelpCircle, ShieldAlert, Sparkles, Smile, RefreshCw } from 'lucide-react';

export default function ChatWidget({ onPulseUpdate, onNewMessageLogged }) {
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      sender: 'bot',
      message_text: "Hello! I am Aura's support assistant. How can I help you with your analytics platform today?"
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [conversationId, setConversationId] = useState('');
  const [metaUserName, setMetaUserName] = useState('Calm Carl');
  const [isTypingSimulating, setIsTypingSimulating] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [activeIntervention, setActiveIntervention] = useState(null); // 'discount_offer' or 'human_escalation' or null
  const [concludedOutcome, setConcludedOutcome] = useState(null); // 'resolved' | 'purchased' | 'abandoned' | 'escalated'

  // Ref for holding the typing tracker
  const tracker = useRef(createTypingTracker());
  const chatEndRef = useRef(null);

  // Local state for live UI pulse updates
  const [liveScores, setLiveScores] = useState({
    frustration_index: 0,
    trust_index: 100,
    metrics: {}
  });

  // Reset conversation
  const handleResetConversation = () => {
    setConversationId('');
    setMessages([
      {
        id: 'welcome',
        sender: 'bot',
        message_text: "Hello! I am Aura's support assistant. How can I help you with your analytics platform today?"
      }
    ]);
    setInputValue('');
    setActiveIntervention(null);
    setConcludedOutcome(null);
    tracker.current.reset();
    const defaultScores = { frustration_index: 0, trust_index: 100, metrics: {} };
    setLiveScores(defaultScores);
    onPulseUpdate(defaultScores);
  };

  // Scroll to bottom on new message
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isPending]);

  // Live score tracker on normal keystrokes
  const handleKeyDown = (e) => {
    if (isTypingSimulating || concludedOutcome) return;
    tracker.current.recordKey(e);
    
    // Recalculate and update the live score meters
    const scores = tracker.current.calculateScores(inputValue + (e.key.length === 1 ? e.key : ''));
    setLiveScores(scores);
    onPulseUpdate(scores);
  };

  const handleInputChange = (e) => {
    if (isTypingSimulating || concludedOutcome) return;
    setInputValue(e.target.value);
    
    // Live update scores
    const scores = tracker.current.calculateScores(e.target.value);
    setLiveScores(scores);
    onPulseUpdate(scores);
  };

  // Send Message function
  const handleSendMessage = async (e) => {
    e?.preventDefault();
    if (!inputValue.trim() || isPending || concludedOutcome) return;

    const userMessage = inputValue;
    setInputValue('');
    setIsPending(true);

    // Save final typing metrics before resetting the tracker
    const finalScores = tracker.current.calculateScores(userMessage);
    const finalMetrics = {
      backspaces: tracker.current.backspaces,
      totalKeys: tracker.current.totalKeys,
      sendPauseMs: tracker.current.lastTime ? (Date.now() - tracker.current.lastTime) : 0,
      keyDelays: tracker.current.keyDelays,
      capsCount: tracker.current.capsCount,
      exclamationsCount: tracker.current.exclamationsCount,
      questionsCount: tracker.current.questionsCount
    };

    // Add user message locally
    const tempUserMsg = {
      id: Math.random().toString(),
      sender: 'user',
      message_text: userMessage
    };
    setMessages(prev => [...prev, tempUserMsg]);

    // Reset client tracker for next message
    tracker.current.reset();

    try {
      const chatHistory = messages.filter(m => m.id !== 'welcome');
      
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMessage,
          conversationId: conversationId || undefined,
          metaUserName,
          typingMetrics: finalMetrics,
          history: chatHistory
        })
      });

      if (!response.ok) {
        throw new Error('API server returned error');
      }

      const data = await response.json();

      // Store conversation ID if it's new
      if (!conversationId && data.conversationId) {
        setConversationId(data.conversationId);
      }

      // Add bot message
      setMessages(prev => [...prev, {
        id: Math.random().toString(),
        sender: 'bot',
        message_text: data.botResponse
      }]);

      // Update Parent pulse telemetry
      if (data.pulse) {
        const backendScores = {
          frustration_index: data.pulse.frustration_index,
          trust_index: data.pulse.trust_index,
          metrics: data.pulse.metrics
        };
        setLiveScores(backendScores);
        onPulseUpdate(backendScores);
      }

      // Check for interventions triggered
      if (data.decision?.intervention_triggered) {
        setActiveIntervention(data.decision.intervention_type);
        if (data.decision.intervention_type === 'human_escalation') {
          // Immediately set status as escalated
          setConcludedOutcome('escalated');
          onNewMessageLogged();
        }
      }

      onNewMessageLogged();

    } catch (error) {
      console.error('Error sending message:', error);
      setMessages(prev => [...prev, {
        id: Math.random().toString(),
        sender: 'bot',
        message_text: "I'm having trouble connecting to Aura's AI servers right now. [Connection Error]"
      }]);
    } finally {
      setIsPending(false);
    }
  };

  // Persona quick-simulation typing
  const handleSimulatePersona = async (personaKey) => {
    if (isTypingSimulating || concludedOutcome) return;
    setIsTypingSimulating(true);

    let targetText = '';
    let keystrokeDelay = 70; 
    let mistakeRate = 0.0;
    let selectedName = 'Calm Carl';

    if (personaKey === 'arnold') {
      targetText = 'I NEED A REFUND IMMEDIATELY!!! YOUR SOFTWARE IS COMPLETELY BROKEN AND CHARGING ME TWICE!!!';
      keystrokeDelay = 35; // furious hyper-typing
      mistakeRate = 0.18; // heavy angry typos & backspacing
      selectedName = 'Angry Arnold';
    } else if (personaKey === 'iris') {
      targetText = 'Is there any discount code? I want to upgrade to Aura Pro but 49/month is too expensive. I am looking at competitors.';
      keystrokeDelay = 65;
      mistakeRate = 0.08;
      selectedName = 'Impatient Iris';
    } else if (personaKey === 'carl') {
      targetText = 'Hello, how can I configure custom webhook alerts in Aura SaaS?';
      keystrokeDelay = 85;
      mistakeRate = 0.02;
      selectedName = 'Calm Carl';
    }

    setMetaUserName(selectedName);
    setInputValue('');
    tracker.current.reset();

    let currentText = '';
    
    // Character by character simulation loop
    for (let i = 0; i < targetText.length; i++) {
      // 1. Random Typo simulation
      if (Math.random() < mistakeRate && i < targetText.length - 2) {
        const wrongChar = String.fromCharCode(targetText.charCodeAt(i) + 1);
        currentText += wrongChar;
        setInputValue(currentText);
        tracker.current.recordKey({ key: wrongChar });
        
        const tempScores = tracker.current.calculateScores(currentText);
        setLiveScores(tempScores);
        onPulseUpdate(tempScores);
        
        await new Promise(r => setTimeout(r, keystrokeDelay * 1.3));

        // Backspace to delete mistake
        currentText = currentText.slice(0, -1);
        setInputValue(currentText);
        tracker.current.recordKey({ key: 'Backspace' });
        
        const tempScores2 = tracker.current.calculateScores(currentText);
        setLiveScores(tempScores2);
        onPulseUpdate(tempScores2);
        
        await new Promise(r => setTimeout(r, keystrokeDelay * 0.8));
      }

      // 2. Type correct character
      const char = targetText[i];
      currentText += char;
      setInputValue(currentText);
      tracker.current.recordKey({ key: char });

      // Update live telemetry in UI
      const tempScores = tracker.current.calculateScores(currentText);
      setLiveScores(tempScores);
      onPulseUpdate(tempScores);

      // Random delay simulating human typing variation
      const jitter = keystrokeDelay + (Math.random() * keystrokeDelay * 0.4);
      await new Promise(r => setTimeout(r, jitter));
    }

    setIsTypingSimulating(false);
  };

  // Submit outcome (closes conversation)
  const submitConversationOutcome = async (outcome) => {
    if (!conversationId) {
      // Offline scenario
      setConcludedOutcome(outcome);
      return;
    }

    try {
      const res = await fetch('/api/log-outcome', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId,
          status: outcome
        })
      });

      if (res.ok) {
        setConcludedOutcome(outcome);
        setMessages(prev => [...prev, {
          id: Math.random().toString(),
          sender: 'system',
          message_text: `Conversation ended. Outcome logged as: ${outcome.toUpperCase()}`
        }]);
        onNewMessageLogged();
      }
    } catch (e) {
      console.error('Failed to log outcome:', e);
    }
  };

  return (
    <div className="chat-container glass">
      {/* Persona Header Selector */}
      <div className="chat-header">
        <div className="chat-bot-details">
          <div className="status-indicator online"></div>
          <div>
            <h3>Aura SaaS Live Support</h3>
            <p className="subtitle">Real-time Keystroke Tracking Enabled</p>
          </div>
        </div>
        
        <button 
          onClick={handleResetConversation} 
          className="btn-icon" 
          title="Reset Chat"
        >
          <RefreshCw size={16} />
        </button>
      </div>

      {/* Simulator Control Panel */}
      <div className="simulation-bar">
        <span>Quick-Type Simulator:</span>
        <div className="simulation-buttons">
          <button 
            disabled={isTypingSimulating || concludedOutcome || isPending}
            onClick={() => handleSimulatePersona('carl')}
            className={`btn-persona c-carl ${metaUserName === 'Calm Carl' ? 'active' : ''}`}
          >
            😇 Calm Carl
          </button>
          <button 
            disabled={isTypingSimulating || concludedOutcome || isPending}
            onClick={() => handleSimulatePersona('iris')}
            className={`btn-persona c-iris ${metaUserName === 'Impatient Iris' ? 'active' : ''}`}
          >
            🧐 Impatient Iris
          </button>
          <button 
            disabled={isTypingSimulating || concludedOutcome || isPending}
            onClick={() => handleSimulatePersona('arnold')}
            className={`btn-persona c-arnold ${metaUserName === 'Angry Arnold' ? 'active' : ''}`}
          >
            🤬 Angry Arnold
          </button>
        </div>
      </div>

      {/* Messages Window */}
      <div className="chat-messages">
        {messages.map((m) => {
          if (m.sender === 'system') {
            return (
              <div key={m.id} className="msg-system">
                <span>{m.message_text}</span>
              </div>
            );
          }
          return (
            <div key={m.id} className={`msg-row ${m.sender === 'user' ? 'msg-user-row' : 'msg-bot-row'}`}>
              <div className="msg-avatar">
                {m.sender === 'user' ? <User size={14} /> : <Bot size={14} />}
              </div>
              <div className="msg-bubble shadow-sm">
                <span className="msg-sender">{m.sender === 'user' ? metaUserName : 'Aura AI Bot'}</span>
                <p>{m.message_text}</p>
              </div>
            </div>
          );
        })}
        {isPending && (
          <div className="msg-row msg-bot-row">
            <div className="msg-avatar">
              <Bot size={14} />
            </div>
            <div className="msg-bubble glass typing-loading">
              <div className="dot"></div>
              <div className="dot"></div>
              <div className="dot"></div>
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Decision Engine Coupon Popup Alert */}
      {activeIntervention === 'discount_offer' && !concludedOutcome && (
        <div className="intervention-toast discount-card border-glow-green">
          <div className="toast-header">
            <Sparkles size={16} className="text-green animate-bounce" />
            <h4>Dynamic Retention Offer Triggered</h4>
          </div>
          <p>The system detected churn risk based on frustration and cancel/refund intent. Bot offered coupon code <strong>PULSE20</strong>.</p>
          <div className="toast-actions">
            <button 
              onClick={() => submitConversationOutcome('purchased')} 
              className="btn btn-green btn-sm"
            >
              Apply Code & Upgrade ($39.20)
            </button>
            <button 
              onClick={() => submitConversationOutcome('abandoned')} 
              className="btn btn-outline btn-sm"
            >
              Reject & Close Chat
            </button>
          </div>
        </div>
      )}

      {/* Decision Engine Human Escalation Overlay */}
      {concludedOutcome === 'escalated' && (
        <div className="concluded-overlay human-escalation border-glow-red">
          <ShieldAlert size={40} className="text-glow-red animate-pulse" />
          <h3>Human Escalation Triggered</h3>
          <p>Frustration exceeded 70/100 threshold. Connecting user directly to a customer care supervisor...</p>
          <button onClick={handleResetConversation} className="btn btn-red btn-md mt-4">
            Start New Simulation
          </button>
        </div>
      )}

      {/* Concluded Outcome view */}
      {concludedOutcome && concludedOutcome !== 'escalated' && (
        <div className="concluded-overlay">
          <Smile size={40} className="text-glow-blue" />
          <h3>Conversation Closed</h3>
          <p>This session ended with status: <strong className="uppercase">{concludedOutcome}</strong></p>
          <button onClick={handleResetConversation} className="btn btn-primary btn-md mt-4">
            Reset Support Simulation
          </button>
        </div>
      )}

      {/* Action panel (Only visible when conversation is active and has started) */}
      {conversationId && !concludedOutcome && !activeIntervention && (
        <div className="outcome-selection-panel">
          <span>End Simulation Outcome:</span>
          <div className="outcome-buttons">
            <button 
              onClick={() => submitConversationOutcome('resolved')}
              className="btn btn-xs btn-outline btn-green-outline"
            >
              Resolve Issue
            </button>
            <button 
              onClick={() => submitConversationOutcome('abandoned')}
              className="btn btn-xs btn-outline btn-red-outline"
            >
              Abandon Chat
            </button>
          </div>
        </div>
      )}

      {/* Chat Input Field */}
      {!concludedOutcome && (
        <form onSubmit={handleSendMessage} className="chat-input-area">
          <textarea
            value={inputValue}
            onKeyDown={handleKeyDown}
            onChange={handleInputChange}
            placeholder={isTypingSimulating ? "Typing simulation in progress..." : "Type your issue here... (Try hitting backspaces, typing erratically, or pausing)"}
            disabled={isTypingSimulating || isPending}
            rows={2}
          />
          <button 
            type="submit" 
            disabled={isTypingSimulating || !inputValue.trim() || isPending} 
            className="btn btn-primary"
          >
            <Send size={16} />
          </button>
        </form>
      )}
    </div>
  );
}
