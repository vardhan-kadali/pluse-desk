import React, { useState, useEffect } from 'react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  BarChart, Bar, Cell, PieChart, Pie
} from 'recharts';
import { 
  BarChart3, TrendingUp, Users, HeartHandshake, Smile, RefreshCw, Database, AlertCircle 
} from 'lucide-react';

export default function Dashboard({ updateTrigger }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [seedResult, setSeedResult] = useState(null);

  // Fetch stats from serverless function
  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/analytics');
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (e) {
      console.error('Failed to fetch analytics:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [updateTrigger]);

  // Seeding trigger
  const handleSeedDatabase = async () => {
    setSeeding(true);
    setSeedResult(null);
    try {
      const res = await fetch('/api/seed');
      const json = await res.json();
      if (res.ok) {
        setSeedResult({ type: 'success', message: json.message });
        fetchAnalytics();
      } else {
        setSeedResult({ type: 'error', message: json.error || 'Seeding failed' });
      }
    } catch (err) {
      setSeedResult({ type: 'error', message: 'Failed to connect to seeding API' });
    } finally {
      setSeeding(false);
      setTimeout(() => setSeedResult(null), 5000);
    }
  };

  if (loading && !data) {
    return (
      <div className="dashboard-loading glass">
        <RefreshCw size={36} className="animate-spin text-glow-blue" />
        <p className="mt-4 text-gray-400">Loading live telemetry and save rate metrics...</p>
      </div>
    );
  }

  const { summary = {}, conversations = [], pulseTrends = [], isMock = true } = data || {};
  const { totalConversations = 0, totalInterventions = 0, savedCount = 0, lostCount = 0, saveRate = 0, avgFrustrationDelta = 0, statusCounts = {} } = summary;

  // Formatting for Recharts Status Bar Chart
  const statusData = [
    { name: 'Resolved', count: statusCounts.resolved || 0, color: '#10b981' },
    { name: 'Purchased', count: statusCounts.purchased || 0, color: '#6366f1' },
    { name: 'Escalated', count: statusCounts.escalated || 0, color: '#f59e0b' },
    { name: 'Abandoned', count: statusCounts.abandoned || 0, color: '#ef4444' }
  ];

  // Formatting for Recharts Intervention Pie Chart
  const interventionPieData = [
    { name: 'Saved', value: savedCount, color: '#10b981' },
    { name: 'Lost / Churned', value: lostCount, color: '#ef4444' }
  ];

  return (
    <div className="dashboard-container">
      {/* Dashboard Top bar */}
      <div className="dashboard-header flex justify-between items-center mb-6">
        <div className="flex items-center gap-2">
          <BarChart3 size={24} className="text-glow-blue" />
          <h2>PulseDesk Command Dashboard</h2>
          {isMock && (
            <span className="badge-demo animate-pulse">
              Running Offline Mode (Database Unconnected)
            </span>
          )}
        </div>
        
        <div className="flex gap-2">
          <button 
            onClick={fetchAnalytics} 
            className="btn btn-outline flex items-center gap-1"
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
          
          <button 
            onClick={handleSeedDatabase} 
            className="btn btn-primary flex items-center gap-1"
            disabled={seeding}
          >
            <Database size={14} />
            {seeding ? 'Seeding...' : 'Seed Supabase Data'}
          </button>
        </div>
      </div>

      {seedResult && (
        <div className={`alert-banner mb-4 ${seedResult.type === 'success' ? 'bg-green-soft border-green' : 'bg-red-soft border-red'}`}>
          <AlertCircle size={16} />
          <span>{seedResult.message}</span>
        </div>
      )}

      {/* Metrics Row */}
      <div className="metrics-grid">
        <div className="metric-card glass">
          <div className="card-header">
            <Users size={18} className="text-glow-blue" />
            <span>Total Simulated Sessions</span>
          </div>
          <h3>{totalConversations}</h3>
          <p className="caption">Total conversations tracked in db</p>
        </div>

        <div className="metric-card glass">
          <div className="card-header">
            <HeartHandshake size={18} className="text-glow-green" />
            <span>Intervention Save-Rate</span>
          </div>
          <h3 className="text-green">{saveRate}%</h3>
          <p className="caption">{savedCount} resolved / {totalInterventions} triggered interventions</p>
        </div>

        <div className="metric-card glass">
          <div className="card-header">
            <TrendingUp size={18} className="text-glow-yellow" />
            <span>Avg Frustration Change</span>
          </div>
          <h3 className={avgFrustrationDelta < 0 ? 'text-green' : 'text-red'}>
            {avgFrustrationDelta > 0 ? `+${avgFrustrationDelta}` : avgFrustrationDelta} pts
          </h3>
          <p className="caption">Change in user frustration from start to finish</p>
        </div>

        <div className="metric-card glass">
          <div className="card-header">
            <Smile size={18} className="text-glow-purple" />
            <span>Direct Conversions</span>
          </div>
          <h3 className="text-purple">{statusCounts.purchased || 0}</h3>
          <p className="caption">Customers upgraded after sales coupon offer</p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="charts-grid mt-6">
        {/* Chart 1: Pulse Score Trends */}
        <div className="chart-box glass">
          <h4>Real-Time Pulse Score Trends</h4>
          <p className="caption mb-4">Rolling tracker of frustration vs trust index across user keypresses</p>
          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer>
              <LineChart data={pulseTrends} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2e3b" />
                <XAxis dataKey="time" stroke="#9ca3af" fontSize={11} />
                <YAxis stroke="#9ca3af" domain={[0, 100]} fontSize={11} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#181b24', borderColor: '#2e3344', color: '#fff' }}
                  itemStyle={{ fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line 
                  type="monotone" 
                  dataKey="frustration" 
                  stroke="#ef4444" 
                  strokeWidth={2}
                  name="Frustration Index" 
                  dot={{ r: 2 }}
                  activeDot={{ r: 4 }}
                />
                <Line 
                  type="monotone" 
                  dataKey="trust" 
                  stroke="#10b981" 
                  strokeWidth={2}
                  name="Trust Index" 
                  dot={{ r: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Outcome Breakdown */}
        <div className="chart-box glass">
          <h4>Customer Outcomes & Funnel</h4>
          <p className="caption mb-4">Frequency count of end-session states logged in Supabase</p>
          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer>
              <BarChart data={statusData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2e3b" />
                <XAxis dataKey="name" stroke="#9ca3af" fontSize={11} />
                <YAxis stroke="#9ca3af" fontSize={11} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#181b24', borderColor: '#2e3344', color: '#fff' }}
                  itemStyle={{ fontSize: 12 }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {statusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Intervention Performance Gauge & Recent Sessions split */}
      <div className="dashboard-subgrid mt-6">
        {/* Left Side: Intervention Breakdown */}
        <div className="chart-box glass flex-1">
          <h4>Intervention Success vs Loss</h4>
          <p className="caption mb-4">Outcomes of active sales offers and human escalation triggers</p>
          {totalInterventions === 0 ? (
            <div className="empty-chart flex items-center justify-center h-48 text-gray-500">
              No active interventions logged yet. Try simulating an angry customer.
            </div>
          ) : (
            <div className="flex items-center justify-around h-48">
              <div style={{ width: 160, height: 160 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={interventionPieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={65}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {interventionPieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="pie-legend flex flex-col gap-2">
                <div className="legend-item flex items-center gap-2 text-sm">
                  <div className="legend-dot bg-green"></div>
                  <span>Saved: <strong>{savedCount}</strong> ({Math.round(savedCount/totalInterventions*100)}%)</span>
                </div>
                <div className="legend-item flex items-center gap-2 text-sm">
                  <div className="legend-dot bg-red"></div>
                  <span>Churned: <strong>{lostCount}</strong> ({Math.round(lostCount/totalInterventions*100)}%)</span>
                </div>
                <div className="text-xs text-gray-500 mt-2">
                  Total Interventions: {totalInterventions}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Recent Sessions Logs */}
        <div className="chart-box glass flex-[2]">
          <h4>Recent Conversations Logs</h4>
          <p className="caption mb-2">Detailed audit logs of live frustration tracking metrics</p>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Status</th>
                  <th>Pulse Delta</th>
                  <th>Intervention</th>
                  <th>Saved?</th>
                </tr>
              </thead>
              <tbody>
                {conversations.slice(0, 5).map((conv) => (
                  <tr key={conv.id}>
                    <td>
                      <span className="font-semibold text-white">{conv.meta_user_name}</span>
                    </td>
                    <td>
                      <span className={`status-badge stat-${conv.status}`}>
                        {conv.status}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-1">
                        <span className="text-red font-medium">{conv.initial_frustration}</span>
                        <span>&rarr;</span>
                        <span className={conv.final_frustration > conv.initial_frustration ? 'text-red font-medium' : 'text-green font-medium'}>
                          {conv.final_frustration}
                        </span>
                      </div>
                    </td>
                    <td>
                      {conv.intervention_triggered ? (
                        <span className="text-purple font-medium text-xs">
                          {conv.intervention_type.replace('_', ' ')}
                        </span>
                      ) : (
                        <span className="text-gray-500 text-xs">none</span>
                      )}
                    </td>
                    <td>
                      {conv.saved === true ? (
                        <span className="text-green text-xs font-bold">YES</span>
                      ) : conv.saved === false ? (
                        <span className="text-red text-xs font-bold">NO</span>
                      ) : (
                        <span className="text-gray-600 text-xs">-</span>
                      )}
                    </td>
                  </tr>
                ))}
                {conversations.length === 0 && (
                  <tr>
                    <td colSpan="5" className="text-center text-gray-500 py-6">
                      No conversation logs found. Please run a chat session or seed data.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
