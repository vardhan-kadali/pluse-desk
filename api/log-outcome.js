import { supabase } from './lib/supabase.js';

export default async function handler(req, res) {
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
    const { conversationId, status } = req.body;

    if (!conversationId || !status) {
      return res.status(400).json({ error: 'Missing conversationId or status' });
    }

    const validStatuses = ['resolved', 'escalated', 'purchased', 'abandoned'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
    }

    if (!supabase) {
      return res.status(200).json({
        message: 'Mock outcome log success (Supabase not initialized)',
        conversationId,
        status
      });
    }

    // 1. Fetch current conversation to check if intervention was triggered
    const { data: conversations, error: getErr } = await supabase
      .from('conversations')
      .select('intervention_triggered, initial_frustration')
      .eq('id', conversationId);

    if (getErr) throw getErr;

    if (!conversations || conversations.length === 0) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    const conversation = conversations[0];
    let saved = null;

    // If an intervention was triggered, check if we successfully resolved/purchased (saved = true) or failed (saved = false)
    if (conversation.intervention_triggered) {
      saved = (status === 'resolved' || status === 'purchased');
    }

    // 2. Update conversation status and saved status
    const { data: updated, error: updateErr } = await supabase
      .from('conversations')
      .update({
        status,
        saved
      })
      .eq('id', conversationId)
      .select();

    if (updateErr) throw updateErr;

    // Log a system message in the chat history
    await supabase
      .from('messages')
      .insert({
        conversation_id: conversationId,
        sender: 'system',
        message_text: `Conversation ended. Outcome marked as: ${status.toUpperCase()}.`
      });

    return res.status(200).json({
      success: true,
      updated: updated?.[0] || null
    });

  } catch (err) {
    console.error('Log outcome error:', err);
    return res.status(500).json({ error: 'Internal server error', details: err.message });
  }
}
