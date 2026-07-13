import { supabase } from './lib/supabase.js';

export default async function handler(req, res) {
  // Set CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const {
      message = '',
      conversationId,
      metaUserName = 'Anonymous Client',
      typingMetrics = {},
      history = []
    } = req.body;

    if (!message.trim()) {
      return res.status(400).json({ error: 'Message cannot be empty' });
    }

    // Generate a fresh conversation ID if none exists
    const finalConversationId = conversationId || crypto.randomUUID();

    // 1. Calculate Client-Side Keystroke Metrics
    // Extract properties sent by client, or fallback to defaults
    const backspaces = Number(typingMetrics.backspaces || 0);
    const totalKeys = Number(typingMetrics.totalKeys || 0);
    const sendPauseMs = Number(typingMetrics.sendPauseMs || 0);
    const keyDelays = Array.isArray(typingMetrics.keyDelays) ? typingMetrics.keyDelays : [];
    const capsCount = Number(typingMetrics.capsCount || 0);
    const exclamationsCount = Number(typingMetrics.exclamationsCount || 0);
    const questionsCount = Number(typingMetrics.questionsCount || 0);

    // Metric A: Backspace Ratio (0 to 1)
    const backspace_ratio = totalKeys > 0 ? Math.min(1.0, backspaces / totalKeys) : 0;

    // Metric B: Typing Burst Delta (erratic coefficient of variation of key delays: 0 to 1)
    let typing_burst_delta = 0;
    if (keyDelays.length >= 3) {
      const sum = keyDelays.reduce((a, b) => a + b, 0);
      const mean = sum / keyDelays.length;
      const variance = keyDelays.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / keyDelays.length;
      const stdDev = Math.sqrt(variance);
      // Coefficient of variation = stdDev / mean. Normalize and cap at 1.0.
      typing_burst_delta = mean > 0 ? Math.min(1.0, stdDev / mean) : 0;
    }

    // Metric C: Send Pause Score (0 to 1)
    // 5 seconds (5000ms) represents a full pause score (user hesitated long before sending)
    // Also check for "abrupt send" (typing fast and sending under 150ms after typing stops)
    let send_pause_score = Math.min(1.0, sendPauseMs / 5000);
    if (sendPauseMs < 150 && totalKeys > 5) {
      // Abrupt/angry slam-send
      send_pause_score = Math.max(send_pause_score, 0.7);
    }

    // Metric D: Punctuation & Capitalization Intensity (0 to 1)
    const capsRatio = message.length > 0 ? capsCount / message.length : 0;
    const punctuation_intensity = Math.min(
      1.0,
      capsRatio * 0.4 + (exclamationsCount * 0.3) + (questionsCount * 0.15)
    );

    // 2. Perform Sentiment Analysis (using Gemini API or fallback)
    const geminiKey = process.env.GEMINI_API_KEY;
    let sentiment_score = 0; // -1 to +1
    let tone = 'neutral';
    let urgency = 0.2; // 0 to 1
    let intent = 'support';
    let isMockGemini = false;

    if (geminiKey) {
      try {
        const geminiPrompt = `
You are a sentiment classifier. Analyze the user's message below:
"${message}"

Return a raw JSON object matching this schema. Do not output markdown, prefaces, or backticks:
{
  "sentiment_score": number between -1.0 (extremely angry/frustrated) and 1.0 (extremely happy/trusting),
  "tone": "angry" | "impatient" | "polite" | "confused" | "enthusiastic" | "neutral",
  "urgency": number between 0.0 (low) and 1.0 (immediate response needed),
  "intent": "cancel_account" | "refund" | "billing" | "bug_report" | "product_info" | "general_support"
}
`;
        const geminiRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: geminiPrompt }] }],
            generationConfig: { responseMimeType: 'application/json' }
          })
        });

        if (geminiRes.ok) {
          const data = await geminiRes.json();
          const textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text;
          const parsed = JSON.parse(textResponse);
          sentiment_score = Number(parsed.sentiment_score ?? 0);
          tone = parsed.tone ?? 'neutral';
          urgency = Number(parsed.urgency ?? 0.2);
          intent = parsed.intent ?? 'general_support';
        } else {
          console.error('Gemini API call failed status:', geminiRes.status);
          isMockGemini = true;
        }
      } catch (err) {
        console.error('Error invoking Gemini:', err);
        isMockGemini = true;
      }
    } else {
      isMockGemini = true;
    }

    // Gemini Fallback (Local Regex Classification)
    if (isMockGemini) {
      const lower = message.toLowerCase();
      // Simple intent detection
      if (lower.includes('cancel') || lower.includes('stop billing') || lower.includes('delete account')) {
        intent = 'cancel_account';
      } else if (lower.includes('refund') || lower.includes('chargeback') || lower.includes('double charge')) {
        intent = 'refund';
      } else if (lower.includes('price') || lower.includes('billing') || lower.includes('invoice') || lower.includes('charge')) {
        intent = 'billing';
      } else if (lower.includes('broken') || lower.includes('error') || lower.includes('bug') || lower.includes('fail')) {
        intent = 'bug_report';
      } else if (lower.includes('how do') || lower.includes('info') || lower.includes('feature')) {
        intent = 'product_info';
      }

      // Simple sentiment & tone estimation
      const angryWords = ['angry', 'furious', 'terrible', 'worst', 'sucks', 'stupid', 'bad', 'waste', 'hate', 'annoyed', 'useless', 'garbage', 'broken'];
      const impatientWords = ['now', 'asap', 'hurry', 'immediately', 'quick', 'wait', 'waiting'];
      const happyWords = ['thanks', 'great', 'awesome', 'good', 'happy', 'love', 'perfect', 'appreciate'];

      let angryHits = angryWords.filter(w => lower.includes(w)).length;
      let impatientHits = impatientWords.filter(w => lower.includes(w)).length;
      let happyHits = happyWords.filter(w => lower.includes(w)).length;

      if (exclamationsCount > 1) {
        angryHits += 1;
      }
      if (capsRatio > 0.4) {
        angryHits += 2;
      }

      if (angryHits > 0) {
        tone = 'angry';
        sentiment_score = -0.3 - Math.min(0.7, angryHits * 0.2);
        urgency = 0.6 + Math.min(0.4, angryHits * 0.1);
      } else if (impatientHits > 0) {
        tone = 'impatient';
        sentiment_score = -0.1 - Math.min(0.4, impatientHits * 0.1);
        urgency = 0.8;
      } else if (happyHits > 0) {
        tone = 'enthusiastic';
        sentiment_score = 0.4 + Math.min(0.6, happyHits * 0.2);
        urgency = 0.1;
      } else {
        tone = 'neutral';
        sentiment_score = 0.0;
        urgency = 0.3;
      }
    }

    // 3. Pulse Score Fusion Logic
    // Weights:
    // - Backspace Ratio: 20%
    // - Typing Burst Delta (erratic velocity): 20%
    // - Send Pause Score (staring delay or slam-send): 15%
    // - Punctuation Intensity (caps and exclamations): 15%
    // - Sentiment Score: 30% (inverted since lower sentiment = higher frustration)
    const sentimentPenalty = (1.0 - sentiment_score) / 2.0; // shifts [-1, 1] to [1, 0] (1 being worst)

    let frustration_index = Math.round(
      (backspace_ratio * 20) +
      (typing_burst_delta * 20) +
      (send_pause_score * 15) +
      (punctuation_intensity * 15) +
      (sentimentPenalty * 30)
    );
    frustration_index = Math.max(0, Math.min(100, frustration_index));

    // Trust Index is computed as a positive counterweight:
    // - High sentiment (up to 40 points)
    // - Low typing erraticness (up to 20 points)
    // - Low backspace edits (up to 20 points)
    // - Balanced send pause (up to 20 points)
    const sentimentBonus = (sentiment_score + 1.0) / 2.0; // shifts [-1, 1] to [0, 1]
    let trust_index = Math.round(
      (sentimentBonus * 40) +
      ((1.0 - typing_burst_delta) * 20) +
      ((1.0 - backspace_ratio) * 20) +
      ((1.0 - Math.abs(0.3 - send_pause_score)) * 20) // rewards steady pause ~1.5s
    );
    trust_index = Math.max(0, Math.min(100, trust_index));

    // 4. Decision Engine (Rule-based interventions)
    let bot_strategy = 'neutral';
    let intervention_triggered = false;
    let intervention_type = 'none';

    // Strategy Determination
    if (frustration_index >= 70) {
      bot_strategy = 'direct_escalation';
      intervention_triggered = true;
      intervention_type = 'human_escalation';
    } else if (frustration_index >= 45) {
      // High-risk churn triggers a discount offer if billing/refund/cancel is intent
      if (['cancel_account', 'refund', 'billing'].includes(intent)) {
        bot_strategy = 'sales_incentive';
        intervention_triggered = true;
        intervention_type = 'discount_offer';
      } else {
        bot_strategy = 'soothing';
      }
    } else {
      bot_strategy = 'neutral';
    }

    // 5. LLM Strategy Engine (Groq Llama 3.3 or Mock Fallback)
    const groqKey = process.env.GROQ_API_KEY;
    let botResponseText = '';
    let isMockGroq = false;

    // Build adaptive system instructions based on the strategy
    let strategyGuidance = '';
    if (bot_strategy === 'direct_escalation') {
      strategyGuidance = `
CRITICAL: The customer's frustration pulse is ${frustration_index}/100 (EXTREMELY HIGH).
- Adopt a 'direct_escalation' strategy.
- Keep your message short, deeply apologetic, and humble.
- IMMEDIATELY initiate a warm transfer to a human manager. Tell the customer they are being connected to the senior customer care team.
- Do NOT try to troubleshoot or ask more questions.
`;
    } else if (bot_strategy === 'sales_incentive') {
      strategyGuidance = `
IMPORTANT: The customer's frustration pulse is ${frustration_index}/100 (MODERATE-HIGH risk) and they are asking about ${intent}.
- Adopt a 'sales_incentive' strategy.
- Express empathy for their dissatisfaction, then immediately offer the exclusive loyalty coupon code: "PULSE20" for 20% off their next 3 months to make things right.
- Keep the tone warm, helpful, and value-focused.
`;
    } else if (bot_strategy === 'soothing') {
      strategyGuidance = `
NOTE: The customer's frustration pulse is ${frustration_index}/100 (ELEVATED).
- Adopt a 'soothing' strategy.
- Speak with high empathy, patience, and clear reassurance.
- Acknowledge their situation specifically, avoid generic boilerplate phrases.
- Offer clear steps for resolution.
`;
    } else {
      strategyGuidance = `
NOTE: The customer's frustration pulse is ${frustration_index}/100 (NORMAL/CALM).
- Adopt a 'neutral' strategy.
- Be friendly, efficient, direct, and professional.
- Focus on answering their question directly.
`;
    }

    const systemPrompt = `
You are the customer assistant for "Aura SaaS", a subscription platform offering cloud analytics tools.
Here is your current status update:
- Customer Frustration Pulse: ${frustration_index}/100
- Customer Trust Pulse: ${trust_index}/100
- Customer Tone: ${tone}
- Customer Intent: ${intent}

${strategyGuidance}

Instructions:
- Address the user's message concisely.
- Do NOT mention the word "prompt", "system instructions", or "formula".
- Act fully on the strategy guidance above.
`;

    if (groqKey) {
      try {
        const formattedHistory = history.map(h => ({
          role: h.sender === 'user' ? 'user' : 'assistant',
          content: h.message_text
        }));

        const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${groqKey}`
          },
          body: JSON.stringify({
            model: 'llama-3.3-70b-versatile',
            messages: [
              { role: 'system', content: systemPrompt },
              ...formattedHistory,
              { role: 'user', content: message }
            ],
            temperature: 0.7,
            max_tokens: 250
          })
        });

        if (groqRes.ok) {
          const data = await groqRes.json();
          botResponseText = data.choices?.[0]?.message?.content || '';
        } else {
          console.error('Groq API call failed status:', groqRes.status);
          isMockGroq = true;
        }
      } catch (err) {
        console.error('Error invoking Groq:', err);
        isMockGroq = true;
      }
    } else {
      isMockGroq = true;
    }

    // Groq Fallback (Local Intelligent Responses based on strategy and intent)
    if (isMockGroq) {
      const apiStatusNote = (!groqKey || !geminiKey) ? ' [DEMO MODE - API Keys Missing]' : '';
      
      if (bot_strategy === 'direct_escalation') {
        botResponseText = `I am very sorry you're experiencing this issue, and I completely understand your frustration. To resolve this immediately, I am transferring you directly to our senior customer support managers. A human representative will be online in under 60 seconds.${apiStatusNote}`;
      } else if (bot_strategy === 'sales_incentive') {
        botResponseText = `I understand you are having concerns regarding our service billing, and I want to make it right. To thank you for your patience, I have applied a 20% discount code "PULSE20" to your account, valid for the next three billing cycles. Please let me know if this works for you!${apiStatusNote}`;
      } else if (bot_strategy === 'soothing') {
        botResponseText = `I apologize for the frustration this has caused. Let's work together to fix this. It sounds like you are facing a ${intent} issue. I've flagged this with priority, but first, can you confirm if you noticed any specific error codes?${apiStatusNote}`;
      } else {
        // Neutral Support
        if (intent === 'product_info') {
          botResponseText = `Aura SaaS offers cloud-based analytics with automated report generation, custom dashboards, and real-time alerts. Is there a specific feature you would like to know more about?${apiStatusNote}`;
        } else if (intent === 'bug_report') {
          botResponseText = `Thanks for reporting this bug. I've logged it in our system and notified our engineering team. Let's see if we can find a temporary workaround. Could you share what page you were on when it happened?${apiStatusNote}`;
        } else {
          botResponseText = `Hello! How can I assist you with your Aura SaaS subscription today? I am here to help with billing, technical questions, or account configurations.${apiStatusNote}`;
        }
      }
    }

    // 6. DB Logger Engine (Supabase logging)
    let userMsgId = null;
    let botMsgId = null;

    if (supabase) {
      try {
        // A. Upsert conversation
        const { data: convData, error: convErr } = await supabase
          .from('conversations')
          .upsert({
            id: finalConversationId,
            meta_user_name: metaUserName,
            // Update final_frustration with latest index, preserve initial_frustration if already set
            final_frustration: frustration_index,
            ...(!conversationId ? { initial_frustration: frustration_index } : {})
          }, { onConflict: 'id' })
          .select();

        if (convErr) throw convErr;

        // If conversation is brand new, we might need to update initial_frustration if it wasn't handled properly by upsert
        if (convData && convData.length > 0 && !conversationId) {
          await supabase
            .from('conversations')
            .update({ initial_frustration: frustration_index })
            .eq('id', finalConversationId);
        }

        // B. Update intervention if triggered
        if (intervention_triggered) {
          await supabase
            .from('conversations')
            .update({
              intervention_triggered: true,
              intervention_type: intervention_type
            })
            .eq('id', finalConversationId);
        }

        // C. Insert User Message
        const { data: userMsg, error: userErr } = await supabase
          .from('messages')
          .insert({
            conversation_id: finalConversationId,
            sender: 'user',
            message_text: message
          })
          .select();

        if (userErr) throw userErr;
        userMsgId = userMsg?.[0]?.id;

        // D. Insert Bot Message
        const { data: botMsg, error: botErr } = await supabase
          .from('messages')
          .insert({
            conversation_id: finalConversationId,
            sender: 'bot',
            message_text: botResponseText
          })
          .select();

        if (botErr) throw botErr;
        botMsgId = botMsg?.[0]?.id;

        // E. Log Pulse Metrics
        const { error: pulseErr } = await supabase
          .from('pulse_history')
          .insert({
            conversation_id: finalConversationId,
            message_id: userMsgId,
            backspace_ratio,
            typing_burst_delta,
            send_pause_score,
            punctuation_intensity,
            sentiment_score,
            frustration_index,
            trust_index,
            bot_strategy
          });

        if (pulseErr) throw pulseErr;

      } catch (dbErr) {
        console.error('Supabase logging failed:', dbErr.message || dbErr);
        // Do not crash the API response, proceed so the bot is still functional
      }
    }

    // 7. Respond with payload
    return res.status(200).json({
      conversationId: finalConversationId,
      botResponse: botResponseText,
      pulse: {
        frustration_index,
        trust_index,
        sentiment_score,
        tone,
        urgency,
        intent,
        metrics: {
          backspace_ratio,
          typing_burst_delta,
          send_pause_score,
          punctuation_intensity
        }
      },
      decision: {
        strategy: bot_strategy,
        intervention_triggered,
        intervention_type
      }
    });

  } catch (err) {
    console.error('API Error:', err);
    return res.status(500).json({ error: 'Internal server error', details: err.message });
  }
}
