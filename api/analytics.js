import { supabase } from './lib/supabase.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    if (!supabase) {
      return res.status(200).json(getMockAnalyticsData());
    }

    // 1. Fetch conversations
    const { data: conversations, error: convErr } = await supabase
      .from('conversations')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (convErr) throw convErr;

    // 2. Fetch pulse history for trends
    const { data: pulseHistory, error: pulseErr } = await supabase
      .from('pulse_history')
      .select('id, conversation_id, timestamp, frustration_index, trust_index, backspace_ratio, typing_burst_delta, send_pause_score, punctuation_intensity, sentiment_score')
      .order('timestamp', { ascending: true })
      .limit(500);

    if (pulseErr) throw pulseErr;

    // If no data exists yet, return mocks so the dashboard is not blank
    if (!conversations || conversations.length === 0) {
      return res.status(200).json(getMockAnalyticsData());
    }

    // 3. Compute aggregations
    const totalConversations = conversations.length;
    
    // Status breakdown
    const statusCounts = {
      active: 0,
      resolved: 0,
      escalated: 0,
      purchased: 0,
      abandoned: 0
    };
    conversations.forEach(c => {
      statusCounts[c.status] = (statusCounts[c.status] || 0) + 1;
    });

    // Interventions
    const interventions = conversations.filter(c => c.intervention_triggered);
    const totalInterventions = interventions.length;
    const savedCount = interventions.filter(c => c.saved === true).length;
    const lostCount = interventions.filter(c => c.saved === false).length;
    const saveRate = totalInterventions > 0 
      ? Math.round((savedCount / Math.max(1, savedCount + lostCount)) * 100) 
      : 0;

    // Frustration reduction (only for completed ones)
    const completedConvs = conversations.filter(c => c.status !== 'active');
    let totalFrustrationDelta = 0;
    completedConvs.forEach(c => {
      totalFrustrationDelta += (c.final_frustration - c.initial_frustration);
    });
    const avgFrustrationDelta = completedConvs.length > 0
      ? Math.round(totalFrustrationDelta / completedConvs.length)
      : 0;

    // Group pulse history for trends
    // Limit to latest 30 pulse updates to show a clean trend
    const recentPulsePoints = pulseHistory.slice(-30).map(p => ({
      time: new Date(p.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      frustration: p.frustration_index,
      trust: p.trust_index,
      backspace: Math.round(p.backspace_ratio * 100),
      burst: Math.round(p.typing_burst_delta * 100),
      sentiment: Math.round(((p.sentiment_score + 1) / 2) * 100)
    }));

    return res.status(200).json({
      summary: {
        totalConversations,
        totalInterventions,
        savedCount,
        lostCount,
        saveRate,
        avgFrustrationDelta,
        statusCounts
      },
      conversations,
      pulseTrends: recentPulsePoints,
      isMock: false
    });

  } catch (err) {
    console.error('Analytics fetch error:', err);
    return res.status(500).json({ error: 'Internal server error', details: err.message });
  }
}

// Generate high-quality mock data when DB is not connected
function getMockAnalyticsData() {
  const now = new Date();
  
  // Simulated conversations
  const conversations = [
    {
      id: 'mock-1',
      created_at: new Date(now - 1000 * 60 * 5).toISOString(), // 5 mins ago
      meta_user_name: 'Angry Arnold',
      status: 'resolved',
      initial_frustration: 80,
      final_frustration: 20,
      intervention_triggered: true,
      intervention_type: 'human_escalation',
      saved: true
    },
    {
      id: 'mock-2',
      created_at: new Date(now - 1000 * 60 * 18).toISOString(), // 18 mins ago
      meta_user_name: 'Impatient Iris',
      status: 'purchased',
      initial_frustration: 65,
      final_frustration: 30,
      intervention_triggered: true,
      intervention_type: 'discount_offer',
      saved: true
    },
    {
      id: 'mock-3',
      created_at: new Date(now - 1000 * 60 * 35).toISOString(),
      meta_user_name: 'Calm Carl',
      status: 'resolved',
      initial_frustration: 15,
      final_frustration: 10,
      intervention_triggered: false,
      intervention_type: 'none',
      saved: null
    },
    {
      id: 'mock-4',
      created_at: new Date(now - 1000 * 60 * 60 * 2).toISOString(), // 2 hours ago
      meta_user_name: 'Frustrated Frank',
      status: 'abandoned',
      initial_frustration: 75,
      final_frustration: 85,
      intervention_triggered: true,
      intervention_type: 'discount_offer',
      saved: false
    },
    {
      id: 'mock-5',
      created_at: new Date(now - 1000 * 60 * 60 * 4).toISOString(),
      meta_user_name: 'Hesitant Hannah',
      status: 'purchased',
      initial_frustration: 55,
      final_frustration: 15,
      intervention_triggered: true,
      intervention_type: 'discount_offer',
      saved: true
    },
    {
      id: 'mock-6',
      created_at: new Date(now - 1000 * 60 * 60 * 6).toISOString(),
      meta_user_name: 'Rude Rupert',
      status: 'escalated',
      initial_frustration: 90,
      final_frustration: 95,
      intervention_triggered: true,
      intervention_type: 'human_escalation',
      saved: false
    },
    {
      id: 'mock-7',
      created_at: new Date(now - 1000 * 60 * 60 * 12).toISOString(),
      meta_user_name: 'Polite Polly',
      status: 'resolved',
      initial_frustration: 20,
      final_frustration: 5,
      intervention_triggered: false,
      intervention_type: 'none',
      saved: null
    }
  ];

  // Trends
  const pulseTrends = [];
  for (let i = 29; i >= 0; i--) {
    const timeVal = new Date(now - i * 1000 * 60 * 10);
    // Add periodic variance with some noise
    const frustrationBase = 40 + Math.sin(i / 3) * 20 + Math.random() * 15;
    const trustBase = 60 - Math.sin(i / 3) * 20 + Math.random() * 15;
    
    pulseTrends.push({
      time: timeVal.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      frustration: Math.round(Math.max(10, Math.min(95, frustrationBase))),
      trust: Math.round(Math.max(5, Math.min(95, trustBase))),
      backspace: Math.round(15 + Math.random() * 30),
      burst: Math.round(20 + Math.random() * 40),
      sentiment: Math.round(50 + Math.sin(i / 3) * 30 + Math.random() * 10)
    });
  }

  return {
    summary: {
      totalConversations: 24,
      totalInterventions: 12,
      savedCount: 9,
      lostCount: 3,
      saveRate: 75,
      avgFrustrationDelta: -28, // overall average decrease
      statusCounts: {
        active: 2,
        resolved: 14,
        escalated: 2,
        purchased: 4,
        abandoned: 2
      }
    },
    conversations,
    pulseTrends,
    isMock: true
  };
}
