import { supabase } from './lib/supabase.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (!supabase) {
    return res.status(400).json({ error: 'Supabase client is not configured. Set environment variables to seed the database.' });
  }

  try {
    // 1. Clean existing records to avoid cluttering and duplicates
    // Due to cascades, deleting from conversations clears messages and pulse_history
    const { error: deleteErr } = await supabase
      .from('conversations')
      .delete()
      .neq('status', 'active-prevent-blank-match-delete-all'); // deletes all rows safely

    if (deleteErr) {
      console.warn('Could not clean tables, continuing seed without cleaning:', deleteErr.message);
    }

    const seededConversations = [];

    // Seed Conversation 1: Angry Arnold (Human Escalated & Saved)
    const arnoldId = crypto.randomUUID();
    const arnoldMsgs = [
      { sender: 'user', text: 'I need to talk to someone right now. Your system charged me twice for my monthly subscription and I cannot find any phone number or email on this site!!!', frustration: 82, trust: 15, strategy: 'soothing' },
      { sender: 'bot', text: 'I am so sorry for the double charge and the frustration this has caused. I completely understand why you want this resolved immediately. Let me look up your billing history. Could you provide the email address associated with your account?', frustration: 82, trust: 15, strategy: 'soothing' },
      { sender: 'user', text: 'MY EMAIL IS ARNOLD99@GMAIL.COM. Fix this ASAP, I do not have time to wait for hours!', frustration: 92, trust: 8, strategy: 'direct_escalation' },
      { sender: 'bot', text: 'I have found your account, Arnold. Because your frustration score is extremely high and this is a billing dispute, I am transferring you directly to our senior billing coordinator, Sarah, who has authority to refund you instantly. She is joining right now.', frustration: 92, trust: 8, strategy: 'direct_escalation' },
      { sender: 'system', text: 'Conversation ended. Outcome marked as: RESOLVED.', frustration: 20, trust: 65, strategy: 'direct_escalation' }
    ];

    // Seed Conversation 2: Impatient Iris (Discount Offered & Saved/Purchased)
    const irisId = crypto.randomUUID();
    const irisMsgs = [
      { sender: 'user', text: 'Is there a discount code? I want to upgrade to Aura Pro but 49/month is too expensive. I am looking at competitors.', frustration: 52, trust: 45, strategy: 'neutral' },
      { sender: 'bot', text: 'The standard pricing for Aura Pro is indeed $49/month, which includes unlimited dashboards and high-speed data exports. Are you looking to use this for personal projects or a business team?', frustration: 52, trust: 45, strategy: 'neutral' },
      { sender: 'user', text: 'business. but your prices are steep... i might cancel my trial unless there is a deal. what can you do?', frustration: 68, trust: 30, strategy: 'sales_incentive' },
      { sender: 'bot', text: 'I understand pricing is a critical factor for your team. Because we would love to support your business, I can offer you an exclusive loyalty coupon code: "PULSE20" for 20% off your next three months. This will bring the price down to $39.20/month.', frustration: 68, trust: 30, strategy: 'sales_incentive' },
      { sender: 'system', text: 'Conversation ended. Outcome marked as: PURCHASED.', frustration: 25, trust: 75, strategy: 'sales_incentive' }
    ];

    // Seed Conversation 3: Hesitant Hannah (Discount Offered but Abandoned)
    const hannahId = crypto.randomUUID();
    const hannahMsgs = [
      { sender: 'user', text: 'i am not sure... the page load times are a bit slow. does this happen in the paid version too? i am thinking of leaving...', frustration: 60, trust: 35, strategy: 'soothing' },
      { sender: 'bot', text: 'I apologize for the slow load times. Our paid version runs on dedicated premium servers with global CDN caching, which are up to 5x faster. I would love for you to try it risk-free.', frustration: 60, trust: 35, strategy: 'soothing' },
      { sender: 'user', text: 'i do not know, i think i will just search for other tools. thanks anyway...', frustration: 70, trust: 28, strategy: 'sales_incentive' },
      { sender: 'bot', text: 'Before you go, I want to make it easier for you. Use code "PULSE20" to get 20% off. We also offer a 30-day money-back guarantee.', frustration: 70, trust: 28, strategy: 'sales_incentive' },
      { sender: 'system', text: 'Conversation ended. Outcome marked as: ABANDONED.', frustration: 75, trust: 20, strategy: 'sales_incentive' }
    ];

    // Seed Conversation 4: Calm Carl (Normal support, Resolved without intervention)
    const carlId = crypto.randomUUID();
    const carlMsgs = [
      { sender: 'user', text: 'Hello, how can I configure custom webhook alerts in Aura SaaS?', frustration: 10, trust: 80, strategy: 'neutral' },
      { sender: 'bot', text: 'Hello Carl! Setting up webhooks is simple. Go to Settings -> Integrations -> Webhooks, click "Add Webhook", paste your endpoint URL, and select the events you want to trigger alerts.', frustration: 10, trust: 80, strategy: 'neutral' },
      { sender: 'user', text: 'Thanks! That works. I was able to test it and the payloads are coming through perfectly. Appreciate the fast help.', frustration: 5, trust: 92, strategy: 'neutral' },
      { sender: 'system', text: 'Conversation ended. Outcome marked as: RESOLVED.', frustration: 5, trust: 92, strategy: 'neutral' }
    ];

    // Array of seed bundles
    const seeds = [
      {
        id: arnoldId,
        name: 'Angry Arnold',
        status: 'resolved',
        initial_frustration: 82,
        final_frustration: 92,
        intervention_triggered: true,
        intervention_type: 'human_escalation',
        saved: true,
        msgs: arnoldMsgs
      },
      {
        id: irisId,
        name: 'Impatient Iris',
        status: 'purchased',
        initial_frustration: 52,
        final_frustration: 68,
        intervention_triggered: true,
        intervention_type: 'discount_offer',
        saved: true,
        msgs: irisMsgs
      },
      {
        id: hannahId,
        name: 'Hesitant Hannah',
        status: 'abandoned',
        initial_frustration: 60,
        final_frustration: 70,
        intervention_triggered: true,
        intervention_type: 'discount_offer',
        saved: false,
        msgs: hannahMsgs
      },
      {
        id: carlId,
        name: 'Calm Carl',
        status: 'resolved',
        initial_frustration: 10,
        final_frustration: 5,
        intervention_triggered: false,
        intervention_type: 'none',
        saved: null,
        msgs: carlMsgs
      }
    ];

    for (const seed of seeds) {
      // A. Insert Conversation
      const { error: convErr } = await supabase
        .from('conversations')
        .insert({
          id: seed.id,
          meta_user_name: seed.name,
          status: seed.status,
          initial_frustration: seed.initial_frustration,
          final_frustration: seed.final_frustration,
          intervention_triggered: seed.intervention_triggered,
          intervention_type: seed.intervention_type,
          saved: seed.saved
        });

      if (convErr) throw convErr;

      // B. Insert Messages and Pulse History
      for (let i = 0; i < seed.msgs.length; i++) {
        const m = seed.msgs[i];
        
        const { data: dbMsg, error: msgErr } = await supabase
          .from('messages')
          .insert({
            conversation_id: seed.id,
            sender: m.sender,
            message_text: m.text,
            created_at: new Date(Date.now() - (seed.msgs.length - i) * 60000).toISOString()
          })
          .select();

        if (msgErr) throw msgErr;

        // Pulse history is only logged for user messages in the real flow,
        // but we will insert pulse records for user entries here
        if (m.sender === 'user') {
          const backspace_ratio = seed.initial_frustration > 60 ? 0.25 : 0.05;
          const typing_burst_delta = seed.initial_frustration > 60 ? 0.6 : 0.15;
          const send_pause_score = seed.initial_frustration > 70 ? 0.8 : 0.3;
          const punctuation_intensity = seed.initial_frustration > 70 ? 0.7 : 0.1;
          const sentiment_score = m.frustration > 60 ? -0.7 : 0.6;

          await supabase
            .from('pulse_history')
            .insert({
              conversation_id: seed.id,
              message_id: dbMsg?.[0]?.id || null,
              backspace_ratio,
              typing_burst_delta,
              send_pause_score,
              punctuation_intensity,
              sentiment_score,
              frustration_index: m.frustration,
              trust_index: m.trust,
              bot_strategy: m.strategy,
              timestamp: new Date(Date.now() - (seed.msgs.length - i) * 60000).toISOString()
            });
        }
      }
    }

    return res.status(200).json({
      success: true,
      message: `Database successfully seeded with ${seeds.length} conversation templates!`
    });

  } catch (err) {
    console.error('Seeding error:', err);
    return res.status(500).json({ error: 'Internal server error during seeding', details: err.message });
  }
}
